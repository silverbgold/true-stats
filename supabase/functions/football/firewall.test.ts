// Run: npm test
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_CONFIG, inspect, RateLimiter } from './firewall.ts';

const BASE = 'https://x.supabase.co/functions/v1/football';
const req = (target: string, extra: Partial<{ method: string; origin: string | null; contentLength: string | null }> = {}) =>
  inspect({ method: 'GET', url: `${BASE}?u=${encodeURIComponent(target)}`, origin: null, contentLength: null, ...extra });
const reason = (v: ReturnType<typeof inspect>) => (v.allow ? 'allowed' : v.reason);
const status = (v: ReturnType<typeof inspect>) => (v.allow ? 200 : v.status);

const SB = 'https://site.api.espn.com/apis/site/v2/sports/soccer/bra.1/scoreboard';

test('allows the ESPN feeds the app uses', () => {
  for (const u of [
    `${SB}?dates=20270125-20270201&limit=200`,
    'https://site.api.espn.com/apis/v2/sports/soccer/eng.1/standings',
    'https://site.web.api.espn.com/apis/site/v2/sports/soccer/uefa.champions/statistics',
    'https://sports.core.api.espn.com/v2/sports/soccer/leagues/bra.1/seasons/2026/types/1/athletes/268476/statistics',
    'https://site.api.espn.com/apis/site/v2/sports/soccer/bra.1/teams/819',
    'https://site.api.espn.com/apis/site/v2/sports/soccer/bra.1/teams/819/schedule',
    'https://site.api.espn.com/apis/site/v2/sports/soccer/bra.1/teams/819/schedule?fixture=true',
    'https://site.api.espn.com/apis/site/v2/sports/soccer/bra.1/teams/819/roster',
  ]) {
    assert.equal(reason(req(u)), 'allowed', u);
  }
  const v = req(`${SB}?dates=20270125`);
  assert.equal(v.allow && v.upstream, `${SB}?dates=20270125`);
});

test('blocks other hosts, schemes and paths (no open proxy)', () => {
  assert.equal(reason(req('https://evil.example/apis/site/v2/sports/soccer/bra.1/scoreboard')), 'target-path');
  assert.equal(reason(req('http://site.api.espn.com/apis/v2/sports/soccer/eng.1/standings')), 'target-scheme');
  assert.equal(reason(req('https://user:pw@site.api.espn.com/apis/v2/sports/soccer/eng.1/standings')), 'target-scheme');
  assert.equal(reason(req('https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard')), 'target-path');
  assert.equal(reason(req('https://site.api.espn.com/apis/site/v2/sports/soccer/bra.1/../../admin')), 'target-path');
  assert.equal(reason(req('not a url')), 'bad-target');
});

test('blocks unknown, duplicate and malformed upstream parameters', () => {
  assert.equal(reason(req(`${SB}?dates=20270101&admin=1`)), 'param:admin');
  assert.equal(reason(req(`${SB}?limit=5&limit=6`)), 'duplicate:limit');
  assert.equal(reason(req(`${SB}?dates=2027-01-01`)), 'invalid:dates');
  assert.equal(reason(req(`${SB}?dates=20270101-20270601`)), 'invalid:dates');
  assert.equal(reason(req(`${SB}?limit=9999`)), 'invalid:limit');
  assert.equal(reason(req('https://site.api.espn.com/apis/site/v2/sports/soccer/bra.1/teams/819/schedule?fixture=1')), 'invalid:fixture');
  assert.equal(reason(req('https://site.api.espn.com/apis/site/v2/sports/soccer/bra.1/teams/abc')), 'target-path');
});

test('only the u parameter is accepted on the proxy itself', () => {
  const v = inspect({ method: 'GET', url: `${BASE}?u=${encodeURIComponent(SB)}&x=1`, origin: null, contentLength: null });
  assert.equal(reason(v), 'params');
  assert.equal(reason(inspect({ method: 'GET', url: BASE, origin: null, contentLength: null })), 'params');
});

test('blocks bad methods, foreign origins, big URLs and bodies', () => {
  assert.equal(status(req(SB, { method: 'POST' })), 405);
  assert.equal(status(req(SB, { origin: 'https://evil.example' })), 403);
  assert.equal(reason(req(SB, { origin: 'https://truestats.app' })), 'allowed');
  assert.equal(status(req(`${SB}?dates=${'1'.repeat(1100)}`)), 414);
  assert.equal(status(req(SB, { contentLength: '100' })), 413);
});

test('rate limiter throttles, then bans repeat offenders', () => {
  const rl = new RateLimiter({ windowMs: 1000, max: 3, banMs: 5000, strikesToBan: 2 });
  const t0 = 1_000_000;
  for (let i = 0; i < 3; i++) assert.equal(rl.check('ip', t0 + i).allow, true);
  const first = rl.check('ip', t0 + 10);
  assert.equal(first.allow, false);
  assert.equal((first as { banned: boolean }).banned, false);
  const second = rl.check('ip', t0 + 20);
  assert.equal((second as { banned: boolean }).banned, true);
  assert.equal(rl.check('ip', t0 + 2000).allow, false, 'still banned after window');
  assert.equal(rl.check('ip', t0 + 6000).allow, true, 'ban expires');
  assert.equal(rl.check('other-ip', t0 + 20).allow, true, 'other clients unaffected');
});

test('default config is sane', () => {
  assert.ok(DEFAULT_CONFIG.rateLimit.max > 0);
  assert.ok(!DEFAULT_CONFIG.allowedOrigins.includes('*'));
});
