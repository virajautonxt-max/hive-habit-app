// js/logic.js — pure functions only (no DOM, no Date.now(): pass `now` in).
// Covers modes, honey, totals/saved, monthly save, edit window, plan drafting,
// rough-day prompts, urge pause, weekly-review rules summary, day types,
// comb fill, Nektar weeks-to-go and the local no-AI matcher.

export const DIRECTION_COLOURS = ['#57B35E', '#E9A23B', '#E76F51', '#5FA8D3']; // green, amber, coral, blue
export const DAY_TYPES = ['normal', 'day_off', 'rough', 'away'];
export const SLOTS = ['morning', 'day', 'evening', 'any'];

export const DEFAULT_SCORING = {
  wake_on_time_bonus: 2,
  leave_on_time_bonus: 2,
  arrival_on_time_bonus: 2,
  urge_resisted_bonus: 1,
  rough_day_multiplier: 2,
  version: 1,
  effective_from: null,
};

export const DEFAULT_SETTINGS = {
  language: 'English',
  speech_language: 'English',
  ai_host: 'phone', // 'phone' | 'pc' | 'none'
  ai_url: 'http://localhost:11434',
  ai_model: 'qwen2.5:7b',
  voice_input: false,
  quiet_hours: null, // { from:'22:00', to:'07:00' }
  notification_toggles: { wake: true, leave: true, plan_ping: true, wind_down: true },
  plan_ping_time: '20:00',
  evening_start: '17:00',
  weekly_review_day_time: { day: 0, time: '19:00' }, // day 0 = Sunday
  haptics: true,
  pin: null,
};

// A much larger keyword → emoji map for the no-AI icon picker (§8.6 / bug 10):
// synonyms, plurals, common treats, hobbies, sports, chores, foods, drinks and
// Hindi/Hinglish words. Exact word matches (and simple stems) win, then the
// longest substring match. The fallback stays the first letter in a hexagon.
export const EMOJI_KEYWORDS = {
  // movement & exercise
  walk: '🚶', walking: '🚶', stroll: '🚶', hike: '🥾', hiking: '🥾',
  run: '🏃', running: '🏃', jog: '🏃', jogging: '🏃',
  cycle: '🚴', cycling: '🚴', bike: '🚴', biking: '🚴',
  swim: '🏊', swimming: '🏊',
  yoga: '🧘', stretch: '🤸', stretching: '🤸',
  gym: '🏋️', workout: '🏋️', exercise: '🏋️', fitness: '🏋️', weights: '🏋️', lifting: '🏋️',
  dance: '💃', dancing: '💃',
  sport: '⚽', sports: '⚽', cricket: '🏏', football: '⚽', soccer: '⚽',
  basketball: '🏀', tennis: '🎾', badminton: '🏸', skipping: '🪢', climbing: '🧗',
  khel: '⚽', khelna: '⚽',
  // mindfulness & learning
  quiet: '🧘', meditate: '🧘', meditation: '🧘', prayer: '🧘', pray: '🧘', breathe: '🧘', breathing: '🧘', breath: '🧘',
  puja: '🙏', pooja: '🙏', temple: '🛕',
  journal: '📓', journaling: '📓', diary: '📓', write: '📓', writing: '📓', likhna: '📓',
  read: '📖', reading: '📖', book: '📖', novel: '📖', kitaab: '📖',
  study: '📚', studying: '📚', learn: '📚', learning: '📚',
  music: '🎵', listen: '🎧', guitar: '🎸', piano: '🎹', sing: '🎤', singing: '🎤', gaana: '🎵',
  // self care & home
  shower: '🚿', bath: '🛁', wash: '🧼', brush: '🪥', teeth: '🪥', skincare: '🧴', skin: '🧴',
  hair: '💇', nails: '💅', manicure: '💅',
  tidy: '🧹', clean: '🧹', cleaning: '🧹', chores: '🧹', safai: '🧹', jhadu: '🧹', pocha: '🧹',
  laundry: '🧺', 'wash clothes': '🧺', dishes: '🍽️', 'make bed': '🛏',
  garden: '🪴', gardening: '🪴', plants: '🪴', 'water plants': '🪴',
  cook: '🍳', cooking: '🍳', meal: '🍳', 'meal prep': '🍳', khana: '🍛',
  food: '🍛', eat: '🍛', eating: '🍛', breakfast: '🍳', nashta: '🍳', nasta: '🍳',
  lunch: '🥗', dinner: '🍲', roti: '🫓', daal: '🍲', sabzi: '🥗', fruit: '🍎', phal: '🍎', milk: '🥛', doodh: '🥛',
  // water & health
  water: '💧', paani: '💧', drink: '💧', hydrate: '💧', glass: '💧', glasses: '💧',
  medicine: '💊', meds: '💊', pill: '💊', medication: '💊', dawa: '💊', dawai: '💊', goli: '💊', vitamins: '💊',
  // treats & snacks
  snack: '🍪', chocolate: '🍫', sugar: '🍬', sweets: '🍬', mithai: '🍬', cake: '🎂', 'ice cream': '🍦', icecream: '🍦',
  coffee: '☕', tea: '🍵', chai: '🍵', takeaway: '🥡', pizza: '🍕', burger: '🍔', chips: '🍟',
  soap: '🧴', massage: '💆', spa: '🧖', movie: '🎬', film: '🎬', game: '🎮', clothes: '👕', shoes: '👟', handbag: '👜', jewellery: '💍',
  // social
  call: '📞', phone: '📞', friend: '📞', ring: '📞', family: '👨‍👩‍👧', meet: '🤝', meeting: '🤝',
  message: '💬', text: '💬', chat: '💬', visit: '🏠',
  // hobbies & leisure
  knit: '🧶', knitting: '🧶', crochet: '🧶', craft: '🧶', crafts: '🧶', sew: '🪡', sewing: '🪡',
  paint: '🎨', painting: '🎨', draw: '🎨', drawing: '🎨', art: '🎨', sketch: '🎨',
  code: '💻', coding: '💻', gaming: '🎮', 'video game': '🎮', tv: '📺', netflix: '📺', video: '📺',
  photo: '📷', photography: '📷', camera: '📷', shopping: '🛍', market: '🛍', travel: '✈️', trip: '✈️', holiday: '🏖', picnic: '🧺',
  // going out
  key: '🔑', keys: '🔑', wallet: '👛', purse: '👛', bag: '🎒', backpack: '🎒', umbrella: '☂️', chatri: '☂️',
  bottle: '🚰', 'lunch box': '🍱', tiffin: '🍱', charger: '🔌', sunglasses: '🕶', passport: '🛂',
  // work & admin
  work: '💼', office: '💼', job: '💼', email: '✉️', mail: '✉️', task: '📌', todo: '📌', deadline: '⏰',
  appointment: '📅', doctor: '🩺', medical: '🏥', event: '🎉', errand: '🛒',
  // sleep & rest
  sleep: '😴', bed: '😴', nap: '😴', rest: '😴', sona: '😴', neend: '😴',
  scroll: '📱', phoneuse: '📱', social: '📱',
};

