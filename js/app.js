// js/app.js — boot, routing, the shared context and all state-mutating actions.

import { createClock } from './clock.js';
import { loadState, saveState, emptyState, normalizeState, newId } from './store.js';
import { buildDemoState } from './demo.js';
import { STR } from './strings.js';
import { reducedMotion, vibrate, esc } from './util.js';
import {
  hiveDateStr, addDaysStr, formatTime, minutesSinceMidnight, parseTime, toDateStr,
  dayTypeFor, dayTypeEffects, scoringFor, habitHoney, badHabitPenalty, applyDayType,
  wakeOnTime, leaveOnTime, arrivalOnTime, isDayEditable, planForDate, draftPlanByRules,
  autoAcceptPlan, honeySoFar, todayDirection, weekdayIndex, workWindowOn, getMode,
  dayContextFromLogs, DEFAULT_SETTINGS, savedHoney, wholeDayBlock, applyBlocksToItems,
} from './logic.js';
import * as ai from './ai.js';

import * as setup from './ui/setup.js';
import * as guided from './ui/guided.js';
import * as buzz from './ui/buzz.js';
import * as log from './ui/log.js';
import * as urge from './ui/urge.js';
import * as hive from './ui/hive.js';
import * as nektar from './ui/nektar.js';
import * as history from './ui/history.js';
import * as review from './ui/review.js';
import * as edit from './ui/edit.js';
import * as daytype from './ui/daytype.js';
import * as settings from './ui/settings.js';
import { startVoice } from './ui/mic.js';

const clock = createClock();
let state = null;
let activeTab = 'buzz';
let settingsOpen = false;
let root = null;

function el(sel) { return root.querySelector(sel); }

function iso(now) {
  return `${hiveDateStr(now)}T${formatTime(minutesSinceMidnight(now))}`;
}

function scheduleSave() {
  saveState(state);
}

function renderNow() { return clock.now(); }

function ctx() {
  const now = renderNow();
  const c = {
    state,
    now: () => renderNow(),
    clock,
    isFixed: clock.isFixed(),
    screen: clock.screen,
    S: STR,
    reducedMotion: reducedMotion(),
    save: scheduleSave,
    refresh: () => render(),
    goto: (tab) => { activeTab = tab; render(); },
    openDay: (d) => { history.openDay(d); render(); },
    openSettings: () => { settingsOpen = true; render(); },
    closeSettings: () => { settingsOpen = false; render(); },
    render,
    vibrate,
  };
  c.act = actions(c);
  return c;
}

// ---------------------------------------------------------------- actions

