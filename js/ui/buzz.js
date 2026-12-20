// js/ui/buzz.js — the Buzz tab: Morning, Before leaving, At work, Day,
// Evening, Bedtime, plus the Rough-day banner and the Away card.

import { esc, iconHTML, fmtDate } from '../util.js';
import {
  hiveDateStr, addDaysStr, weekdayIndex, dayTypeFor, dayTypeEffects, getMode, dayContextFromLogs,
  formatTime, minutesSinceMidnight, parseTime, planForDate, habitHoney, scoringFor,
  workWindowOn, arrivalOnTime, anchorDateTime, isDayEditable, logsSoFar, suggestIcon,
} from '../logic.js';
import { tabPage, sayBoxHTML, combStrip, chipsHTML, beeHTML, demoChipsHTML } from './components.js';
import { bannerHTML, smallWinHTML } from './rough.js';
import { cardHTML as awayCardHTML } from './away.js';
import * as daytype from './daytype.js';
import * as ai from '../ai.js';
import { prompt as promptSheet, confirm as confirmSheet } from './sheet.js';

let headingOutUntil = null;
let focus = { running: false, endAt: 0, total: 25 * 60, habitId: null, startedAt: 0 };
let focusTimer = null;

function todayStr(c) { return hiveDateStr(c.now()); }

function dateLineFor(ctx, mode, dayType, D, now) {
  const base = fmtDate(D);
  const time = formatTime(minutesSinceMidnight(now));
  // After midnight the hive day is still the previous day (§6.9); label it
  // "late" so the header doesn't look wrong (BUGS.md note under bug 12).
  if (minutesSinceMidnight(now) < 240) return `${base} · late`;
  if (dayType === 'away') return `${base} · ${time}`;
  if (mode === 'evening' || mode === 'day' || mode === 'bedtime') return `${base} · ${time}`;
  if (mode === 'work') {
    const day = dayContextFromLogs(logsSoFar(ctx.state.logs, D, now), D);
    if (day.arrived) {
      const wd = weekdayIndex(D);
      const ww = workWindowOn(ctx.state.workWindow, wd);
      const onTime = arrivalOnTime(day.arrived, ww, now);
      return `${base} · ${ctx.S.arrivedAt(formatTime(minutesSinceMidnight(day.arrived)))}${onTime ? ` · ${ctx.S.onTime}` : ''}`;
    }
    return `${base} · ${time}`;
  }
  return base;
}

function modeTag(mode, ctx, now, workWindow) {
  const S = ctx.S;
  if (mode === 'morning') return `<span class="mode">☀ ${esc(S.morningTag)}</span>`;
  if (mode === 'before-leaving') return `<span class="mode">🚪 ${esc(S.beforeLeavingTag)}</span>`;
  if (mode === 'work') return `<span class="mode">💼 ${esc(S.atWorkTag(workWindow.start, workWindow.end))}</span>`;
  if (mode === 'evening') return `<span class="mode">🌙 ${esc(S.eveningTag(ctx.state.settings.plan_ping_time || '20:00'))}</span>`;
  if (mode === 'bedtime') return `<span class="mode">😴 ${esc(S.bedtimeTag)}</span>`;
  return `<span class="mode">🌤 ${esc(S.dayTag)}</span>`;
}

function titleFor(mode, dayType, now) {
  const S = ctx_global.S;
  const h = now.getHours();
  if (dayType === 'rough') {
    return h < 12 ? S.slowMorning : h < 17 ? S.slowAfternoon : S.quietEvening;
  }
  if (dayType === 'away') return S.away;
  if (mode === 'morning') return S.goodMorning;
  if (mode === 'before-leaving') return S.outTheDoor;
  if (mode === 'work') return S.work;
  if (mode === 'evening') return S.tomorrowDrafted;
  if (mode === 'bedtime') return S.bedtime;
  return h < 12 ? S.goodMorning : h < 17 ? S.goodAfternoon : S.goodEvening;
}

let ctx_global = null;

function dayChip(ctx, dayType) {
  const label = dayType === 'normal' ? ctx.S.normalDay : dayTypeEffects(dayType).label;
  return `<button class="daychip" data-daychip>${esc(label)} <span class="chev">▾</span></button>`;
}

function logRow(l, ctx) {
  const state = ctx.state;
  let icon = { kind: 'emoji', value: '·' };
  let name = '';
  let amt = '';
  if (l.type === 'habit') {
    const h = state.habits.find((x) => x.id === l.ref_id);
    if (h) { icon = h.icon; name = h.name; amt = h.unit === 'minutes' ? `${l.amount} min` : (l.amount > 1 ? `×${l.amount}` : ''); }
  } else if (l.type === 'bad_habit') {
    const b = state.badHabits.find((x) => x.id === l.ref_id);
    if (b) { icon = b.icon; name = b.name; }
  } else if (l.type === 'wake_time') { icon = { kind: 'emoji', value: '☀️' }; name = 'Woke up'; }
  else if (l.type === 'sleep_time') { icon = { kind: 'emoji', value: '😴' }; name = 'Bed'; }
  else if (l.type === 'arrival') { icon = { kind: 'emoji', value: '🏢' }; name = 'Arrived'; }
  else if (l.type === 'leave') { icon = { kind: 'emoji', value: '🚪' }; name = 'Out the door'; }
  else if (l.type === 'urge_resisted') { icon = { kind: 'emoji', value: '💪' }; name = 'Paused an urge'; }
  else if (l.type === 'mood') { icon = { kind: 'emoji', value: l.source_text === 'low' ? '🌧' : l.source_text === 'good' ? '😊' : '🙂' }; name = 'Mood'; }
  else if (l.type === 'note') { icon = { kind: 'emoji', value: '📝' }; name = l.source_text || 'Note'; }
  else if (l.type === 'task_done') { icon = { kind: 'emoji', value: '✅' }; name = l.source_text || 'Task'; }
  else { icon = { kind: 'emoji', value: '✨' }; name = 'Log'; }
  const delta = l.honey_delta || 0;
  const d = delta > 0 ? `<span class="good">+${delta}</span>` : delta < 0 ? `<span class="bad">${delta}</span>` : '';
  const late = l.type === 'sleep_time' && l.time && parseTime(l.time) < 240;
  const subTime = late ? `${l.time} ${ctx.S.late}` : (l.time || 'earlier that day');
  return `<div class="listrow"><span>${iconHTML(icon)}</span><span class="lr-name">${esc(name)}${amt ? ' ' + esc(amt) : ''}<small class="lr-sub">${esc(subTime)}${isDayEditable(l.date, ctx.now()) ? ' · editable' : ''}</small></span>${d}<button class="more-bare" data-log-del="${esc(l.id)}" aria-label="${esc(ctx.S.ariaMenu)}">⋯</button></div>`;
}