// ---------------------------------------------------------------- date/time

export function pad2(n) { return String(n).padStart(2, '0'); }

export function toDateStr(d) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function parseDateStr(s) {
  const [y, m, dd] = String(s).split('-').map(Number);
  return new Date(y, (m || 1) - 1, dd || 1);
}

export function addDaysStr(s, n) {
  const d = parseDateStr(s);
  d.setDate(d.getDate() + n);
  return toDateStr(d);
}

export function addMinutes(d, min) {
  const x = new Date(d);
  x.setMinutes(x.getMinutes() + min);
  return x;
}

export function minutesSinceMidnight(d) {
  return d.getHours() * 60 + d.getMinutes();
}

export function parseTime(t) {
  if (t == null || t === '') return 0;
  const m = String(t).match(/(\d{1,2}):(\d{2})/);
  if (!m) return 0;
  return (parseInt(m[1], 10) % 24) * 60 + parseInt(m[2], 10);
}

export function formatTime(min) {
  let m = ((Math.round(min) % 1440) + 1440) % 1440;
  return `${pad2(Math.floor(m / 60))}:${pad2(m % 60)}`;
}

// The hive "day" starts at 04:00: subtract 4h so 00:00–03:59 belongs to the previous day.
export function hiveDateStr(now) {
  return toDateStr(addMinutes(now, -240));
}

export function weekdayIndex(dateStr) {
  return parseDateStr(dateStr).getDay(); // 0 = Sunday
}

export function weekStartStr(dateStr) {
  const d = parseDateStr(dateStr);
  const dow = d.getDay();
  const diff = dow === 0 ? 6 : dow - 1; // back to Monday
  d.setDate(d.getDate() - diff);
  return toDateStr(d);
}

export function monthKey(dateStr) {
  return dateStr.slice(0, 7); // YYYY-MM
}

// A day's 04:00 boundary: times >= 04:00 sit on the hive day itself,
// times < 04:00 sit on the following calendar day (late-night anchors).
export function anchorDateTime(hiveDayStr, timeMinutes) {
  const base = parseDateStr(hiveDayStr); // at 00:00
  if (timeMinutes >= 240) return addMinutes(base, timeMinutes);
  return addMinutes(base, 1440 + timeMinutes);
}

// ---------------------------------------------------------------- day types

export function dayTypeFor(state, dateStr) {
  const ds = (state.dayStates || []).find((d) => d.date === dateStr);
  return ds ? ds.type : 'normal';
}

export function dayStateFor(state, dateStr) {
  return (state.dayStates || []).find((d) => d.date === dateStr) || null;
}

