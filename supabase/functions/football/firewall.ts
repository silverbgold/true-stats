// Application firewall for the True Stats data proxy.
// Pure TypeScript (no Deno/Node APIs) so it can be unit-tested anywhere.
//
// Layers, in order:
//   1. Method allowlist        GET / OPTIONS only
//   2. Origin allowlist        browsers must come from a True Stats origin (native apps send no Origin)
//   3. Request shape limits    URL length, no request body
//   4. Path allowlist          only the endpoints the app uses
//   5. Query allowlist         known parameters only, each validated by type
//   6. Rate limiting           per client IP, sliding window, plus a short ban for repeat offenders

export type FirewallConfig = {
  allowedOrigins: string[]; // exact origins, e.g. https://truestats.app; '*' disables the check
  maxUrlLength: number;
  rateLimit: { windowMs: number; max: number; banMs: number; strikesToBan: number };
};

export const DEFAULT_CONFIG: FirewallConfig = {
  allowedOrigins: ['https://truestats.app', 'https://www.truestats.app', 'http://localhost:8081', 'http://localhost:19006'],
  maxUrlLength: 512,
  rateLimit: { windowMs: 60_000, max: 60, banMs: 10 * 60_000, strikesToBan: 3 },
};

export type Verdict =
  | { allow: true; path: string; query: string }
  | { allow: false; status: number; reason: string; retryAfterSec?: number };

const COMPETITION = /^[A-Z0-9]{2,4}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

const PATHS: { re: RegExp; params: string[] }[] = [
  { re: /^\/competitions\/([A-Z0-9]{2,4})\/standings$/, params: ['season', 'matchday'] },
  { re: /^\/competitions\/([A-Z0-9]{2,4})\/scorers$/, params: ['season', 'limit'] },
  { re: /^\/competitions\/([A-Z0-9]{2,4})\/matches$/, params: ['season', 'matchday', 'dateFrom', 'dateTo', 'status'] },
  { re: /^\/matches$/, params: ['competitions', 'dateFrom', 'dateTo', 'status'] },
];

const STATUSES = new Set(['SCHEDULED', 'TIMED', 'IN_PLAY', 'PAUSED', 'FINISHED', 'POSTPONED', 'SUSPENDED', 'CANCELLED', 'LIVE']);

const isInt = (v: string, min: number, max: number) => /^\d{1,4}$/.test(v) && +v >= min && +v <= max;
const isDate = (v: string) => DATE.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`));

const VALIDATORS: Record<string, (v: string) => boolean> = {
  season: (v) => isInt(v, 2000, 2100),
  matchday: (v) => isInt(v, 1, 60),
  limit: (v) => isInt(v, 1, 100),
  dateFrom: isDate,
  dateTo: isDate,
  status: (v) => v.split(',').every((s) => STATUSES.has(s)),
  competitions: (v) => {
    const parts = v.split(',');
    return parts.length <= 12 && parts.every((c) => COMPETITION.test(c));
  },
};

/** Checks method, origin, size, path and query. Returns a normalized query string when allowed. */
export function inspect(
  req: { method: string; url: string; origin: string | null; contentLength: string | null },
  basePrefix: RegExp,
  cfg: FirewallConfig = DEFAULT_CONFIG,
): Verdict {
  if (req.method !== 'GET' && req.method !== 'OPTIONS') return { allow: false, status: 405, reason: 'method' };

  if (req.origin && !cfg.allowedOrigins.includes('*') && !cfg.allowedOrigins.includes(req.origin)) {
    return { allow: false, status: 403, reason: 'origin' };
  }

  if (req.url.length > cfg.maxUrlLength) return { allow: false, status: 414, reason: 'url-too-long' };
  if (req.contentLength && req.contentLength !== '0') return { allow: false, status: 413, reason: 'body-not-allowed' };

  let url: URL;
  try {
    url = new URL(req.url);
  } catch {
    return { allow: false, status: 400, reason: 'bad-url' };
  }

  const path = url.pathname.replace(basePrefix, '') || '/';
  if (path.includes('..') || path.includes('//')) return { allow: false, status: 400, reason: 'path-traversal' };

  const rule = PATHS.find((p) => p.re.test(path));
  if (!rule) return { allow: false, status: 404, reason: 'path' };

  const out = new URLSearchParams();
  const seen = new Set<string>();
  for (const [key, value] of url.searchParams) {
    if (!rule.params.includes(key)) return { allow: false, status: 400, reason: `param:${key}` };
    if (seen.has(key)) return { allow: false, status: 400, reason: `duplicate:${key}` };
    if (!VALIDATORS[key](value)) return { allow: false, status: 400, reason: `invalid:${key}` };
    seen.add(key);
    out.set(key, value);
  }

  // football-data.org rejects date windows over 10 days; stop them here instead of spending quota.
  const from = out.get('dateFrom');
  const to = out.get('dateTo');
  if ((from && !to) || (!from && to)) return { allow: false, status: 400, reason: 'date-pair' };
  if (from && to) {
    const days = (Date.parse(to) - Date.parse(from)) / 86_400_000;
    if (days < 0 || days > 10) return { allow: false, status: 400, reason: 'date-range' };
  }

  const query = out.toString();
  return { allow: true, path, query: query ? `?${query}` : '' };
}

/** Sliding-window rate limiter with temporary bans. In-memory, so it is per server instance. */
export class RateLimiter {
  private hits = new Map<string, number[]>();
  private strikes = new Map<string, number>();
  private bans = new Map<string, number>();

  private cfg: FirewallConfig['rateLimit'];

  constructor(cfg: FirewallConfig['rateLimit'] = DEFAULT_CONFIG.rateLimit) {
    this.cfg = cfg;
  }

  check(key: string, now = Date.now()): { allow: true } | { allow: false; retryAfterSec: number; banned: boolean } {
    const bannedUntil = this.bans.get(key);
    if (bannedUntil && bannedUntil > now) return { allow: false, retryAfterSec: Math.ceil((bannedUntil - now) / 1000), banned: true };
    if (bannedUntil) this.bans.delete(key);

    const recent = (this.hits.get(key) ?? []).filter((t) => now - t < this.cfg.windowMs);
    if (recent.length >= this.cfg.max) {
      const strikes = (this.strikes.get(key) ?? 0) + 1;
      this.strikes.set(key, strikes);
      if (strikes >= this.cfg.strikesToBan) {
        this.bans.set(key, now + this.cfg.banMs);
        this.strikes.delete(key);
        return { allow: false, retryAfterSec: Math.ceil(this.cfg.banMs / 1000), banned: true };
      }
      this.hits.set(key, recent);
      return { allow: false, retryAfterSec: Math.ceil((this.cfg.windowMs - (now - recent[0])) / 1000), banned: false };
    }
    recent.push(now);
    this.hits.set(key, recent);
    if (this.hits.size > 50_000) this.prune(now); // keep memory bounded under attack
    return { allow: true };
  }

  private prune(now: number) {
    for (const [k, times] of this.hits) if (!times.some((t) => now - t < this.cfg.windowMs)) this.hits.delete(k);
  }
}

/** Best client IP behind Supabase/Cloudflare proxies. */
export function clientIp(headers: { get(name: string): string | null }): string {
  return (
    headers.get('cf-connecting-ip') ??
    headers.get('x-real-ip') ??
    headers.get('x-forwarded-for')?.split(',')[0].trim() ??
    'unknown'
  );
}

export const SECURITY_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Strict-Transport-Security': 'max-age=63072000; includeSubDomains; preload',
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
  'Cross-Origin-Resource-Policy': 'cross-origin',
};