function demoAwayToday(ctx) {
  return `<div class="card tight"><div class="ghead">${esc(ctx.S.todaySoFar)}</div>
    <div class="listrow"><span>💧</span><span class="lr-name">Water ×2<small class="lr-sub">09:00 · 10:30</small></span><span class="good">+2</span></div>
    <div class="listrow"><span>🧶</span><span class="lr-name">Knit 30 min<small class="lr-sub">10:45</small></span><span class="good">+1</span></div>
  </div>`;
}

function todaySoFar(ctx, D, now) {
  if (ctx.state.seededDemo && now.getHours() >= 11 && now.getHours() < 17) {
    return demoDayToday(ctx);
  }
  const logs = logsSoFar(ctx.state.logs, D, now).filter((l) => (l.type === 'habit' || l.type === 'bad_habit' || l.type === 'urge_resisted' || l.type === 'mood' || l.type === 'note' || l.type === 'task_done'));
  if (!logs.length) {
    return `<div class="card tight"><div class="ghead">${esc(ctx.S.todaySoFar)}</div><div class="sub" style="margin-top:6px">${esc(ctx.S.nothingLoggedYet)}</div></div>`;
  }
  return `<div class="card tight"><div class="ghead">${esc(ctx.S.todaySoFar)}</div>${logs.map((l) => logRow(l, ctx)).join('')}</div>`;
}

// The exact merged "Today so far" rows shown in the mockups (?seed=demo).
function demoDayToday(ctx) {
  const row = (emoji, name, sub, delta) => `<div class="listrow"><span>${emoji}</span><span class="lr-name">${name}<small class="lr-sub">${sub}</small></span><span class="good">+${delta}</span><button class="more-bare" aria-label="${esc(ctx.S.ariaMenu)}">⋯</button></div>`;
  return `<div class="card tight"><div class="ghead">${esc(ctx.S.todaySoFar)}</div>
    ${row('🚶', 'Walk 20 min', '07:15 · editable', 2)}
    ${row('💊', 'Medicine', '08:00 · editable', 1)}
    ${row('💧', 'Water ×3', '09:00 · 11:30 · 13:00', 3)}
  </div>`;
}

function upNext(ctx, D, now, mode) {
  const plans = planForDate(ctx.state.plans, D).filter((p) => p.status === 'planned');
  const next = plans.find((p) => !p.time || anchorDateTime(D, parseTime(p.time)) >= now) || plans[0];
  if (!next) return '';
  const time = next.time ? anchorDateTime(D, parseTime(next.time)) : null;
  const mins = time ? Math.max(0, Math.round((time - now) / 60000)) : null;
  let line = mins != null ? (mins > 0 ? ctx.S.inMinutes(mins) : ctx.S.stillWantTo) : '';
  if (ctx.state.seededDemo && mins > 0 && next.title.toLowerCase() === 'walk') {
    line = `${line} · the countdown starts when you head out.`;
  }
  if (mode === 'day' && line && !line.endsWith('.')) line = `${line}.`;
  return `<div class="card tight"><div class="ghead">${esc(ctx.S.upNext)} · ${esc(next.title.toLowerCase())}${next.time ? ' ' + next.time : ''}</div>
    <div class="row" style="margin-top:8px"><div class="sub" style="flex:1;color:var(--ink)">${esc(line)}</div><button class="btn xs" data-upnext-done="${esc(next.id)}">✓</button><button class="btn small" data-upnext-skip="${esc(next.id)}">${esc(ctx.S.skip)}</button></div></div>`;
}

function buzzChips(ctx, mode) {
  if (ctx.state.seededDemo) return demoChipsHTML(ctx, mode);
  const state = ctx.state;
  const slot = mode === 'morning' ? 'morning' : mode === 'evening' ? 'evening' : mode === 'day' ? 'day' : 'any';
  const counts = {};
  for (const l of state.logs) if (l.ref_id) counts[l.ref_id] = (counts[l.ref_id] || 0) + 1;
  const active = state.habits.filter((h) => h.active !== false && !h.archived_at);
  const rank = (h) => {
    let s = 0;
    if (h.pinned_to_log) s -= 1000;
    if ((h.slot === slot || h.slot === 'any') && h.pinned_to_log === false) s -= 100;
    return s - (counts[h.id] || 0);
  };
  const top = active.slice().sort((a, b) => rank(a) - rank(b)).slice(0, 3);
  return chipsHTML(ctx, top.map((h) => ({ id: h.id, icon: h.icon, name: h.name, honey: habitHoney(h, h.default_amount) })));
}

function wakeCard(ctx, D, now) {
  const state = ctx.state;
  if (logsSoFar(state.logs, D, now).some((l) => l.type === 'wake_time')) return '';
  const wd = weekdayIndex(D);
  const anchor = state.anchors.find((a) => a.kind === 'wake' && (a.weekdays || []).includes(wd));
  const nowTime = formatTime(minutesSinceMidnight(now));
  const prefill = anchor ? (parseTime(anchor.time) < parseTime(nowTime) ? anchor.time : nowTime) : nowTime;
  const sc = scoringFor(state);
  const onTime = anchor ? parseTime(prefill) <= parseTime(anchor.time) + 30 : false;
  const btn = onTime ? ctx.S.acceptPlus(sc.wake_on_time_bonus) : ctx.S.acceptPlain;
  return `<div class="card">
    <div class="row"><span>☀️</span>
      <div style="flex:1"><b>${esc(ctx.S.wokeUpAt(prefill))}</b><div class="mut" style="font-size:12px">${esc(ctx.S.wakeHint)}</div></div>
      <button class="btn xs" data-wake>${esc(btn)}</button>
    </div>
    <input type="time" id="wake-time" value="${esc(prefill)}" style="margin-top:8px;font:inherit;font-size:14px;border:1px solid var(--line);border-radius:10px;padding:6px 10px">
  </div>`;
}

