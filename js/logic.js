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
  treadmill: '🏃',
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
  puja: '🙏', pooja: '🙏', temple: '🛕', namaz: '🕌', mandir: '🛕',
  journal: '📓', journaling: '📓', diary: '📓', write: '📓', writing: '📓', likhna: '📓',
  read: '📖', reading: '📖', book: '📖', novel: '📖', kitaab: '📖',
  study: '📚', studying: '📚', learn: '📚', learning: '📚', padhai: '📚',
  music: '🎵', listen: '🎧', guitar: '🎸', piano: '🎹', sing: '🎤', singing: '🎤', gaana: '🎵',
  // self care & home
  shower: '🚿', bath: '🛁', wash: '🧼', brush: '🪥', teeth: '🪥', skincare: '🧴', skin: '🧴',
  hair: '💇', nails: '💅', manicure: '💅',
  tidy: '🧹', clean: '🧹', cleaning: '🧹', chores: '🧹', safai: '🧹', jhadu: '🧹', pocha: '🧹',
  laundry: '🧺', 'wash clothes': '🧺', dishes: '🍽️', 'make bed': '🛏',
  garden: '🪴', gardening: '🪴', plants: '🪴', 'water plants': '🪴',
  cook: '🍳', cooking: '🍳', meal: '🍳', 'meal prep': '🍳', khana: '🍛',
  food: '🍛', eat: '🍛', eating: '🍛', breakfast: '🍳', nashta: '🍳', nasta: '🍳',
  bread: '🍞', bake: '🍞', baking: '🍞',
  lunch: '🥗', dinner: '🍲', roti: '🫓', daal: '🍲', sabzi: '🥗', fruit: '🍎', phal: '🍎', milk: '🥛', doodh: '🥛',
  // water & health
  water: '💧', paani: '💧', drink: '💧', hydrate: '💧', glass: '💧', glasses: '💧',
  medicine: '💊', meds: '💊', pill: '💊', medication: '💊', dawa: '💊', dawai: '💊', goli: '💊', vitamins: '💊',
  // treats & snacks
  snack: '🍪', chocolate: '🍫', sugar: '🍬', sweets: '🍬', mithai: '🍬', cake: '🎂', 'ice cream': '🍦', icecream: '🍦',
  coffee: '☕', tea: '🍵', chai: '🍵', takeaway: '🥡', pizza: '🍕', burger: '🍔', chips: '🍟',
  biryani: '🍛', samosa: '🥟', ladoo: '🍬', dosa: '🥞', biscuit: '🍪', donut: '🍩', popcorn: '🍿',
  soap: '🧴', massage: '💆', spa: '🧖', movie: '🎬', film: '🎬', game: '🎮', clothes: '👕', shoes: '👟', handbag: '👜', jewellery: '💍',
  // social
  call: '📞', phone: '📞', friend: '📞', ring: '📞', family: '👨‍👩‍👧', meet: '🤝', meeting: '🤝',
  message: '💬', text: '💬', chat: '💬', visit: '🏠',
  'call a friend': '📞', 'phone a friend': '📞',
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
  // Devanagari (Hindi script) equivalents so suggestIcon and the local matcher
  // work in Hindi as well as Hinglish (§8.6).
  'पानी': '💧', 'दवा': '💊', 'दवाई': '💊', 'पढ़ना': '📖', 'किताब': '📖', 'सफाई': '🧹',
  'खाना': '🍛', 'सोना': '😴', 'चाय': '🍵', 'कॉफ़ी': '☕', 'चलना': '🚶', 'दौड़': '🏃',
  'योग': '🧘', 'ध्यान': '🧘', 'बुनाई': '🧶', 'फ़ोन': '📱', 'चाबी': '🔑', 'टिफ़िन': '🍱',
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
// times < 04:00 sit on the following calendar day (late-night/bed anchors).
export function anchorDateTime(hiveDayStr, timeMinutes) {
  const base = parseDateStr(hiveDayStr); // at 00:00
  if (timeMinutes >= 240) return addMinutes(base, timeMinutes);
  return addMinutes(base, 1440 + timeMinutes);
}

// Wake, leave and work-window anchors are same-morning times: a 03:30 wake or a
// 03:00–11:00 work window must resolve on the hive day itself so start < end and
// the window is usable (only late-night/bed times use anchorDateTime's +24h).
export function sameDayDateTime(hiveDayStr, timeMinutes) {
  return addMinutes(parseDateStr(hiveDayStr), timeMinutes);
}

