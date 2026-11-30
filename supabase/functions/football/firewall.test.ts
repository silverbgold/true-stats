// Run: npm run test:firewall
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_CONFIG, inspect, RateLimiter } from './firewall.ts';

const BASE = 'https://x.supabase.co/functions/v1/football';
const P = /^.*\/football/;
const req = (path: string, extra: Partial<{ method: string; origin: string | null; contentLength: string | null }> = {}) =>
  inspect({ method: 'GET', url: BASE + path, origin: null, contentLength: null, ...extra }, P);

test('allows the endpoints the app uses', () => {
  for (const p of ['/competitions/BSA/standings', '/competitions/PL/scorers?limit=50', '/matches?competitions=BSA,PL&dateFrom=2027-01-25&dateTo=2027-02-01']) {
    assert.equal(req(p).allow, true, p);
  }
});

test('blocks unknown paths and methods', () => {
  assert.deepEqual(req('/teams/86'), { allow: false, status: 404, reason: 'path' });
  assert.deepEqual(req('/competitions/bsa/standings'), { allow: false, status: 404, reason: 'path' });
  assert.equal((req('/matches', { method: 'POST' }) as { status: number }).status, 405);
  assert.equal((req('/matches', { method: 'DELETE' }) as { status: number }).status, 405);
});

test('blocks unknown, duplicate and malformed parameters', () => {
  assert.equal((req('/competitions/PL/scorers?limit=50&admin=1') as { reason: string }).reason, 'param:admin');
  assert.equal((req('/competitions/PL/scorers?limit=5&limit=6') as { reason: string }).reason, 'duplicate:limit');
  assert.equal((req('/competitions/PL/scorers?limit=9999') as { reason: string }).reason, 'invalid:limit');
  assert.equal((req("/matches?competitions=PL';DROP") as { reason: string }).reason, 'invalid:competitions');
  assert.equal((req('/matches?dateFrom=2027-13-45&dateTo=2027-01-01') as { reason: string }).reason, 'invalid:dateFrom');
});

test('enforces date windows', () => {
  assert.equal((req('/matches?dateFrom=2027-01-01') as { reason: string }).reason, 'date-pair');
  assert.equal((req('/matches?dateFrom=2027-01-01&dateTo=2027-03-01') as { reason: string }).reason, 'date-range');
  assert.equal((req('/matches?dateFrom=2027-02-01&dateTo=2027-01-01') as { reason: string }).reason, 'date-range');
});

test('blocks foreign browser origins but allows native apps and our site', () => {
  assert.equal((req('/matches', { origin: 'https://evil.example' }) as { status: number }).status, 403);
  assert.equal(req('/competitions/BSA/standings', { origin: 'https://truestats.app' }).allow, true);
  assert.equal(req('/competitions/BSA/standings', { origin: null }).allow, true);
});

test('blocks oversized URLs and request bodies', () => {
  assert.equal((req('/matches?competitions=' + 'A'.repeat(600)) as { status: number }).status, 414);
  assert.equal((req('/competitions/BSA/standings', { contentLength: '100' }) as { status: number }).status, 413);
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
