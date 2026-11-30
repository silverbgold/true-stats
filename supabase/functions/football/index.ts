// Supabase Edge Function: read-only proxy to football-data.org v4, behind the
// True Stats firewall (see firewall.ts). Keeps the API key on the server and lets
// the CDN cache responses so the free tier (10 requests/minute) holds up.
//
// Deploy:  supabase secrets set FOOTBALL_DATA_TOKEN=<your key>
//          supabase secrets set ALLOWED_ORIGINS=https://truestats.app,https://www.truestats.app
//          supabase functions deploy football --no-verify-jwt
// App:     EXPO_PUBLIC_API_BASE=https://<project>.supabase.co/functions/v1/football

import { clientIp, DEFAULT_CONFIG, FirewallConfig, inspect, RateLimiter, SECURITY_HEADERS } from './firewall.ts';

const UPSTREAM = 'https://api.football-data.org/v4';

const origins = Deno.env.get('ALLOWED_ORIGINS');
const config: FirewallConfig = {
  ...DEFAULT_CONFIG,
  allowedOrigins: origins ? origins.split(',').map((o) => o.trim()) : DEFAULT_CONFIG.allowedOrigins,
};
const limiter = new RateLimiter(config.rateLimit);

function headersFor(origin: string | null): Record<string, string> {
  const allowOrigin = origin && (config.allowedOrigins.includes(origin) || config.allowedOrigins.includes('*')) ? origin : config.allowedOrigins[0];
  return {
    ...SECURITY_HEADERS,
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'authorization, apikey, content-type',
    Vary: 'Origin',
  };
}

const deny = (status: number, reason: string, base: Record<string, string>, retryAfterSec?: number) => {
  // Log the reason server-side; never echo request details back to the client.
  console.warn(JSON.stringify({ event: 'firewall_block', status, reason }));
  const headers: Record<string, string> = { ...base, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };
  if (retryAfterSec) headers['Retry-After'] = String(retryAfterSec);
  return new Response(JSON.stringify({ error: status === 429 ? 'rate_limited' : 'blocked' }), { status, headers });
};

Deno.serve(async (req) => {
  const origin = req.headers.get('origin');
  const base = headersFor(origin);

  const verdict = inspect(
    { method: req.method, url: req.url, origin, contentLength: req.headers.get('content-length') },
    /^.*\/football/,
    config,
  );
  if (!verdict.allow) return deny(verdict.status, verdict.reason, base);
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: base });

  const rate = limiter.check(clientIp(req.headers));
  if (!rate.allow) return deny(429, rate.banned ? 'banned' : 'rate', base, rate.retryAfterSec);

  const token = Deno.env.get('FOOTBALL_DATA_TOKEN');
  if (!token) return deny(503, 'not-configured', base);

  let upstream: Response;
  try {
    upstream = await fetch(`${UPSTREAM}${verdict.path}${verdict.query}`, {
      headers: { 'X-Auth-Token': token },
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    return deny(504, 'upstream-timeout', base);
  }

  if (upstream.status === 429) return deny(503, 'upstream-quota', base, 30);
  if (!upstream.ok) return deny(502, `upstream-${upstream.status}`, base);

  // Live match lists change fast; tables and scorers change slowly.
  const maxAge = verdict.path.endsWith('/matches') ? 60 : 600;
  return new Response(await upstream.text(), {
    status: 200,
    headers: { ...base, 'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${maxAge}, s-maxage=${maxAge}` },
  });
});