function actions(c) {
  const s = () => c.state;

  function dayNow() { return c.now(); }

  function habitById(id) { return s().habits.find((h) => h.id === id); }
  function badById(id) { return s().badHabits.find((h) => h.id === id); }
  function dirById(id) { return s().directions.find((d) => d.id === id); }

  function earnedTodayForHabit(habitId, dateStr) {
    return s().logs
      .filter((l) => l.date === dateStr && l.type === 'habit' && l.ref_id === habitId)
      .reduce((sum, l) => sum + (l.base_honey || 0), 0);
  }

  function pushLog(entry) {
    s().logs.push(entry);
    s().logs.sort((a, b) => (a.date + (a.time || '00:00')).localeCompare(b.date + (b.time || '00:00')));
  }

  function logHabit(habitId, opts = {}) {
    const now = c.now();
    const habit = habitById(habitId);
    if (!habit) return;
    const dateStr = opts.date || hiveDateStr(now);
    const dayType = dayTypeFor(s(), dateStr);
    const sc = scoringFor(s());
    const amount = opts.amount != null ? opts.amount : (habit.default_amount || 1);
    const base = habitHoney(habit, amount, earnedTodayForHabit(habitId, dateStr));
    const final = applyDayType(base, dayType, sc);
    const time = opts.time || (dateStr === hiveDateStr(now) ? formatTime(minutesSinceMidnight(now)) : null);
    pushLog({
      id: newId('log'), date: dateStr, time, type: 'habit', ref_id: habitId,
      amount, direction_id: habit.direction_id, honey_delta: final, base_honey: base,
      source: opts.source || 'chip', backdated: dateStr !== hiveDateStr(now),
      created_at: iso(now), updated_at: iso(now),
    });
    c.save();
    c.refresh();
    c.vibrate(12);
  }

  function logBonus(type, time, directionId, base, dateStr) {
    const now = c.now();
    const day = dateStr || hiveDateStr(now);
    const dayType = dayTypeFor(s(), day);
    const final = applyDayType(base, dayType, scoringFor(s()));
    pushLog({
      id: newId('log'), date: day, time: time || (day === hiveDateStr(now) ? formatTime(minutesSinceMidnight(now)) : null), type,
      ref_id: null, amount: null, direction_id: directionId, honey_delta: final, base_honey: base,
      source: 'manual', backdated: day !== hiveDateStr(now), created_at: iso(now), updated_at: iso(now),
    });
    c.save();
    c.refresh();
  }

  function logWake(time, dateStr) {
    const now = c.now();
    const day = dateStr || hiveDateStr(now);
    const wd = weekdayIndex(day);
    const wakeAnchor = s().anchors.find((a) => a.kind === 'wake' && (a.weekdays || []).includes(wd));
    const onTime = wakeOnTime(new Date(`${day}T${time}`), wakeAnchor ? wakeAnchor.time : null, now);
    logBonus('wake_time', time, wakeAnchor ? wakeAnchor.direction_id : null, onTime ? scoringFor(s()).wake_on_time_bonus : 0, day);
  }

  function logSleep(time, dateStr) {
    const now = c.now();
    const day = dateStr || hiveDateStr(now);
    const wd = weekdayIndex(day);
    const bedAnchor = s().anchors.find((a) => a.kind === 'bed' && (a.weekdays || []).includes(wd));
    pushLog({
      id: newId('log'), date: day, time, type: 'sleep_time', ref_id: null, amount: null,
      direction_id: bedAnchor ? bedAnchor.direction_id : null, honey_delta: 0, base_honey: 0,
      source: 'manual', backdated: day !== hiveDateStr(now), created_at: iso(now), updated_at: iso(now),
    });
    c.save();
    c.refresh();
  }

  function logLeave() {
    const now = c.now();
    const dateStr = hiveDateStr(now);
    const wd = weekdayIndex(dateStr);
    const leaveAnchor = s().anchors.find((a) => a.kind === 'leave' && (a.weekdays || []).includes(wd));
    const time = formatTime(minutesSinceMidnight(now));
    const onTime = leaveOnTime(new Date(`${dateStr}T${time}`), leaveAnchor ? leaveAnchor.time : null, now);
    logBonus('leave', time, leaveAnchor ? leaveAnchor.direction_id : null, onTime ? scoringFor(s()).leave_on_time_bonus : 0);
  }

  function logArrival() {
    const now = c.now();
    const dateStr = hiveDateStr(now);
    const wd = weekdayIndex(dateStr);
    const ww = workWindowOn(s().workWindow, wd);
    const time = formatTime(minutesSinceMidnight(now));
    const onTime = arrivalOnTime(new Date(`${dateStr}T${time}`), ww, now);
    logBonus('arrival', time, ww ? ww.direction_id : null, onTime ? scoringFor(s()).arrival_on_time_bonus : 0);
  }

  function logBadHabit(badHabitId, opts = {}) {
    const now = c.now();
    const bad = badById(badHabitId);
    if (!bad) return;
    const dateStr = opts.date || hiveDateStr(now);
    const dayType = dayTypeFor(s(), dateStr);
    const sc = scoringFor(s());
    const amount = opts.amount != null ? opts.amount : 1;
    const existing = s().logs.filter((l) => l.date === dateStr && l.type === 'bad_habit' && l.ref_id === badHabitId).reduce((sum, l) => sum + (l.amount || 1), 0);
    const over = existing + amount > (bad.daily_limit != null ? bad.daily_limit : 1);
    const base = over && dayType === 'normal' ? -badHabitPenalty(bad) : 0;
    const final = applyDayType(base, dayType, sc);
    const time = opts.time || (dateStr === hiveDateStr(now) ? formatTime(minutesSinceMidnight(now)) : null);
    pushLog({
      id: newId('log'), date: dateStr, time, type: 'bad_habit', ref_id: badHabitId,
      amount, direction_id: bad.direction_id, honey_delta: final, base_honey: base,
      source: opts.source || 'chip', backdated: dateStr !== hiveDateStr(now),
      created_at: iso(now), updated_at: iso(now),
    });
    c.save();
    c.refresh();
  }

  function logUrgeResisted(badHabitId) {
    const now = c.now();
    const bad = badById(badHabitId);
    if (!bad) return;
    const dateStr = hiveDateStr(now);
    const dayType = dayTypeFor(s(), dateStr);
    const base = scoringFor(s()).urge_resisted_bonus;
    const final = applyDayType(base, dayType, scoringFor(s()));
    pushLog({
      id: newId('log'), date: dateStr, time: formatTime(minutesSinceMidnight(now)), type: 'urge_resisted',
      ref_id: badHabitId, amount: null, direction_id: bad.direction_id, honey_delta: final, base_honey: base,
      source: 'manual', backdated: false, created_at: iso(now), updated_at: iso(now),
    });
    c.save();
    c.refresh();
  }

  function logMood(mood, dateStr) {
    const now = c.now();
    const day = dateStr || hiveDateStr(now);
    pushLog({
      id: newId('log'), date: day, time: day === hiveDateStr(now) ? formatTime(minutesSinceMidnight(now)) : null, type: 'mood',
      ref_id: null, amount: null, direction_id: null, honey_delta: 0, base_honey: 0,
      source: 'manual', backdated: day !== hiveDateStr(now), source_text: mood, created_at: iso(now), updated_at: iso(now),
    });
    c.save();
    c.refresh();
  }

  function logNote(text, date) {
    const now = c.now();
    const dateStr = date || hiveDateStr(now);
    pushLog({
      id: newId('log'), date: dateStr, time: dateStr === hiveDateStr(now) ? formatTime(minutesSinceMidnight(now)) : null,
      type: 'note', ref_id: null, amount: null, direction_id: null, honey_delta: 0, base_honey: 0,
      source: 'text', backdated: dateStr !== hiveDateStr(now), source_text: text,
      created_at: iso(now), updated_at: iso(now),
    });
    c.save();
    c.refresh();
  }

  function deleteLog(id) {
    s().logs = s().logs.filter((l) => l.id !== id);
    c.save();
    c.refresh();
  }

  function forceDayType(dateStr, type, extra = {}) {
    const existing = s().dayStates.find((d) => d.date === dateStr);
    const now = c.now();
    if (existing) {
      existing.type = type;
      Object.assign(existing, extra);
    } else {
      s().dayStates.push({ id: newId('ds'), date: dateStr, type, source: extra.source || 'manual', trigger_text: extra.trigger_text || null, created_at: iso(now), updated_at: iso(now) });
    }
    recomputeDay(dateStr);
    c.save();
    c.refresh();
  }

  function silentForceDay(dateStr, type, extra = {}) {
    const existing = s().dayStates.find((d) => d.date === dateStr);
    const now = c.now();
    if (existing) { existing.type = type; Object.assign(existing, extra); }
    else s().dayStates.push({ id: newId('ds'), date: dateStr, type, source: extra.source || 'manual', trigger_text: extra.trigger_text || null, created_at: iso(now), updated_at: iso(now) });
    recomputeDay(dateStr);
  }

  function setDayTypeRange(type, from, to, extra = {}) {
    const now = c.now();
    let d = from;
    let guard = 0;
    while (d <= to && guard < 15) {
      const existing = s().dayStates.find((x) => x.date === d);
      if (existing) { existing.type = type; Object.assign(existing, extra); }
      else s().dayStates.push({ id: newId('ds'), date: d, type, source: extra.source || 'manual', trigger_text: extra.trigger_text || null, created_at: iso(now), updated_at: iso(now) });
      recomputeDay(d);
      d = addDaysStr(d, 1);
      guard += 1;
    }
    c.save();
    c.refresh();
  }

  function recomputeDay(dateStr) {
    const type = dayTypeFor(s(), dateStr);
    const sc = scoringFor(s());
    for (const l of s().logs) {
      if (l.date === dateStr) l.honey_delta = applyDayType(l.base_honey != null ? l.base_honey : 0, type, sc);
    }
  }

  function planDone(itemId) {
    const item = s().plans.find((p) => p.id === itemId);
    if (!item) return;
    item.status = 'done';
    if (item.ref_id && item.kind === 'habit') logHabit(item.ref_id, { source: 'plan_pill', amount: undefined });
    else { c.save(); c.refresh(); }
  }

  function planSkip(itemId) {
    const item = s().plans.find((p) => p.id === itemId);
    if (item) { item.status = 'skipped'; c.save(); c.refresh(); }
  }

  function planAddItem(date, item) {
    s().plans.push({
      id: newId('plan'), date, title: item.title, icon: item.icon || { kind: 'emoji', value: '📌', fallback_letter: 'P' },
      time: item.time || null, slot: item.slot || 'any', ref_id: item.ref_id || null, kind: item.kind || 'habit',
      status: 'planned', created_by: item.created_by || 'user', accepted: false, auto_accepted: false, optional: false,
      created_at: iso(c.now()), updated_at: iso(c.now()),
    });
    c.save();
    c.refresh();
  }

  function acceptPlan(date) {
    for (const p of s().plans) if (p.date === date) p.accepted = true;
    c.save();
    c.refresh();
  }

  async function ensureTomorrowPlan() {
    const now = c.now();
    const today = hiveDateStr(now);
    const tomorrow = addDaysStr(today, 1);
    const attempted = s()._planDraftDates || {};
    // Draft both rows once so the evening plan arrives pre-filled, not as an
    // empty "+ Add" chore (§6.5). Don't draft again once tried (F1).
    for (const date of [tomorrow, today]) {
      if (planForDate(s().plans, date).length || attempted[date]) continue;
      attempted[date] = true;
      s()._planDraftDates = attempted;
      const input = {
        date,
        day_type: dayTypeFor(s(), date),
        habits: s().habits, anchors: s().anchors, logs: s().logs, tasks: s().tasks.filter((t) => !t.done_at),
        settings: s().settings,
      };
      const res = await ai.draftPlan(input, s().settings);
      // A whole-day block also sets the day type (F1).
      const whole = wholeDayBlock(s(), date);
      if (whole && whole.day_type) silentForceDay(date, whole.day_type, { source: 'block', trigger_text: whole.label || null });
      // Blocked windows suppress plan items and pings for that day (F1).
      const items = applyBlocksToItems(res.items, s(), date);
      for (const it of items) {
        s().plans.push({
          id: newId('plan'), date, title: it.title, icon: it.icon, time: it.time, slot: it.slot,
          ref_id: it.ref_id, kind: it.kind || 'habit', status: 'planned', created_by: it.created_by || 'rules',
          accepted: false, auto_accepted: false, optional: it.optional || false,
          created_at: iso(now), updated_at: iso(now),
        });
      }
    }
    c.save();
    c.refresh();
  }

  function autoAcceptTomorrow() {
    const now = c.now();
    const tomorrow = addDaysStr(hiveDateStr(now), 1);
    const items = planForDate(s().plans, tomorrow);
    if (!items.length || items.every((p) => p.accepted)) return;
    const mapped = autoAcceptPlan(items);
    for (const m of mapped) {
      const p = s().plans.find((x) => x.id === m.id);
      if (p) { p.accepted = m.accepted; p.auto_accepted = m.auto_accepted; p.optional = m.optional; }
    }
    c.save();
  }

  function redeemReward(rewardId) {
    const now = c.now();
    const reward = s().rewards.find((r) => r.id === rewardId);
    if (!reward) return;
    if (savedHoney(s().logs, s().redemptions) < reward.honey_price) return; // never below 0
    s().redemptions.push({ id: newId('red'), reward_id: rewardId, honey_spent: reward.honey_price, date: hiveDateStr(now) });
    s().featuredRewardId = null;
    c.save();
    c.refresh();
  }

  function addTask(title, bucket) {
    const now = c.now();
    const t = { id: newId('task'), title, icon: { kind: 'emoji', value: '📌', fallback_letter: 'P' }, bucket: bucket || 'later', order: s().tasks.filter((x) => x.bucket === bucket).length, done_at: null, created_at: iso(now), updated_at: iso(now) };
    s().tasks.push(t);
    c.save();
    c.refresh();
    return t;
  }

  function completeTask(taskId) {
    const t = s().tasks.find((x) => x.id === taskId);
    if (t) {
      t.done_at = iso(c.now());
      s().logs.push({
        id: newId('log'), date: hiveDateStr(c.now()), time: formatTime(minutesSinceMidnight(c.now())), type: 'task_done',
        ref_id: taskId, amount: null, direction_id: null, honey_delta: 0, base_honey: 0,
        source: 'manual', backdated: false, source_text: t.title, created_at: iso(c.now()), updated_at: iso(c.now()),
      });
      c.save();
      c.refresh();
    }
  }

  return {
    logHabit, logBadHabit, logWake, logSleep, logLeave, logArrival, logUrgeResisted,
    logMood, logNote, deleteLog, forceDayType, setDayTypeRange, planDone, planSkip,
    planAddItem, acceptPlan, ensureTomorrowPlan, autoAcceptTomorrow, redeemReward,
    addTask, completeTask, habitById, badById, dirById,
    honeySoFar: () => honeySoFar(s().logs, hiveDateStr(c.now()), c.now()),
    todayHoney: () => honeySoFar(s().logs, hiveDateStr(c.now()), c.now()),
  };
}