export function dayTypeEffects(type) {
  switch (type) {
    case 'day_off':
      return { wakeAlarm: false, otherAlarms: true, planPing: true, windDown: true, homeRhythm: true, penalties: true, multiplier: 1, counts: true, label: 'Day off' };
    case 'rough':
      return { wakeAlarm: true, otherAlarms: true, planPing: true, windDown: true, homeRhythm: false, penalties: false, multiplier: 2, counts: true, label: 'Rough day' };
    case 'away':
      return { wakeAlarm: false, otherAlarms: false, planPing: false, windDown: false, homeRhythm: true, penalties: false, multiplier: 1, counts: false, label: 'Away' };
    case 'normal':
    default:
      return { wakeAlarm: true, otherAlarms: true, planPing: true, windDown: true, homeRhythm: false, penalties: true, multiplier: 1, counts: true, label: 'Normal' };
  }
}

export function workWindowOn(workWindow, weekday) {
  if (!workWindow || !workWindow.start) return null;
  const wd = workWindow.weekdays || [1, 2, 3, 4, 5];
  return wd.includes(weekday) ? workWindow : null;
}

export function isOutDay(state, dateStr, weekday) {
  const type = dayTypeFor(state, dateStr);
  if (type === 'away' || type === 'day_off') return false;
  const hasLeave = (state.anchors || []).some((a) => a.kind === 'leave' && (a.weekdays || []).includes(weekday));
  const hasWW = !!workWindowOn(state.workWindow, weekday);
  return hasLeave || hasWW;
}

// ---------------------------------------------------------------- modes (§6.1)

// opts: { wakeAccepted, leftHome, arrived, headingOutUntil } — Date/ms values.
export function getMode(state, now, opts = {}) {
  const D = hiveDateStr(now);
  const wd = weekdayIndex(D);
  const anchors = (state.anchors || []).filter((a) => (a.weekdays || []).includes(wd));
  const bed = anchors.find((a) => a.kind === 'bed');
  const leave = anchors.find((a) => a.kind === 'leave');
  const ww = workWindowOn(state.workWindow, wd);
  const t = now.getTime();
  const wake = opts.wakeAccepted ? new Date(opts.wakeAccepted).getTime() : null;
  const left = opts.leftHome ? new Date(opts.leftHome).getTime() : null;
  const arrived = opts.arrived ? new Date(opts.arrived).getTime() : null;

  if (opts.headingOutUntil && t < opts.headingOutUntil) return 'before-leaving';

  if (bed) {
    const bedDT = anchorDateTime(D, parseTime(bed.time)).getTime();
    if (t >= bedDT - 30 * 60000) return 'bedtime';
  }

  const eveningStart = ww ? parseTime(ww.end) : parseTime((state.settings && state.settings.evening_start) || '17:00');
  if (t >= anchorDateTime(D, eveningStart).getTime()) return 'evening';

  if (isOutDay(state, D, wd)) {
    if (leave && !left) {
      const leaveDT = anchorDateTime(D, parseTime(leave.time)).getTime();
      if (t >= leaveDT - 60 * 60000 && t < leaveDT + 30 * 60000) return 'before-leaving';
    }
    if (ww) {
      const workStart = anchorDateTime(D, parseTime(ww.start)).getTime();
      const workEnd = anchorDateTime(D, parseTime(ww.end)).getTime();
      const started = arrived || left || workStart + 60 * 60000;
      if (t >= started && t < workEnd) return 'work';
    }
    if (left) return 'day'; // out the door, no active work window
    let morningEnd = 11 * 60;
    if (wake) morningEnd = Math.min(morningEnd, minutesSinceMidnight(new Date(wake)) + 120);
    if (leave) morningEnd = Math.min(morningEnd, parseTime(leave.time) - 60);
    if (ww && !left && !arrived) morningEnd = Math.min(morningEnd, parseTime(ww.start));
    if (minutesSinceMidnight(now) < morningEnd) return 'morning';
    return 'day';
  }

  // home rhythm (also Day off / Away)
  let morningEnd = 11 * 60;
  if (wake) morningEnd = Math.min(morningEnd, minutesSinceMidnight(new Date(wake)) + 120);
  if (minutesSinceMidnight(now) < morningEnd) return 'morning';
  return 'day';
}

// day context derived from the day's logs (pure).
export function dayContextFromLogs(logs, dateStr) {
  const day = (logs || []).filter((l) => l.date === dateStr);
  const find = (type) => day.find((l) => l.type === type);
  const wake = find('wake_time');
  const leave = find('leave');
  const arrival = find('arrival');
  const sleep = find('sleep_time');
  return {
    wakeAccepted: wake ? new Date(`${dateStr}T${wake.time || '00:00'}`) : null,
    leftHome: leave ? new Date(`${dateStr}T${leave.time || '00:00'}`) : null,
    arrived: arrival ? new Date(`${dateStr}T${arrival.time || '00:00'}`) : null,
    sleepLogged: sleep ? sleep.time : null,
    wakeEntry: wake || null,
  };
}

// ---------------------------------------------------------------- honey (§6.2)

