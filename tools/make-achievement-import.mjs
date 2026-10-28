/* Builds the Play Console "Import achievements" zip for Play Games Services.
   Usage: node tools/make-achievement-import.mjs   (npm run store:achievements:play)

   Writes two zips to store/play-games/ — pick the one whose default language
   matches the Play Games project's default language:
     panthop-achievements-en.zip   default English, Turkish as localization
     panthop-achievements-tr.zip   default Turkish, English as localization

   Format (developer.android.com/games/pgs/integrate-achievements): flat zip,
   CSVs without a header row, no commas inside names/descriptions, icons
   512x512 PNG <= 1 MB. Icons come from store/achievement-icons/ (run
   `npm run store:achievements` first if they are missing).

   Store texts are read by players outside the game, so the Turkish here uses
   real Turkish letters — the ASCII-only rule is for the in-game pixel font. */

import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { deflateRawSync, crc32 } from 'node:zlib';

const en = JSON.parse(readFileSync('i18n/en.json', 'utf8')).achievements;

/* Turkish store texts with proper letters. Kept here instead of tr.json so the
   game file stays ASCII. {n} = threshold (durations already formatted). */
const TR = {
  milestone_name: 'İlk {n}',             milestone_desc: 'Tek bir koşuda {n} skora ulaş.',
  smash_name: '{n} Engel',               smash_desc: 'Toplam {n} engeli parçala.',
  runs_name: '{n} Tur',                  runs_desc: 'Toplam {n} tur oyna.',
  jumps_name: '{n} Zıplama',             jumps_desc: 'Toplam {n} kez zıpla.',
  time_name: '{n} Oyun Süresi',          time_desc: 'Toplam {n} boyunca oyna.',
  runtime_name: '{n} Hayatta Kalma',     runtime_desc: 'Tek bir koşuda {n} boyunca hayatta kal.',
  musician_name: 'Müzisyen',             musician_desc: 'Art arda 6 zıplamayı aynı ritimde tuttur.',
  unit_s: 'sn', unit_m: 'dk', unit_h: 'sa',
};

/* Points: multiples of 5, 5..200 each, at most 1000 per game. Total 810 —
   leaves room for later achievements. Harder tiers pay more. */
const GROUPS = [
  ['milestone', [25, 50, 100, 200, 350, 500, 750, 1000], v => `ms_${v}`,     [5, 10, 15, 20, 25, 35, 45, 60]],
  ['smash',     [10, 30, 75, 150, 300, 600],             v => `smash_${v}`,  [5, 10, 15, 25, 35, 50]],
  ['runs',      [5, 25, 100, 500],                       v => `runs_${v}`,   [5, 15, 30, 60]],
  ['jumps',     [50, 250, 1000, 5000],                   v => `jumps_${v}`,  [5, 10, 25, 50]],
  ['time',      [600, 1800, 3600, 10800, 36000],         v => `time_${v}`,   [5, 10, 15, 30, 60]],
  ['runtime',   [30, 60, 120, 300],                      v => `runtime_${v}`,[10, 15, 30, 50]],
];
const TIME = new Set(['time', 'runtime']);
const fmtDur = (s, d) => s < 60 ? `${s}${d.unit_s}`
  : s < 3600 ? `${s / 60}${d.unit_m}` : `${s / 3600}${d.unit_h}`;
const sub = (s, n) => s.replace('{n}', n);

const rows = [];
for (const [g, vals, mk, pts] of GROUPS) {
  vals.forEach((v, i) => {
    const nEn = TIME.has(g) ? fmtDur(v, en) : v;
    const nTr = TIME.has(g) ? fmtDur(v, TR) : v;
    rows.push({
      id: mk(v), points: pts[i], hidden: false,
      en: { name: sub(en[`${g}_name`], nEn), desc: sub(en[`${g}_desc`], nEn) },
      tr: { name: sub(TR[`${g}_name`], nTr), desc: sub(TR[`${g}_desc`], nTr) },
    });
  });
}
rows.push({
  id: 'musician', points: 30, hidden: true,
  en: { name: en.musician_name, desc: en.musician_desc },
  tr: { name: TR.musician_name, desc: TR.musician_desc },
});

// Icons are numbered in the same order: 01_ms_25.png ... 32_musician.png
const iconDir = 'store/achievement-icons';
const icons = Object.fromEntries(readdirSync(iconDir).filter(f => f.endsWith('.png'))
  .map(f => [f.replace(/^\d+_/, '').replace(/\.png$/, ''), f]));