// ---------------------------------------------------------------- rendering

function recomputeDayState(dateStr) {
  const type = dayTypeFor(state, dateStr);
  const sc = scoringFor(state);
  for (const l of state.logs) {
    if (l.date === dateStr) l.honey_delta = applyDayType(l.base_honey != null ? l.base_honey : 0, type, sc);
  }
}

function silentForceDay(dateStr, type, extra = {}) {
  const existing = state.dayStates.find((d) => d.date === dateStr);
  const now = clock.now();
  if (existing) { existing.type = type; Object.assign(existing, extra); }
  else state.dayStates.push({ id: newId('ds'), date: dateStr, type, source: extra.source || 'manual', trigger_text: extra.trigger_text || null, created_at: iso(now), updated_at: iso(now) });
  recomputeDayState(dateStr);
}

function renderScreen(id) {
  const c = ctx();
  const now = c.now();
  // QA/screenshot aliases for the six original-mockup Buzz screens.
  const ALIASES = {
    'buzz-morning': 'home-wake',
    'before-leaving': 'home-leave',
    'at-work': 'home-work',
    'evening-plan': 'home-evening-plan',
    'urge-pause': 'snack-urge',
    'rough-day': 'bad-day',
  };
  id = ALIASES[id] || id;
  switch (id) {
    case 'setup-ideal-day': setup.render(c, root, 'ideal'); break;
    case 'setup-draft': setup.render(c, root, 'draft'); break;
    case 'setup-guided': guided.render(c, root); break;
    case 'log': log.render(c, root); break;
    case 'snack-urge': urge.render(c, root, { badHabitId: 'demo_snack' }); break;
    case 'hive': hive.render(c, root); break;
    case 'rewards': nektar.render(c, root); break;
    case 'history-month': history.render(c, root); break;
    case 'history-day': history.openDay('2026-12-18'); history.render(c, root); break;
    case 'weekly-review': review.render(c, root); break;
    case 'home-wake': buzz.render(c, root, { mode: 'morning' }); break;
    case 'home-leave': buzz.render(c, root, { mode: 'before-leaving' }); break;
    case 'home-work': buzz.render(c, root, { mode: 'work' }); break;
    case 'home-day': buzz.render(c, root, { mode: 'day' }); break;
    case 'home-evening-plan': buzz.render(c, root, { mode: 'evening' }); break;
    case 'bedtime': buzz.render(c, root, { mode: 'bedtime' }); break;
    case 'day-type-sheet': buzz.render(c, root, { openDayTypeSheet: true, mode: 'day' }); break;
    case 'edit-sheet': edit.render(c, root, { targetType: 'habit', targetId: state.habits[0] && state.habits[0].id }); break;
    case 'bad-day': silentForceDay(hiveDateStr(now), 'rough', { source: 'auto', trigger_text: 'I feel low' }); buzz.render(c, root, { mode: 'morning' }); break;
    case 'away-day': silentForceDay(hiveDateStr(now), 'away', { source: 'planned' }); buzz.render(c, root, { mode: 'day' }); break;
    default: buzz.render(c, root); break;
  }
}