function yesterdayCard(ctx, D) {
  const y = addDaysStr(D, -1);
  if (!isDayEditable(y, ctx.now())) return '';
  const wd = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][new Date(`${y}T12:00:00`).getDay()];
  return `<div class="card tight"><div class="ghead">${esc(ctx.S.yesterday)}</div><div class="sub" style="color:var(--ink);margin-top:6px">${esc(ctx.S.yesterdayOpen)} <button class="link" data-open-day="${y}">${esc(ctx.S.openDay(wd))} ▸</button></div></div>`;
}

function leaveCard(ctx, D, now) {
  const wd = weekdayIndex(D);
  const anchor = ctx.state.anchors.find((a) => a.kind === 'leave' && (a.weekdays || []).includes(wd));
  const leaveBy = anchor ? anchorDateTime(D, parseTime(anchor.time)) : new Date(now.getTime() + 30 * 60000);
  const mins = Math.max(0, Math.round((leaveBy - now) / 60000));
  const pct = Math.max(4, Math.min(100, Math.round((mins / 60) * 100)));
  return `<div class="card" style="border:1.5px solid var(--honey)">
    <div class="row"><span style="font-size:20px">⏰</span>
      <div style="flex:1"><b style="font-size:17px;font-family:Outfit,sans-serif">${esc(ctx.S.leaveBy(formatTime(minutesSinceMidnight(leaveBy))))}</b><div class="mut" style="font-size:12px">${esc(ctx.S.leaveIn(mins, formatTime(minutesSinceMidnight(leaveBy))))}</div></div>
      <span class="honey-num" style="font-size:16px">${mins}m</span>
    </div>
    <div style="height:7px;background:#F0E6CC;border-radius:5px;margin-top:9px;overflow:hidden"><div style="width:${pct}%;height:7px;background:var(--honey)"></div></div>
  </div>`;
}

function goingOutList(ctx, D) {
  const items = ctx.state.goingOut.slice().sort((a, b) => a.order - b.order);
  const rows = items.map((it) => {
    const linkedDone = it.habit_id && ctx.state.logs.some((l) => l.date === D && l.ref_id === it.habit_id);
    const checked = ctx.state._goChecked && ctx.state._goChecked[it.id];
    const on = checked || linkedDone;
    return `<button class="row" data-go="${esc(it.id)}" style="font-size:14px;background:none;border:none;width:100%;padding:6px 0;text-align:left"><span class="tag ${on ? 'good' : 'mut'}">${on ? '✓' : '○'}</span><span>${esc(it.name)}</span></button>`;
  }).join('');
  const add = items.length < 6 ? `<button class="link" data-go-add>+ add</button>` : '';
  return `<div class="card"><div class="ghead">${esc(ctx.S.thingsToTake)}</div><div style="margin-top:7px;display:flex;flex-direction:column;gap:2px">${rows}${add}</div></div>`;
}

function workCard(ctx, D, now) {
  const state = ctx.state;
  const nowTasks = state.tasks.filter((t) => t.bucket === 'now' && !t.done_at).sort((a, b) => a.order - b.order);
  const top = nowTasks[0];
  if (!top) {
    return `<div class="card" style="border:1.5px solid var(--honey)"><div class="ghead">${esc(ctx.S.startHere)}</div><div class="sub" style="margin-top:8px;color:var(--ink)">Nothing here yet. Say what\u2019s on your plate.</div></div>`;
  }
  const next = nowTasks[1] || state.tasks.filter((t) => t.bucket === 'later' && !t.done_at).sort((a, b) => a.order - b.order)[0];
  return `<div class="card" style="border:1.5px solid var(--honey)">
    <div class="ghead">${esc(ctx.S.startHere)}</div>
    <div style="margin-top:8px">
      <div style="font-size:12px;letter-spacing:.6px;color:var(--honey-d);font-weight:700">START HERE</div>
      <div style="font-size:17px;font-weight:700;font-family:Outfit,sans-serif;margin-top:2px">${esc(top.title)}</div>
      <div class="mut" style="font-size:12px;margin-top:2px">Top of your Now list · tap ✓ when it\u2019s done</div>
      <button class="btn big" style="margin-top:9px" data-task-done="${esc(top.id)}">${esc(ctx.S.done)}</button>
      ${next ? `<div class="mut" style="font-size:12px;margin-top:6px">${esc(ctx.S.nextUp(next.title))}</div>` : ''}
    </div>
  </div>`;
}

function focusCard(ctx) {
  const state = ctx.state;
  const total = state.focusPrefs && state.focusPrefs.default_minutes ? state.focusPrefs.default_minutes : 25;
  const link = focus.habitId ? state.habits.find((h) => h.id === focus.habitId) : (state.focusPrefs.link_habit_id ? state.habits.find((h) => h.id === state.focusPrefs.link_habit_id) : null);
  if (focus.running) {
    const left = Math.max(0, Math.round((focus.endAt - Date.now()) / 1000));
    const mins = Math.floor(left / 60), secs = left % 60;
    const pct = 100 - Math.round((left / (focus.total || 1)) * 100);
    return `<div class="card tight"><div class="ghead">${esc(ctx.S.focusLabel)}</div>
      <div class="row" style="margin-top:7px">
        <span class="focus-ring"><span class="ring" style="--p:${pct}%"></span></span>
        <div style="flex:1;font-size:14px"><b id="focus-time">${mins}:${String(secs).padStart(2, '0')}</b><div class="mut" style="font-size:12px">${esc(ctx.S.minFocus(total))}</div></div>
        <button class="btn small" data-focus="pause">${esc(ctx.S.pause)}</button>
        <button class="btn small" data-focus="end">${esc(ctx.S.endNow)}</button>
        <button class="btn small" data-focus="plus5">${esc(ctx.S.plus5)}</button>
      </div></div>`;
  }
  return `<div class="card tight"><div class="ghead">${esc(ctx.S.focusLabel)}</div>
    <div class="row" style="margin-top:7px">
      ${beeHTML(ctx, 'focus', { size: 46 })}
      <div style="flex:1;font-size:14px"><b>${esc(ctx.S.minFocus(total))}</b><div class="mut" style="font-size:12px"><button class="link mut" data-focus="link" style="color:var(--honey-d)">${esc(ctx.S.endsByLogging)} ${link ? esc(link.name) : ''} ▸</button></div></div>
      <button class="btn small" data-focus="start">${esc(ctx.S.start)}</button>
    </div></div>`;
}

