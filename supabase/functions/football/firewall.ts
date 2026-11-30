// Application firewall for the True Stats data proxy (in front of ESPN).
// Pure TypeScript (no Deno/Node APIs) so it can be unit-tested anywhere.
//
// Layers, in order:
//   1. Method allowlist        GET / OPTIONS only
//   2. Origin allowlist        browsers must come from a True Stats origin (native apps send no Origin)
//   3. Request shape limits    URL length, no request body
//   4. Upstream allowlist      only ESPN soccer feeds the app uses (host + path shape)
//   5. Query allowlist         known parameters only, each validated
//   6. Rate limiting           per client IP, sliding window, plus a short ban for repeat offenders

export type FirewallConfig = {
  allowedOrigins: string[]; // exact origins, e.g. https://truestats.app; '*' disables the check
  maxUrlLength: number;
  rateLimit: { windowMs: number; max: number; banMs: number; strikesToBan: number };
};

export const DEFAULT_CONFIG: FirewallConfig = {
  allowedOrigins: ['https://truestats.app', 'https://www.truestats.app', 'http://localhost:8081', 'http://localhost:19006'],
  maxUrlLength: 1024,
  rateLimit: { windowMs: 60_000, max: 60, banMs: 10 * 60_000, strikesToBan: 3 },
};

export type Verdict =
  | { allow: true; upstream: string }
  | { allow: false; status: number; reason: string; retryAfterSec?: number };

// The proxy fronts ESPN's public soccer feeds. Requests look like `?u=<ESPN URL>`;
// only these hosts and path shapes are ever fetched.
const UPSTREAMS: { host: string; path: RegExp; params: string[] }[] = [
  { host: 'site.api.espn.com', path: /^\/apis\/site\/v2\/sports\/soccer\/[a-z0-9.]{3,20}\/scoreboard$/, params: ['dates', 'limit'] },
  { host: 'site.api.espn.com', path: /^\/apis\/v2\/sports\/soccer\/[a-z0-9.]{3,20}\/standings$/, params: [] },
  { host: 'site.api.espn.com', path: /^\/apis\/site\/v2\/sports\/soccer\/[a-z0-9.]{3,20}\/teams\/\d{1,10}$/, params: [] },
  { host: 'site.api.espn.com', path: /^\/apis\/site\/v2\/sports\/soccer\/[a-z0-9.]{3,20}\/teams\/\d{1,10}\/schedule$/, params: ['fixture'] },
  { host: 'site.api.espn.com', path: /^\/apis\/site\/v2\/sports\/soccer\/[a-z0-9.]{3,20}\/teams\/\d{1,10}\/roster$/, params: [] },
  { host: 'site.web.api.espn.com', path: /^\/apis\/site\/v2\/sports\/soccer\/[a-z0-9.]{3,20}\/statistics$/, params: [] },
  {
    host: 'sports.core.api.espn.com',
    path: /^\/v2\/sports\/soccer\/leagues\/[a-z0-9.]{3,20}\/seasons\/\d{4}\/types\/\d{1,2}\/athletes\/\d{1,10}\/statistics$/,
    params: [],
  },
];

const VALIDATORS: Record<string, (v: string) => boolean> = {
  dates: (v) => /^\d{8}(-\d{8})?$/.test(v) && rangeDays(v) <= 31,
  limit: (v) => /^\d{1,3}$/.test(v) && +v >= 1 && +v <= 500,
  fixture: (v) => v === 'true',
};

function rangeDays(v: string): number {
  const [a, b = a] = v.split('-');
  const d = (x: string) => Date.parse(`${x.slice(0, 4)}-${x.slice(4, 6)}-${x.slice(6, 8)}T00:00:00Z`);
  const days = (d(b) - d(a)) / 86_400_000;
  return Number.isNaN(days) || days < 0 ? Infinity : days;
}

/** Checks method, origin, size and the requested upstream URL. Returns the exact URL to fetch when allowed. */
export function inspect(
  req: { method: string; url: string; origin: string | null; contentLength: string | null },
  cfg: FirewallConfig = DEFAULT_CONFIG,
): Verdict {
  if (req.method !== 'GET' && req.method !== 'OPTIONS') return { allow: false, status: 405, reason: 'method' };

  if (req.origin && !cfg.allowedOrigins.includes('*') && !cfg.allowedOrigins.includes(req.origin)) {
    return { allow: false, status: 403, reason: 'origin' };
  }

  if (req.url.length > cfg.maxUrlLength) return { allow: false, status: 414, reason: 'url-too-long' };
  if (req.contentLength && req.contentLength !== '0') return { allow: false, status: 413, reason: 'body-not-allowed' };
  if (req.method === 'OPTIONS') return { allow: true, upstream: '' };

  let self: URL;
  try {
    self = new URL(req.url);
  } catch {
    return { allow: false, status: 400, reason: 'bad-url' };
  }
  const keys = [...self.searchParams.keys()];
  if (keys.length !== 1 || keys[0] !== 'u') return { allow: false, status: 400, reason: 'params' };

  let target: URL;
  try {
    target = new URL(self.searchParams.get('u') ?? '');
  } catch {
    return { allow: false, status: 400, reason: 'bad-target' };
  }
  if (target.protocol !== 'https:' || target.username || target.password || target.port) {
    return { allow: false, status: 400, reason: 'target-scheme' };
  }

  const rule = UPSTREAMS.find((r) => r.host === target.hostname && r.path.test(target.pathname));
  if (!rule) return { allow: false, status: 404, reason: 'target-path' };

  const out = new URLSearchParams();
  for (const [key, value] of target.searchParams) {
    if (!rule.params.includes(key)) return { allow: false, status: 400, reason: `param:${key}` };
    if (out.has(key)) return { allow: false, status: 400, reason: `duplicate:${key}` };
    if (!VALIDATORS[key](value)) return { allow: false, status: 400, reason: `invalid:${key}` };
    out.set(key, value);
  }

  const query = out.toString();
  return { allow: true, upstream: `https://${target.hostname}${target.pathname}${query ? `?${query}` : ''}` };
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