function renderTab(tab) {
  const c = ctx();
  if (tab === 'log') log.render(c, root);
  else if (tab === 'hive') hive.render(c, root);
  else if (tab === 'nektar') nektar.render(c, root);
  else if (tab === 'history') history.render(c, root);
  else buzz.render(c, root);
}

function render() {
  root = document.getElementById('app');
  if (!root) return;
  root.innerHTML = '';
  try {
    const now = clock.now();
    if (clock.screen) {
      renderScreen(clock.screen);
      return;
    }
    if (settingsOpen) {
      settings.render(ctx(), root);
      return;
    }
    if (!state.setup.complete) {
      if (state.setup.mode === 'guided') guided.render(ctx(), root);
      else setup.render(ctx(), root, state.setup.step || 'ideal');
      return;
    }
    renderTab(activeTab);
  } catch (err) {
    console.error('Hive render failed:', err);
    const msg = esc(String((err && err.message) || err));
    root.innerHTML = `<div class="screen"><div class="body" style="padding-top:24px"><div class="card"><div class="ghead">Hive</div><div class="sub">Something went wrong while drawing this screen. ${msg}</div></div></div></div>`;
  }
}

function bindGlobal() {
  document.addEventListener('click', (e) => {
    const tabBtn = e.target.closest('[data-tab]');
    if (tabBtn) {
      const tab = tabBtn.getAttribute('data-tab');
      activeTab = tab;
      render();
      return;
    }
    const settingsBtn = e.target.closest('[data-act="settings"]');
    if (settingsBtn) {
      settingsOpen = true;
      render();
    }
    const micBtn = e.target.closest('[data-mic]');
    if (micBtn) {
      const id = micBtn.getAttribute('data-mic');
      const input = document.getElementById(id);
      startVoice({ button: micBtn, input, lang: (state.settings && state.settings.speech_language) || 'en-US' });
    }
  });
}

export async function boot() {
  const q = new URLSearchParams(window.location.search);
  let loaded = await loadState();
  if (q.get('seed') === 'demo' || clock.seed === 'demo') {
    state = buildDemoState();
  } else if (loaded && loaded.version != null) {
    state = normalizeState(loaded);
  } else {
    state = emptyState();
    state.settings = { ...DEFAULT_SETTINGS, ...(state.settings || {}) };
    state.setup = { complete: false, step: 'ideal', mode: 'ideal' };
    if (!state.directions.length) {
      // First run: no data yet. Setup will create it.
    }
  }
  if (state.setup && !state.setup.complete) {
    // show setup
  }
  bindGlobal();
  render();
}

boot();