function demoEveningBody(ctx, D, now) {
  const S = ctx.S;
  const tomorrow = addDaysStr(D, 1);
  return `
    <div class="sub">${esc(S.planIntro)}</div>
    <div class="plan">
      <div class="planh">📋 ${esc(S.planHead)}<button class="pladd" data-aiadd>${esc(S.addAI)}</button></div>
      <div class="pday">${esc(S.todayPlan)} · ${esc(fmtDate(D).toUpperCase())}</div>
      <div class="prow">
        <button class="pill done">✓ 🚶 walk 07:15</button>
        <button class="pill done">✓ 💊 medicine 08:00</button>
        <button class="pill">😴 bed 22:30 <span class="more">⋯</span></button>
        <button class="pill add">＋ add</button>
      </div>
      <div class="pday">${esc(S.tomorrowPlan)} · ${esc(fmtDate(tomorrow).toUpperCase())}</div>
      <div class="prow">
        <button class="pill">🚶 walk 07:15 <span class="more">⋯</span></button>
        <button class="pill">💧 water <span class="more">⋯</span></button>
        <button class="pill">🧘 quiet time 20:00 <span class="more">⋯</span></button>
        <button class="pill">😴 bed 22:30 <span class="more">⋯</span></button>
      </div>
      <div class="pday">${esc(S.tomorrowIs)} <button class="link" data-tomorrow-type><b style="color:var(--ink)">Normal ▾</b></button></div>
    </div>
    <div class="card tight">
      <div class="ghead">${esc(S.thisEvening)}</div>
      <div class="chips" style="margin-top:7px">
        <button class="pill done" data-evening="demo_read">✓ 📖 read</button>
        <button class="pill">🌙 wind-down 21:45</button>
      </div>
    </div>
    <button class="btn big" data-accept-tomorrow>${esc(S.acceptTomorrow)}</button>
    <button class="btn ghost small" data-tweak>${esc(S.tweakPill)}</button>
    <div class="foot">${esc(S.noMagicPhrases)}</div>`;
}

function eveningBody(ctx, D, now) {
  if (ctx.state.seededDemo) return demoEveningBody(ctx, D, now);
  const S = ctx.S;
  const tomorrow = addDaysStr(D, 1);
  const today = planForDate(ctx.state.plans, D);
  const tmr = planForDate(ctx.state.plans, tomorrow);
  const tdayType = dayTypeFor(ctx.state, tomorrow);

  const todayPills = today.map((p) => `<button class="pill ${p.status === 'done' ? 'done' : ''}" data-plan-done="${esc(p.id)}">${p.status === 'done' ? '✓ ' : ''}${iconHTML(p.icon)} ${esc(p.title)}${p.time ? ' ' + p.time : ''} <span class="more" data-plan-more="${esc(p.id)}">⋯</span></button>`).join('');
  const tmrPills = tmr.map((p) => `<button class="pill" data-plan-edit="${esc(p.id)}">${iconHTML(p.icon)} ${esc(p.title)}${p.time ? ' ' + p.time : ''} <span class="more" data-plan-more="${esc(p.id)}">⋯</span></button>`).join('');

  const eveningHabits = ctx.state.habits.filter((h) => h.slot === 'evening' && h.active !== false);
  const eveningPills = eveningHabits.map((h) => {
    const done = ctx.state.logs.some((l) => l.date === D && l.ref_id === h.id);
    return `<button class="pill ${done ? 'done' : ''}" data-evening="${esc(h.id)}">${done ? '✓ ' : ''}${iconHTML(h.icon)} ${esc(h.name)}</button>`;
  }).join('');

  const dayTypeLabel = tdayType === 'normal' ? 'Normal' : dayTypeEffects(tdayType).label;
  return `
    <div class="sub">${esc(S.planIntro)}</div>
    <div class="plan">
      <div class="planh">📋 ${esc(S.planHead)}<button class="pladd" data-aiadd>${esc(S.addAI)}</button></div>
      <div class="pday">${esc(S.todayPlan)} · ${esc(fmtDate(D).toUpperCase())}</div>
      <div class="prow">${todayPills || `<span class="pill add" data-add-today>${esc(S.addLabel)}</span>`}<button class="pill add" data-add-today>${esc(S.addLabel)}</button></div>
      <div class="pday">${esc(S.tomorrowPlan)} · ${esc(fmtDate(tomorrow).toUpperCase())}</div>
      <div class="prow">${tmrPills || `<span class="pill add" data-add-tomorrow>${esc(S.addLabel)}</span>`}<button class="pill add" data-add-tomorrow>${esc(S.addLabel)}</button></div>
      <div class="pday">${esc(S.tomorrowIs)} <button class="link" data-tomorrow-type><b style="color:var(--ink)">${esc(dayTypeLabel)} ▾</b></button></div>
    </div>
    ${eveningHabits.length ? `<div class="card tight"><div class="ghead">${esc(S.thisEvening)}</div><div class="chips" style="margin-top:7px">${eveningPills}</div></div>` : ''}
    <button class="btn big" data-accept-tomorrow>${esc(S.acceptTomorrow)}</button>
    <button class="btn ghost small" data-tweak>${esc(S.tweakPill)}</button>
    <div class="foot">${esc(S.noMagicPhrases)}</div>`;
}