export function scoringFor(state) {
  return (state.scoringConfig && Object.keys(state.scoringConfig).length) ? state.scoringConfig : { ...DEFAULT_SCORING };
}

export function habitHoney(habit, amount, earnedToday = 0) {
  if (!habit) return 0;
  let raw;
  if (habit.honey_flat != null) {
    raw = habit.honey_flat;
  } else {
    const perUnit = habit.honey_per_unit != null ? habit.honey_per_unit : 1;
    const amt = amount != null ? amount : (habit.default_amount != null ? habit.default_amount : 1);
    raw = Math.floor(perUnit * amt);
  }
  if (habit.daily_cap != null) {
    const remaining = Math.max(0, habit.daily_cap - earnedToday);
    return Math.min(raw, remaining);
  }
  return Math.max(0, raw);
}

export function badHabitPenalty(badHabit) {
  return badHabit ? (badHabit.penalty_honey != null ? badHabit.penalty_honey : 1) : 1;
}

// Apply the day-type to a base honey value (positive or negative).
export function applyDayType(base, dayType, scoring) {
  const sc = scoring || DEFAULT_SCORING;
  if (dayType === 'rough') return base > 0 ? base * (sc.rough_day_multiplier || 2) : 0;
  if (dayType === 'away') return base > 0 ? base : 0;
  return base; // normal and day_off keep penalties
}

export function wakeOnTime(wakeDateTime, wakeAnchorTime, now) {
  if (!wakeDateTime || !wakeAnchorTime) return false;
  const anchorDT = anchorDateTime(hiveDateStr(now), parseTime(wakeAnchorTime));
  return wakeDateTime.getTime() <= anchorDT.getTime() + 30 * 60000;
}

export function leaveOnTime(leaveDateTime, leaveAnchorTime, now) {
  if (!leaveDateTime || !leaveAnchorTime) return false;
  const anchorDT = anchorDateTime(hiveDateStr(now), parseTime(leaveAnchorTime));
  return leaveDateTime.getTime() <= anchorDT.getTime();
}

export function arrivalOnTime(arrivalDateTime, workWindow, now) {
  if (!arrivalDateTime || !workWindow || !workWindow.start) return false;
  const startDT = anchorDateTime(hiveDateStr(now), parseTime(workWindow.start));
  return arrivalDateTime.getTime() <= startDT.getTime() + 15 * 60000;
}

// ---------------------------------------------------------------- totals

export function totalHoney(logs) {
  return (logs || []).reduce((s, l) => s + (l.honey_delta || 0), 0);
}

export function honeyOnDay(logs, dateStr) {
  return (logs || []).filter((l) => l.date === dateStr).reduce((s, l) => s + (l.honey_delta || 0), 0);
}

// Honey earned so far today (logs without a time, or with time <= now).
export function honeySoFar(logs, dateStr, now) {
  const t = minutesSinceMidnight(now);
  return (logs || [])
    .filter((l) => l.date === dateStr && (!l.time || parseTime(l.time) <= t))
    .reduce((s, l) => s + (l.honey_delta || 0), 0);
}

// Logs on a day that have "happened" so far (untimed logs always count).
export function logsSoFar(logs, dateStr, now) {
  const t = minutesSinceMidnight(now);
  return (logs || []).filter((l) => l.date === dateStr && (!l.time || parseTime(l.time) <= t));
}

export function honeyInRange(logs, startStr, endStr) {
  return (logs || []).filter((l) => l.date >= startStr && l.date <= endStr).reduce((s, l) => s + (l.honey_delta || 0), 0);
}

export function honeyForWeek(logs, weekStart) {
  return honeyInRange(logs, weekStart, addDaysStr(weekStart, 6));
}

export function honeyForMonth(logs, month) {
  return (logs || []).filter((l) => l.date.startsWith(month)).reduce((s, l) => s + (l.honey_delta || 0), 0);
}

export function savedHoney(logs, redemptions) {
  const earned = totalHoney(logs);
  const spent = (redemptions || []).reduce((s, r) => s + (r.honey_spent || 0), 0);
  return Math.max(0, earned - spent);
}

export function weeklyAverage(logs, now) {
  const cutoff = addDaysStr(hiveDateStr(now), -28);
  const earned = (logs || []).filter((l) => l.date >= cutoff && l.honey_delta > 0).reduce((s, l) => s + l.honey_delta, 0);
  return Math.max(1, Math.round(earned / 4));
}

// ---------------------------------------------------------------- monthly save (§6.3)

export function pendingChangesFor(state, now) {
  const from = `${hiveDateStr(now)}T04:00`;
  return (state.pendingChanges || []).filter((c) => !c.effective_from || c.effective_from > from);
}

export function effectiveScoring(state, now) {
  const sc = scoringFor(state);
  const from = `${hiveDateStr(now)}T04:00`;
  const applied = { ...sc };
  for (const c of state.pendingChanges || []) {
    if (c.effective_from && c.effective_from <= from) applied[c.field] = c.new_value;
  }
  return applied;
}

