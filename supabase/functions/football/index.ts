// Supabase Edge Function: caching proxy in front of ESPN's public soccer feeds,
// behind the True Stats firewall (firewall.ts). The app works without it, but at
// scale it should go through here so ESPN sees one cached client, not every phone.
//
// Deploy:  supabase secrets set ALLOWED_ORIGINS=https://truestats.app,https://www.truestats.app
//          supabase functions deploy football --no-verify-jwt
// App:     EXPO_PUBLIC_API_BASE=https://<project>.supabase.co/functions/v1/football

import { clientIp, DEFAULT_CONFIG, FirewallConfig, inspect, RateLimiter, SECURITY_HEADERS } from './firewall.ts';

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

  const verdict = inspect({ method: req.method, url: req.url, origin, contentLength: req.headers.get('content-length') }, config);
  if (!verdict.allow) return deny(verdict.status, verdict.reason, base);
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: base });

  const rate = limiter.check(clientIp(req.headers));
  if (!rate.allow) return deny(429, rate.banned ? 'banned' : 'rate', base, rate.retryAfterSec);

  let upstream: Response;
  try {
    upstream = await fetch(verdict.upstream, { signal: AbortSignal.timeout(8000) });
  } catch {
    return deny(504, 'upstream-timeout', base);
  }
  if (!upstream.ok) return deny(502, `upstream-${upstream.status}`, base);

  // Live scoreboards change fast; tables, leaders and season stats change slowly.
  const maxAge = verdict.upstream.includes('/scoreboard') ? 20 : 600;
  return new Response(await upstream.text(), {
    status: 200,
    headers: { ...base, 'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${maxAge}, s-maxage=${maxAge}` },
  });
});
