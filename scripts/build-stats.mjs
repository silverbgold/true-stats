#!/usr/bin/env node
// Daily data job: builds one file per league with every player's season stats,
// their match results (from line-ups) and a Wikimedia photo where one can be matched.
//
//   node scripts/build-stats.mjs            # all leagues
//   node scripts/build-stats.mjs BSA PL     # some leagues
//
// Output: data/<CODE>.json, published by GitHub Pages at /true-stats/data/<CODE>.json.
// The app ranks players from these raw numbers with the formula in src/scoring.ts.
import { mkdir, writeFile } from 'node:fs/promises';

const LEAGUES = { BSA: 'bra.1', PL: 'eng.1', PD: 'esp.1', CL: 'uefa.champions', SA: 'ita.1', BL1: 'ger.1', FL1: 'fra.1', PPL: 'por.1', DED: 'ned.1' };
const SITE = 'https://site.api.espn.com/apis/site/v2/sports/soccer';
const SITE_WEB = 'https://site.web.api.espn.com/apis/site/v2/sports/soccer';
const STANDINGS = 'https://site.api.espn.com/apis/v2/sports/soccer';
const CORE = 'https://sports.core.api.espn.com/v2/sports/soccer/leagues';
// Generic, honest client name (Wikimedia asks automated clients to identify themselves).
const UA = 'football-stats-job/1.0';
const CONCURRENCY = 6;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJson(url, init = {}) {
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await fetch(url, { ...init, headers: { 'user-agent': UA, ...(init.headers ?? {}) } });
      if (res.status === 404) return null;
      if (res.status === 429 || res.status >= 500) throw new Error(`HTTP ${res.status}`);
      if (!res.ok) return null;
      return await res.json();
    } catch {
      await sleep(800 * 2 ** attempt);
    }
  }
  return null;
}

async function pool(items, fn) {
  const out = new Array(items.length);
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(CONCURRENCY, items.length) }, async () => {
      while (i < items.length) {
        const k = i++;
        out[k] = await fn(items[k]);
      }
    }),
  );
  return out;
}

const POS = { G: 'GK', D: 'DEF', M: 'MID', F: 'FWD' };
const n = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

async function buildLeague(code) {
  const slug = LEAGUES[code];
  const t0 = Date.now();

  const meta = await getJson(`${SITE_WEB}/${slug}/statistics`);
  const season = meta?.season?.year;
  if (!season) throw new Error('no season');

  // Teams from the league table (largest group).
  const st = await getJson(`${STANDINGS}/${slug}/standings`);
  const groups = st?.children?.length ? st.children : [st];
  const entries = groups.flatMap((g) => g?.standings?.entries ?? []);
  const teams = new Map(entries.map((e) => [e.team.id, { id: Number(e.team.id), name: e.team.displayName, crest: e.team.logos?.[0]?.href }]));
  if (!teams.size) throw new Error('no teams');

  // Squads: id, name, position, birth date, ESPN headshot.
  const rosters = await pool([...teams.values()], (t) => getJson(`${SITE}/${slug}/teams/${t.id}/roster`).then((r) => ({ t, r })));
  const players = [];
  for (const { t, r } of rosters) {
    for (const a of r?.athletes ?? []) {
      players.push({
        id: Number(a.id),
        name: a.displayName ?? a.fullName,
        team: t,
        position: POS[a.position?.abbreviation] ?? 'MID',
        dob: typeof a.dateOfBirth === 'string' ? a.dateOfBirth.slice(0, 10) : undefined,
        photo: a.headshot?.href,
      });
    }
  }

  // Season stat line for every player.
  const lines = await pool(players, async (p) => {
    const d = await getJson(`${CORE}/${slug}/seasons/${season}/types/1/athletes/${p.id}/statistics`);
    const cats = Object.fromEntries((d?.splits?.categories ?? []).map((c) => [c.name, Object.fromEntries(c.stats.map((s) => [s.name, s.value]))]));
    const g = cats.general ?? {}, o = cats.offensive ?? {}, df = cats.defensive ?? {}, gk = cats.goalKeeping ?? {};
    if (!d || !n(g.appearances)) return null;
    return {
      matches: n(g.appearances), starts: n(g.starts), minutes: n(g.minutes),
      goals: n(o.totalGoals), penGoals: n(o.penaltyKickGoals), assists: n(o.goalAssists), shotsOnTarget: n(o.shotsOnTarget),
      bigChances: n(o.bigChanceCreated), keyPasses: n(o.shotAssists),
      passes: n(o.accuratePasses), passesTotal: n(o.totalPasses), crosses: n(o.accurateCrosses), carries: n(o.progressiveCarries),
      tackles: n(df.effectiveTackles), interceptions: n(df.interceptions), clearances: n(df.totalClearance), blocks: n(df.blockedShots),
      recoveries: n(df.recoveries), duelsWon: n(g.duelsWon), duelsLost: n(g.duelsLost),
      saves: n(gk.saves), cleanSheets: n(gk.cleanSheet), conceded: n(gk.goalsConceded), penSaved: n(gk.penaltyKicksSaved),
      yellow: n(g.yellowCards), red: n(g.redCards),
    };
  });

  // Results: every finished league match once, then who played (started or came on).
  const schedules = await pool([...teams.values()], (t) => getJson(`${SITE}/${slug}/teams/${t.id}/schedule`));
  const eventIds = new Set();
  schedules.forEach((s) =>
    (s?.events ?? []).forEach((e) => {
      if (e.competitions?.[0]?.status?.type?.completed) eventIds.add(e.id);
    }),
  );
  // Keyed by athlete AND club: ESPN line-ups sometimes reuse one athlete id at another club,
  // and ESPN's season stats only cover the current club, so results are counted the same way.
  const record = new Map(); // "athleteId:teamId" -> { wins, draws, losses }
  const summaries = await pool([...eventIds], (id) => getJson(`${SITE}/${slug}/summary?event=${id}`));
  for (const s of summaries) {
    const comps = s?.header?.competitions?.[0]?.competitors ?? [];
    const score = Object.fromEntries(comps.map((c) => [c.homeAway, Number(c.score)]));
    if (!Number.isFinite(score.home) || !Number.isFinite(score.away)) continue;
    for (const side of s.rosters ?? []) {
      const us = score[side.homeAway], them = score[side.homeAway === 'home' ? 'away' : 'home'];
      const key = us > them ? 'wins' : us < them ? 'losses' : 'draws';
      for (const p of side.roster ?? []) {
        if (!(p.starter || p.subbedIn)) continue;
        const id = `${Number(p.athlete?.id)}:${Number(side.team?.id)}`;
        const rec = record.get(id) ?? { wins: 0, draws: 0, losses: 0 };
        rec[key]++;
        record.set(id, rec);
      }
    }
  }

  const out = players
    .map((p, i) => (lines[i] ? { ...p, ...lines[i], ...(record.get(`${p.id}:${p.team.id}`) ?? { wins: 0, draws: 0, losses: 0 }) } : null))
    .filter(Boolean);

  const photos = await addWikimediaPhotos(out);
  const result = {
    league: code,
    season,
    generatedAt: new Date().toISOString(),
    source: 'ESPN (stats, line-ups) · Wikimedia Commons (photos)',
    matches: eventIds.size,
    players: out.map(({ dob, ...p }) => p),
  };
  await mkdir('data', { recursive: true });
  await writeFile(`data/${code}.json`, JSON.stringify(result));
  console.log(
    `${code}: ${out.length} players, ${eventIds.size} matches, ${out.filter((p) => p.photo).length} photos (${photos} from Wikimedia) in ${Math.round((Date.now() - t0) / 1000)}s`,
  );
}