// ---------------------------------------------------------------- edit window (§6.4)

export function isDayEditable(dateStr, now) {
  const today = hiveDateStr(now);
  const yesterday = addDaysStr(today, -1);
  return dateStr === today || dateStr === yesterday;
}

// ---------------------------------------------------------------- plan drafting (§6.5)

export function planForDate(plans, dateStr) {
  return (plans || []).filter((p) => p.date === dateStr).sort((a, b) => parseTime(a.time) - parseTime(b.time));
}

export function draftPlanByRules({ date, dayType, habits, anchors, logs, tasks, settings }) {
  const wd = weekdayIndex(date);
  const items = [];
  const active = (habits || []).filter((h) => h.active !== false && !h.archived_at);
  const candidates = active.filter((h) => !h.weekdays || h.weekdays.length === 0 || h.weekdays.includes(wd));
  const counts = {};
  for (const l of logs || []) {
    if (l.ref_id) counts[l.ref_id] = (counts[l.ref_id] || 0) + 1;
  }
  const withTime = candidates.filter((h) => h.preferred_time).sort((a, b) => parseTime(a.preferred_time) - parseTime(b.preferred_time));
  const withoutTime = candidates.filter((h) => !h.preferred_time).sort((a, b) => (counts[b.id] || 0) - (counts[a.id] || 0));
  for (const h of [...withTime, ...withoutTime]) {
    if (items.length >= 4) break;
    items.push({
      title: h.name,
      icon: h.icon,
      time: h.preferred_time || null,
      slot: h.slot || 'any',
      ref_id: h.id,
      kind: 'habit',
    });
  }
  const bed = (anchors || []).find((a) => a.kind === 'bed' && (a.weekdays || []).includes(wd));
  if (bed && items.length < 4) {
    items.push({
      title: bed.label || 'Bed',
      icon: bed.icon || { kind: 'emoji', value: '😴' },
      time: formatTime(bed.time),
      slot: 'evening',
      ref_id: bed.id,
      kind: 'anchor',
    });
  }
  return items.slice(0, 4).map((it) => ({
    date,
    title: it.title,
    icon: it.icon,
    time: it.time || null,
    slot: it.slot,
    ref_id: it.ref_id,
    kind: it.kind,
    status: 'planned',
    created_by: 'rules',
    accepted: false,
    auto_accepted: false,
    optional: false,
  }));
}

export function autoAcceptPlan(items) {
  return (items || []).map((it) => {
    if (it.ref_id || it.kind === 'anchor') {
      return { ...it, accepted: true, auto_accepted: true, optional: false };
    }
    return { ...it, accepted: false, auto_accepted: false, optional: true };
  });
}

// ---------------------------------------------------------------- rough day (§6.6)

export function slowStartRoughDay(now, wakeTime, medianWakeMinutes) {
  if (!wakeTime || medianWakeMinutes == null) return false;
  const wake = parseTime(wakeTime);
  return wake > medianWakeMinutes + 120;
}

export function roughMultiplier(state, now) {
  return dayTypeEffects(dayTypeFor(state, hiveDateStr(now))).multiplier;
}

// ---------------------------------------------------------------- urge pause (§6.7)

export function urgeCountToday(logs, dateStr, badHabitId) {
  return (logs || []).filter((l) => l.date === dateStr && l.type === 'bad_habit' && l.ref_id === badHabitId).length;
}

export function wouldExceedLimit(logs, dateStr, badHabit) {
  if (!badHabit) return false;
  return urgeCountToday(logs, dateStr, badHabit.id) + 1 > (badHabit.daily_limit != null ? badHabit.daily_limit : 1);
}

export function urgePenalty(badHabit, dayType, scoring) {
  if (dayType !== 'normal') return 0; // penalties off on rough/day-off/away
  return badHabitPenalty(badHabit);
}

export function urgePhase(startedAt, now, pauseMinutes) {
  if (!startedAt) return 'idle'; // not started
  const end = startedAt + (pauseMinutes || 10) * 60000;
  if (now.getTime() >= end) return 'done';
  return 'counting';
}

// ---------------------------------------------------------------- weekly review (§5.14 / §6.8)

