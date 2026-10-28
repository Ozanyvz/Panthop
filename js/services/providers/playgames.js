/* Google Play Games provider (Android).
   Loaded only on Android by js/services/achievements.js. Binds to the native
   capacitor-game-connect-7 plugin through the Capacitor bridge. Mirrors local
   achievement unlocks to Play Games; the local system stays authoritative. */

import { registerPlugin } from '@capacitor/core';

const GameConnect = registerPlugin('CapacitorGameConnect');

/* Local achievement id -> Play Games achievement id (from the Play Console).
   Written by tools/apply-play-ids.mjs from store/play-games/games-ids.xml —
   re-run it rather than editing by hand. Local ids come from js/achievements.js:
     milestones  ms_<score>     (e.g. ms_500)
     smashes     smash_<n>      (smash_10, smash_30, ...)
     runs        runs_<n>       (runs_5, runs_25, ...)
     jumps       jumps_<n>      (jumps_50, jumps_250, ...)
   Unmapped local ids are skipped silently. */
const LOCAL_TO_PLAY = {
  'ms_25':       'CgkIlrC_0_gZEAIQAQ',
  'ms_50':       'CgkIlrC_0_gZEAIQHw',
  'ms_100':      'CgkIlrC_0_gZEAIQFw',
  'ms_200':      'CgkIlrC_0_gZEAIQFQ',
  'ms_350':      'CgkIlrC_0_gZEAIQIA',
  'ms_500':      'CgkIlrC_0_gZEAIQEg',
  'ms_750':      'CgkIlrC_0_gZEAIQAw',
  'ms_1000':     'CgkIlrC_0_gZEAIQBw',
  'smash_10':    'CgkIlrC_0_gZEAIQFg',
  'smash_30':    'CgkIlrC_0_gZEAIQBg',
  'smash_75':    'CgkIlrC_0_gZEAIQBA',
  'smash_150':   'CgkIlrC_0_gZEAIQGw',
  'smash_300':   'CgkIlrC_0_gZEAIQDQ',
  'smash_600':   'CgkIlrC_0_gZEAIQCQ',
  'runs_5':      'CgkIlrC_0_gZEAIQGg',
  'runs_25':     'CgkIlrC_0_gZEAIQHQ',
  'runs_100':    'CgkIlrC_0_gZEAIQEQ',
  'runs_500':    'CgkIlrC_0_gZEAIQGQ',
  'jumps_50':    'CgkIlrC_0_gZEAIQCg',
  'jumps_250':   'CgkIlrC_0_gZEAIQDg',
  'jumps_1000':  'CgkIlrC_0_gZEAIQCw',
  'jumps_5000':  'CgkIlrC_0_gZEAIQHA',
  'time_600':    'CgkIlrC_0_gZEAIQCA',
  'time_1800':   'CgkIlrC_0_gZEAIQEw',
  'time_3600':   'CgkIlrC_0_gZEAIQFA',
  'time_10800':  'CgkIlrC_0_gZEAIQDw',
  'time_36000':  'CgkIlrC_0_gZEAIQAg',
  'runtime_30':  'CgkIlrC_0_gZEAIQHg',
  'runtime_60':  'CgkIlrC_0_gZEAIQEA',
  'runtime_120': 'CgkIlrC_0_gZEAIQGA',
  'runtime_300': 'CgkIlrC_0_gZEAIQBQ',
  'musician':    'CgkIlrC_0_gZEAIQDA',
};

let signedIn = false;
let signInPromise = null;   // one attempt per app session
const pushed = new Set();   // local ids already mirrored this session (avoid spam)

/* The plugin's signIn shows Google's sign-in sheet when the player is not
   authenticated, so it is attempted once per session: a player who declined
   (or has no Play Games) is not prompted again at every game over. The next
   app launch tries again. */
function signIn() {
  if (!signInPromise) {
    signInPromise = GameConnect.signIn().then(() => { signedIn = true; });
  }
  return signInPromise;
}

// Mirror each unlocked local id to Play Games. Idempotent on Google's side, so
// re-earning an achievement after an in-game progress reset is a harmless
// no-op there. We also de-dupe per session; failed pushes stay un-marked so a
// later sync retries.
async function syncAchievements(localUnlockedIds = []) {
  try { await signIn(); } catch { return; }
  for (const localId of localUnlockedIds) {
    if (pushed.has(localId)) continue;
    const playId = LOCAL_TO_PLAY[localId];
    if (!playId) continue;
    try {
      await GameConnect.unlockAchievement({ achievementID: playId });
      pushed.add(localId);
    } catch { /* retry on a later sync */ }
  }
}

export default { signIn, syncAchievements };