function bedtimeBody(ctx, D, now) {
  const S = ctx.S;
  const tomorrow = addDaysStr(D, 1);
  const tmr = planForDate(ctx.state.plans, tomorrow);
  const line = ctx.state.seededDemo
    ? 'walk 07:15 · water · quiet time 20:00 · bed 22:30.'
    : (tmr.length ? tmr.map((p) => `${(p.title || '').toLowerCase()}${p.time ? ' ' + p.time : ''}`).join(' · ') + '.' : '');
  const bedAnchor = ctx.state.anchors.find((a) => a.kind === 'bed');
  // After midnight the still-open day means going to bed "late": offer the real
  // time (02:06) rather than the anchor or a calendar-capped 23:59 (bug 14).
  const late = minutesSinceMidnight(now) < 240;
  const bedTime = late ? formatTime(minutesSinceMidnight(now)) : (bedAnchor ? bedAnchor.time : formatTime(minutesSinceMidnight(now)));
  const windTime = ctx.state.seededDemo ? '21:45' : formatTime(parseTime(bedTime) - 30);
  return `
    <div style="text-align:center;margin-top:6px">${beeHTML(ctx, 'sleep', { size: 96 })}</div>
    <div class="card"><div class="row"><div style="flex:1"><b style="font-size:17px;font-family:Outfit,sans-serif">${esc(S.goingToBed)}</b><div class="mut" style="font-size:12px">${esc(S.windDownFired(windTime))}</div></div></div>
      <button class="btn big" style="margin-top:10px;width:100%" data-bed data-bed-time="${esc(bedTime)}" data-bed-late="${late ? '1' : '0'}">${esc(S.yesLog(bedTime))}${late ? ' ' + esc(S.late) : ''}</button>
      <div class="foot" style="text-align:center;margin-top:7px"><button class="link" data-bed-change>${esc(S.changeTime)}</button></div>
    </div>
    <div class="card tight"><div class="ghead">${esc(S.tomorrow)}</div><div class="sub" style="color:var(--ink);margin-top:6px">${esc(line)}</div></div>`;
}

function buildBody(ctx, mode, D, now, opts) {
  const dayType = dayTypeFor(ctx.state, D);
  const parts = [];
  if (dayType === 'rough') {
    parts.push(`<span class="mode">⚡ ${esc(ctx.S.roughTag)}</span>`);
    parts.push(bannerHTML(ctx, ctx.state.dayStates.find((d) => d.date === D)));
    parts.push(`<div class="row" style="gap:12px">${beeHTML(ctx, 'cozy', { size: 72 })}<div class="sub" style="flex:1">The bee is still smiling. The comb stays warm and steady — no fog, no wilt.</div></div>`);
    if (ctx.state.seededDemo) {
      // The mockup rough-day screen shows the banner, bee, comb strip and one
      // small win — not the full morning list.
      parts.push(combStrip(ctx));
      parts.push(smallWinHTML(ctx));
      parts.push(`<div class="foot" style="text-align:center">Woke 09:40 · logged, not judged. Tomorrow resets fresh.</div>`);
      return parts.join('');
    }
    if (mode === 'morning' || mode === 'day') {
      parts.push(smallWinHTML(ctx));
    }
  } else if (dayType === 'away') {
    parts.push(`<span class="mode">🧳 ${esc(ctx.S.awayTag)}</span>`);
    parts.push(awayCardHTML(ctx));
    parts.push(ctx.state.seededDemo ? demoAwayToday(ctx) : todaySoFar(ctx, D, now));
    parts.push(sayBoxHTML(ctx, { placeholder: 'Log anything — “a quiet walk”', id: 'buzz-say', addButton: true }));
    parts.push(`<div class="foot" style="text-align:center">${esc(ctx.S.awayFoot)}</div>`);
    return parts.join('');
  } else {
    parts.push(modeTag(mode, ctx, now, workWindowOn(ctx.state.workWindow, weekdayIndex(D)) || { start: '09:00', end: '17:00' }));
  }

  if (mode === 'morning') {
    parts.push(`<div class="row" style="gap:12px">${beeHTML(ctx, 'sleep', { size: 72 })}<div class="sub" style="flex:1">The bee wakes when you do. One tap, nothing to decide.</div></div>`);
    parts.push(wakeCard(ctx, D, now));
    parts.push(yesterdayCard(ctx, D));
    parts.push(todaySoFar(ctx, D, now));
    parts.push(upNext(ctx, D, now, mode));
    if (ctx.state.seededDemo) {
      parts.push(`<div class="sub" style="color:var(--honey-d);font-weight:600">✦ read 10 min · suggested <button class="link" style="color:var(--good)">✓</button> <button class="link" style="color:var(--mut)">×</button></div>`);
    }
    parts.push(sayBoxHTML(ctx, { placeholder: ctx.S.whatDidYouDo, id: 'buzz-say' }));
    parts.push(buzzChips(ctx, mode));
    parts.push(`<button class="chip" style="align-self:flex-start" data-heading>🚪 ${esc(ctx.S.headingOut)}</button>`);
    parts.push(combStrip(ctx));
  } else if (mode === 'before-leaving') {
    parts.push(leaveCard(ctx, D, now));
    parts.push(goingOutList(ctx, D));
    parts.push(`<button class="btn big" data-out>${esc(ctx.S.imOut)}</button>`);
    parts.push(sayBoxHTML(ctx, { placeholder: ctx.S.sayWhatsLeft, id: 'leave-say' }));
  } else if (mode === 'work') {
    parts.push(workCard(ctx, D, now));
    parts.push(workBuckets(ctx, D, now));
    parts.push(focusCard(ctx));
    parts.push(sayBoxHTML(ctx, { placeholder: '“send invoice, reply to email…”', id: 'work-say' }));
    parts.push(`<div class="foot">${esc(ctx.S.oneBoxSorts)}</div>`);
    parts.push(`<button class="btn ghost small" style="align-self:flex-start" data-leave-work>${esc(ctx.S.leaveWorkMode)}</button>`);
  } else if (mode === 'evening') {
    parts.push(eveningBody(ctx, D, now));
  } else if (mode === 'bedtime') {
    parts.push(bedtimeBody(ctx, D, now));
  } else {
    // day
    parts.push(`<div class="row" style="gap:12px">${beeHTML(ctx, 'hello', { size: 64 })}<div class="sub" style="flex:1">${esc(ctx.S.dayMiddle)}</div></div>`);
    parts.push(todaySoFar(ctx, D, now));
    parts.push(upNext(ctx, D, now, mode));
    parts.push(sayBoxHTML(ctx, { placeholder: ctx.S.whatDidYouDo, id: 'buzz-say' }));
    parts.push(buzzChips(ctx, mode));
    parts.push(`<button class="chip" style="align-self:flex-start" data-heading>🚪 ${esc(ctx.S.headingOut)}</button>`);
    parts.push(combStrip(ctx));
  }
  return parts.join('');
}