export function rulesWeeklySummary({ logs, habits, anchors, days }) {
  const daySet = new Set(days || []);
  const scoped = (logs || []).filter((l) => daySet.has(l.date));
  const counts = {};
  for (const l of scoped) {
    if (l.type === 'habit' && l.ref_id) counts[l.ref_id] = (counts[l.ref_id] || 0) + 1;
  }
  const byName = (id, n) => {
    const h = (habits || []).find((x) => x.id === id);
    return h ? `${h.name} · ${n}×` : `${n} logs`;
  };
  const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  const held = sorted.slice(0, 3).map(([id, n]) => byName(id, n));
  const least = [...sorted].reverse().slice(0, 3).map(([id, n]) => byName(id, n));
  const hard = least.map((x) => x.replace(/ · \d+×$/, ' needs a gentle nudge'));

  const wakeTimes = (logs || []).filter((l) => l.type === 'wake_time' && l.time).map((l) => parseTime(l.time));
  const bedTimes = (logs || []).filter((l) => l.type === 'sleep_time' && l.time).map((l) => parseTime(l.time));
  const patterns = [];
  if (wakeTimes.length >= 2) {
    const avg = Math.round(wakeTimes.reduce((a, b) => a + b, 0) / wakeTimes.length);
    patterns.push(`Average wake time · ${formatTime(avg)}`);
  }
  if (bedTimes.length >= 2) {
    const avg = Math.round(bedTimes.reduce((a, b) => a + b, 0) / bedTimes.length);
    patterns.push(`Average bed time · ${formatTime(avg)}`);
  }
  return { held, hard, patterns, suggestions: [] };
}

// ---------------------------------------------------------------- comb fill (§5.11)

export function combFill(progress) {
  const p = Math.max(0, progress || 0);
  return {
    cells: Math.min(7, Math.round(p * 7)),
    dots: Math.min(5, Math.round(p * 5)),
  };
}

export function directionWeeklyHoney(logs, directionId, weekStart) {
  return (logs || [])
    .filter((l) => l.direction_id === directionId && l.date >= weekStart && l.date <= addDaysStr(weekStart, 6) && l.honey_delta > 0)
    .reduce((s, l) => s + l.honey_delta, 0);
}

export function directionProgress(honey, weeklyTarget) {
  return weeklyTarget > 0 ? honey / weeklyTarget : 0;
}

export function todayDirection(logs, directions, dateStr) {
  const today = (logs || []).filter((l) => l.date === dateStr && l.honey_delta > 0 && l.direction_id);
  const byDir = {};
  for (const l of today) byDir[l.direction_id] = (byDir[l.direction_id] || 0) + l.honey_delta;
  const ordered = (directions || []).slice().sort((a, b) => a.order - b.order);
  let best = null;
  let bestHoney = 0;
  for (const d of ordered) {
    if ((byDir[d.id] || 0) > bestHoney) { best = d; bestHoney = byDir[d.id] || 0; }
  }
  return { direction: best, honey: bestHoney };
}

// ---------------------------------------------------------------- Nektar (§5.12)

export function weeksToGo(saved, price, avg) {
  if (saved >= price) return 0;
  return Math.ceil(Math.max(0, price - saved) / Math.max(1, avg || 1));
}

export function featuredReward(state, now) {
  const saved = savedHoney(state.logs, state.redemptions);
  const avg = weeklyAverage(state.logs, now || new Date(0)); // avg is time-based; caller passes now
  const active = (state.rewards || []).filter((r) => r.active !== false);
  if (state.featuredRewardId) {
    const r = active.find((x) => x.id === state.featuredRewardId);
    if (r) return r;
  }
  const goal = active.find((r) => r.is_goal);
  if (goal) return goal;
  const affordable = active.filter((r) => r.honey_price <= saved).sort((a, b) => a.honey_price - b.honey_price);
  if (affordable.length) return affordable[0];
  return active[0] || null;
}

// ---------------------------------------------------------------- local matcher (§8.6)

export function extractAmount(text) {
  const m = String(text).match(/(\d+(?:\.\d+)?)/);
  if (!m) return null;
  const value = parseFloat(m[1]);
  const isMinutes = /(\bmin\b|minute|mins)/i.test(String(text));
  return { value, isMinutes };
}

export function matchLog(text, habits, badHabits) {
  const lower = String(text).toLowerCase();
  const yesterday = /(\byesterday\b|\bkal\b)/i.test(String(text));
  let best = null;
  let bestLen = 0;
  const consider = (list, type) => {
    for (const item of list) {
      const names = [item.name, ...(item.aliases || [])].filter(Boolean).map((n) => n.toLowerCase());
      for (const n of names) {
        if (n && lower.includes(n) && n.length > bestLen) {
          best = { type, ref_id: item.id, name: item.name, item };
          bestLen = n.length;
        }
      }
    }
  };
  consider(habits || [], 'habit');
  consider(badHabits || [], 'bad_habit');

  const amountInfo = extractAmount(text);
  let amount = amountInfo ? amountInfo.value : null;
  if (best && best.item) {
    if (amount == null && best.item.default_amount != null) amount = best.item.default_amount;
    else if (amount == null) amount = 1;
  } else {
    amount = amount != null ? amount : 1;
  }
  return {
    type: best ? best.type : 'note',
    ref_id: best ? best.ref_id : null,
    name: best ? best.name : String(text).trim(),
    amount,
    isMinutes: amountInfo ? amountInfo.isMinutes : (best && best.item && best.item.unit === 'minutes'),
    matched: !!best,
    yesterday,
  };
}