// A bed anchor belongs to the end of the hive day. 00:00–03:59 resolves to the
// following calendar day (anchorDateTime already does that), and a daytime value
// (04:00–16:59, e.g. someone's "04:00" or "15:00") must also resolve to the
// next occurrence so a valid bed picker never disables every other mode (§6.1).
export function bedDateTime(hiveDayStr, timeMinutes) {
  const base = parseDateStr(hiveDayStr);
  if (timeMinutes < 240) return addMinutes(base, 1440 + timeMinutes); // late night
  if (timeMinutes < 17 * 60) return addMinutes(base, 1440 + timeMinutes); // daytime bed -> next day
  return addMinutes(base, timeMinutes); // 17:00–23:59 same day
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

// Work-window end in minutes, treating a stored end <= start (or an explicit
// overnight flag) as crossing midnight (§4.1 / §5.3). "9 to 5" is already
// normalised to 17:00 by workTimes, so an inverted pair means overnight.
function workEndMinutes(ww) {
  if (!ww || !ww.end) return null;
  const s = parseTime(ww.start);
  const e = parseTime(ww.end);
  if (ww.end_next_day || e <= s) return e + 1440;
  return e;
}

// opts: { wakeAccepted, leftHome, arrived, headingOutUntil } — Date/ms values.
export function getMode(state, now, opts = {}) {
  const D = hiveDateStr(now);
  const wd = weekdayIndex(D);
  const type = dayTypeFor(state, D);
  const homeDay = type === 'day_off' || type === 'away';
  const anchors = (state.anchors || []).filter((a) => (a.weekdays || []).includes(wd));
  const bed = anchors.find((a) => a.kind === 'bed');
  const leave = anchors.find((a) => a.kind === 'leave');
  // Work-window end governs Evening only on working out-days; Day off / Away
  // keep the Home-day rhythm and their own evening_start (§5.10 / §6.1).
  const ww = homeDay ? null : workWindowOn(state.workWindow, wd);
  const t = now.getTime();
  const wake = opts.wakeAccepted ? new Date(opts.wakeAccepted).getTime() : null;
  const left = opts.leftHome ? new Date(opts.leftHome).getTime() : null;
  const arrived = opts.arrived ? new Date(opts.arrived).getTime() : null;

  if (opts.headingOutUntil && t < opts.headingOutUntil) return 'before-leaving';

  if (bed) {
    const bedDT = bedDateTime(D, parseTime(bed.time)).getTime();
    if (t >= bedDT - 30 * 60000) return 'bedtime';
  }

  const eveningMin = ww ? workEndMinutes(ww) : parseTime((state.settings && state.settings.evening_start) || '17:00');
  if (t >= anchorDateTime(D, eveningMin).getTime()) return 'evening';

  if (isOutDay(state, D, wd)) {
    if (leave && !left) {
      const leaveDT = sameDayDateTime(D, parseTime(leave.time)).getTime();
      if (t >= leaveDT - 60 * 60000 && t < leaveDT + 30 * 60000) return 'before-leaving';
    }
    if (ww) {
      const workStart = sameDayDateTime(D, parseTime(ww.start)).getTime();
      const workEnd = sameDayDateTime(D, workEndMinutes(ww)).getTime();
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
  const anchorDT = sameDayDateTime(hiveDateStr(now), parseTime(wakeAnchorTime));
  return wakeDateTime.getTime() <= anchorDT.getTime() + 30 * 60000;
}

export function leaveOnTime(leaveDateTime, leaveAnchorTime, now) {
  if (!leaveDateTime || !leaveAnchorTime) return false;
  const anchorDT = sameDayDateTime(hiveDateStr(now), parseTime(leaveAnchorTime));
  return leaveDateTime.getTime() <= anchorDT.getTime();
}

export function arrivalOnTime(arrivalDateTime, workWindow, now) {
  if (!arrivalDateTime || !workWindow || !workWindow.start) return false;
  const startDT = sameDayDateTime(hiveDateStr(now), parseTime(workWindow.start));
  return arrivalDateTime.getTime() <= startDT.getTime() + 15 * 60000;
}

// ---------------------------------------------------------------- totals

export function totalHoney(logs) {
  return (logs || []).reduce((s, l) => s + (l.honey_delta || 0), 0);
}

export function honeyOnDay(logs, dateStr) {
  return (logs || []).filter((l) => l.date === dateStr).reduce((s, l) => s + (l.honey_delta || 0), 0);
}

// The hive day runs 04:00–04:00, so "so far" must compare times on a common
// day axis: minutes since 04:00 (00:00–03:59 belong to the still-open day).
function dayMinute(t) {
  const m = parseTime(t);
  return m < 240 ? m + 1440 : m;
}

// Honey earned so far today (logs without a time, or with time <= now).
export function honeySoFar(logs, dateStr, now) {
  const t = minutesSinceMidnight(now);
  const nowMin = t < 240 ? t + 1440 : t;
  return (logs || [])
    .filter((l) => l.date === dateStr && (!l.time || dayMinute(l.time) <= nowMin))
    .reduce((s, l) => s + (l.honey_delta || 0), 0);
}

// Logs on a day that have "happened" so far (untimed logs always count).
export function logsSoFar(logs, dateStr, now) {
  const t = minutesSinceMidnight(now);
  const nowMin = t < 240 ? t + 1440 : t;
  return (logs || []).filter((l) => l.date === dateStr && (!l.time || dayMinute(l.time) <= nowMin));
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
  // An Away day has its routine paused: do not fill it with scheduled pills.
  if (dayType === 'away') return [];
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
  // Day off keeps its home rhythm but is not a scheduled work/commute day; the
  // rules draft skips the bed anchor so it only lists habit pills.
  if (bed && dayType !== 'day_off' && items.length < 4) {
    items.push({
      title: bed.label || 'Bed',
      icon: bed.icon || { kind: 'emoji', value: '😴' },
      time: bed.time,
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
  return (logs || [])
    .filter((l) => l.date === dateStr && l.type === 'bad_habit' && l.ref_id === badHabitId)
    .reduce((s, l) => s + (l.amount || 1), 0);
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

  // Patterns must cover the same 7 non-away days as the rest of the review, and
  // times that straddle midnight (bed at 00:30) are averaged on a common day
  // axis (minutes since 04:00) so 23:00 + 00:30 never becomes 11:45.
  const hMin = (t) => (t < 240 ? t + 1440 : t);
  const avgMin = (list) => Math.round(list.reduce((a, b) => a + b, 0) / list.length);
  // Wake times never cross midnight (03:45 is 03:45, not 27:45); only bed times
  // use the 04:00 day axis (§6.8).
  const wakeTimes = scoped.filter((l) => l.type === 'wake_time' && l.time).map((l) => parseTime(l.time));
  const bedTimes = scoped.filter((l) => l.type === 'sleep_time' && l.time).map((l) => hMin(parseTime(l.time)));
  const patterns = [];
  if (wakeTimes.length >= 2) {
    patterns.push(`Average wake time · ${formatTime(avgMin(wakeTimes))}`);
  }
  if (bedTimes.length >= 2) {
    patterns.push(`Average bed time · ${formatTime(avgMin(bedTimes))}`);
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

export function directionWeeklyHoney(logs, directionId, weekStart, state = null) {
  // Away days are excluded from Hive combs and review (§5.10 / §5.11).
  const awayDates = new Set(((state && state.dayStates) || []).filter((d) => d.type === 'away').map((d) => d.date));
  return (logs || [])
    .filter((l) => l.direction_id === directionId && l.date >= weekStart && l.date <= addDaysStr(weekStart, 6) && l.honey_delta > 0 && !awayDates.has(l.date))
    .reduce((s, l) => s + l.honey_delta, 0);
}

export function directionProgress(honey, weeklyTarget) {
  return weeklyTarget > 0 ? honey / weeklyTarget : 0;
}

export function todayDirection(logs, directions, dateStr, state = null) {
  // Away days are excluded from the Hive footer too (§5.10).
  const awayDates = new Set(((state && state.dayStates) || []).filter((d) => d.type === 'away').map((d) => d.date));
  const today = (logs || []).filter((l) => l.date === dateStr && l.honey_delta > 0 && l.direction_id && !awayDates.has(l.date));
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
  const s = String(text);
  // An ordinal ("2nd coffee", "3rd glass") identifies which occurrence, not how
  // many; skip it so the amount falls back to the habit's default (§6.2 / §8.6).
  const m = s.match(/(\d+(?:\.\d+)?)(?!\s*(?:st|nd|rd|th)\b)/);
  if (!m) return null;
  let value = parseFloat(m[1]);
  const isMinutes = /\b(min|mins|minute|minutes)\b/i.test(s);
  const isHours = /\b(hour|hours|hr|hrs|ghanta|ghante)\b/i.test(s);
  const isCount = /\b(times|time|glass|glasses|cup|cups|rep|reps|serving|servings)\b/i.test(s);
  // A stated non-minute unit (km, pages, litres, steps, strokes…) must not be
  // silently reinterpreted as minutes just because the habit's unit is minutes.
  const isOther = /\b(km|kms|kilometers?|kilometres?|pages?|litres?|liters?|bottles?|miles?|steps?|strokes?|lengths?|sets?|rounds?|fruits?|meals?|pushups?)\b/i.test(s);
  if (isHours) value = value * 60;
  return { value, isMinutes: isMinutes || isHours, isCount, isOther, unit: isMinutes || isHours ? 'minutes' : isCount ? 'count' : isOther ? 'other' : null };
}

// A word-boundary matcher: the term must appear as a whole word (with a plain
// -s/-es/-d/-ed/-ing inflection), never as a substring of a longer word, so
// "Run" doesn't match "brunch" and "Read" doesn't match "already"/"ready".
function wordRegex(term) {
  const esc = String(term).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^a-z0-9\\u0900-\\u097F])${esc}(?:ing|ed|es|s|d)?(?=$|[^a-z0-9\\u0900-\\u097F])`, 'i');
}

export function hasWord(text, term) {
  return wordRegex(term).test(String(text || ''));
}

function findNameMatch(lower, term) {
  const m = wordRegex(term).exec(lower);
  return m ? { index: m.index + m[1].length, len: m[2].length } : null;
}

const NEGATION_RE = /^(?:not|no|never|didn'?t|dont|don'?t|doesn'?t|haven'?t|hasn'?t|without|skip|skipped|skipping|miss|missed|missing|avoid|avoided|avoiding|stop|stopped|stopping|nahi|nai|nhi|mat|bina)$/i;

function negatedBefore(lower, index) {
  let before = lower.slice(0, index).trim();
  if (!before) return false;
  // A "but" starts a new claim, so an earlier negation can't leak across it.
  before = before.split(/\bbut\b/).pop();
  const tokens = before.split(/[^a-z0-9\u0900-\u097F']+/).filter(Boolean);
  return tokens.slice(-4).some((tok) => NEGATION_RE.test(tok));
}

// Hinglish post-positional negation: "walk nahi kiya", "dawa nahi li", "walk mat karo".
function negatedAfter(lower, index, len) {
  const after = lower.slice(index + len);
  return /^\s*(?:nahi|nai|nhi|mat|bina)\b/.test(after)
    || /\b(?:nahi|nai|nhi|mat)\s+(?:kiya|liya|li|karna|karta|karti|kar|ki)\b/.test(after);
}

// A clock time inside logging text: "at/around/by/from H[:MM] [am|pm]",
// "H[:MM] [am|pm]", or "H baje". Returns { minutes, span } or null.
export function extractClockTime(text) {
  const s = String(text).toLowerCase();
  let m = s.match(/\b(?:at|around|by|from)\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/);
  if (m) return { minutes: clockToMin(m[1], m[2], m[3]), span: m[0] };
  m = s.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/);
  if (m) return { minutes: clockToMin(m[1], m[2], m[3]), span: m[0] };
  m = s.match(/(\d{1,2})\s*(?:baje|bajke)\b/);
  if (m) return { minutes: clockToMin(m[1], null, null), span: m[0] };
  return null;
}

function clockToMin(hs, mm, ap) {
  let h = parseInt(hs, 10);
  const m = mm ? parseInt(mm, 10) : 0;
  if (h > 23 || m > 59) return 0;
  if (ap === 'pm') { if (h < 12) h += 12; }
  else if (ap === 'am') { if (h === 12) h = 0; }
  return h * 60 + m;
}

export function matchLog(text, habits, badHabits) {
  const lower = String(text).toLowerCase();
  const yesterday = /(\byesterday\b|\bkal\b)/i.test(String(text));
  let best = null;
  const consider = (list, type) => {
    for (const item of list || []) {
      const names = [item.name, ...(item.aliases || [])].filter(Boolean).map((n) => n.toLowerCase());
      for (const n of names) {
        const m = findNameMatch(lower, n);
        if (m && n.length > (best ? best.len : 0)) {
          best = { type, ref_id: item.id, name: item.name, item, len: n.length, index: m.index, negated: negatedBefore(lower, m.index) };
        }
      }
    }
  };
  consider(habits, 'habit');
  consider(badHabits, 'bad_habit');

  const negated = best ? (best.negated || negatedAfter(lower, best.index, best.len)) : false;
  let matched = !!best && !negated;
  // A clock time in the clause is stored as the entry time and stripped so it
  // is never mistaken for an amount ("medicine at 8am" → time 08:00, not ×8).
  let time = null;
  let amountText = text;
  const clock = extractClockTime(text);
  if (clock && clock.span) {
    time = formatTime(clock.minutes);
    amountText = String(text).replace(clock.span, ' ');
  }
  const amountInfo = extractAmount(amountText);
  let amount = amountInfo ? amountInfo.value : null;
  let unit = matched && best.item ? (best.item.unit || null) : null;
  let unitConflict = false;
  if (matched && best.item) {
    if (amount == null) amount = best.item.default_amount != null ? best.item.default_amount : 1;
    if (amountInfo) {
      if (amountInfo.isOther) {
        // A stated distance/count unit must not be silently reinterpreted as
        // the habit's minutes unit (§6.2 / §8.6).
        unitConflict = true; amount = null; unit = amountInfo.unit;
      } else if (amountInfo.isCount && best.item.unit === 'minutes') {
        unit = 'count';
      } else if (amountInfo.isMinutes && best.item.unit && best.item.unit !== 'minutes') {
        unitConflict = true; amount = null; unit = 'minutes';
      }
    }
  } else {
    amount = amount != null ? amount : 1;
  }
  if (unitConflict) matched = false;
  let isMinutes;
  if (amountInfo && amountInfo.isMinutes) isMinutes = true;
  else if (amountInfo) isMinutes = false; // count/other units are never minutes
  else isMinutes = matched && best.item && best.item.unit === 'minutes';

  return {
    type: matched ? best.type : 'note',
    ref_id: matched ? best.ref_id : null,
    name: matched || unitConflict ? best.name : String(text).trim(),
    amount,
    isMinutes,
    unit,
    unitConflict,
    time,
    matched,
    negated,
    yesterday,
  };
}

// Split free text into clauses so "walk 20 min and 2 waters" yields one entry
// per action (§8.6). Accepts hint-chip joins ('·'), dictation line breaks,
// '&', '/', and Hinglish connectors (aur, phir, uske baad). Bare "baad" is
// NOT a connector (it's the postposition "after meal"), so "dawai khane ke
// baad 2 pills" stays one clause.
export function splitClauses(text) {
  return String(text)
    .split(/\s*(?:,|;|[·\n|&/]|\band\b|\bthen\b|\balso\b|\bplus\b|\baur\b|\bphir\b|\buske\s+baad\b|\biske\s+baad\b|(?<=[.!?])\s+)\s*/i)
    .map((s) => s.trim().replace(/[.!?]+$/, ''))
    .filter(Boolean);
}

// Collect every non-overlapping item hit in one clause (longest match first),
// bind the nearest unclaimed number to each hit, and detect its unit. Used by
// localParse so "2 glasses of water after medicine" logs both items (§8.6).
export function matchLogAll(text, habits, badHabits) {
  let lower = String(text).toLowerCase();
  const yesterday = /(\byesterday\b|\bkal\b)/i.test(String(text));
  let time = null;
  const clock = extractClockTime(text);
  if (clock && clock.span) {
    time = formatTime(clock.minutes);
    const idx = lower.indexOf(clock.span.toLowerCase());
    if (idx >= 0) lower = lower.slice(0, idx) + ' '.repeat(clock.span.length) + lower.slice(idx + clock.span.length);
  }
  const hits = [];
  const collect = (list, type) => {
    for (const item of list || []) {
      const names = [item.name, ...(item.aliases || [])].filter(Boolean).map((n) => n.toLowerCase());
      for (const n of names) {
        const re = new RegExp(wordRegex(n).source, 'gi');
        let m;
        while ((m = re.exec(lower))) {
          const index = m.index + m[1].length;
          hits.push({ type, ref_id: item.id, name: item.name, item, len: n.length, index, negated: negatedBefore(lower, index) || negatedAfter(lower, index, n.length) });
          if (re.lastIndex <= index + n.length) re.lastIndex = index + n.length + 1;
        }
      }
    }
  };
  collect(habits, 'habit');
  collect(badHabits, 'bad_habit');
  hits.sort((a, b) => (b.len - a.len) || (a.index - b.index));
  const chosen = [];
  let sawNegated = false;
  for (const h of hits) {
    if (h.negated) { sawNegated = true; continue; }
    if (chosen.some((c) => h.index < c.index + c.len && c.index < h.index + h.len)) continue;
    chosen.push(h);
  }
  chosen.sort((a, b) => a.index - b.index);

  const numberMatches = [...lower.matchAll(/(\d+(?:\.\d+)?)(?!\s*(?:st|nd|rd|th)\b)/g)];
  const claimed = new Set();
  const UNIT_AFTER = /^(min|mins|minute|minutes|hour|hours|hr|hrs|ghanta|ghante|km|kms|kilometers?|kilometres?|pages?|litres?|liters?|bottles?|miles?|steps?|strokes?|lengths?|reps?|times|time|glass|glasses|cup|cups|rep|serving|servings)\b/i;
  const unitWordAt = (idx) => {
    const m = lower.slice(idx).match(/^\s*([a-z]+)/);
    return m && UNIT_AFTER.test(m[1]) ? m[1].toLowerCase() : null;
  };

  const entries = chosen.map((h) => {
    let best = null;
    let bestDist = Infinity;
    for (let i = 0; i < numberMatches.length; i += 1) {
      if (claimed.has(i)) continue;
      const nm = numberMatches[i];
      const nStart = nm.index;
      const nEnd = nm.index + nm[0].length;
      let dist;
      if (nStart >= h.index + h.len) dist = nStart - (h.index + h.len);
      else if (nEnd <= h.index) dist = h.index - nEnd;
      else dist = 0;
      if (dist < bestDist) { bestDist = dist; best = i; }
    }
    let amount = null;
    let unitWord = null;
    if (best != null && bestDist <= 24) {
      claimed.add(best);
      const nm = numberMatches[best];
      amount = parseFloat(nm[1]);
      unitWord = unitWordAt(nm.index + nm[0].length);
    }
    const isMinutes = unitWord === 'min' || unitWord === 'mins' || unitWord === 'minute' || unitWord === 'minutes' || unitWord === 'hour' || unitWord === 'hours' || unitWord === 'hr' || unitWord === 'hrs' || unitWord === 'ghanta' || unitWord === 'ghante';
    const isCount = /^(times|time|glass|glasses|cup|cups|rep|reps|serving|servings)$/.test(unitWord || '');
    const isOther = !!unitWord && !isMinutes && !isCount;
    let unit = h.item.unit || null;
    let unitConflict = false;
    if (isOther && h.item.unit === 'minutes') { unitConflict = true; amount = null; unit = 'other'; }
    else if (isCount && h.item.unit === 'minutes') unit = 'count';
    if (amount == null) amount = h.item.default_amount != null ? h.item.default_amount : 1;
    return {
      type: h.type, ref_id: h.ref_id, name: h.name,
      amount, isMinutes: unit === 'minutes', unit, unitConflict,
      yesterday, time,
    };
  });
  return { entries, negated: sawNegated && entries.length === 0 };
}

// The local no-AI parse: one entry per matched clause, with the amount bound to
// its own clause. Unmatched clauses are left for the caller to propose (§8.6).
export function matchLogEntries(text, habits, badHabits) {
  const entries = [];
  for (const clause of splitClauses(text)) {
    const { entries: hits } = matchLogAll(clause, habits, badHabits);
    for (const m of hits) {
      if (m.unitConflict) continue;
      entries.push({
        type: m.type, ref_id: m.ref_id, name: m.name, amount: m.amount,
        isMinutes: m.isMinutes, yesterday: m.yesterday, time: m.time,
      });
    }
  }
  return entries;
}

const TASK_CUE_RE = /(^|\s)(todo|todos|task|tasks|remind\s+me)\b/i;

function taskFromClause(cl) {
  const title = String(cl).replace(/\b(tomorrow|tmrw|kal)\b\s*$/i, '').trim() || String(cl).trim();
  const bucket = /\b(now|today|asap)\b/i.test(cl) ? 'now' : 'later';
  return { title, bucket };
}

// Full local parse: matched entries plus the clauses nothing matched, so a
// caller can propose every piece instead of silently dropping a clause (§8.6).
export function localParse(text, habits, badHabits) {
  const entries = [];
  const unmatched = [];
  const mismatches = [];
  const tasks = [];
  for (const clause of splitClauses(text)) {
    const { entries: hits, negated } = matchLogAll(clause, habits, badHabits);
    const matchedHits = hits.filter((m) => !m.unitConflict);
    const conflicts = hits.filter((m) => m.unitConflict);
    for (const m of matchedHits) {
      entries.push({
        type: m.type, ref_id: m.ref_id, name: m.name, amount: m.amount,
        isMinutes: m.isMinutes, yesterday: m.yesterday, time: m.time, clause,
      });
    }
    for (const m of conflicts) {
      mismatches.push({ name: m.name, unit: m.unit, kind: 'habit', existing: true });
    }
    if (!matchedHits.length && !conflicts.length && !negated) {
      if (TODO_VERB_RE.test(clause) || TASK_CUE_RE.test(clause)) tasks.push(taskFromClause(clause));
      else unmatched.push(clause);
    }
  }
  return { entries, unmatched, mismatches, tasks };
}

// Turn an unmatched clause into a clean new-habit proposal: strip the typed
// number and its unit word from the name, and carry the amount/unit with it.
export function proposalFromClause(text) {
  let s = String(text || '').trim();
  // A date word must never become part of the new item's name (§8.6).
  s = s.replace(/\b(yesterday|kal)\b/gi, ' ').replace(/\s+/g, ' ').trim();
  const m = s.match(/(\d+(?:\.\d+)?)[\s-]*(min|mins|minute|minutes|hour|hours|hr|hrs|km|kms|kilometers?|kilometres?|pages?|litres?|liters?|bottles?|glasses|glass|cups|cup|times|time|steps?|strokes?|lengths?|reps?)?\b/i);
  if (!m) return { name: s, amount: null, unit: null, isMinutes: null };
  let amount = parseFloat(m[1]);
  const rawUnit = (m[2] || '').toLowerCase();
  const isMinutes = /(min|mins|minute|minutes|hour|hours|hr|hrs)/.test(rawUnit);
  const isHours = /(hour|hours|hr|hrs)/.test(rawUnit);
  if (isHours) amount = amount * 60;
  const name = (s.slice(0, m.index) + ' ' + s.slice(m.index + m[0].length)).replace(/\s+/g, ' ').trim();
  const unit = isMinutes ? 'minutes' : ((rawUnit === 'glasses' || rawUnit === 'glass') ? 'glasses' : (rawUnit || null));
  return { name: name || s, amount, unit, isMinutes: isMinutes ? true : (rawUnit ? false : null) };
}

// Suggest an emoji from a keyword; fallback is the first letter in a hexagon.
// Collect every keyword hit (multi-word phrases included) and pick the longest,
// so "make bed" beats "bed", "water the plants" beats "water", "video game"
// beats "video", and "lunch box" beats "lunch".
export function suggestIcon(name) {
  const raw = String(name == null ? '' : name);
  const lower = raw.toLowerCase();
  const letter = (raw[0] || '•').toUpperCase();
  const make = (value) => ({ kind: 'emoji', value, fallback_letter: letter });
  const stem = (w) => w.replace(/(?:ing|ed|es|s)$/, '');
  const matches = [];
  const keys = Object.keys(EMOJI_KEYWORDS);
  // Whole-phrase containment (multi-word keys first).
  for (const key of keys) {
    if (key.includes(' ') && lower.includes(key)) matches.push(key);
  }
  // Exact and stemmed single words (allows plurals/-ing/-ed).
  const words = lower.match(/[a-z0-9\u0900-\u097F]+/g) || [];
  for (const w of words) {
    for (const c of [w, stem(w)]) {
      if (c && c.length >= 2 && EMOJI_KEYWORDS[c] && !matches.includes(c)) matches.push(c);
    }
  }
  // Word-start longest match (>=4 chars) so "basketball" keeps its own icon
  // while "bread"/"treadmill" do not borrow "read"'s book (§8.6).
  for (const w of words) {
    for (const key of keys) {
      if (!key.includes(' ') && key.length >= 4 && w.startsWith(key) && !matches.includes(key)) matches.push(key);
    }
  }
  if (matches.length) {
    matches.sort((a, b) => b.length - a.length);
    return make(EMOJI_KEYWORDS[matches[0]]);
  }
  return { kind: 'emoji', value: '', fallback_letter: letter };
}

// ---------------------------------------------------------------- §8.6 setup text parser
// No-AI setup still has to honour what the user typed: times ("wake around 9",
// "bed by 10:30"), work hours and a day off tomorrow must fill the draft instead
// of falling back to demo/default values.

// "9" -> 09:00, "10:30" -> 22:30 (eveningDefault), "7am"/"11pm" honoured.
// For an eveningDefault time, 12 means midnight (00:00) and 1–5 stay as the
// early-morning hours, while 6–11 shift to the evening — so "bed at 1" is 01:00
// and "bed at 12" is 00:00, never noon/13:00.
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
  else if (eveningDefault) {
    if (h === 12) h = 0;
    else if (h >= 6 && h < 12) h += 12;
  }
  return h * 60 + mm;
}

// Parse a clock token that may carry an explicit period of day: "6 in the
// evening", "9 in the morning", "7 at night", "shaam 6". The period forces the
// am/pm reading instead of the habit's default slot (§4.1 / §8.6).
function parseFlexTime(s, eveningDefault = false) {
  const str = String(s).toLowerCase().replace(/\bbaje\b/g, '').replace(/\btak\b/g, '').replace(/\bat\b/g, ' ').trim();
  const m = str.match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s*(?:in\s+the\s+)?(morning|afternoon|evening|night)?$/);
  if (!m) return null;
  let h = parseInt(m[1], 10);
  const mm = m[2] ? parseInt(m[2], 10) : 0;
  if (h > 23 || mm > 59) return null;
  const ap = m[3];
  const period = m[4];
  if (ap === 'pm') { if (h < 12) h += 12; }
  else if (ap === 'am') { if (h === 12) h = 0; }
  else if (period === 'morning') { if (h === 12) h = 0; }
  else if (period === 'evening' || period === 'night') { if (h === 12) h = 0; else if (h < 12) h += 12; }
  else if (period === 'afternoon') { if (h >= 1 && h <= 5) h += 12; }
  else if (eveningDefault) { if (h === 12) h = 0; else if (h >= 6 && h < 12) h += 12; }
  return h * 60 + mm;
}

// A clock time inside one clause: an explicit "at/around/by" (or Hinglish
// "baje"), an am/pm time, a bare number plus a period word, or a bare number
// that is the first/last token with no following noun/unit (§4.1 / §8.6).
function timeFromClause(clause, eveningDefault) {
  const lower = String(clause).toLowerCase();
  let m = lower.match(/(\d{1,2})\s*(?:baje|bajke)\b/);
  if (m) {
    // "shaam 6 baje" / "raat 9 baje" force pm; "subah 6 baje" forces am.
    if (/(evening|night|raat|shaam|sham|dopahar)/.test(lower)) return parseFlexTime(`${m[1]} pm`);
    if (/(morning|subah|savera)/.test(lower)) return parseFlexTime(`${m[1]} am`);
    return parseClockMention(m[1], eveningDefault);
  }
  m = lower.match(/\b(?:at|around|by|about|~)\s*(\d{1,2}(?::\d{2})?\s*(?:am|pm)?\s*(?:in\s+the\s+)?(?:morning|afternoon|evening|night)?)/);
  if (m) { const r = parseFlexTime(m[1], eveningDefault); if (r != null) return r; }
  m = lower.match(/\b(\d{1,2}(?::\d{2})?\s*(?:am|pm))\b/);
  if (m) return parseClockMention(m[1], false);
  m = lower.match(/(?:^|\s)(\d{1,2}(?::\d{2})?)\s*(?:in\s+the\s+)?(morning|afternoon|evening|at\s+night|night)\b/);
  if (m) { const r = parseFlexTime(`${m[1]} ${m[2] === 'at night' ? 'night' : m[2]}`); if (r != null) return r; }
  // Only a bare number at the very end of the clause (with no following noun or
  // unit) is a clock hour; "walk 5 km" / "read 10 pages" must not become 05:00.
  m = lower.match(/(?:^|\s)(\d{1,2}(?::\d{2})?)\s*$/);
  if (m && !/(?:min|mins|minute|minutes|hour|hours|hr|hrs|glass|glasses|cup|cups|times|time|km|kms|kilometers?|kilometres?|pages?|litres?|liters?|bottles?|fruits?|reps?|steps?|meals?|pushups?|stretches?|strokes?|lengths?)\b/.test(lower)) {
    return parseClockMention(m[1], eveningDefault);
  }
  return null;
}

function workTimes(clause) {
  const lower = String(clause).toLowerCase();
  if (!/(work|office|job|kaam)\b/.test(lower)) return null;
  // Accept "to/until/till" and Hinglish "se"; each clock token may carry am/pm,
  // "baje", or an explicit period ("9 in the morning to 5 in the evening").
  const CLOCK = String.raw`(\d{1,2}(?::\d{2})?\s*(?:am|pm)?(?:\s*baje)?(?:\s*in\s+the\s+)?(?:morning|afternoon|evening|night)?)`;
  const m = lower.match(new RegExp(`${CLOCK}\\s*(?:to|until|till|se|[-–])\\s*${CLOCK}`));
  if (!m) return null;
  const start = parseFlexTime(m[1]);
  let end = parseFlexTime(m[2]);
  if (start == null || end == null) return null;
  const endHasAP = /(am|pm)\b/.test(m[2]);
  let endNextDay = false;
  if (!endHasAP && end <= start) {
    // "9 to 5" means 09:00–17:00: a bare end earlier than the start is the
    // afternoon, not the next morning.
    end += 720;
  } else if (endHasAP && end <= start) {
    // "9pm to 5am" stays 21:00–05:00 and crosses midnight (§4.1).
    endNextDay = true;
  }
  if (end >= 1440) end -= 1440;
  return { start, end, end_next_day: endNextDay };
}

// "leave home / leave the house / leave for work or college / head out to work"
// set the leave anchor; "leave work at 6" and "off to work" must not.
function isLeaveHome(lower) {
  if (/\bleave\s+work\b/.test(lower)) return false;
  if (/(off\s+to\s+(?:work|school|college|the\s+office|office))/.test(lower)) return false;
  return /(?:leave\s+(?:home|the\s+house|for\s+(?:work|office|the\s+office|college|school|class))|head\s*(?:out|off|to\s+(?:work|office|college|school))|go\s+to\s+(?:work|office|college|school)|set\s+off|go\s+out|leave\s+(?:at|by|around|about)|nikal(?:ta|ti|na|ne)?)/.test(lower);
}

// Day-off extraction (§5.10 / §8.2): only a future day off marks a date;
// negations, past tense and "off work/school at <time>" never do.
const DAYOFF_NEG = /(^|\s)(no|not|nahi|nai|nhi|isn'?t|won'?t|can'?t|cannot|cant)\b/;
const DAYOFF_PAST = /(^|\s)(was|had|yesterday)\b|\b(thi|tha|thay|thhe|hogi|hogayee)\b/;
// "I'm off to work at 8" / "off for school" are about going, not a day off.
const OFF_TO_GUARD = /(off\s+to\s+(?:work|school|college|the\s+office|office)|off\s+for\s+(?:work|school))\b/;

function sentences(text) {
  return String(text).split(/(?<=[.!?])\s+|\n+/).map((s) => s.trim()).filter(Boolean);
}

export function dayOffTomorrow(text) {
  for (const sent of sentences(text)) {
    const joined = sent.replace(/,/g, ' ').toLowerCase();
    if (DAYOFF_NEG.test(joined)) continue;
    if (DAYOFF_PAST.test(joined)) continue;
    if (/(off\s+(work|school|college))\s+(at|by)/.test(joined)) continue;
    if (OFF_TO_GUARD.test(joined)) continue;
    const hasTomorrow = /(^|\s)(tomorrow|tmrw|kal)\b/.test(joined);
    const hasDayOff = /(day\s*off|off\s*day|day-off|holiday|chhutti|chutti|avkash|\boff\b)/.test(joined);
    if (hasTomorrow && hasDayOff) return true;
  }
  return false;
}

function resolveDayOffDate(lower, todayStr) {
  if (/(^|\s)(today|aaj)\b/.test(lower)) return todayStr;
  if (/(^|\s)(tomorrow|tmrw|kal)\b/.test(lower)) return addDaysStr(todayStr, 1);
  const wdMap = { sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6 };
  for (const [name, wd] of Object.entries(wdMap)) {
    if (new RegExp(`(^|\\s)${name}\\b`).test(lower)) {
      for (let i = 0; i <= 14; i += 1) {
        const d = addDaysStr(todayStr, i);
        if (weekdayIndex(d) === wd) return d;
      }
    }
  }
  return null; // "next month", "yesterday", etc. — out of the 14-day window or past
}

const MONTH_NAMES = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };

// Iterate real calendar dates from (mon1, d1) to (mon2, d2), trying the current
// year and year+1, keeping only dates within today..today+14 (§5.10 / §8.3).
function collectDateRange(mon1, d1, mon2, d2, todayStr) {
  const out = new Set();
  const y0 = parseInt(todayStr.slice(0, 4), 10);
  for (const year of [y0, y0 + 1]) {
    const start = new Date(year, mon1, d1);
    let end = new Date(year, mon2, d2);
    if (end < start) end = new Date(year + 1, mon2, d2);
    let cur = new Date(start);
    let guard = 0;
    while (cur <= end && guard < 40) {
      const ds = toDateStr(cur);
      if (ds >= todayStr && ds <= addDaysStr(todayStr, 14)) out.add(ds);
      cur = new Date(cur.getFullYear(), cur.getMonth(), cur.getDate() + 1);
      guard += 1;
    }
  }
  return [...out].sort();
}

// "away 24-26 Dec" / "travel Dec 24 to 26" / "30 Dec to 2 Jan": every date in
// the range that falls within today..today+14, across month/year boundaries.
function dateRangeFromClause(lower, todayStr) {
  let m = lower.match(/(\d{1,2})\s*[-–]\s*(\d{1,2})\s*(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/i);
  if (m) {
    const mon = MONTH_NAMES[m[3].toLowerCase()];
    const out = collectDateRange(mon, parseInt(m[1], 10), mon, parseInt(m[2], 10), todayStr);
    return out.length ? out : null;
  }
  m = lower.match(/(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\s+(\d{1,2})\s*(?:to|till|[-–])\s*(\d{1,2})/i);
  if (m) {
    const mon = MONTH_NAMES[m[1].toLowerCase()];
    const out = collectDateRange(mon, parseInt(m[2], 10), mon, parseInt(m[3], 10), todayStr);
    return out.length ? out : null;
  }
  m = lower.match(/(\d{1,2})\s*(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\s*(?:to|till|[-–])\s*(\d{1,2})\s*(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/i);
  if (m) {
    const out = collectDateRange(MONTH_NAMES[m[2].toLowerCase()], parseInt(m[1], 10), MONTH_NAMES[m[4].toLowerCase()], parseInt(m[3], 10), todayStr);
    return out.length ? out : null;
  }
  return null;
}

// Typed day-off/away extraction per sentence, so "Tomorrow, a day off" and
// "Friday, I'm off" resolve the date from the neighbouring comma-clause (§5.10).
function dayTypeDates(text, todayStr) {
  const dayOff = new Set();
  const away = new Set();
  for (const sent of sentences(text)) {
    const clauses = sent.split(/\s*(?:,|;|\band\b|\baur\b)\s*/).map((s) => s.trim()).filter(Boolean);
    let carry = null;
    for (let i = 0; i < clauses.length; i += 1) {
      const cl = clauses[i].toLowerCase();
      if (DAYOFF_NEG.test(cl) || DAYOFF_PAST.test(cl)) { carry = null; continue; }
      if (/(off\s+(work|school|college))\s+(at|by)/.test(cl)) { carry = null; continue; }
      if (OFF_TO_GUARD.test(cl)) { carry = null; continue; }
      const isAway = /\b(away|travel|vacation|trip)\b/.test(cl);
      const hasDayOff = /(day\s*off|off\s*day|day-off|holiday|chhutti|chutti|avkash|\boff\b)/.test(cl);
      if (isAway || hasDayOff) carry = isAway ? 'away' : 'day_off';
      if (!carry) continue;
      const target = carry === 'away' ? away : dayOff;
      const range = dateRangeFromClause(cl, todayStr);
      if (range) { for (const d of range) target.add(d); continue; }
      let date = resolveDayOffDate(cl, todayStr);
      if (!date && i > 0) date = resolveDayOffDate(clauses[i - 1], todayStr);
      if (!date && i + 1 < clauses.length) date = resolveDayOffDate(clauses[i + 1], todayStr);
      if (date) target.add(date);
      if (!isAway && !hasDayOff && /(working|work\s+day|going\s+to\s+work|office)/.test(cl)) carry = null;
    }
  }
  return { dayOffDates: [...dayOff].sort(), awayDates: [...away].sort() };
}

export function dayOffDates(text, todayStr) {
  if (!todayStr) return [];
  return dayTypeDates(text, todayStr).dayOffDates;
}

export function awayDates(text, todayStr) {
  if (!todayStr) return [];
  return dayTypeDates(text, todayStr).awayDates;
}

export function parseSetupText(text, todayStr) {
  const clauses = splitClauses(text);
  let wake = null;
  let bed = null;
  let leave = null;
  let workStart = null;
  let workEnd = null;
  let workEndNextDay = false;
  for (const clause of clauses) {
    const lower = clause.toLowerCase();
    if (wake == null) {
      const m = lower.match(/(^|\s)(wake|woke|get\s*up|uth|uthna|uthta|uthti|jag|jagna|jagta|jagti)\b/);
      if (m) wake = timeFromClause(lower.slice(m.index), false);
    }
    if (bed == null) {
      const m = lower.match(/(^|\s)(bed\s*time|bedtime|bed|sleep|sone|sona|sot|sota|soti|so\s*jao)\b/);
      if (m && !/make\s+(the\s+)?bed/.test(lower)) bed = timeFromClause(lower.slice(m.index), true);
    }
    if (leave == null && isLeaveHome(lower)) {
      const m = lower.match(/(?:leave|head|go\s+to|nikal)/);
      leave = timeFromClause(lower.slice(m ? m.index : 0), false);
    }
    const ww = workTimes(lower);
    if (ww && workStart == null) { workStart = ww.start; workEnd = ww.end; workEndNextDay = !!ww.end_next_day; }
  }
  const dd = todayStr ? dayTypeDates(text, todayStr) : { dayOffDates: [], awayDates: [] };
  return {
    wake: wake != null ? formatTime(wake) : null,
    bed: bed != null ? formatTime(bed) : null,
    leave: leave != null ? formatTime(leave) : null,
    workStart: workStart != null ? formatTime(workStart) : null,
    workEnd: workEnd != null ? formatTime(workEnd) : null,
    workEndNextDay,
    dayOffTomorrow: dayOffTomorrow(text),
    dayOffDates: dd.dayOffDates,
    awayDates: dd.awayDates,
  };
}

const HABIT_TABLE = [
  { id: 'walk', name: 'Walk', icon: '🚶', dir: 0, unit: 'minutes', def: 20, per: 0.1, slot: 'morning', keys: ['walk', 'walking', 'stroll', 'strolling', 'hike', 'hiking'] },
  { id: 'run', name: 'Run', icon: '🏃', dir: 0, unit: 'minutes', def: 20, per: 0.1, slot: 'morning', keys: ['run', 'running', 'jog', 'jogging'] },
  { id: 'water', name: 'Water', icon: '💧', dir: 0, unit: 'glasses', def: 1, per: 1, cap: 8, slot: 'any', keys: ['water', 'drink', 'hydrate', 'glass', 'glasses', 'paani', 'pani'], aliases: ['water', 'paani', 'pani'] },
  { id: 'medicine', name: 'Medicine', icon: '💊', dir: 0, def: 1, flat: 1, cap: 1, slot: 'morning', keys: ['medicine', 'meds', 'medication', 'pill', 'pills', 'dawa', 'dawai', 'davai', 'goli', 'vitamins', 'vitamin'] },
  { id: 'quiet', name: 'Quiet time', icon: '🧘', dir: 1, unit: 'minutes', def: 10, per: 0.1, slot: 'day', keys: ['quiet', 'meditate', 'meditation', 'pray', 'prayer', 'breathe', 'breath', 'dhyan'] },
  { id: 'read', name: 'Read', icon: '📖', dir: 1, def: 1, flat: 1, slot: 'evening', keys: ['read', 'reading', 'novel', 'padhna', 'kitaab'] },
  { id: 'study', name: 'Study', icon: '📚', dir: 1, unit: 'minutes', def: 30, per: 0.1, slot: 'any', keys: ['study', 'studying', 'learn', 'learning', 'padhai'] },
  { id: 'journal', name: 'Journal', icon: '📓', dir: 1, unit: 'minutes', def: 15, flat: 1, slot: 'evening', keys: ['journal', 'journaling', 'diary', 'write', 'writing', 'likhna'] },
  { id: 'gym', name: 'Gym', icon: '🏋️', dir: 0, unit: 'minutes', def: 45, per: 0.1, slot: 'any', keys: ['gym', 'workout', 'exercise', 'fitness', 'weights', 'lifting'] },
  { id: 'yoga', name: 'Yoga', icon: '🧘', dir: 0, unit: 'minutes', def: 30, per: 0.1, slot: 'morning', keys: ['yoga', 'stretch', 'stretching'] },
  { id: 'swim', name: 'Swim', icon: '🏊', dir: 0, unit: 'minutes', def: 30, per: 0.1, slot: 'any', keys: ['swim', 'swimming'] },
  { id: 'cycle', name: 'Cycle', icon: '🚴', dir: 0, unit: 'minutes', def: 30, per: 0.1, slot: 'any', keys: ['cycle', 'cycling', 'bike', 'biking'] },
  { id: 'cook', name: 'Cook', icon: '🍳', dir: 3, unit: 'minutes', def: 30, flat: 1, slot: 'evening', keys: ['cook', 'cooking', 'meal prep', 'khana'] },
  { id: 'skincare', name: 'Skincare', icon: '🧴', dir: 0, unit: 'minutes', def: 10, flat: 1, slot: 'evening', keys: ['skincare', 'skin care', 'face wash'] },
  { id: 'puja', name: 'Puja', icon: '🙏', dir: 1, def: 1, flat: 1, slot: 'morning', keys: ['puja', 'pooja', 'namaz', 'mandir', 'temple', 'worship'] },
  { id: 'tidy', name: 'Tidy', icon: '🧹', dir: 3, def: 1, flat: 1, slot: 'day', keys: ['tidy', 'clean', 'cleaning', 'chore', 'chores', 'laundry', 'dish', 'dishes', 'safai', 'jhadu', 'pocha'] },
  { id: 'knit', name: 'Knit', icon: '🧶', dir: 3, unit: 'minutes', def: 30, flat: 1, slot: 'any', keys: ['knit', 'knitting', 'bunai'] },
  { id: 'craft', name: 'Craft', icon: '🧶', dir: 3, unit: 'minutes', def: 30, flat: 1, slot: 'any', keys: ['craft', 'crafts', 'crochet', 'sew', 'sewing', 'paint', 'painting', 'draw', 'drawing'] },
  { id: 'call', name: 'Call a friend', icon: '📞', dir: 2, def: 1, flat: 1, slot: 'day', keys: ['call a friend', 'ring a friend', 'phone a friend', 'talk to a friend'] },
];

const BAD_TABLE = [
  { name: 'Snack', icon: '🍪', keys: ['snack', 'snacks', 'junk', 'chips', 'crisps'] },
  { name: 'Sugar', icon: '🍬', keys: ['sugar', 'sweets', 'mithai', 'cake', 'chocolate', 'dessert'] },
  { name: 'Coffee', icon: '☕', keys: ['coffee', 'chai', 'tea', 'caffeine'] },
  { name: 'Scroll', icon: '📱', keys: ['scroll', 'scrolling', 'social media', 'instagram', 'reels', 'tiktok', 'phone'], aliases: ['scroll', 'scrolling', 'social media', 'instagram', 'reels', 'tiktok'] },
  { name: 'Smoke', icon: '🚬', keys: ['smoke', 'smoking', 'cigarette', 'cigarettes', 'vape', 'sutta', 'beedi'] },
  { name: 'Late-night TV', icon: '📺', keys: ['tv', 'netflix', 'late night', 'binge'] },
];

const GOING_OUT_TABLE = [
  { name: 'Keys', icon: '🔑', keys: ['key', 'keys', 'chabi'] },
  { name: 'Phone', icon: '📱', keys: ['phone', 'mobile'] },
  { name: 'Wallet', icon: '👛', keys: ['wallet', 'purse'] },
  { name: 'Bag', icon: '🎒', keys: ['bag', 'backpack', 'thaila'] },
  { name: 'Umbrella', icon: '☂️', keys: ['umbrella', 'chatri'] },
  { name: 'Bottle', icon: '🚰', keys: ['bottle', 'water bottle'] },
  { name: 'Tiffin', icon: '🍱', keys: ['tiffin', 'lunch box'] },
  { name: 'Lunch', icon: '🍱', keys: ['lunch'] },
  { name: 'Charger', icon: '🔌', keys: ['charger'] },
  { name: 'Laptop', icon: '💻', keys: ['laptop'] },
  { name: 'Passport', icon: '🛂', keys: ['passport'] },
  { name: 'Sunglasses', icon: '🕶', keys: ['sunglasses', 'specs'] },
];

const REWARD_TABLE = [
  { name: 'Coffee', icon: '☕', price: 30, keys: ['coffee', 'latte', 'cappuccino'] },
  { name: 'Chai', icon: '🍵', price: 30, keys: ['chai', 'tea'] },
  { name: 'Takeaway', icon: '🥡', price: 100, keys: ['takeaway', 'takeout', 'pizza', 'burger', 'sushi'] },
  { name: 'Movie', icon: '🎬', price: 100, keys: ['movie', 'film', 'cinema', 'netflix'] },
  { name: 'New book', icon: '📚', price: 300, keys: ['book', 'novel'] },
  { name: 'Spa', icon: '🧖', price: 500, keys: ['massage', 'spa', 'soap', 'facial'] },
  { name: 'Shopping', icon: '🛍', price: 100, keys: ['shopping', 'clothes', 'dress', 'outfit'] },
  { name: 'Game', icon: '🎮', price: 100, keys: ['game', 'video game', 'gaming'] },
];

export const TODO_VERB_RE = /(book|schedule|pay|buy|order|email|reply|renew|send|fix|pick\s*up|haircut|appointment|bill|call)\b/;

function durationFor(clause, h) {
  const lower = String(clause).toLowerCase();
  if (h.unit === 'minutes') {
    // "45-minute walk" and "45 minute walk" both read 45 minutes (§4.1).
    const m = lower.match(/(\d+(?:\.\d+)?)[\s-]*(min|mins|minute|minutes)\b/);
    if (m) return Math.round(parseFloat(m[1]));
    const hr = lower.match(/(\d+(?:\.\d+)?)[\s-]*(hour|hours|hr|hrs|ghanta|ghante)\b/);
    if (hr) return Math.round(parseFloat(hr[1]) * 60);
    return null;
  }
  const m = lower.match(/(\d+(?:\.\d+)?)(?!\s*(?:st|nd|rd|th)\b)/);
  return m ? parseFloat(m[1]) : null;
}

function slotFor(clause, def) {
  const lower = String(clause).toLowerCase();
  if (/(night|evening|sham|shaam|raat|sona|sone)/.test(lower)) return 'evening';
  if (/(morning|subah|savera|uthke)/.test(lower)) return 'morning';
  if (/(afternoon|daytime|din|dopahar)/.test(lower)) return 'day';
  return def;
}

function hasSlotWord(clause) {
  return /(morning|evening|afternoon|night|subah|shaam|sham|raat|dopahar|din|daytime)/.test(String(clause).toLowerCase());
}

// Strip pronouns, connectors, numbers and unit words out of an unmatched
// activity clause so "gym at 7" becomes a draft habit called "Gym".
function cleanActivityName(clause) {
  const cleaned = String(clause).toLowerCase()
    .replace(/\b(i|i'm|im|my|me|we|a|an|the|to|for|at|around|about|by|from|till|until|will|want|wanna|would|like|try|trying|do|doing|go|going|get|got|have|had|need|every|each|per|week|weekly|daily|on|in|of|and|then|also|start|take|taking|morning|afternoon|evening|night|day|days|twice|once|just)\b/g, ' ')
    .replace(/\d+(?:\.\d+)?[\s-]*(min|mins|minute|minutes|hour|hours|hr|hrs|ghanta|ghante|times|time|glass|glasses|cup|cups|am|pm|km|kms|pages?|litres?|liters?|bottles?|steps?|reps?)?/g, ' ')
    .replace(/[^a-z0-9\u0900-\u097F ]+/g, ' ')
    .replace(/\s+/g, ' ').trim();
  if (!cleaned) return null;
  const name = cleaned.split(' ').slice(0, 5).map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
  return name.length >= 2 ? name : null;
}

// Clean a named treat: strip the leading ":"/conjunctions and any stated price
// so "my treat is : dark chocolate for 300" becomes "Dark Chocolate".
function cleanTreatName(s) {
  const cleaned = String(s).toLowerCase()
    .replace(/^[\s:;,.\-–·]+/, '')
    .replace(/^(?:my\s+)?(?:treats?|rewards?|are|is|include|includes|including|like|some|a|the|an|and|or|also|with)\s+/i, '')
    .replace(/\b(?:for|about|around|worth)\s+\d+\b/g, ' ')
    .replace(/\d+/g, ' ')
    .replace(/\b(i|my|a|the|an|to|for|and|or|with|some|like|love|enjoy|also|about|around)\b/g, ' ')
    .replace(/[^a-z0-9\u0900-\u097F ]+/g, ' ')
    .replace(/\s+/g, ' ').trim();
  if (!cleaned) return null;
  const name = cleaned.split(' ').slice(0, 4).map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
  return name.length >= 2 ? name : null;
}

// Clean a custom ease-off name: strip the trigger verbs so "quit soda" and
// "stop biting my nails" keep only the thing being eased off (§4.1).
function cleanBadName(s) {
  const cleaned = String(s).toLowerCase()
    .replace(/\b(i|i'm|im|my|me|we|want|wanna|would|like|to|a|an|the|and|or|also|every|each|per|week|weekly|daily|on|in|of|about|after|years?|year|try|trying|start|started)\b/g, ' ')
    .replace(/\b(cut\s*(?:down|back)|ease\s*off|quitting|quit|reduce|less|stop|stopped|kam|chhodna|chhodni|chhodo|chhod|chor|smoking|smoke)\b/g, ' ')
    .replace(/\d+/g, ' ')
    .replace(/[^a-z0-9\u0900-\u097F ]+/g, ' ')
    .replace(/\s+/g, ' ').trim();
  if (!cleaned) return null;
  const name = cleaned.split(' ').slice(0, 4).map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
  return name.length >= 2 ? name : null;
}

// Build a reviewable draft from the user's own words, never from demo defaults.
// Every category the user described — habits, ease-off items, treats, going-out
// things, to-dos, amounts and times — is drafted rather than dropped (§4.1-4.2).
export function draftSetupLocal(text, todayStr) {
  const p = parseSetupText(text, todayStr);
  const clauses = splitClauses(text);
  const lower = String(text || '').toLowerCase();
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
  const workWindow = (p.workStart && p.workEnd) ? { start: p.workStart, end: p.workEnd, end_next_day: !!p.workEndNextDay } : null;

  const anchorish = (cl) => /(^|\s)(wake|woke|get\s*up|uth|jag|bed\s*time|bedtime|bed|sleep|sone|sona|sot|so\s*jao)\b/.test(cl)
    || isLeaveHome(cl)
    || /(work|office|job|kaam)\b/.test(cl)
    || /(day\s*off|off\s*day|holiday|chhutti|chutti|avkash|\boff\b|\btreat\b|\btreats\b|\breward\b|\brewards\b|\bindulge\b|\bsplurge\b)/.test(cl);
  const goingOutish = (cl) => GOING_OUT_TABLE.some((g) => g.keys.some((k) => hasWord(cl, k)));

  // Going-out things come from the leaving context ("take", "things to take",
  // or a real "leave" sentence), never from a bare "keep" (§4.1 / §5.2).
  const GO_TRIGGER = /(things?\s+to\s+take|take|taking|carry|pack|packing|bring|leke|saath|nikalna|head(?:ing)?\s+out|go(?:ing)?\s+out)/i;
  const goingOut = [];
  const knownGo = new Set();
  for (const sent of sentences(text)) {
    const sl = sent.toLowerCase();
    let rest = null;
    const g = sl.match(GO_TRIGGER);
    if (g) rest = sent.slice(g.index + g[0].length);
    else if (/\bleave\b|\bleaving\b/.test(sl) && !isLeaveHome(sl)) {
      const lm = sl.match(/\bleave\b|\bleaving\b/);
      rest = sent.slice(lm.index + lm[0].length);
    }
    if (rest == null) continue;
    for (const item of rest.split(/\s*(?:,|;|\band\b|\baur\b|\bor\b)\s*/)) {
      if (goingOut.length >= 6) break;
      const tableHit = GOING_OUT_TABLE.find((g2) => g2.keys.some((k) => hasWord(item, k)));
      if (tableHit) {
        if (!knownGo.has(tableHit.name.toLowerCase())) { goingOut.push({ name: tableHit.name, icon: ic(tableHit.icon, tableHit.name) }); knownGo.add(tableHit.name.toLowerCase()); }
        continue;
      }
      const cleaned = cleanActivityName(item);
      if (!cleaned || knownGo.has(cleaned.toLowerCase())) continue;
      goingOut.push({ name: cleaned, icon: suggestIcon(cleaned) });
      knownGo.add(cleaned.toLowerCase());
    }
  }

  // Identify the treat clause(s) up front so habit drafting never steals a
  // treat ("my treat is ... and a hot bath" → the bath is a treat, not a habit).
  const treatTriggerRe = /\b(treat|treats|reward|rewards|indulge|splurge)\b/;
  const treatStartIdx = clauses.findIndex((c) => treatTriggerRe.test(c.toLowerCase()));
  const treatClauseSet = new Set();
  if (treatStartIdx >= 0) {
    treatClauseSet.add(clauses[treatStartIdx]);
    const treatStopWord = /\b(wake|woke|bed|sleep|work|office|job|day\s*off|holiday|treat|reward|indulge|splurge)\b/;
    for (let i = treatStartIdx + 1; i < clauses.length; i += 1) {
      if (treatStopWord.test(clauses[i].toLowerCase())) break;
      treatClauseSet.add(clauses[i]);
    }
  }

  const habits = [];
  const habitClauses = new Set();
  for (const clause of clauses) {
    const cl = clause.toLowerCase();
    let any = false;
    for (const h of HABIT_TABLE) {
      if (!h.keys.some((k) => hasWord(cl, k))) continue;
      any = true;
      const amount = durationFor(cl, h);
      const time = timeFromClause(cl, h.slot === 'evening');
      const slot = slotFor(cl, h.slot);
      const existing = habits.find((x) => x.name === h.name);
      if (existing) {
        // Later details refine the draft; a first-match default never discards
        // the time/amount the user stated in another clause (§4.1 / §8.6).
        if (amount != null) existing.default_amount = amount;
        if (time != null) existing.preferred_time = formatTime(time);
        if (hasSlotWord(cl)) existing.slot = slot;
      } else {
        habits.push({
          name: h.name,
          icon: ic(h.icon, h.name),
          direction_index: h.dir,
          unit: h.unit || null,
          default_amount: amount != null ? amount : (h.def != null ? h.def : 1),
          honey_per_unit: h.per != null ? h.per : null,
          honey_flat: h.flat != null ? h.flat : (h.per == null ? 1 : null),
          daily_cap: h.cap || null,
          weekdays: [],
          preferred_time: time != null ? formatTime(time) : null,
          slot,
          // Match aliases come from the specific terms only; broad detection
          // keys ("drink", "glass", "phone") are never aliases (§8.6).
          aliases: h.aliases ? h.aliases.slice() : h.keys.slice(),
        });
      }
    }
    if (any) habitClauses.add(clause);
  }

  // Unmatched content clauses become an editable draft habit instead of
  // vanishing — with or without a typed time/amount (§4.1).
  const countUnit = (cl) => {
    const m = String(cl).match(/(\d+(?:\.\d+)?)[\s-]*(times|time|reps|glasses|glass|cups|cup|pages?|servings?)\b/i);
    return m ? { unit: m[2].toLowerCase(), amount: parseFloat(m[1]) } : null;
  };
  for (const clause of clauses) {
    if (habitClauses.has(clause)) continue;
    const cl = clause.toLowerCase();
    if (treatClauseSet.has(clause) || anchorish(cl) || goingOutish(cl) || TODO_VERB_RE.test(cl)) continue;
    const name = cleanActivityName(cl);
    if (!name) continue;
    if (knownGo.has(name.toLowerCase())) continue;
    if (habits.some((h) => h.name.toLowerCase() === name.toLowerCase())) continue;
    habitClauses.add(clause);
    let unit = 'minutes';
    let amount = durationFor(cl, { unit: 'minutes' });
    let honey_per_unit = 0.1;
    let honey_flat = null;
    const cnt = countUnit(cl);
    if (cnt) {
      // Counts the user types ("2 times", "10 pages") are saved as counts, not
      // converted to a made-up duration (§3 / §4.1 / §8.6).
      unit = (cnt.unit === 'time' || cnt.unit === 'times') ? 'times' : cnt.unit;
      amount = cnt.amount;
      honey_per_unit = null;
      honey_flat = 1;
    }
    const time = timeFromClause(cl, false);
    const slot = slotFor(cl, 'any');
    habits.push({
      name,
      icon: suggestIcon(name),
      direction_index: 0,
      unit,
      default_amount: amount != null ? amount : (unit === 'minutes' ? 20 : 1),
      honey_per_unit,
      honey_flat,
      daily_cap: null,
      weekdays: [],
      preferred_time: time != null ? formatTime(time) : null,
      slot,
      aliases: [name.toLowerCase()],
    });
  }

  const badHabits = [];
  const NUMBER_WORDS = { one: 1, ek: 1, do: 2, two: 2, teen: 3, three: 3, chaar: 4, char: 4, four: 4, paanch: 5, panch: 5, five: 5 };
  const toNum = (w) => (/\d+/.test(w) ? Math.max(1, parseInt(w, 10)) : (NUMBER_WORDS[String(w).toLowerCase()] || 1));
  const NUM = '(\\d+|one|ek|do|two|teen|three|chaar|char|four|paanch|panch|five)';
  // A limit is read only when it's a stated target ("to 2", "down to 5",
  // "max 3", "only 2") or a per-day quantity ("2 a day"); "quit smoking after
  // 10 years" keeps limit 1 (§4.1 / §5.7).
  const parseDailyLimit = (cl) => {
    let m = cl.match(new RegExp(`(?:to|down\\s+to|max(?:imum)?|limit(?:\\s+to)?|only|just)\\s+${NUM}\\b`, 'i'));
    if (m) return toNum(m[1]);
    m = cl.match(new RegExp(`${NUM}\\s*(?:times?\\s*)?(?:a|per)\\s*day\\b`, 'i'));
    if (m) return toNum(m[1]);
    m = cl.match(new RegExp(`${NUM}\\s*(?:coffees?|cigarettes?|glasses?|snacks?|sweets?)\\b`, 'i'));
    if (m) return toNum(m[1]);
    return 1;
  };
  const badHandled = new Set();
  for (const clause of clauses) {
    const cl = clause.toLowerCase();
    const trigger = /(cut\s*(?:down|back)|ease\s*off|quitting|quit|reduce|less|stop|kam\b|chhodna|chhodni|chhodo|chhod|chor)/.test(cl);
    const excess = /(too\s+much|too\s+many|a\s+day|per\s+day)\b/.test(cl);
    if (!trigger && !excess) continue;
    for (const b of BAD_TABLE) {
      if (badHandled.has(b.name)) continue;
      if (!b.keys.some((k) => hasWord(cl, k))) continue;
      badHabits.push({ name: b.name, icon: ic(b.icon, b.name), direction_index: 0, daily_limit: parseDailyLimit(cl), penalty_honey: 1, aliases: b.aliases ? b.aliases.slice() : b.keys.slice() });
      badHandled.add(b.name);
      break;
    }
  }
  // A trigger/excess word with no table hit still names a real thing to ease
  // off ("quit soda", "stop biting my nails") — draft it, never drop it (§4.1).
  for (const clause of clauses) {
    const cl = clause.toLowerCase();
    const trigger = /(cut\s*(?:down|back)|ease\s*off|quitting|quit|reduce|less|stop|kam\b|chhodna|chhodni|chhodo|chhod|chor)/.test(cl);
    const excess = /(too\s+much|too\s+many)\b/.test(cl);
    if (!trigger && !excess) continue;
    if (BAD_TABLE.some((b) => b.keys.some((k) => hasWord(cl, k)))) continue;
    const name = cleanBadName(cl);
    if (!name) continue;
    if (badHabits.some((b) => b.name.toLowerCase() === name.toLowerCase())) continue;
    badHabits.push({ name, icon: suggestIcon(name), direction_index: 0, daily_limit: parseDailyLimit(cl), penalty_honey: 1, aliases: [name.toLowerCase()] });
    if (badHabits.length >= 3) break;
  }

  const rewards = [];
  if (treatStartIdx >= 0) {
    // Only the text after the treat trigger (plus immediately following list
    // clauses) is read as treats; other parts of the sentence stay habits.
    const treatParts = [];
    const first = clauses[treatStartIdx].split(treatTriggerRe)[1] || '';
    if (first.trim()) treatParts.push(first);
    for (const c of treatClauseSet) {
      if (c !== clauses[treatStartIdx]) treatParts.push(c);
    }
    const treatText = treatParts.join(' , ');
    for (const r of REWARD_TABLE) {
      if (r.keys.some((k) => hasWord(treatText, k))) rewards.push({ name: r.name, icon: ic(r.icon, r.name), honey_price: r.price });
      if (rewards.length >= 8) break;
    }
    const knownRewards = new Set(rewards.map((r) => r.name.toLowerCase()));
    for (const item of treatText.split(/\s*(?:,|;|\band\b|\baur\b|\bor\b)\s*/)) {
      if (rewards.length >= 8) break;
      const priceMatch = item.match(/(?:for|about|around|worth)\s*(\d+)/i);
      const cleaned = cleanTreatName(item);
      if (!cleaned || knownRewards.has(cleaned.toLowerCase())) continue;
      if (REWARD_TABLE.some((r) => r.name.toLowerCase() === cleaned.toLowerCase() || r.keys.some((k) => hasWord(cleaned, k)))) continue;
      rewards.push({ name: cleaned, icon: suggestIcon(cleaned), honey_price: priceMatch ? Math.max(1, parseInt(priceMatch[1], 10)) : 30 });
      knownRewards.add(cleaned.toLowerCase());
    }
  }

  const todos = [];
  for (const clause of clauses) {
    const cl = clause.toLowerCase();
    if (habitClauses.has(clause)) continue;
    if (anchorish(cl) || goingOutish(cl)) continue;
    if (TODO_VERB_RE.test(cl)) todos.push({ title: clause.trim(), icon: ic('📌', clause.trim()) });
    if (todos.length >= 5) break;
  }

  const nextThings = habits.slice(0, 3).map((h) => ({ title: h.name, icon: h.icon, time: h.preferred_time, slot: h.slot }));

  return {
    directions,
    anchors,
    workWindow,
    habits,
    badHabits,
    goingOut,
    rewards,
    todos,
    nextThings,
    dayOffTomorrow: p.dayOffTomorrow,
    dayOffDates: p.dayOffDates,
    awayDates: p.awayDates,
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
    if (e.amount != null) out.amount = clampAmount(e.amount);
    if (e.time && !isValidTime(e.time)) delete out.time;
    return out;
  });
}