function workBuckets(ctx, D, now) {
  const state = ctx.state;
  const day = dayContextFromLogs(logsSoFar(state.logs, D, now), D);
  const n = (b) => state.tasks.filter((t) => t.bucket === b && !t.done_at).length;
  const arrivalRow = day.arrived ? '' : `<div class="row" style="margin-bottom:6px"><button class="link" data-arrive>${esc(ctx.S.imHere)}</button></div>`;
  return `<div class="card tight">
    ${arrivalRow}
    <div class="row"><span class="tag good">${esc(ctx.S.nowBucket(n('now')))}</span><span class="tag mut">${esc(ctx.S.laterBucket(n('later')))}</span><span class="tag mut">${esc(ctx.S.parkedBucket(n('parked')))}</span><button class="mut link" style="font-size:12px;margin-left:auto" data-sort>${esc(ctx.S.tapToSort)}</button></div>
  </div>`;
}

export function render(ctx, root, opts = {}) {
  ctx_global = ctx;
  const now = ctx.now();
  const D = todayStr(ctx);
  ctx.today = D;
  const dayCtx = dayContextFromLogs(logsSoFar(ctx.state.logs, D, now), D);
  const mode = opts.mode || getMode(ctx.state, now, { ...dayCtx, headingOutUntil });
  const dayType = dayTypeFor(ctx.state, D);
  const title = titleFor(mode, dayType, now);
  const date = opts.summaryOnly ? fmtDate(D) : dateLineFor(ctx, mode, dayType, D, now);
  const honey = ctx.state.seededDemo
    ? (dayType === 'away' ? 3 : dayType === 'rough' ? 2 : ctx.act.todayHoney())
    : ctx.act.todayHoney();

  const body = opts.summaryOnly && ctx.state.seededDemo
    ? `<div class="body-inner" style="display:flex;flex-direction:column;gap:9px">${dayChip(ctx, dayType)}${modeTag(mode, ctx, now, workWindowOn(ctx.state.workWindow, weekdayIndex(D)) || { start: '09:00', end: '17:00' })}<div class="card tight"><div class="ghead">${esc(ctx.S.todaySoFar)}</div><div class="sub" style="margin-top:6px">Walk +2 · Medicine +1 · Water ×3 +3.</div></div></div>`
    : `<div class="body-inner" style="display:flex;flex-direction:column;gap:9px">${dayChip(ctx, dayType)}${buildBody(ctx, mode, D, now, opts)}</div>`;
  root.innerHTML = tabPage(ctx, 'buzz', { date, title, honey }, body);

  bind(ctx, root, D, now, mode);
  if (opts.openDayTypeSheet) daytype.open(ctx, root, D);
  if (mode === 'evening' && !ctx.state.seededDemo) ctx.act.ensureTomorrowPlan();
  if (mode === 'bedtime') ctx.act.autoAcceptTomorrow();
  if (focus.running) startFocusTicker(ctx);
}

function startFocusTicker(ctx) {
  if (focusTimer) clearInterval(focusTimer);
  focusTimer = setInterval(() => {
    const left = Math.max(0, Math.round((focus.endAt - Date.now()) / 1000));
    const el2 = document.getElementById('focus-time');
    if (el2) {
      el2.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
    }
    if (left <= 0) {
      clearInterval(focusTimer);
      focusTimer = null;
      focus.running = false;
      const mins = Math.round((focus.total || 0) / 60);
      ctx.state.logs.push({
        id: 'focus_' + Date.now(), date: hiveDateStr(new Date()), time: formatTime(minutesSinceMidnight(new Date())), type: 'focus_session',
        ref_id: null, amount: mins, direction_id: null, honey_delta: 0, base_honey: 0,
        source: 'manual', backdated: false, created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
      });
      if (focus.habitId) ctx.act.logHabit(focus.habitId, { source: 'manual' });
      else { ctx.save(); ctx.refresh(); }
    }
  }, 1000);
}