// Suggest an emoji from a keyword; fallback is the first letter in a hexagon.
// Order: exact word → stemmed word (plurals/-ing/-ed) → longest substring.
export function suggestIcon(name) {
  const raw = String(name == null ? '' : name);
  const lower = raw.toLowerCase();
  const letter = (raw[0] || '•').toUpperCase();
  const make = (value) => ({ kind: 'emoji', value, fallback_letter: letter });
  const stem = (w) => w.replace(/(?:ing|ed|es|s)$/, '');
  const words = lower.split(/[^a-z0-9]+/).filter(Boolean);
  for (const w of words) {
    for (const c of [w, stem(w)]) {
      if (c && c.length >= 2 && EMOJI_KEYWORDS[c]) return make(EMOJI_KEYWORDS[c]);
    }
  }
  // Longest first so "basketball" beats "ball", "meditation" beats "meditate".
  const keys = Object.keys(EMOJI_KEYWORDS).sort((a, b) => b.length - a.length);
  for (const key of keys) {
    if (key.length >= 4 && lower.includes(key)) return make(EMOJI_KEYWORDS[key]);
  }
  return { kind: 'emoji', value: '', fallback_letter: letter };
}

// ---------------------------------------------------------------- §8.6 setup text parser
// No-AI setup still has to honour what the user typed: times ("wake around 9",
// "bed by 10:30"), work hours and a day off tomorrow must fill the draft instead
// of falling back to demo/default values.

const SETUP_HABIT_HINTS = [
  { keys: ['walk', 'walking', 'stroll', 'run', 'jog'], name: 'Walk', icon: '🚶', dir: 0, unit: 'minutes', def: 20, per: 0.1 },
  { keys: ['water', 'drink', 'hydrate', 'glass'], name: 'Water', icon: '💧', dir: 0, unit: 'glasses', def: 1, flat: 1, cap: 8 },
  { keys: ['medicine', 'meds', 'pill', 'medication'], name: 'Medicine', icon: '💊', dir: 0, def: 1, flat: 1, cap: 1 },
  { keys: ['quiet', 'meditat', 'pray', 'breathe'], name: 'Quiet time', icon: '🧘', dir: 1, unit: 'minutes', def: 10, per: 0.1 },
  { keys: ['read', 'reading', 'book', 'novel'], name: 'Read', icon: '📖', dir: 1, def: 1, flat: 1 },
  { keys: ['tidy', 'clean', 'chore', 'laundry', 'dish'], name: 'Tidy', icon: '🧹', dir: 3, def: 1, flat: 1 },
  { keys: ['knit', 'knitting', 'craft', 'crochet'], name: 'Knit', icon: '🧶', dir: 3, unit: 'minutes', def: 30, flat: 1 },
  { keys: ['call a friend'], name: 'Call a friend', icon: '📞', dir: 2, def: 1, flat: 1 },
];

// "9" -> 09:00, "10:30" -> 22:30 (eveningDefault), "7am"/"11pm" honoured.
export function parseClockMention(s, eveningDefault = false) {
  if (s == null) return null;
  const m = String(s).trim().toLowerCase().match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/);
  if (!m) return null;
  let h = parseInt(m[1], 10);
  const mm = m[2] ? parseInt(m[2], 10) : 0;
  if (h > 23 || mm > 59) return null;
  const ap = m[3];
  if (ap === 'pm') { if (h < 12) h += 12; }
  else if (ap === 'am') { if (h === 12) h = 0; }
  else if (eveningDefault && h < 12) { h += 12; }
  return h * 60 + mm;
}

function timeAfterKeyword(text, keyword, eveningDefault) {
  const lower = String(text || '').toLowerCase();
  const idx = lower.indexOf(keyword);
  if (idx === -1) return null;
  const window = lower.slice(idx, idx + 48);
  const m = window.match(/(\d{1,2}(?::\d{2})?\s*(?:am|pm)?)/);
  if (!m) return null;
  const minutes = parseClockMention(m[1], eveningDefault);
  return minutes == null ? null : minutes;
}

function workTimes(text) {
  const lower = String(text || '').toLowerCase();
  const idx = lower.indexOf('work');
  if (idx === -1) return null;
  const window = lower.slice(idx, idx + 64);
  const m = window.match(/(\d{1,2}(?::\d{2})?\s*(?:am|pm)?)\s*(?:to|until|till|[-–])\s*(\d{1,2}(?::\d{2})?\s*(?:am|pm)?)/);
  if (!m) return null;
  const start = parseClockMention(m[1], false);
  const end = parseClockMention(m[2], true);
  if (start == null || end == null) return null;
  return { start, end };
}

export function mentionsDayOff(text) {
  return /(day\s*off|off\s*day|day-off|holiday)/i.test(String(text || ''));
}

