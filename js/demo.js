// js/demo.js — ?seed=demo loads this generic, deterministic sample state.
// It matches the mockups (Sat 19 Dec 2026) without any personal data.

import { suggestIcon, DEFAULT_SETTINGS, DIRECTION_COLOURS } from './logic.js';

const T = '2026-12-19';

function emoji(v, name) {
  return { kind: 'emoji', value: v, fallback_letter: (name || '•')[0].toUpperCase() };
}

let seq = 0;
function entry(date, time, type, extra) {
  seq += 1;
  return {
    id: `${type}_${date}_${time.replace(':', '')}_${seq}`,
    date,
    time,
    type,
    ref_id: null,
    amount: null,
    direction_id: null,
    honey_delta: 0,
    base_honey: 0,
    source: 'manual',
    backdated: false,
    created_at: `${date}T${time}`,
    updated_at: `${date}T${time}`,
    ...extra,
  };
}

function habitLog(date, time, habitId, dirId, amount, honey) {
  return entry(date, time, 'habit', {
    ref_id: habitId, amount, direction_id: dirId, honey_delta: honey, base_honey: honey, source: 'chip',
  });
}

const ONE_HABITS = [
  { id: 'demo_water', dir: 'demo_health', time: '09:00' },
  { id: 'demo_medicine', dir: 'demo_health', time: '08:00' },
  { id: 'demo_quiet', dir: 'demo_mind', time: '16:00' },
  { id: 'demo_read', dir: 'demo_mind', time: '21:00' },
  { id: 'demo_knit', dir: 'demo_home', time: '15:00' },
  { id: 'demo_call', dir: 'demo_people', time: '12:00' },
];

function makePastDay(date, target) {
  const logs = [];
  let rem = target;
  if (rem >= 2) {
    logs.push(entry(date, '06:45', 'wake_time', { direction_id: 'demo_health', honey_delta: 2, base_honey: 2 }));
    rem -= 2;
  }
  if (rem >= 2) {
    logs.push(habitLog(date, '07:15', 'demo_walk', 'demo_health', 20, 2));
    rem -= 2;
  }
  let i = 0;
  while (rem > 0) {
    const h = ONE_HABITS[i % ONE_HABITS.length];
    i += 1;
    logs.push(habitLog(date, h.time, h.id, h.dir, 1, 1));
    rem -= 1;
  }
  return logs;
}

function spreadDay(date, target) {
  // Same daily total as makePastDay, but with direction variety so the Hive
  // week view has more than one comb lit. Used for the current demo week.
  const logs = [];
  let rem = target;
  if (rem >= 2) {
    logs.push(entry(date, '06:45', 'wake_time', { direction_id: 'demo_health', honey_delta: 2, base_honey: 2, source: 'manual' }));
    rem -= 2;
  }
  if (rem >= 2) {
    logs.push(habitLog(date, '07:15', 'demo_walk', 'demo_health', 20, 2));
    rem -= 2;
  }
  const extras = [
    { ref: 'demo_quiet', dir: 'demo_mind', amt: 10, time: '16:00' },
    { ref: 'demo_read', dir: 'demo_mind', amt: 1, time: '21:00' },
    { ref: 'demo_call', dir: 'demo_people', amt: 1, time: '12:00' },
    { ref: 'demo_knit', dir: 'demo_home', amt: 30, time: '15:00' },
    { ref: 'demo_medicine', dir: 'demo_health', amt: 1, time: '08:00' },
    { ref: 'demo_water', dir: 'demo_health', amt: 1, time: '09:00' },
  ];
  let i = 0;
  while (rem > 0) {
    const e = extras[i % extras.length];
    i += 1;
    logs.push(habitLog(date, e.time, e.ref, e.dir, e.amt, 1));
    rem -= 1;
  }
  return logs;
}