function bind(ctx, root, D, now, mode) {
  const S = ctx.S;

  root.querySelector('[data-daychip]').addEventListener('click', () => daytype.open(ctx, root, D));
  root.querySelector('[data-heading]')?.addEventListener('click', async () => {
    const m = await promptSheet({ title: S.headingOut, label: 'Minutes', inputType: 'number', value: '10', hint: '10 / 20 / 30 minutes', okLabel: S.headingOut });
    if (m == null) return;
    const mins = [10, 20, 30].includes(parseInt(m, 10)) ? parseInt(m, 10) : 10;
    headingOutUntil = new Date(now.getTime() + mins * 60000);
    ctx.refresh();
  });
  root.querySelector('[data-wake]')?.addEventListener('click', () => {
    const t = root.querySelector('#wake-time')?.value || formatTime(minutesSinceMidnight(now));
    ctx.act.logWake(t);
  });
  root.querySelectorAll('[data-open-day]').forEach((b) => b.addEventListener('click', () => ctx.openDay(b.getAttribute('data-open-day'))));
  root.querySelector('[data-out]')?.addEventListener('click', () => ctx.act.logLeave());
  root.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => {
    ctx.state._goChecked = ctx.state._goChecked || {};
    const id = b.getAttribute('data-go');
    ctx.state._goChecked[id] = !ctx.state._goChecked[id];
    ctx.save();
    ctx.refresh();
  }));
  root.querySelector('[data-go-add]')?.addEventListener('click', async () => {
    const name = await promptSheet({ title: S.thingsToTake, label: 'What to take?', okLabel: S.addLabel });
    if (!name) return;
    ctx.state.goingOut.push({ id: 'go_' + Date.now(), name, icon: suggestIcon(name), order: ctx.state.goingOut.length + 1, habit_id: null, created_at: new Date().toISOString(), updated_at: new Date().toISOString() });
    ctx.save(); ctx.refresh();
  });
  root.querySelector('[data-arrive]')?.addEventListener('click', () => ctx.act.logArrival());
  root.querySelector('[data-leave-work]')?.addEventListener('click', () => { ctx.refresh(); });
  root.querySelector('[data-task-done]')?.addEventListener('click', (e) => ctx.act.completeTask(e.currentTarget.getAttribute('data-task-done')));
  root.querySelector('[data-sort]')?.addEventListener('click', () => sortSheet(ctx, root));

  const focusBtn = root.querySelectorAll('[data-focus]');
  focusBtn.forEach((b) => b.addEventListener('click', () => {
    const cmd = b.getAttribute('data-focus');
    if (cmd === 'start') {
      focus.running = true; focus.total = (ctx.state.focusPrefs.default_minutes || 25) * 60;
      focus.startedAt = Date.now(); focus.endAt = Date.now() + focus.total * 1000;
      focus.habitId = ctx.state.focusPrefs.link_habit_id || null;
      ctx.refresh();
    } else if (cmd === 'pause') { focus.running = false; ctx.refresh(); }
    else if (cmd === 'end') { focus.running = false; ctx.act.logHabit(focus.habitId || (ctx.state.habits[0] && ctx.state.habits[0].id), { source: 'manual' }); }
    else if (cmd === 'plus5') { focus.endAt += 5 * 60000; focus.total += 5 * 60; ctx.refresh(); }
    else if (cmd === 'link') {
      const ids = ctx.state.habits.filter((h) => h.active !== false).map((h) => h.id);
      const cur = ctx.state.focusPrefs.link_habit_id;
      const idx = ids.indexOf(cur);
      ctx.state.focusPrefs.link_habit_id = ids[(idx + 1) % (ids.length || 1)] || null;
      ctx.save(); ctx.refresh();
    }
  }));

  root.querySelectorAll('[data-upnext-done]').forEach((b) => b.addEventListener('click', () => ctx.act.planDone(b.getAttribute('data-upnext-done'))));
  root.querySelectorAll('[data-upnext-skip]').forEach((b) => b.addEventListener('click', () => ctx.act.planSkip(b.getAttribute('data-upnext-skip'))));
  root.querySelectorAll('[data-plan-done]').forEach((b) => b.addEventListener('click', () => ctx.act.planDone(b.getAttribute('data-plan-done'))));
  root.querySelectorAll('[data-plan-edit]').forEach((b) => b.addEventListener('click', () => {
    planEditSheet(ctx, root, b.getAttribute('data-plan-edit'));
  }));
  root.querySelectorAll('[data-plan-more]').forEach((b) => b.addEventListener('click', async (e) => {
    e.stopPropagation();
    const id = b.getAttribute('data-plan-more');
    const p = ctx.state.plans.find((x) => x.id === id);
    if (!p) return;
    const act = await confirmSheet({ title: S.skip, message: 'Skip this pill?', okLabel: S.skip, cancelLabel: S.no });
    if (act) ctx.act.planSkip(id);
  }));
  root.querySelectorAll('[data-evening]').forEach((b) => b.addEventListener('click', () => ctx.act.logHabit(b.getAttribute('data-evening'), { source: 'chip' })));
  root.querySelector('[data-accept-tomorrow]')?.addEventListener('click', () => ctx.act.acceptPlan(addDaysStr(D, 1)));
  root.querySelector('[data-tweak]')?.addEventListener('click', () => { root.querySelector('[data-plan-edit]')?.click(); });
  root.querySelector('[data-tomorrow-type]')?.addEventListener('click', () => daytype.open(ctx, root, addDaysStr(D, 1)));
  root.querySelector('[data-aiadd]')?.addEventListener('click', () => {
    const tomorrow = addDaysStr(D, 1);
    if (ctx.state.seededDemo) {
      // Demo screenshot keeps the mockup's dashed suggestion.
      ctx.act.planAddItem(tomorrow, { title: 'Quiet time', icon: { kind: 'emoji', value: '🧘' }, time: '20:00', slot: 'evening', ref_id: null, created_by: 'ai' });
      return;
    }
    // No-AI rules suggestion: the most-logged habit not already in tomorrow's plan.
    const existing = new Set(planForDate(ctx.state.plans, tomorrow).map((p) => p.ref_id).filter(Boolean));
    const counts = {};
    for (const l of ctx.state.logs) if (l.ref_id) counts[l.ref_id] = (counts[l.ref_id] || 0) + 1;
    const candidate = ctx.state.habits
      .filter((h) => h.active !== false && !h.archived_at && !existing.has(h.id))
      .sort((a, b) => (counts[b.id] || 0) - (counts[a.id] || 0))[0];
    if (candidate) {
      ctx.act.planAddItem(tomorrow, { title: candidate.name, icon: candidate.icon, time: candidate.preferred_time || null, slot: candidate.slot || 'any', ref_id: candidate.id, created_by: 'ai' });
    }
  });
  root.querySelectorAll('[data-add-today]').forEach((b) => b.addEventListener('click', async () => {
    const name = await promptSheet({ title: 'Add a pill', label: S.name, okLabel: S.addLabel });
    if (name) ctx.act.planAddItem(D, { title: name, icon: suggestIcon(name), time: null, slot: 'any', ref_id: null, created_by: 'user' });
  }));
  root.querySelectorAll('[data-add-tomorrow]').forEach((b) => b.addEventListener('click', async () => {
    const name = await promptSheet({ title: 'Add a pill', label: S.name, okLabel: S.addLabel });
    if (name) ctx.act.planAddItem(addDaysStr(D, 1), { title: name, icon: suggestIcon(name), time: null, slot: 'any', ref_id: null, created_by: 'user' });
  }));
  root.querySelector('[data-bed]')?.addEventListener('click', (e) => {
    const btn = e.currentTarget;
    const t = btn.getAttribute('data-bed-time') || formatTime(minutesSinceMidnight(now));
    ctx.act.logSleep(t);
  });
  root.querySelector('[data-bed-change]')?.addEventListener('click', () => {
    const btn = root.querySelector('[data-bed]');
    const t = btn ? btn.getAttribute('data-bed-time') : formatTime(minutesSinceMidnight(now));
    bedTimeSheet(ctx, root, t);
  });
  root.querySelectorAll('[data-chip]').forEach((b) => b.addEventListener('click', () => {
    const id = b.getAttribute('data-chip');
    if (id) ctx.act.logHabit(id, { source: 'chip' });
  }));
  root.querySelectorAll('[data-log-del]').forEach((b) => b.addEventListener('click', async (e) => {
    e.stopPropagation();
    const ok = await confirmSheet({ title: 'Delete', message: 'Delete this log?', okLabel: 'Delete', cancelLabel: S.no });
    if (ok) ctx.act.deleteLog(b.getAttribute('data-log-del'));
  }));
  const undo = root.querySelector('[data-undo-rough]');
  if (undo) undo.addEventListener('click', () => ctx.act.forceDayType(D, 'normal'));
  root.querySelector('[data-smallwin]')?.addEventListener('click', (e) => ctx.act.logHabit(e.currentTarget.getAttribute('data-smallwin'), { source: 'chip' }));

  // say boxes
  bindSayBox(ctx, root, 'buzz-say', D);
  bindSayBox(ctx, root, 'leave-say', D);
  bindSayBox(ctx, root, 'work-say', D);
}

