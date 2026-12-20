// tests/logic.test.js — dependency-free test runner for js/logic.js.
// Run with:  node tests/logic.test.js
import * as L from '../js/logic.js';

let pass = 0;
let fail = 0;
const failures = [];

function t(name, fn) {
  try {
    fn();
    pass += 1;
  } catch (e) {
    fail += 1;
    failures.push(`FAIL ${name}: ${e.message}`);
  }
}

function eq(actual, expected, msg) {
  if (actual !== expected) {
    throw new Error(`${msg || ''} expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

function ok(v, msg) {
  if (!v) throw new Error(msg || 'expected truthy value');
}

function deepEq(actual, expected, msg) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(`${msg || ''} expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

function mkState(over = {}) {
  return {
    anchors: [], workWindow: null, settings: { evening_start: '17:00' }, dayStates: [],
    habits: [], badHabits: [], logs: [], plans: [], directions: [], rewards: [], redemptions: [],
    scoringConfig: null, pendingChanges: [], featuredRewardId: null,
    ...over,
  };
}

const DEC19_0642 = new Date(2026, 11, 19, 6, 42);
const D19 = '2026-12-19';

// ---------------------------------------------------------------- date/time

t('toDateStr/parseDateStr round-trip', () => eq(L.toDateStr(L.parseDateStr('2026-12-19')), '2026-12-19'));
t('addDaysStr crosses month end', () => eq(L.addDaysStr('2026-12-31', 1), '2027-01-01'));
t('addDaysStr crosses month start', () => eq(L.addDaysStr('2027-01-01', -1), '2026-12-31'));
t('parseTime 06:45', () => eq(L.parseTime('06:45'), 405));
t('parseTime 22:30', () => eq(L.parseTime('22:30'), 1350));
t('parseTime invalid -> 0', () => eq(L.parseTime('nope'), 0));
t('parseTime null -> 0', () => eq(L.parseTime(null), 0));
t('formatTime 405', () => eq(L.formatTime(405), '06:45'));
t('formatTime 0', () => eq(L.formatTime(0), '00:00'));
t('formatTime wraps 1440', () => eq(L.formatTime(1440), '00:00'));
t('addMinutes', () => eq(L.toDateStr(L.addMinutes(new Date(2026, 11, 19, 23, 50), 20)), '2026-12-20'));
t('minutesSinceMidnight', () => eq(L.minutesSinceMidnight(new Date(2026, 11, 19, 7, 5)), 425));
t('hiveDateStr rolls over at 04:00 (edge §6.9)', () => eq(L.hiveDateStr(new Date(2026, 11, 19, 3, 59)), '2026-12-18'));
t('hiveDateStr keeps day at 04:00', () => eq(L.hiveDateStr(new Date(2026, 11, 19, 4, 0)), '2026-12-19'));
t('weekdayIndex Saturday', () => eq(L.weekdayIndex('2026-12-19'), 6));
t('weekdayIndex Monday', () => eq(L.weekdayIndex('2026-12-21'), 1));
t('weekStartStr Sunday -> previous Monday', () => eq(L.weekStartStr('2026-12-20'), '2026-12-14'));
t('weekStartStr Monday stays', () => eq(L.weekStartStr('2026-12-21'), '2026-12-21'));
t('monthKey', () => eq(L.monthKey('2026-12-19'), '2026-12'));
t('anchorDateTime >= 04:00 stays on day', () => eq(L.toDateStr(L.anchorDateTime('2026-12-19', 22 * 60 + 30)), '2026-12-19'));
t('anchorDateTime < 04:00 moves to next day', () => eq(L.toDateStr(L.anchorDateTime('2026-12-19', 60)), '2026-12-20'));

// ---------------------------------------------------------------- day types

t('dayTypeFor defaults to normal', () => eq(L.dayTypeFor(mkState(), D19), 'normal'));
t('dayTypeFor reads dayStates', () => eq(L.dayTypeFor(mkState({ dayStates: [{ date: D19, type: 'away' }] }), D19), 'away'));
t('dayTypeEffects normal', () => { const e = L.dayTypeEffects('normal'); ok(e.penalties && e.multiplier === 1 && e.counts); });
t('dayTypeEffects rough', () => { const e = L.dayTypeEffects('rough'); ok(!e.penalties && e.multiplier === 2); });
t('dayTypeEffects away', () => { const e = L.dayTypeEffects('away'); ok(!e.penalties && !e.counts && e.homeRhythm); });
t('dayTypeEffects day_off', () => { const e = L.dayTypeEffects('day_off'); ok(!e.wakeAlarm && e.penalties && e.homeRhythm); });

// ---------------------------------------------------------------- rhythm

t('workWindowOn matches weekday', () => ok(L.workWindowOn({ start: '09:00', end: '17:00', weekdays: [1, 2, 3, 4, 5] }, 1)));
t('workWindowOn null when weekday excluded', () => eq(L.workWindowOn({ start: '09:00', end: '17:00', weekdays: [1, 2, 3, 4, 5] }, 0), null));
t('isOutDay true with leave anchor', () => ok(L.isOutDay(mkState({ anchors: [{ kind: 'leave', time: '07:45', weekdays: [1] }] }), '2026-12-21', 1)));
t('isOutDay false on away', () => eq(L.isOutDay(mkState({ anchors: [{ kind: 'leave', time: '07:45', weekdays: [1] }], dayStates: [{ date: '2026-12-21', type: 'away' }] }), '2026-12-21', 1), false));
t('isOutDay false with no anchors', () => eq(L.isOutDay(mkState(), '2026-12-21', 1), false));

// ---------------------------------------------------------------- modes (§6.1)

t('home-day morning before 11:00', () => eq(L.getMode(mkState(), new Date(2026, 11, 19, 7, 0)), 'morning'));
t('home-day afternoon -> day', () => eq(L.getMode(mkState(), new Date(2026, 11, 19, 12, 0)), 'day'));
t('home-day morning extends to wake+2h', () => eq(L.getMode(mkState(), new Date(2026, 11, 19, 9, 30), { wakeAccepted: new Date(2026, 11, 19, 8, 0) }), 'morning'));
t('home-day past wake+2h -> day', () => eq(L.getMode(mkState(), new Date(2026, 11, 19, 10, 30), { wakeAccepted: new Date(2026, 11, 19, 8, 0) }), 'day'));
t('out-day before-leaving window', () => eq(L.getMode(mkState({ anchors: [{ kind: 'leave', time: '07:45', weekdays: [1] }] }), new Date(2026, 11, 21, 7, 0)), 'before-leaving'));
t('out-day after leave+30 -> not before-leaving', () => eq(L.getMode(mkState({ anchors: [{ kind: 'leave', time: '07:45', weekdays: [1] }] }), new Date(2026, 11, 21, 8, 20)), 'day'));
t('work mode after out the door', () => eq(L.getMode(mkState({ anchors: [{ kind: 'leave', time: '07:45', weekdays: [1] }], workWindow: { start: '09:00', end: '17:00', weekdays: [1] } }), new Date(2026, 11, 21, 8, 0), { leftHome: new Date(2026, 11, 21, 7, 45) }), 'work'));
t('work mode starts at start+60 if neither', () => eq(L.getMode(mkState({ anchors: [{ kind: 'leave', time: '07:45', weekdays: [1] }], workWindow: { start: '09:00', end: '17:00', weekdays: [1] } }), new Date(2026, 11, 21, 10, 0)), 'work'));
t('evening after work end', () => eq(L.getMode(mkState({ workWindow: { start: '09:00', end: '17:00', weekdays: [1] } }), new Date(2026, 11, 21, 18, 0)), 'evening'));
t('evening after evening_start (home-day)', () => eq(L.getMode(mkState(), new Date(2026, 11, 19, 18, 0)), 'evening'));
t('bedtime after bed-30', () => eq(L.getMode(mkState({ anchors: [{ kind: 'bed', time: '22:30', weekdays: [0, 1, 2, 3, 4, 5, 6] }] }), new Date(2026, 11, 19, 22, 10)), 'bedtime'));
t('no bed anchor -> evening until 04:00 (edge §6.9)', () => eq(L.getMode(mkState(), new Date(2026, 11, 19, 23, 0)), 'evening'));
t('heading out override wins', () => { const now = new Date(2026, 11, 19, 12, 0); eq(L.getMode(mkState(), now, { headingOutUntil: new Date(now.getTime() + 60000) }), 'before-leaving'); });
t('away uses home rhythm', () => eq(L.getMode(mkState({ dayStates: [{ date: D19, type: 'away' }] }), new Date(2026, 11, 19, 10, 0)), 'morning'));
t('day_off uses home rhythm', () => eq(L.getMode(mkState({ dayStates: [{ date: D19, type: 'day_off' }], anchors: [{ kind: 'leave', time: '07:45', weekdays: [6] }] }), new Date(2026, 11, 19, 10, 0)), 'morning'));
t('dayContextFromLogs finds wake', () => { const c = L.dayContextFromLogs([{ date: D19, time: '06:45', type: 'wake_time' }], D19); ok(c.wakeAccepted && c.wakeAccepted.getHours() === 6 && c.wakeAccepted.getMinutes() === 45); });

// ---------------------------------------------------------------- honey (§6.2)

t('habitHoney flat', () => eq(L.habitHoney({ honey_flat: 1, default_amount: 1 }, 1), 1));
t('habitHoney per unit floors', () => eq(L.habitHoney({ honey_per_unit: 0.1, default_amount: 20 }, 15), 1));
t('habitHoney per unit 20 min', () => eq(L.habitHoney({ honey_per_unit: 0.1, default_amount: 20 }, 20), 2));
t('habitHoney daily cap remaining', () => eq(L.habitHoney({ honey_flat: 1, daily_cap: 3 }, 1, 3), 0));
t('badHabitPenalty default', () => eq(L.badHabitPenalty({}), 1));
t('badHabitPenalty custom', () => eq(L.badHabitPenalty({ penalty_honey: 3 }), 3));
t('applyDayType normal keeps penalty', () => eq(L.applyDayType(-1, 'normal', L.DEFAULT_SCORING), -1));
t('applyDayType rough zeroes penalty', () => eq(L.applyDayType(-1, 'rough', L.DEFAULT_SCORING), 0));
t('applyDayType rough doubles positive', () => eq(L.applyDayType(2, 'rough', L.DEFAULT_SCORING), 4));
t('applyDayType away zeroes penalty', () => eq(L.applyDayType(-1, 'away', L.DEFAULT_SCORING), 0));
t('applyDayType day_off keeps penalty', () => eq(L.applyDayType(-1, 'day_off', L.DEFAULT_SCORING), -1));
t('wakeOnTime within +30', () => ok(L.wakeOnTime(new Date(2026, 11, 19, 6, 45), '06:45', DEC19_0642)));
t('wakeOnTime after +30', () => eq(L.wakeOnTime(new Date(2026, 11, 19, 7, 30), '06:45', DEC19_0642), false));
t('leaveOnTime at anchor', () => ok(L.leaveOnTime(new Date(2026, 11, 21, 7, 45), '07:45', new Date(2026, 11, 21, 7, 0))));
t('arrivalOnTime within +15', () => ok(L.arrivalOnTime(new Date(2026, 11, 21, 9, 10), { start: '09:00' }, new Date(2026, 11, 21, 9, 0))));

// ---------------------------------------------------------------- totals (§6.2 / acceptance 17)

const LOGS = [
  { date: D19, honey_delta: 2, direction_id: 'a' },
  { date: D19, honey_delta: -1, direction_id: 'a' },
  { date: '2026-12-18', honey_delta: 5, direction_id: 'a' },
  { date: '2026-11-30', honey_delta: 7, direction_id: 'a' },
];
t('totalHoney sums honey_delta', () => eq(L.totalHoney(LOGS), 13));
t('honeyOnDay sums only that day', () => eq(L.honeyOnDay(LOGS, D19), 1));
t('honeySoFar excludes future times', () => eq(L.honeySoFar([{ date: D19, time: '09:00', honey_delta: 2 }, { date: D19, time: '06:30', honey_delta: 1 }], D19, DEC19_0642), 1));
t('honeySoFar includes untimed logs', () => eq(L.honeySoFar([{ date: D19, time: null, honey_delta: 3 }], D19, DEC19_0642), 3));
t('logsSoFar filters future logs', () => eq(L.logsSoFar([{ date: D19, time: '09:00' }, { date: D19, time: '06:30' }, { date: D19, time: null }], D19, DEC19_0642).length, 2));
t('honeyInRange inclusive', () => eq(L.honeyInRange(LOGS, '2026-12-18', D19), 6));
t('honeyForWeek Monday..Sunday', () => eq(L.honeyForWeek(LOGS, '2026-12-14'), 6));
t('honeyForMonth prefix', () => eq(L.honeyForMonth(LOGS, '2026-12'), 6));
t('savedHoney earned - spent', () => eq(L.savedHoney(LOGS, [{ honey_spent: 4 }]), 9));
t('savedHoney never below 0', () => eq(L.savedHoney([{ honey_delta: 1 }], [{ honey_spent: 50 }]), 0));
t('weeklyAverage min 1 and /4', () => eq(L.weeklyAverage([{ date: '2026-12-01', honey_delta: 10 }, { date: '2026-12-02', honey_delta: 10 }, { date: '2026-12-03', honey_delta: 10 }, { date: '2026-12-04', honey_delta: 10 }], new Date(2026, 11, 19, 12, 0)), 10));
t('weeklyAverage floors at 1', () => eq(L.weeklyAverage([], new Date(2026, 11, 19, 12, 0)), 1));

// ---------------------------------------------------------------- monthly save (§6.3)

t('pendingChangesFor filters by effective_from', () => eq(L.pendingChangesFor(mkState({ pendingChanges: [{ field: 'wake_on_time_bonus', new_value: 5, effective_from: '2026-12-20T04:00' }, { field: 'leave_on_time_bonus', new_value: 9, effective_from: '2026-12-19T04:00' }] }), DEC19_0642).length, 1));
t('effectiveScoring applies due pending', () => eq(L.effectiveScoring(mkState({ scoringConfig: { ...L.DEFAULT_SCORING }, pendingChanges: [{ field: 'wake_on_time_bonus', new_value: 5, effective_from: '2026-12-19T04:00' }] }), DEC19_0642).wake_on_time_bonus, 5));
t('effectiveScoring ignores future pending', () => eq(L.effectiveScoring(mkState({ scoringConfig: { ...L.DEFAULT_SCORING }, pendingChanges: [{ field: 'wake_on_time_bonus', new_value: 5, effective_from: '2026-12-20T04:00' }] }), DEC19_0642).wake_on_time_bonus, 2));

// ---------------------------------------------------------------- edit window (§6.4)

t('isDayEditable today', () => ok(L.isDayEditable(D19, DEC19_0642)));
t('isDayEditable yesterday', () => ok(L.isDayEditable('2026-12-18', DEC19_0642)));
t('isDayEditable two days ago false', () => eq(L.isDayEditable('2026-12-17', DEC19_0642), false));
t('isDayEditable rollover at 03:00 (edge §6.9)', () => { const now = new Date(2026, 11, 20, 3, 0); ok(L.isDayEditable('2026-12-18', now)); eq(L.isDayEditable('2026-12-20', now), false); });

// ---------------------------------------------------------------- plan drafting (§6.5)

t('draftPlanByRules caps at 4', () => {
  const habits = [1, 2, 3, 4, 5, 6].map((i) => ({ id: `h${i}`, name: `H${i}`, preferred_time: null, active: true }));
  const items = L.draftPlanByRules({ date: '2026-12-21', dayType: 'normal', habits, anchors: [], logs: [] });
  eq(items.length, 4);
});
t('draftPlanByRules includes bed anchor', () => {
  const items = L.draftPlanByRules({ date: '2026-12-21', dayType: 'normal', habits: [{ id: 'walk', name: 'Walk', preferred_time: '07:15', weekdays: [1], active: true }], anchors: [{ id: 'bed', kind: 'bed', time: '22:30', weekdays: [1], label: 'Bed' }], logs: [] });
  ok(items.some((i) => i.kind === 'anchor' && i.ref_id === 'bed'));
});
t('draftPlanByRules respects weekday filter', () => {
  const items = L.draftPlanByRules({ date: '2026-12-21', dayType: 'normal', habits: [{ id: 'sun', name: 'Sunday', preferred_time: '08:00', weekdays: [0], active: true }, { id: 'mon', name: 'Monday', preferred_time: '08:00', weekdays: [1], active: true }], anchors: [], logs: [] });
  eq(items.some((i) => i.ref_id === 'sun'), false);
});
t('autoAcceptPlan accepts mapped, marks optional', () => {
  const out = L.autoAcceptPlan([{ ref_id: 'h1', kind: 'habit' }, { ref_id: null, kind: 'suggestion' }]);
  ok(out[0].accepted && out[0].auto_accepted && !out[0].optional);
  ok(!out[1].accepted && out[1].optional);
});
t('planForDate sorts by time', () => eq(L.planForDate([{ date: D19, time: '20:00' }, { date: D19, time: '07:15' }], D19)[0].time, '07:15'));

// ---------------------------------------------------------------- rough day (§6.6)

t('slowStartRoughDay over 2h', () => ok(L.slowStartRoughDay(DEC19_0642, '09:00', 6 * 60 + 45)));
t('slowStartRoughDay under 2h false', () => eq(L.slowStartRoughDay(DEC19_0642, '07:30', 6 * 60 + 45), false));

// ---------------------------------------------------------------- urge pause (§6.7)

t('urgeCountToday', () => eq(L.urgeCountToday([{ date: D19, type: 'bad_habit', ref_id: 'b' }, { date: D19, type: 'bad_habit', ref_id: 'b' }], D19, 'b'), 2));
t('wouldExceedLimit', () => ok(L.wouldExceedLimit([{ date: D19, type: 'bad_habit', ref_id: 'b' }], D19, { id: 'b', daily_limit: 1 })));
t('urgePenalty normal', () => eq(L.urgePenalty({ penalty_honey: 2 }, 'normal', L.DEFAULT_SCORING), 2));
t('urgePenalty rough -> 0', () => eq(L.urgePenalty({ penalty_honey: 2 }, 'rough', L.DEFAULT_SCORING), 0));
t('urgePhase idle/counting/done', () => {
  const now = new Date(2026, 11, 19, 10, 0);
  eq(L.urgePhase(null, now, 10), 'idle');
  eq(L.urgePhase(now.getTime() - 1000, now, 10), 'counting');
  eq(L.urgePhase(now.getTime() - 11 * 60000, now, 10), 'done');
});

// ---------------------------------------------------------------- weekly review (§6.8)

t('rulesWeeklySummary shapes output', () => {
  const r = L.rulesWeeklySummary({
    logs: [{ date: D19, type: 'habit', ref_id: 'walk' }, { date: D19, type: 'wake_time', time: '06:45' }],
    habits: [{ id: 'walk', name: 'Walk' }], anchors: [], days: [D19],
  });
  ok(Array.isArray(r.held) && r.held.length <= 3);
  ok(Array.isArray(r.hard) && r.hard.length <= 3);
  ok(Array.isArray(r.patterns) && r.patterns.length <= 2);
  deepEq(r.suggestions, []);
});

// ---------------------------------------------------------------- comb fill (§5.11)

t('combFill empty', () => deepEq(L.combFill(0), { cells: 0, dots: 0 }));
t('combFill full', () => deepEq(L.combFill(1), { cells: 7, dots: 5 }));
t('combFill 0.8', () => deepEq(L.combFill(0.8), { cells: 6, dots: 4 }));
t('combFill clamps negative', () => deepEq(L.combFill(-1), { cells: 0, dots: 0 }));
t('directionWeeklyHoney only positive in week', () => eq(L.directionWeeklyHoney([{ direction_id: 'a', date: '2026-12-14', honey_delta: 5 }, { direction_id: 'a', date: '2026-12-14', honey_delta: -2 }, { direction_id: 'b', date: '2026-12-14', honey_delta: 9 }], 'a', '2026-12-14'), 5));
t('directionProgress', () => eq(L.directionProgress(6, 15), 0.4));
t('todayDirection ties -> lower order wins', () => eq(L.todayDirection([{ date: D19, direction_id: 'a', honey_delta: 2 }, { date: D19, direction_id: 'b', honey_delta: 2 }], [{ id: 'a', order: 1, name: 'Health' }, { id: 'b', order: 2, name: 'Mind' }], D19).direction.name, 'Health'));
t('todayDirection zero -> null', () => eq(L.todayDirection([], [{ id: 'a', order: 1 }], D19).direction, null));

// ---------------------------------------------------------------- Nektar (§5.12)

t('weeksToGo ready now', () => eq(L.weeksToGo(300, 100, 17), 0));
t('weeksToGo rounds up', () => eq(L.weeksToGo(100, 300, 17), 12));
t('featuredReward prefers goal', () => eq(L.featuredReward(mkState({ rewards: [{ id: 'r1', honey_price: 500, is_goal: true, active: true }, { id: 'r2', honey_price: 30, is_goal: false, active: true }] }), DEC19_0642).id, 'r1'));
t('featuredReward cheapest affordable', () => eq(L.featuredReward(mkState({ rewards: [{ id: 'r1', honey_price: 300, active: true }, { id: 'r2', honey_price: 30, active: true }], logs: [{ date: D19, honey_delta: 100 }] }), DEC19_0642).id, 'r2'));

// ---------------------------------------------------------------- local matcher (§8.6)

const HABITS = [{ id: 'walk', name: 'Walk', aliases: ['walking', 'stroll'], unit: 'minutes', default_amount: 20 }, { id: 'water', name: 'Water', aliases: ['drink'], unit: 'glasses', default_amount: 1 }];
const BADS = [{ id: 'snack', name: 'Snack', aliases: [], daily_limit: 1 }];
t('matchLog matches habit name', () => eq(L.matchLog('walked 30 min', HABITS, BADS).ref_id, 'walk'));
t('matchLog matches alias (longest wins)', () => eq(L.matchLog('a stroll', HABITS, BADS).ref_id, 'walk'));
t('matchLog extracts amount', () => eq(L.matchLog('2 waters', HABITS, BADS).amount, 2));
t('matchLog detects minutes', () => ok(L.matchLog('walked 30 min', HABITS, BADS).isMinutes));
t('matchLog detects yesterday', () => ok(L.matchLog('walked yesterday', HABITS, BADS).yesterday));
t('matchLog unmatched -> note', () => { const m = L.matchLog('called the bank', HABITS, BADS); eq(m.type, 'note'); eq(m.ref_id, null); });
t('extractAmount number + unit', () => { const a = L.extractAmount('walk 20 min'); eq(a.value, 20); ok(a.isMinutes); });
t('extractAmount no number', () => eq(L.extractAmount('walk'), null));
t('suggestIcon keyword', () => eq(L.suggestIcon('walk').value, '🚶'));
t('suggestIcon fallback letter', () => { const s = L.suggestIcon('zzzznope'); ok(!s.value && s.fallback_letter === 'Z'); });
t('clampAmount clamps 0-999', () => { eq(L.clampAmount(-5), 0); eq(L.clampAmount(5000), 999); eq(L.clampAmount(7), 7); });
t('isValidTime', () => { ok(L.isValidTime('07:45')); eq(L.isValidTime('25:99'), false); });
t('validateEntries drops unknown ids, clamps, drops bad time', () => {
  const out = L.validateEntries([{ type: 'habit', ref_id: 'nope', amount: 5000, time: '25:99' }], [{ id: 'walk' }], []);
  eq(out[0].type, 'note');
  eq(out[0].ref_id, null);
  eq(out[0].amount, 999);
  ok(!('time' in out[0]));
});

// ---------------------------------------------------------------- §8.6 setup parser

t('parseSetupText wake around 9', () => eq(L.parseSetupText('wake around 9').wake, '09:00'));
t('parseSetupText bed by 10:30 -> 22:30', () => eq(L.parseSetupText('bed by 10:30').bed, '22:30'));
t('parseSetupText day off tomorrow', () => ok(L.parseSetupText('tomorrow is a day off').dayOffTomorrow));
t('parseSetupText leave + work hours', () => {
  const p = L.parseSetupText('leave the house at 7:45 and work from 9 to 5');
  eq(p.leave, '07:45');
  eq(p.workStart, '09:00');
  eq(p.workEnd, '17:00');
});
t('parseSetupText combined fills wake/bed/day-off', () => {
  const p = L.parseSetupText('wake around 9, bed by 10:30, tomorrow is a day off');
  eq(p.wake, '09:00');
  eq(p.bed, '22:30');
  ok(p.dayOffTomorrow);
});
t('parseClockMention honours am/pm', () => {
  eq(L.parseClockMention('7am', false), 7 * 60);
  eq(L.parseClockMention('11pm', false), 23 * 60);
  eq(L.parseClockMention('11pm', true), 23 * 60);
});
t('draftSetupLocal uses parsed times, not demo defaults', () => {
  const d = L.draftSetupLocal('wake around 9 and bed by 10:30, tomorrow is a day off');
  const wake = d.anchors.find((a) => a.kind === 'wake');
  const bed = d.anchors.find((a) => a.kind === 'bed');
  eq(wake.time, '09:00');
  eq(bed.time, '22:30');
  ok(d.dayOffTomorrow);
});
t('draftSetupLocal does not fabricate anchors', () => {
  const d = L.draftSetupLocal('just a note about my day');
  eq(d.anchors.length, 0);
  eq(d.workWindow, null);
});
t('draftSetupLocal picks habits from the words', () => {
  const d = L.draftSetupLocal('walk in the morning and drink water');
  ok(d.habits.some((h) => h.name === 'Walk'));
  ok(d.habits.some((h) => h.name === 'Water'));
});

t('parseSetupText wake at 7 am', () => eq(L.parseSetupText('wake at 7 am').wake, '07:00'));
t('parseSetupText bed by 10:30pm stays 22:30', () => eq(L.parseSetupText('bed by 10:30pm').bed, '22:30'));
t('parseClockMention evening default lifts to pm', () => {
  eq(L.parseClockMention('9', true), 21 * 60);
  eq(L.parseClockMention('9', false), 9 * 60);
});
t('parseSetupText no time words -> all null', () => {
  const p = L.parseSetupText('just a quiet day at home');
  eq(p.wake, null); eq(p.bed, null); eq(p.leave, null);
  eq(p.workStart, null); eq(p.workEnd, null); eq(p.dayOffTomorrow, false);
});
t('suggestIcon plural stem', () => eq(L.suggestIcon('walks').value, '🚶'));
t('suggestIcon running', () => eq(L.suggestIcon('running').value, '🏃'));
t('suggestIcon Hinglish chai', () => eq(L.suggestIcon('chai').value, '🍵'));
t('suggestIcon Hinglish paani', () => eq(L.suggestIcon('paani').value, '💧'));
t('suggestIcon no match falls back to letter', () => {
  const s = L.suggestIcon('qqqzzz');
  ok(!s.value && s.fallback_letter === 'Q');
});

// ---------------------------------------------------------------- blocked time (F1)

t('blocksForDate filters by date', () => eq(L.blocksForDate(mkState({ blocks: [{ date: D19 }, { date: '2026-12-20' }] }), D19).length, 1));
t('wholeDayBlock finds all-day block', () => ok(L.wholeDayBlock(mkState({ blocks: [{ date: D19, from: null, to: null }] }), D19)));
t('wholeDayBlock ignores time-range block', () => eq(L.wholeDayBlock(mkState({ blocks: [{ date: D19, from: '09:00', to: '12:00' }] }), D19), null));
t('blockedWindowFor whole day covers any minute', () => ok(L.blockedWindowFor(mkState({ blocks: [{ date: D19, from: null, to: null }] }), D19, 600)));
t('blockedWindowFor range covers inside only', () => {
  ok(L.blockedWindowFor(mkState({ blocks: [{ date: D19, from: '09:00', to: '12:00' }] }), D19, 600));
  eq(L.blockedWindowFor(mkState({ blocks: [{ date: D19, from: '09:00', to: '12:00' }] }), D19, 720), null);
});
t('applyBlocksToItems suppresses items inside range', () => {
  const items = [{ time: '07:00' }, { time: '10:00' }, { time: null }];
  eq(L.applyBlocksToItems(items, mkState({ blocks: [{ date: D19, from: '09:00', to: '12:00' }] }), D19).length, 2);
});
t('applyBlocksToItems whole day suppresses everything', () => {
  eq(L.applyBlocksToItems([{ time: '10:00' }, { time: null }], mkState({ blocks: [{ date: D19, from: null, to: null }] }), D19).length, 0);
});

// ---------------------------------------------------------------- matcher fixes (word boundaries, negation, per-clause entries)

const RUN_READ_HABITS = [{ id: 'run', name: 'Run', aliases: [], unit: 'minutes', default_amount: 20 }, { id: 'read', name: 'Read', aliases: [], unit: null, default_amount: 1 }];
const SMOKE_BADS = [{ id: 'smoke', name: 'Smoke', aliases: [], daily_limit: 1 }];

t('hasWord respects word boundaries (no substring)', () => {
  eq(L.hasWord('brunch', 'run'), false);
  eq(L.hasWord('I got ready', 'read'), false);
  eq(L.hasWord('already', 'read'), false);
  eq(L.hasWord('walked', 'walk'), true);
});
t('matchLog ignores negation: did not walk', () => {
  const m = L.matchLog("I didn't walk today", HABITS, BADS);
  eq(m.matched, false);
  eq(m.negated, true);
  eq(m.type, 'note');
});
t('matchLog ignores negation: did not smoke', () => {
  const m = L.matchLog('I did not smoke', HABITS, SMOKE_BADS);
  eq(m.matched, false);
});
t('matchLog does not match Run inside brunch', () => eq(L.matchLog('brunch', RUN_READ_HABITS, BADS).matched, false));
t('matchLog does not match Read inside ready', () => eq(L.matchLog('I got ready', RUN_READ_HABITS, BADS).matched, false));
t('matchLog count unit beats minutes', () => { const m = L.matchLog('walk 2 times', HABITS, BADS); eq(m.amount, 2); eq(m.isMinutes, false); });
t('extractAmount detects count units', () => { const a = L.extractAmount('2 glasses of water'); ok(a.isCount && !a.isMinutes); });
t('splitClauses splits on commas/and/then', () => deepEq(L.splitClauses('walk 20 min and 2 waters, then tea'), ['walk 20 min', '2 waters', 'tea']));
t('matchLogEntries returns one entry per action', () => {
  const entries = L.matchLogEntries('walked 20 min and had 2 glasses of water', HABITS, BADS);
  eq(entries.length, 2);
  eq(entries[0].ref_id, 'walk');
  eq(entries[0].amount, 20);
  eq(entries[1].ref_id, 'water');
  eq(entries[1].amount, 2);
});
t('urgeCountToday sums amounts', () => eq(L.urgeCountToday([{ date: D19, type: 'bad_habit', ref_id: 'b', amount: 3 }], D19, 'b'), 3));
t('validateEntries keeps a missing amount as undefined', () => ok(L.validateEntries([{ type: 'habit', ref_id: null, new_item_name: 'Pushups' }], [{ id: 'walk' }], [])[0].amount === undefined));

// ---------------------------------------------------------------- setup parser fixes

t('parseClockMention eveningDefault maps 12 to midnight', () => eq(L.parseClockMention('12', true), 0));
t('parseClockMention eveningDefault keeps 1 as 01:00', () => eq(L.parseClockMention('1', true), 60));
t('parseClockMention eveningDefault keeps 0:30', () => eq(L.parseClockMention('0:30', true), 30));
t('parseSetupText ignores make-the-bed and leave work', () => {
  const p = L.parseSetupText('I wake up, make the bed at 8, leave at 8:30');
  eq(p.wake, null);
  eq(p.bed, null);
  eq(p.leave, '08:30');
});
t('parseSetupText leave work at 6 is not the leave anchor', () => eq(L.parseSetupText('leave work at 6').leave, null));
t('parseSetupText sleep at 11 -> 23:00', () => eq(L.parseSetupText('sleep at 11').bed, '23:00'));
t('parseSetupText office 10 to 6 -> work hours', () => {
  const p = L.parseSetupText('office 10 to 6');
  eq(p.workStart, '10:00');
  eq(p.workEnd, '18:00');
});
t('parseSetupText bed at 12 -> 00:00', () => eq(L.parseSetupText('bed at 12').bed, '00:00'));

t('dayOffTomorrow tomorrow day off', () => ok(L.dayOffTomorrow('tomorrow is a day off')));
t('dayOffTomorrow rejects negation', () => eq(L.dayOffTomorrow('no day off tomorrow'), false));
t('dayOffTomorrow ignores past day off', () => eq(L.dayOffTomorrow('I had a day off yesterday'), false));
t('dayOffTomorrow ignores next month', () => eq(L.dayOffTomorrow('holiday next month'), false));
t('dayOffTomorrow ignores working on holidays', () => eq(L.dayOffTomorrow('I work on holidays'), false));
t('dayOffTomorrow off tomorrow', () => ok(L.dayOffTomorrow("I'm off tomorrow")));
t('dayOffTomorrow kal chhutti', () => ok(L.dayOffTomorrow('kal chhutti hai')));
t('dayOffDates resolves tomorrow', () => deepEq(L.dayOffDates('tomorrow is a day off', '2026-12-19'), ['2026-12-20']));

t('draftSetupLocal keeps stated duration and slot', () => {
  const d = L.draftSetupLocal('I walk for 30 minutes in the evening');
  const walk = d.habits.find((h) => h.name === 'Walk');
  ok(walk);
  eq(walk.default_amount, 30);
  eq(walk.slot, 'evening');
});
t('draftSetupLocal quiet time at night -> evening slot', () => {
  const d = L.draftSetupLocal('quiet time at night');
  const q = d.habits.find((h) => h.name === 'Quiet time');
  ok(q && q.slot === 'evening');
});
t('draftSetupLocal run 5k maps to Run not Walk', () => {
  const d = L.draftSetupLocal('I run 5k');
  ok(d.habits.some((h) => h.name === 'Run'));
  eq(d.habits.some((h) => h.name === 'Walk'), false);
});
t('draftSetupLocal preserves amount and time', () => {
  const d = L.draftSetupLocal('walk 45 min at 7');
  const walk = d.habits.find((h) => h.name === 'Walk');
  ok(walk);
  eq(walk.default_amount, 45);
  eq(walk.preferred_time, '07:00');
});
t('draftSetupLocal drafts ease-off items', () => {
  const d = L.draftSetupLocal('cut down on sugar');
  ok(d.badHabits.some((h) => h.name === 'Sugar'));
});
t('draftSetupLocal drafts treats', () => {
  const d = L.draftSetupLocal('treat is chai and a movie');
  ok(d.rewards.some((r) => r.name === 'Chai'));
  ok(d.rewards.some((r) => r.name === 'Movie'));
});
t('draftSetupLocal drafts going-out items', () => {
  const d = L.draftSetupLocal('I take keys, tiffin, laptop');
  ok(d.goingOut.some((g) => g.name === 'Keys'));
  ok(d.goingOut.some((g) => g.name === 'Tiffin'));
  ok(d.goingOut.some((g) => g.name === 'Laptop'));
});
t('draftSetupLocal drafts to-dos', () => {
  const d = L.draftSetupLocal('book a haircut');
  ok(d.todos.some((t) => t.title.toLowerCase().includes('haircut')));
});
t('suggestIcon Devanagari paani', () => eq(L.suggestIcon('पानी').value, '💧'));

// ---------------------------------------------------------------- iteration fixes

t('honeySoFar uses hive-day order (00:00–03:59 still counts)', () => {
  const now = new Date(2026, 11, 20, 1, 0); // 01:00, hive day is still 19 Dec
  eq(L.hiveDateStr(now), '2026-12-19');
  eq(L.honeySoFar([
    { date: '2026-12-19', time: '06:42', honey_delta: 2 },
    { date: '2026-12-19', time: '23:00', honey_delta: 1 },
    { date: '2026-12-19', time: '00:30', honey_delta: 3 },
    { date: '2026-12-19', time: '02:30', honey_delta: 5 },
  ], '2026-12-19', now), 6);
});
t('logsSoFar keeps late-night and morning logs at 01:00', () => {
  const now = new Date(2026, 11, 20, 1, 0);
  eq(L.logsSoFar([
    { date: '2026-12-19', time: '06:42' }, { date: '2026-12-19', time: '00:30' }, { date: '2026-12-19', time: '02:30' },
  ], '2026-12-19', now).length, 2);
});
t('parseSetupText work 9 to 5 -> 09:00-17:00', () => {
  const p = L.parseSetupText('I work 9 to 5');
  eq(p.workStart, '09:00');
  eq(p.workEnd, '17:00');
});
t('parseSetupText work 8 to 4 -> 08:00-16:00', () => {
  const p = L.parseSetupText('work 8 to 4');
  eq(p.workEnd, '16:00');
});
t('parseSetupText work 9am to 5pm -> 17:00', () => {
  const p = L.parseSetupText('work 9am to 5pm');
  eq(p.workEnd, '17:00');
});
t('draftPlanByRules bed time is not NaN', () => {
  const items = L.draftPlanByRules({ date: '2026-12-21', dayType: 'normal', habits: [], anchors: [{ id: 'bed', kind: 'bed', time: '22:30', weekdays: [1] }], logs: [] });
  eq(items[0].time, '22:30');
});
t('draftPlanByRules away -> empty', () => {
  eq(L.draftPlanByRules({ date: '2026-12-21', dayType: 'away', habits: [{ id: 'h', name: 'H', preferred_time: '08:00', active: true }], anchors: [], logs: [] }).length, 0);
});
t('splitClauses splits hint-chip joins and newlines', () => {
  deepEq(L.splitClauses('walk in the morning · medicine on time\nprayer or quiet time'), ['walk in the morning', 'medicine on time', 'prayer or quiet time']);
});
t('matchLog post-positional Hinglish negation', () => {
  eq(L.matchLog('walk nahi kiya', HABITS, BADS).matched, false);
  eq(L.matchLog('dawa nahi li', [{ id: 'medicine', name: 'Medicine', aliases: ['dawa'], unit: null, default_amount: 1 }], []).matched, false);
});
t('matchLog stemmed negation (skipped/missed/avoided)', () => {
  eq(L.matchLog('I skipped my walk', HABITS, BADS).matched, false);
  eq(L.matchLog('missed my medicine', [{ id: 'medicine', name: 'Medicine', aliases: [], unit: null, default_amount: 1 }], []).matched, false);
});
t('matchLog negation does not leak across but', () => {
  const m = L.matchLog("didn't walk but drank water", HABITS, BADS);
  ok(m.matched);
  eq(m.ref_id, 'water');
});
t('localParse returns unmatched clauses too', () => {
  const r = L.localParse('walked 20 min and took my vitamins', HABITS, BADS);
  eq(r.entries.length, 1);
  eq(r.entries[0].ref_id, 'walk');
  eq(r.unmatched.length, 1);
  ok(r.unmatched[0].includes('vitamins'));
});
t('extractAmount handles hours and non-minute units', () => {
  const h = L.extractAmount('walked 1 hour');
  eq(h.value, 60);
  ok(h.isMinutes);
  const km = L.extractAmount('walked 2 km');
  eq(km.value, 2);
  eq(km.isMinutes, false);
  ok(km.isOther);
});
t('matchLog interprets 1 hour as 60 minutes', () => {
  const m = L.matchLog('walked 1 hour', HABITS, BADS);
  eq(m.amount, 60);
  ok(m.isMinutes);
});
t('matchLog flags an other-unit amount instead of misreading it', () => {
  const m = L.matchLog('walked 2 km', HABITS, BADS);
  eq(m.matched, false);
  eq(m.unitConflict, true);
  eq(m.amount, null);
  eq(m.isMinutes, false);
});
t('rulesWeeklySummary averages bed across midnight on hive axis', () => {
  const r = L.rulesWeeklySummary({
    logs: [{ date: '2026-12-18', type: 'sleep_time', time: '23:00' }, { date: '2026-12-19', type: 'sleep_time', time: '00:30' }],
    habits: [], anchors: [], days: ['2026-12-18', '2026-12-19'],
  });
  ok(r.patterns.some((p) => p.includes('23:45')));
});
t('rulesWeeklySummary scopes wake/bed averages to the review days', () => {
  const r = L.rulesWeeklySummary({
    logs: [
      { date: '2026-12-18', type: 'wake_time', time: '06:00' },
      { date: '2026-12-19', type: 'wake_time', time: '08:00' },
      { date: '2026-12-01', type: 'wake_time', time: '05:00' }, // outside the window
    ],
    habits: [], anchors: [], days: ['2026-12-18', '2026-12-19'],
  });
  ok(r.patterns.some((p) => p.includes('07:00')));
});
t('suggestIcon prefers multi-word phrase over a component word', () => {
  eq(L.suggestIcon('make bed').value, '🛏');
  eq(L.suggestIcon('water the plants').value, '🪴');
  eq(L.suggestIcon('wash clothes').value, '🧺');
  eq(L.suggestIcon('video game').value, '🎮');
});
t('draftSetupLocal drafts every habit from hint-chip joins', () => {
  const d = L.draftSetupLocal('walk in the morning · medicine on time · prayer or quiet time · bed by 10:30');
  ok(d.habits.some((h) => h.name === 'Walk'));
  ok(d.habits.some((h) => h.name === 'Medicine'));
  ok(d.habits.some((h) => h.name === 'Quiet time'));
  eq(d.anchors.find((a) => a.kind === 'bed').time, '22:30');
});
t('draftSetupLocal stores aliases from the matched keys', () => {
  const d = L.draftSetupLocal('walk in the morning and drink paani');
  const walk = d.habits.find((h) => h.name === 'Walk');
  ok(walk && walk.aliases.length > 0 && walk.aliases.includes('stroll'));
});
t('draftSetupLocal drafts an unknown activity with a time', () => {
  const d = L.draftSetupLocal('pilates at 8');
  ok(d.habits.some((h) => h.name === 'Pilates'));
});
t('draftSetupLocal drafts unknown named treats', () => {
  const d = L.draftSetupLocal('my treats are chocolate, mithai and ice cream');
  ok(d.rewards.some((r) => r.name === 'Chocolate'));
  ok(d.rewards.some((r) => r.name === 'Mithai'));
  ok(d.rewards.some((r) => r.name === 'Ice Cream'));
});
t('draftSetupLocal parses stated bad-habit limits', () => {
  const d = L.draftSetupLocal('cut down to 2 chai a day');
  const coffee = d.badHabits.find((b) => b.name === 'Coffee');
  ok(coffee && coffee.daily_limit === 2);
});
t('draftSetupLocal catches bad habits without a trigger phrase', () => {
  const d = L.draftSetupLocal('I snack too much');
  ok(d.badHabits.some((b) => b.name === 'Snack'));
});
t('dayOffTomorrow excludes off-work-at-a-time and can-not', () => {
  eq(L.dayOffTomorrow("I'm off work at 5 tomorrow"), false);
  eq(L.dayOffTomorrow("I can't take tomorrow off"), false);
});
t('dayOffDates carries the day-off across a list', () => {
  deepEq(L.dayOffDates('off tomorrow and Friday', '2026-12-19'), ['2026-12-20', '2026-12-25']);
});
t('dayOffDates ignores past-tense kal chhutti', () => {
  deepEq(L.dayOffDates('kal chhutti thi', '2026-12-19'), []);
});

// ---------------------------------------------------------------- iteration 3 fixes

t('extractAmount skips ordinals', () => {
  eq(L.extractAmount('2nd coffee today'), null);
  eq(L.extractAmount('3rd glass of water'), null);
});
t('extractAmount reads steps as an other unit', () => {
  const a = L.extractAmount('walked 8000 steps');
  ok(a && a.isOther && a.unit === 'other');
});
t('matchLog walks steps into a unit conflict, not minutes', () => {
  const m = L.matchLog('walked 8000 steps', HABITS, BADS);
  eq(m.matched, false);
  eq(m.unitConflict, true);
});
t('matchLog stores a clock time and keeps the real amount', () => {
  const m = L.matchLog('walked at 7 for 20 min', HABITS, BADS);
  eq(m.time, '07:00');
  eq(m.amount, 20);
  ok(m.isMinutes);
  const med = L.matchLog('medicine at 8am', [{ id: 'medicine', name: 'Medicine', aliases: [], unit: null, default_amount: 1 }], []);
  eq(med.time, '08:00');
  eq(med.amount, 1);
});
t('splitClauses splits on sentence periods', () => deepEq(L.splitClauses('I wake at 7. I go to bed at 10:30.'), ['I wake at 7', 'I go to bed at 10:30']));
t('parseSetupText reads each anchor from its own sentence', () => {
  const p = L.parseSetupText('I wake at 7. I go to bed at 10:30.');
  eq(p.wake, '07:00');
  eq(p.bed, '22:30');
});
t('parseSetupText bedtime becomes a bed anchor', () => eq(L.parseSetupText('my bedtime is 10:30').bed, '22:30'));
t('parseSetupText wake and bed in one clause', () => {
  const p = L.parseSetupText('I wake at 7 and go to bed at 10:30');
  eq(p.wake, '07:00');
  eq(p.bed, '22:30');
});
t('awayDates separates away from day off', () => {
  deepEq(L.awayDates('I am away 24-26 Dec', '2026-12-19'), ['2026-12-24', '2026-12-25', '2026-12-26']);
  eq(L.dayOffDates('I am away 24-26 Dec', '2026-12-19').length, 0);
});
t('awayDates crosses a year boundary', () => {
  deepEq(L.awayDates('away 1-3 Jan', '2026-12-20'), ['2027-01-01', '2027-01-02', '2027-01-03']);
});
t('awayDates handles a cross-month range', () => {
  deepEq(L.awayDates('travel Dec 28 to Jan 2', '2026-12-20'), ['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);
});
t('dayOffTomorrow ignores off-to-work', () => eq(L.dayOffTomorrow("I'm off to work at 8 tomorrow"), false));
t('workTimes keeps an overnight shift', () => {
  const p = L.parseSetupText('work 9pm to 5am');
  eq(p.workStart, '21:00');
  eq(p.workEnd, '05:00');
  ok(p.workEndNextDay);
});
t('workTimes reads periods of day', () => {
  const p = L.parseSetupText('work from 9 in the morning to 5 in the evening');
  eq(p.workStart, '09:00');
  eq(p.workEnd, '17:00');
});
t('getMode home-day evening ignores work-window end', () => {
  const state = mkState({ dayStates: [{ date: '2026-12-19', type: 'day_off' }], workWindow: { start: '09:00', end: '15:00', weekdays: [6] } });
  eq(L.getMode(state, new Date(2026, 11, 19, 16, 0)), 'day');
});
t('getMode bed 04:00 and 23:59 boundaries', () => {
  const bed04 = mkState({ anchors: [{ kind: 'bed', time: '04:00', weekdays: [0, 1, 2, 3, 4, 5, 6] }] });
  eq(L.getMode(bed04, new Date(2026, 11, 19, 3, 30)), 'bedtime');
  const bed2359 = mkState({ anchors: [{ kind: 'bed', time: '23:59', weekdays: [0, 1, 2, 3, 4, 5, 6] }] });
  eq(L.getMode(bed2359, new Date(2026, 11, 19, 23, 30)), 'bedtime');
  eq(L.getMode(bed2359, new Date(2026, 11, 19, 23, 20)), 'evening');
});
t('rulesWeeklySummary averages wake times on the clock', () => {
  const r = L.rulesWeeklySummary({
    logs: [{ date: '2026-12-18', type: 'wake_time', time: '03:45' }, { date: '2026-12-19', type: 'wake_time', time: '04:15' }],
    habits: [], anchors: [], days: ['2026-12-18', '2026-12-19'],
  });
  ok(r.patterns.some((p) => p.includes('04:00')));
});
t('directionWeeklyHoney excludes away days', () => {
  const state = mkState({ dayStates: [{ date: '2026-12-16', type: 'away' }] });
  eq(L.directionWeeklyHoney([{ direction_id: 'a', date: '2026-12-16', honey_delta: 5 }, { direction_id: 'a', date: '2026-12-15', honey_delta: 3 }], 'a', '2026-12-14', state), 3);
});
t('matchLogAll logs every item in a clause', () => {
  const habits = [
    { id: 'water', name: 'Water', aliases: [], unit: 'glasses', default_amount: 1 },
    { id: 'medicine', name: 'Medicine', aliases: [], unit: null, default_amount: 1 },
  ];
  const r = L.matchLogAll('2 glasses of water after medicine', habits, []);
  ok(r.entries.some((e) => e.name === 'Water' && e.amount === 2));
  ok(r.entries.some((e) => e.name === 'Medicine' && e.amount === 1));
});
t('localParse sorts tasks without AI', () => {
  const r = L.localParse('email landlord tomorrow and pay rent', HABITS, BADS);
  ok(r.tasks.length >= 1);
  eq(r.entries.length, 0);
});
t('localParse flags an existing-habit unit mismatch', () => {
  const r = L.localParse('walked 5 km', HABITS, BADS);
  eq(r.entries.length, 0);
  ok(r.mismatches.length >= 1 && r.mismatches[0].existing);
});
t('draftSetupLocal water is 1 honey per glass with a cap', () => {
  const d = L.draftSetupLocal('drink 8 glasses of water');
  const w = d.habits.find((h) => h.name === 'Water');
  ok(w);
  eq(w.honey_per_unit, 1);
  eq(w.honey_flat, null);
  eq(w.daily_cap, 8);
});
t('draftSetupLocal drafts vitamins as Medicine', () => {
  const d = L.draftSetupLocal('take my vitamins every morning');
  ok(d.habits.some((h) => h.name === 'Medicine'));
});
t('draftSetupLocal drafts habits with no time or amount', () => {
  const d = L.draftSetupLocal('take my vitamins every morning and practise guitar in the evening');
  ok(d.habits.some((h) => h.name === 'Medicine'));
  ok(d.habits.some((h) => h.name === 'Practise Guitar'));
});
t('draftSetupLocal later clause refines the draft', () => {
  const d = L.draftSetupLocal('I want to start walking and I will walk at 7am for 30 minutes');
  const w = d.habits.find((h) => h.name === 'Walk');
  ok(w);
  eq(w.default_amount, 30);
  eq(w.preferred_time, '07:00');
});
t('draftSetupLocal scopes treats to the treat clause', () => {
  const d = L.draftSetupLocal('my treat is dark chocolate and a hot bath. I want to wake at 7 and walk 20 min');
  ok(d.rewards.some((r) => r.name === 'Dark Chocolate'));
  ok(d.rewards.some((r) => r.name === 'Hot Bath'));
  ok(d.habits.some((h) => h.name === 'Walk'));
});
t('draftSetupLocal prefers the stated target limit', () => {
  const d = L.draftSetupLocal('cut down coffee from 4 to 2 a day');
  const c = d.badHabits.find((b) => b.name === 'Coffee');
  ok(c && c.daily_limit === 2);
});
t('draftSetupLocal does not read 10 years as a limit', () => {
  const d = L.draftSetupLocal('I want to quit smoking after 10 years');
  const s = d.badHabits.find((b) => b.name === 'Smoke');
  ok(s && s.daily_limit === 1);
});
t('draftSetupLocal drafts custom ease-off items', () => {
  const d = L.draftSetupLocal('I want to quit soda');
  ok(d.badHabits.some((b) => b.name === 'Soda'));
});
t('draftSetupLocal scopes going-out to the take context', () => {
  const d = L.draftSetupLocal('I take my keys, glasses and ID card');
  ok(d.goingOut.some((g) => g.name === 'Keys'));
  ok(d.goingOut.some((g) => g.name === 'Glasses'));
  const keep = L.draftSetupLocal('keep a water bottle on my desk');
  eq(keep.goingOut.length, 0);
});
t('draftSetupLocal drafts count habits as counts', () => {
  const d = L.draftSetupLocal('practice piano 2 times a day');
  const h = d.habits.find((x) => x.name === 'Practice Piano');
  ok(h && h.unit === 'times' && h.default_amount === 2);
});
t('suggestIcon word-start avoids substrings', () => {
  eq(L.suggestIcon('fresh bread').value, '🍞');
  eq(L.suggestIcon('treadmill').value, '🏃');
});

// ---------------------------------------------------------------- summary

console.log(`PASS ${pass} / FAIL ${fail}`);
if (failures.length) {
  console.log('\n' + failures.join('\n'));
  process.exit(1);
}