/* ---------- checks ---------- */
const total = rows.reduce((s, r) => s + r.points, 0);
const fail = m => { console.error('HATA:', m); process.exit(1); };
if (total > 1000) fail(`puan toplami ${total} > 1000`);
for (const r of rows) {
  if (r.points % 5 || r.points < 5 || r.points > 200) fail(`${r.id} puani gecersiz: ${r.points}`);
  for (const l of ['en', 'tr']) {
    const { name, desc } = r[l];
    if (/[,\n"]/.test(name + desc)) fail(`${r.id} (${l}) virgul/tirnak iceriyor`);
    if (name.length > 100 || desc.length > 500) fail(`${r.id} (${l}) cok uzun`);
  }
  if (!icons[r.id]) fail(`${r.id} ikonu yok — once npm run store:achievements`);
}
for (const l of ['en', 'tr']) {
  const names = rows.map(r => r[l].name);
  if (new Set(names).size !== names.length) fail(`${l} adlari benzersiz degil`);
}

/* ---------- minimal zip writer (deflate, no subdirectories) ---------- */
function zip(entries) {
  const locals = [], centrals = [];
  let offset = 0;
  for (const { name, data } of entries) {
    const nameBuf = Buffer.from(name, 'utf8');
    const comp = deflateRawSync(data);
    const crc = crc32(data);
    const head = Buffer.alloc(30);
    head.writeUInt32LE(0x04034b50, 0); head.writeUInt16LE(20, 4); head.writeUInt16LE(0x0800, 6);
    head.writeUInt16LE(8, 8); head.writeUInt32LE(0, 10); head.writeUInt32LE(crc, 14);
    head.writeUInt32LE(comp.length, 18); head.writeUInt32LE(data.length, 22);
    head.writeUInt16LE(nameBuf.length, 26); head.writeUInt16LE(0, 28);
    const cen = Buffer.alloc(46);
    cen.writeUInt32LE(0x02014b50, 0); cen.writeUInt16LE(20, 4); cen.writeUInt16LE(20, 6);
    cen.writeUInt16LE(0x0800, 8); cen.writeUInt16LE(8, 10); cen.writeUInt32LE(0, 12);
    cen.writeUInt32LE(crc, 16); cen.writeUInt32LE(comp.length, 20); cen.writeUInt32LE(data.length, 24);
    cen.writeUInt16LE(nameBuf.length, 28); cen.writeUInt32LE(offset, 42);
    locals.push(head, nameBuf, comp);
    centrals.push(cen, nameBuf);
    offset += head.length + nameBuf.length + comp.length;
  }
  const cenBuf = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10); end.writeUInt32LE(cenBuf.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cenBuf, end]);
}

const LOCALE = { en: 'en-US', tr: 'tr-TR' };
const csv = lines => Buffer.from(lines.join('\r\n') + '\r\n', 'utf8');
const outDir = 'store/play-games';
mkdirSync(outDir, { recursive: true });

for (const def of ['en', 'tr']) {
  const other = def === 'en' ? 'tr' : 'en';
  const meta = rows.map((r, i) =>
    [r[def].name, r[def].desc, 'False', '', r.hidden ? 'Hidden' : 'Revealed', r.points, i + 1].join(','));
  const loc = rows.map(r => [r[def].name, r[other].name, r[other].desc, LOCALE[other]].join(','));
  const map = rows.map(r => [r[def].name, icons[r.id]].join(','));
  const entries = [
    { name: 'AchievementsMetadata.csv', data: csv(meta) },
    { name: 'AchievementsLocalizations.csv', data: csv(loc) },
    { name: 'AchievementsIconsMappings.csv', data: csv(map) },
    ...rows.map(r => ({ name: icons[r.id], data: readFileSync(`${iconDir}/${icons[r.id]}`) })),
  ];
  writeFileSync(`${outDir}/panthop-achievements-${def}.zip`, zip(entries));
  // Fallback without translations: the import rejects a locale the Play Games
  // project has not added yet (Properties -> add the language first).
  writeFileSync(`${outDir}/panthop-achievements-${def}-nolocale.zip`,
    zip(entries.filter(e => e.name !== 'AchievementsLocalizations.csv')));
}

/* Lookup table for after the import: Play Console names -> local id. Used to
   turn the "Get resources" XML into the LOCAL_TO_PLAY map. */
writeFileSync(`${outDir}/name-to-id.json`, JSON.stringify(
  Object.fromEntries(rows.map(r => [r.id, { en: r.en.name, tr: r.tr.name, points: r.points }])), null, 2) + '\n');

console.log(`${rows.length} basarim, toplam ${total} puan -> ${outDir}/panthop-achievements-{en,tr}.zip`);