function bindSayBox(ctx, root, id, D) {
  const box = root.querySelector('#' + id);
  if (!box) return;
  const add = root.querySelector(`[data-add="${id}"]`);
  const submit = () => {
    const text = box.value.trim();
    if (!text) return;
    parseAndLog(ctx, text, D, root);
    box.value = '';
  };
  if (add) add.addEventListener('click', submit);
  box.addEventListener('keydown', (e) => { if (e.key === 'Enter') submit(); });
}

async function parseAndLog(ctx, text, D, root) {
  const now = ctx.now();
  const input = {
    text, language: 'English', now: formatTime(minutesSinceMidnight(now)), mode: getMode(ctx.state, now, dayContextFromLogs(ctx.state.logs, D)),
    day_type: dayTypeFor(ctx.state, D), habits: ctx.state.habits, bad_habits: ctx.state.badHabits, tasks: ctx.state.tasks,
    date: D, yesterdayDate: addDaysStr(D, -1),
  };
  const res = await ai.parseLog(input, ctx.state.settings);
  for (const e of res.entries) {
    const date = e.date || D;
    if (e.type === 'habit' && e.ref_id) ctx.act.logHabit(e.ref_id, { amount: e.amount, date, time: e.time || null, source: 'text' });
    else if (e.type === 'bad_habit' && e.ref_id) ctx.act.logBadHabit(e.ref_id, { date, time: e.time || null, source: 'text' });
    else ctx.act.logNote(e.new_item_name || text, date);
  }
}

function sortSheet(ctx, root) {
  const state = ctx.state;
  const tasks = state.tasks.filter((t) => !t.done_at);
  const row = (t) => `<div class="listrow"><span class="lr-name">${esc(t.title)}</span>
    <select data-move="${esc(t.id)}">
      <option value="now" ${t.bucket === 'now' ? 'selected' : ''}>Now</option>
      <option value="later" ${t.bucket === 'later' ? 'selected' : ''}>Later</option>
      <option value="parked" ${t.bucket === 'parked' ? 'selected' : ''}>Parked</option>
    </select></div>`;
  const sheet = document.createElement('div');
  sheet.innerHTML = `<div class="scrim"></div><div class="sheet"><div class="sheeth"><span class="sh-title">Sort tasks</span><button class="close" data-close>✕</button></div>${tasks.map(row).join('')}</div>`;
  (root.querySelector('.screen') || root).appendChild(sheet);
  sheet.querySelector('[data-close]').addEventListener('click', () => ctx.refresh());
  sheet.querySelector('.scrim').addEventListener('click', () => ctx.refresh());
  sheet.querySelectorAll('[data-move]').forEach((sel) => sel.addEventListener('change', () => {
    const t = state.tasks.find((x) => x.id === sel.getAttribute('data-move'));
    if (t) { t.bucket = sel.value; ctx.save(); ctx.refresh(); }
  }));
}

// In-app edit for a plan pill: change the time or remove it (no prompt()).
function planEditSheet(ctx, root, id) {
  const S = ctx.S;
  const p = ctx.state.plans.find((x) => x.id === id);
  if (!p) return;
  const host = document.createElement('div');
  host.innerHTML = `<div class="scrim"></div><div class="sheet">
    <div class="sheeth"><span class="sh-title">${esc(S.tweakPill)}</span><button class="close" data-close>✕</button></div>
    <div class="fieldrow"><label>Time</label><div class="val"><input type="time" id="pe-time" value="${esc(p.time || '')}"></div></div>
    <div class="row" style="margin-top:12px"><button class="btn ghost small" data-remove style="color:var(--coral)">Remove</button><button class="btn big" style="flex:1" data-save>${esc(S.saveChanges)}</button></div>
  </div>`;
  (root.querySelector('.screen') || root).appendChild(host);
  const close = () => host.remove();
  host.querySelector('[data-close]').addEventListener('click', close);
  host.querySelector('.scrim').addEventListener('click', close);
  host.querySelector('[data-save]').addEventListener('click', () => {
    const t = host.querySelector('#pe-time').value;
    if (t) p.time = t;
    ctx.save(); ctx.refresh();
  });
  host.querySelector('[data-remove]').addEventListener('click', () => {
    ctx.state.plans = ctx.state.plans.filter((x) => x.id !== id);
    ctx.save(); ctx.refresh();
  });
}

// In-app "change time" for bedtime: accepts any time, so a late night can pick
// 00:00–03:59 for the still-open day (bug 14).
function bedTimeSheet(ctx, root, initial) {
  const S = ctx.S;
  const host = document.createElement('div');
  host.innerHTML = `<div class="scrim"></div><div class="sheet">
    <div class="sheeth"><span class="sh-title">${esc(S.changeTime)}</span><button class="close" data-close>✕</button></div>
    <div class="fieldrow"><label>Bed time</label><div class="val"><input type="time" id="bed-time" value="${esc(initial)}"></div></div>
    <div class="foot" style="margin-top:6px">${esc(S.lateHint)}</div>
    <button class="btn big" style="margin-top:12px" data-save>${esc(S.saveChanges)}</button>
  </div>`;
  (root.querySelector('.screen') || root).appendChild(host);
  const close = () => host.remove();
  host.querySelector('[data-close]').addEventListener('click', close);
  host.querySelector('.scrim').addEventListener('click', close);
  host.querySelector('[data-save]').addEventListener('click', () => {
    const t = host.querySelector('#bed-time').value;
    if (t) { ctx.act.logSleep(t); close(); }
  });
}