export function parseSetupText(text) {
  const wake = timeAfterKeyword(text, 'wake', false);
  const bed = timeAfterKeyword(text, 'bed', true);
  const leave = timeAfterKeyword(text, 'leave', false);
  const work = workTimes(text);
  return {
    wake: wake != null ? formatTime(wake) : null,
    bed: bed != null ? formatTime(bed) : null,
    leave: leave != null ? formatTime(leave) : null,
    workStart: work ? formatTime(work.start) : null,
    workEnd: work ? formatTime(work.end) : null,
    dayOffTomorrow: mentionsDayOff(text),
  };
}

// Build a reviewable draft from the user's own words, never from demo defaults.
export function draftSetupLocal(text) {
  const p = parseSetupText(text);
  const t = String(text || '').toLowerCase();
  const ic = (v, name) => ({ kind: 'emoji', value: v, fallback_letter: (name || '•')[0].toUpperCase() });
  const directions = [
    { name: 'Health', icon: ic('💚', 'Health'), weekly_target_honey: 15 },
    { name: 'Mind', icon: ic('🧠', 'Mind'), weekly_target_honey: 15 },
    { name: 'People', icon: ic('💛', 'People'), weekly_target_honey: 15 },
    { name: 'Home', icon: ic('🏡', 'Home'), weekly_target_honey: 15 },
  ];
  const anchors = [];
  if (p.wake) anchors.push({ kind: 'wake', time: p.wake, label: 'Wake' });
  if (p.leave) anchors.push({ kind: 'leave', time: p.leave, label: 'Leave' });
  if (p.bed) anchors.push({ kind: 'bed', time: p.bed, label: 'Bed' });
  const workWindow = (p.workStart && p.workEnd) ? { start: p.workStart, end: p.workEnd } : null;
  const habits = SETUP_HABIT_HINTS
    .filter((h) => h.keys.some((k) => t.includes(k)))
    .map((h) => ({
      name: h.name,
      icon: ic(h.icon, h.name),
      direction_index: h.dir,
      unit: h.unit || null,
      default_amount: h.def != null ? h.def : 1,
      honey_per_unit: h.per != null ? h.per : null,
      honey_flat: h.flat != null ? h.flat : (h.per == null ? 1 : null),
      daily_cap: h.cap || null,
      weekdays: [],
      preferred_time: null,
      slot: h.unit === 'minutes' ? 'morning' : 'any',
    }));
  const nextThings = habits.slice(0, 3).map((h) => ({ title: h.name, icon: h.icon, time: null, slot: h.slot }));
  return {
    directions,
    anchors,
    workWindow,
    habits,
    badHabits: [],
    goingOut: [],
    rewards: [],
    todos: [],
    nextThings,
    dayOffTomorrow: p.dayOffTomorrow,
  };
}

// ---------------------------------------------------------------- blocked time (F1)
// A "block" reserves a future date (or a time range on it). Whole-day blocks
// can also set a day type (Day off / Away). Blocks suppress plan items and
// pings inside the window and are shown on the History calendar.

export function blocksForDate(state, dateStr) {
  return (state.blocks || []).filter((b) => b.date === dateStr);
}

export function wholeDayBlock(state, dateStr) {
  return (state.blocks || []).find((b) => b.date === dateStr && (b.from == null || b.to == null)) || null;
}

// Return the block covering `minutes` (minutes since midnight) on `dateStr`,
// or null. A whole-day block covers everything.
export function blockedWindowFor(state, dateStr, minutes) {
  for (const b of blocksForDate(state, dateStr)) {
    if (b.from == null || b.to == null) return b;
    const from = parseTime(b.from);
    const to = parseTime(b.to);
    if (minutes >= from && minutes < to) return b;
  }
  return null;
}

// Remove plan items that fall inside a blocked window on that date.
export function applyBlocksToItems(items, state, dateStr) {
  const whole = wholeDayBlock(state, dateStr);
  return (items || []).filter((it) => {
    if (whole) return false;
    if (it.time == null) return true; // untimed items stay unless the whole day is blocked
    return !blockedWindowFor(state, dateStr, parseTime(it.time));
  });
}

// ---------------------------------------------------------------- validation (§8.1)

export function clampAmount(n) {
  const x = Number(n);
  if (!Number.isFinite(x)) return 0;
  return Math.min(999, Math.max(0, x));
}

export function isValidTime(t) {
  return typeof t === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
}

// Drop AI output fields whose referenced ids don't exist in the current data.
export function validateEntries(entries, habits, badHabits) {
  const habitIds = new Set((habits || []).map((h) => h.id));
  const badIds = new Set((badHabits || []).map((b) => b.id));
  return (entries || []).map((e) => {
    const out = { ...e };
    if (e.type === 'habit' && e.ref_id && !habitIds.has(e.ref_id)) { out.ref_id = null; out.type = 'note'; }
    if (e.type === 'bad_habit' && e.ref_id && !badIds.has(e.ref_id)) { out.ref_id = null; out.type = 'note'; }
    out.amount = clampAmount(e.amount);
    if (e.time && !isValidTime(e.time)) delete out.time;
    return out;
  });
}
