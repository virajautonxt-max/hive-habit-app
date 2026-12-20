// js/clock.js — the single source of "now".
// Supports ?now=2026-12-21T07:10 (fixed simulated time for testing) and
// ?seed=demo (loads demo data matching the mockups), and ?screen=<id> for
// screenshot testing (each screen id pins an appropriate time-of-day).

const SCREEN_NOW = {
  'setup-ideal-day': '2026-12-19T06:42',
  'setup-draft': '2026-12-19T06:43',
  'setup-guided': '2026-12-19T06:44',
  'home-wake': '2026-12-19T06:42',
  'home-leave': '2026-12-19T07:22',
  'home-work': '2026-12-19T10:05',
  'home-day': '2026-12-19T15:05',
  'home-evening-plan': '2026-12-19T20:40',
  'bedtime': '2026-12-19T22:10',
  'bad-day': '2026-12-19T09:40',
  'away-day': '2026-12-24T11:20',
  'log': '2026-12-19T13:05',
  'snack-urge': '2026-12-19T13:05',
  'hive': '2026-12-19T15:05',
  'rewards': '2026-12-19T15:05',
  'history-month': '2026-12-19T15:05',
  'history-day': '2026-12-19T15:05',
  'weekly-review': '2026-12-20T19:00',
  'day-type-sheet': '2026-12-19T15:05',
  'edit-sheet': '2026-12-19T15:05',
};

export const DEMO_NOW = '2026-12-19T06:42:00';

export function getQuery() {
  return new URLSearchParams(window.location.search);
}

export function nowForScreen(id) {
  const v = SCREEN_NOW[id] || DEMO_NOW;
  return new Date(v);
}

export function createClock() {
  const q = getQuery();
  const nowParam = q.get('now');
  const screenParam = q.get('screen');
  const seed = q.get('seed');

  let fixed = null;
  if (nowParam) {
    const d = new Date(nowParam);
    if (!Number.isNaN(d.getTime())) fixed = d;
  } else if (screenParam) {
    fixed = nowForScreen(screenParam);
  } else if (seed === 'demo') {
    fixed = new Date(DEMO_NOW);
  }

  return {
    now() {
      return fixed ? new Date(fixed.getTime()) : new Date();
    },
    isFixed() {
      return !!fixed;
    },
    seed,
    screen: screenParam,
  };
}