// ---------- Wikimedia photos: same name AND same birth date (±1 day), exactly one person ----------

async function addWikimediaPhotos(players) {
  const need = players.filter((p) => !p.photo && p.dob && p.name);
  const days = (a, b) => Math.abs(Date.parse(a) - Date.parse(b)) / 86_400_000;
  const lit = (s) => `"${s.replace(/["\\]/g, '')}"`;
  const matches = [];
  for (let i = 0; i < need.length; i += 80) {
    const batch = need.slice(i, i + 80);
    const query = `SELECT DISTINCT ?name ?p ?img ?dob WHERE {
      VALUES ?name { ${batch.flatMap((p) => ['en', 'pt', 'es'].map((l) => `${lit(p.name)}@${l}`)).join(' ')} }
      ?p rdfs:label|skos:altLabel ?name ; wdt:P106 wd:Q937857 ; wdt:P18 ?img ; wdt:P569 ?dob . }`;
    const res = await getJson('https://query.wikidata.org/sparql', {
      method: 'POST',
      headers: { accept: 'application/sparql-results+json', 'content-type': 'application/x-www-form-urlencoded' },
      body: `query=${encodeURIComponent(query)}`,
    });
    const rows = res?.results?.bindings ?? [];
    for (const p of batch) {
      const people = new Map();
      rows
        .filter((r) => r.name?.value === p.name && r.dob?.value && days(r.dob.value.slice(0, 10), p.dob) <= 1)
        .forEach((r) => people.set(r.p.value, r.img.value));
      if (people.size === 1) {
        const img = [...people.values()][0].replace(/^http:/, 'https:');
        matches.push({ p, img, file: decodeURIComponent(img.split('/').pop()) });
      }
    }
    await sleep(500);
  }
  // Credits (author + licence) from Commons; a photo without them is not used.
  let added = 0;
  for (let i = 0; i < matches.length; i += 50) {
    const batch = matches.slice(i, i + 50);
    const titles = batch.map((m) => `File:${m.file}`).join('|');
    const res = await getJson(
      `https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=extmetadata|url&titles=${encodeURIComponent(titles)}`,
    );
    const pages = Object.values(res?.query?.pages ?? {});
    for (const m of batch) {
      const page = pages.find((pg) => pg.title?.replace(/^File:/, '') === m.file.replace(/_/g, ' '));
      const info = page?.imageinfo?.[0];
      const license = info?.extmetadata?.LicenseShortName?.value;
      if (!info || !license) continue;
      m.p.photo = `${m.img}?width=160`;
      m.p.credit = {
        author: String(info.extmetadata.Artist?.value ?? 'Unknown').replace(/<[^>]+>/g, '').trim() || 'Unknown',
        license,
        page: info.descriptionurl,
      };
      added++;
    }
    await sleep(500);
  }
  return added;
}

const codes = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(LEAGUES);
let failed = 0;
for (const code of codes) {
  try {
    await buildLeague(code);
  } catch (e) {
    failed++;
    console.error(`${code}: FAILED (${e.message}); keeping the previous file`);
  }
}
process.exit(failed === codes.length ? 1 : 0);