function dstr(y, m, d) {
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export function buildDemoState() {
  const directions = [
    { id: 'demo_health', name: 'Health', icon: emoji('💚', 'Health'), colour: DIRECTION_COLOURS[0], order: 1, weekly_target_honey: 15, active: true, created_at: T, updated_at: T },
    { id: 'demo_mind', name: 'Mind', icon: emoji('🧠', 'Mind'), colour: DIRECTION_COLOURS[1], order: 2, weekly_target_honey: 15, active: true, created_at: T, updated_at: T },
    { id: 'demo_people', name: 'People', icon: emoji('💛', 'People'), colour: DIRECTION_COLOURS[2], order: 3, weekly_target_honey: 15, active: true, created_at: T, updated_at: T },
    { id: 'demo_home', name: 'Home', icon: emoji('🏡', 'Home'), colour: DIRECTION_COLOURS[3], order: 4, weekly_target_honey: 15, active: true, created_at: T, updated_at: T },
  ];

  const habit = (id, name, ic, dirId, extra) => ({
    id, name, aliases: [], icon: emoji(ic, name), direction_id: dirId,
    unit: null, default_amount: 1, step_amount: 1, honey_per_unit: null, honey_flat: 1,
    daily_cap: null, weekdays: [], preferred_time: null, slot: 'any', pinned_to_log: false,
    active: true, archived_at: null, created_at: T, updated_at: T, ...extra,
  });

  const habits = [
    habit('demo_walk', 'Walk', '🚶', 'demo_health', { aliases: ['walking', 'stroll'], unit: 'minutes', default_amount: 20, step_amount: 5, honey_per_unit: 0.1, honey_flat: null, daily_cap: 3, weekdays: [1, 2, 3, 4, 5], preferred_time: '07:15', slot: 'morning', pinned_to_log: true }),
    habit('demo_water', 'Water', '💧', 'demo_health', { aliases: ['drink'], unit: 'glasses', default_amount: 1, honey_flat: 1, daily_cap: 8, slot: 'any', pinned_to_log: true }),
    habit('demo_medicine', 'Medicine', '💊', 'demo_health', { aliases: ['meds'], honey_flat: 1, daily_cap: 1, preferred_time: '08:00', slot: 'morning', pinned_to_log: true }),
    habit('demo_quiet', 'Quiet time', '🧘', 'demo_mind', { aliases: ['meditate', 'prayer'], unit: 'minutes', default_amount: 15, step_amount: 5, honey_per_unit: 0.1, honey_flat: null, daily_cap: 2, preferred_time: '16:00', slot: 'day', pinned_to_log: false }),
    habit('demo_read', 'Read', '📖', 'demo_mind', { aliases: ['reading'], honey_flat: 1, slot: 'evening', pinned_to_log: false }),
    habit('demo_call', 'Call a friend', '📞', 'demo_people', { aliases: ['call'], honey_flat: 1, slot: 'any', pinned_to_log: false }),
    habit('demo_knit', 'Knit', '🧶', 'demo_home', { aliases: ['knitting'], unit: 'minutes', default_amount: 30, step_amount: 5, honey_flat: 1, daily_cap: 3, slot: 'any', pinned_to_log: false }),
    habit('demo_tidy', 'Tidy', '🧹', 'demo_home', { aliases: ['cleaning'], honey_flat: 1, slot: 'any', pinned_to_log: false }),
  ];

  const badHabits = [
    { id: 'demo_snack', name: 'Snack', aliases: ['snacking', 'chocolate'], icon: emoji('🍪', 'Snack'), direction_id: 'demo_health', daily_limit: 1, penalty_honey: 1, urge_pause_minutes: 10, pinned_to_log: true, active: true, archived_at: null, created_at: T, updated_at: T },
  ];

  const anchors = [
    { id: 'demo_wake_anchor', kind: 'wake', time: '06:45', weekdays: [0, 1, 2, 3, 4, 5, 6], label: 'Wake', icon: emoji('☀️', 'Wake'), direction_id: 'demo_health', alarm: true, created_at: T, updated_at: T },
    { id: 'demo_leave_anchor', kind: 'leave', time: '07:50', weekdays: [1, 2, 3, 4, 5, 6], label: 'Leave', icon: emoji('🚪', 'Leave'), direction_id: 'demo_health', alarm: true, created_at: T, updated_at: T },
    { id: 'demo_bed_anchor', kind: 'bed', time: '22:30', weekdays: [0, 1, 2, 3, 4, 5, 6], label: 'Bed', icon: emoji('😴', 'Bed'), direction_id: 'demo_health', alarm: true, created_at: T, updated_at: T },
  ];

  const workWindow = { id: 'demo_work', start: '09:00', end: '17:00', weekdays: [1, 2, 3, 4, 5, 6], direction_id: 'demo_health', created_at: T, updated_at: T };

  const goingOut = [
    { id: 'demo_go_keys', name: 'Keys', icon: emoji('🔑', 'Keys'), order: 1, habit_id: null, created_at: T, updated_at: T },
    { id: 'demo_go_phone', name: 'Phone', icon: emoji('📱', 'Phone'), order: 2, habit_id: null, created_at: T, updated_at: T },
    { id: 'demo_go_bag', name: 'Bag + lunch', icon: emoji('🎒', 'Bag + lunch'), order: 3, habit_id: null, created_at: T, updated_at: T },
    { id: 'demo_go_bottle', name: 'Water bottle', icon: emoji('🚰', 'Water bottle'), order: 4, habit_id: null, created_at: T, updated_at: T },
    { id: 'demo_go_umbrella', name: 'Umbrella', icon: emoji('☂️', 'Umbrella'), order: 5, habit_id: null, created_at: T, updated_at: T },
  ];

  const rewards = [
    { id: 'demo_coffee', name: 'Fancy coffee', icon: emoji('☕', 'Fancy coffee'), honey_price: 30, is_goal: false, active: true, created_at: T, updated_at: T },
    { id: 'demo_takeaway', name: 'Takeaway night', icon: emoji('🥡', 'Takeaway night'), honey_price: 100, is_goal: false, active: true, created_at: T, updated_at: T },
    { id: 'demo_book', name: 'New book', icon: emoji('📚', 'New book'), honey_price: 300, is_goal: false, active: true, created_at: T, updated_at: T },
    { id: 'demo_soap', name: 'Fancy soap set', icon: emoji('🧴', 'Fancy soap set'), honey_price: 500, is_goal: false, active: true, created_at: T, updated_at: T },
  ];

  const redemptions = [
    { id: 'demo_red_1', reward_id: 'demo_coffee', honey_spent: 30, date: '2026-12-05' },
    { id: 'demo_red_2', reward_id: 'demo_coffee', honey_spent: 30, date: '2026-12-12' },
  ];

  const tasks = [
    { id: 'demo_task_invoice', title: 'Send the invoice', icon: emoji('📌', 'Send'), bucket: 'now', order: 0, done_at: null, created_at: T, updated_at: T },
    { id: 'demo_task_email', title: 'reply to email', icon: emoji('✉️', 'reply'), bucket: 'later', order: 1, done_at: null, created_at: T, updated_at: T },
    { id: 'demo_task_haircut', title: 'book a haircut', icon: emoji('📌', 'book'), bucket: 'later', order: 2, done_at: null, created_at: T, updated_at: T },
    { id: 'demo_task_pharmacy', title: 'call the pharmacy', icon: emoji('📞', 'call'), bucket: 'later', order: 3, done_at: null, created_at: T, updated_at: T },
    { id: 'demo_task_cupboard', title: 'sort the cupboard', icon: emoji('🧹', 'sort'), bucket: 'later', order: 4, done_at: null, created_at: T, updated_at: T },
    { id: 'demo_task_plants', title: 'water the plants', icon: emoji('🌱', 'plants'), bucket: 'later', order: 5, done_at: null, created_at: T, updated_at: T },
    { id: 'demo_task_notes', title: 'review the notes', icon: emoji('📓', 'notes'), bucket: 'later', order: 6, done_at: null, created_at: T, updated_at: T },
    { id: 'demo_task_stitch', title: 'learn a new stitch', icon: emoji('🧶', 'stitch'), bucket: 'parked', order: 0, done_at: null, created_at: T, updated_at: T },
  ];

  const dayStates = [
    { id: 'demo_ds_1', date: '2026-12-06', type: 'day_off', source: 'manual', trigger_text: null, created_at: T, updated_at: T },
    { id: 'demo_ds_2', date: '2026-12-13', type: 'day_off', source: 'manual', trigger_text: null, created_at: T, updated_at: T },
    { id: 'demo_ds_3', date: '2026-12-16', type: 'away', source: 'planned', trigger_text: null, created_at: T, updated_at: T },
    { id: 'demo_ds_4', date: '2026-12-17', type: 'away', source: 'planned', trigger_text: null, created_at: T, updated_at: T },
    { id: 'demo_ds_5', date: '2026-12-20', type: 'day_off', source: 'planned', trigger_text: null, created_at: T, updated_at: T },
    { id: 'demo_ds_6', date: '2026-12-23', type: 'away', source: 'planned', trigger_text: null, created_at: T, updated_at: T },
    { id: 'demo_ds_7', date: '2026-12-24', type: 'away', source: 'planned', trigger_text: null, created_at: T, updated_at: T },
  ];

  const logs = [];
  // Today (Sat 19 Dec), in time order. Times are chosen so each screen's
  // "honey so far" matches the mockup pill values.
  logs.push(entry(T, '06:45', 'wake_time', { direction_id: 'demo_health', honey_delta: 2, base_honey: 2, source: 'manual' }));
  logs.push(habitLog(T, '07:45', 'demo_walk', 'demo_health', 20, 2));
  logs.push(habitLog(T, '08:00', 'demo_medicine', 'demo_health', 1, 1));
  logs.push(entry(T, '08:12', 'arrival', { direction_id: 'demo_health', honey_delta: 0, base_honey: 0, source: 'manual' }));
  logs.push(habitLog(T, '09:00', 'demo_water', 'demo_health', 1, 1));
  logs.push(habitLog(T, '11:30', 'demo_water', 'demo_health', 1, 1));
  logs.push(habitLog(T, '13:00', 'demo_water', 'demo_health', 1, 1));
  // One snack already logged (within the daily limit, so honey_delta 0) makes
  // the Log rule line and the urge-pause screen read "2nd snack" like the mockup.
  logs.push(entry(T, '11:00', 'bad_habit', { ref_id: 'demo_snack', amount: 1, direction_id: 'demo_health', honey_delta: 0, base_honey: 0, source: 'chip' }));
  logs.push(habitLog(T, '16:00', 'demo_quiet', 'demo_mind', 10, 1));
  logs.push(habitLog(T, '21:00', 'demo_read', 'demo_mind', 1, 1));

  // December 1–18 (matches the calendar in the mockup). The current week uses
  // a more varied direction spread so the Hive combs are not all Health.
  const DEC = [4, 6, 5, 7, 6, 3, 5, 6, 4, 7, 5, 8, 4, 5, 6, 4, 5, 5];
  for (let d = 1; d <= 18; d += 1) {
    const date = dstr(2026, 12, d);
    if (d === 18) {
      // Mockup History day view for Fri 18 Dec.
      logs.push(habitLog(date, '07:15', 'demo_walk', 'demo_health', 20, 2));
      logs.push(habitLog(date, '08:00', 'demo_medicine', 'demo_health', 1, 1));
      logs.push(habitLog(date, '09:30', 'demo_water', 'demo_health', 1, 1));
      logs.push(habitLog(date, '21:00', 'demo_quiet', 'demo_mind', 15, 1));
    } else if (d >= 14) {
      logs.push(...spreadDay(date, DEC[d - 1]));
    } else {
      logs.push(...makePastDay(date, DEC[d - 1]));
    }
  }

  // November 2026, so the honey pot has history (one point trimmed so saved
  // honey lands on the mockup's 240).
  const NOV_PATTERN = [6, 7, 6, 7, 7, 6, 7];
  for (let d = 1; d <= 30; d += 1) {
    const target = NOV_PATTERN[(d - 1) % 7] - (d === 1 ? 1 : 0);
    logs.push(...makePastDay(dstr(2026, 11, d), target));
  }

  // Today's plan (already ticked off) plus tomorrow's drafted plan.
  const plans = [
    { id: 'demo_plan_t_walk', date: T, title: 'Walk', icon: emoji('🚶', 'Walk'), time: '07:15', slot: 'morning', ref_id: 'demo_walk', kind: 'habit', status: 'planned', created_by: 'rules', accepted: true, auto_accepted: false, optional: false, created_at: T, updated_at: T },
    { id: 'demo_plan_t_med', date: T, title: 'Medicine', icon: emoji('💊', 'Medicine'), time: '08:00', slot: 'morning', ref_id: 'demo_medicine', kind: 'habit', status: 'planned', created_by: 'rules', accepted: true, auto_accepted: false, optional: false, created_at: T, updated_at: T },
    { id: 'demo_plan_t_quiet', date: T, title: 'Quiet time', icon: emoji('🧘', 'Quiet time'), time: '16:00', slot: 'day', ref_id: 'demo_quiet', kind: 'habit', status: 'planned', created_by: 'rules', accepted: true, auto_accepted: false, optional: false, created_at: T, updated_at: T },
    { id: 'demo_plan_t_bed', date: T, title: 'Bed', icon: emoji('😴', 'Bed'), time: '22:30', slot: 'evening', ref_id: 'demo_bed_anchor', kind: 'anchor', status: 'planned', created_by: 'rules', accepted: true, auto_accepted: false, optional: false, created_at: T, updated_at: T },
    { id: 'demo_plan_walk', date: '2026-12-20', title: 'Walk', icon: emoji('🚶', 'Walk'), time: '07:15', slot: 'morning', ref_id: 'demo_walk', kind: 'habit', status: 'planned', created_by: 'rules', accepted: true, auto_accepted: true, optional: false, created_at: T, updated_at: T },
    { id: 'demo_plan_water', date: '2026-12-20', title: 'Water', icon: emoji('💧', 'Water'), time: null, slot: 'any', ref_id: 'demo_water', kind: 'habit', status: 'planned', created_by: 'rules', accepted: true, auto_accepted: true, optional: false, created_at: T, updated_at: T },
    { id: 'demo_plan_quiet', date: '2026-12-20', title: 'Quiet time', icon: emoji('🧘', 'Quiet time'), time: '20:00', slot: 'evening', ref_id: 'demo_quiet', kind: 'habit', status: 'planned', created_by: 'rules', accepted: true, auto_accepted: true, optional: false, created_at: T, updated_at: T },
    { id: 'demo_plan_bed', date: '2026-12-20', title: 'Bed', icon: emoji('😴', 'Bed'), time: '22:30', slot: 'evening', ref_id: 'demo_bed_anchor', kind: 'anchor', status: 'planned', created_by: 'rules', accepted: true, auto_accepted: true, optional: false, created_at: T, updated_at: T },
  ];

  return {
    version: 1,
    setup: { complete: true },
    directions,
    habits,
    badHabits,
    anchors,
    workWindow,
    goingOut,
    rewards,
    redemptions,
    logs,
    plans,
    tasks,
    dayStates,
    focusPrefs: { default_minutes: 25, link_habit_id: 'demo_water' },
    weeklyReviews: [],
    scoringConfig: null,
    pendingChanges: [],
    settings: { ...DEFAULT_SETTINGS, ai_host: 'phone' },
    recentIcons: ['🚶', '💧', '💊', '🧘', '🧶', '📖', '📞', '🧹', '☕', '🥡', '📚', '🧴'],
    featuredRewardId: 'demo_takeaway',
    _goChecked: { demo_go_keys: true, demo_go_phone: true },
    seededDemo: true,
  };
}
