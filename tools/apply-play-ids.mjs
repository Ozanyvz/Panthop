/* Wires the Play Games IDs into the app after the achievements are created.
   Usage: node tools/apply-play-ids.mjs [path/to/games-ids.xml]
          (default: store/play-games/games-ids.xml)

   Input is the XML from Play Console -> Play Games Services -> Achievements ->
   "Get resources" -> Android. It holds the project id (app_id) and one
   <string name="achievement_..."> per achievement, named after its
   default-language name.

   Writes:
     js/services/providers/playgames.js      LOCAL_TO_PLAY map
     android/app/src/main/res/values/strings.xml   game_services_project_id
     android/app/src/main/AndroidManifest.xml      games APP_ID meta-data */

import { readFileSync, writeFileSync } from 'node:fs';

const xmlPath = process.argv[2] || 'store/play-games/games-ids.xml';
const xml = readFileSync(xmlPath, 'utf8');
const strings = Object.fromEntries([...xml.matchAll(/<string[^>]*name="([^"]+)"[^>]*>([^<]*)<\/string>/g)]
  .map(m => [m[1], m[2].trim()]));

const appId = strings.app_id;
if (!/^\d+$/.test(appId || '')) { console.error('HATA: XML icinde sayisal app_id yok'); process.exit(1); }

// Resource names are the default-language name, lowercased, non-alphanumerics
// collapsed to "_". Compare on a loosened key so either default language works.
const key = s => s.toLocaleLowerCase('tr').normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/ı/g, 'i').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
const byKey = {};
for (const [name, id] of Object.entries(strings)) {
  if (name.startsWith('achievement_')) byKey[key(name.slice('achievement_'.length))] = id;
}

const names = JSON.parse(readFileSync('store/play-games/name-to-id.json', 'utf8'));
const map = {}, missing = [];
for (const [localId, n] of Object.entries(names)) {
  const id = byKey[key(n.en)] ?? byKey[key(n.tr)];
  if (id) map[localId] = id; else missing.push(localId);
}
if (missing.length) { console.error('HATA: eslesmeyen basarimlar:', missing.join(', ')); process.exit(1); }

// 1) LOCAL_TO_PLAY
const pgPath = 'js/services/providers/playgames.js';
const pad = Math.max(...Object.keys(map).map(k => k.length)) + 3;
const body = Object.entries(map).map(([l, p]) => `  ${(`'${l}':`).padEnd(pad)} '${p}',`).join('\n');
let pg = readFileSync(pgPath, 'utf8');
pg = pg.replace(/const LOCAL_TO_PLAY = \{[\s\S]*?\n\};/, `const LOCAL_TO_PLAY = {\n${body}\n};`);
writeFileSync(pgPath, pg);

// 2) strings.xml
const strPath = 'android/app/src/main/res/values/strings.xml';
let sx = readFileSync(strPath, 'utf8');
const line = `<string translatable="false" name="game_services_project_id">${appId}</string>`;
sx = /name="game_services_project_id"/.test(sx)
  ? sx.replace(/<string[^>]*name="game_services_project_id"[^>]*>[^<]*<\/string>/, line)
  : sx.replace('</resources>', `    ${line}\n</resources>`);
writeFileSync(strPath, sx);

// 3) AndroidManifest meta-data
const mfPath = 'android/app/src/main/AndroidManifest.xml';
let mf = readFileSync(mfPath, 'utf8');
if (!mf.includes('com.google.android.gms.games.APP_ID')) {
  mf = mf.replace(/(<application[^>]*>)/,
    `$1\n\n        <meta-data android:name="com.google.android.gms.games.APP_ID" android:value="@string/game_services_project_id"/>`);
  writeFileSync(mfPath, mf);
}

console.log(`${Object.keys(map).length} basarim eslendi, app_id ${appId} yazildi.`);
