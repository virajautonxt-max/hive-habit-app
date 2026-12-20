// js/ui/urge.js — the urge pause (§5.8): "I want a …" before a bad habit.

import { esc, fmtDate } from '../util.js';
import { hiveDateStr, dayTypeFor, urgeCountToday, badHabitPenalty, urgePhase, formatTime, minutesSinceMidnight } from '../logic.js';
import { tabPage, beeHTML } from './components.js';

let ticker = null;

export function open(ctx, root, badHabitId) {
  ctx.state.urge = { badHabitId, startedAt: null, pauseMinutes: null };
  ctx.save();
  render(ctx, root, { badHabitId });
}

export function render(ctx, root, opts = {}) {
  const S = ctx.S;
  const now = ctx.now();
  const D = hiveDateStr(now);
  const id = opts.badHabitId || (ctx.state.urge && ctx.state.urge.badHabitId) || (ctx.state.badHabits[0] && ctx.state.badHabits[0].id);
  const bad = ctx.state.badHabits.find((b) => b.id === id) || ctx.state.badHabits[0];
  if (!bad) { ctx.goto('log'); return; }

  const pauseMinutes = bad.urge_pause_minutes || 10;
  const dayType = dayTypeFor(ctx.state, D);
  const n = urgeCountToday(ctx.state.logs, D, bad.id) + 1;
  const penalty = badHabitPenalty(bad);
  const state_urge = ctx.state.urge || {};
  const startedAt = state_urge.startedAt;
  const phase = startedAt ? urgePhase(startedAt, new Date(), pauseMinutes) : 'idle';
  const honey = ctx.act.todayHoney();

  const notice = S.urgeNotice(n, bad.name.toLowerCase(), bad.daily_limit != null ? bad.daily_limit : 1, penalty);

  let actions;
  if (phase === 'idle') {
    actions = `<button class="btn big" data-urge="start">${esc(S.waitMin(pauseMinutes))}</button>
      <button class="btn ghost" data-urge="log">${esc(S.yesLogIt(penalty))}</button>
      <button class="btn ghost" data-urge="nevermind">${esc(S.neverMind)}</button>`;
  } else if (phase === 'counting') {
    actions = `<button class="btn big" data-urge="resisted">${esc(S.imFineNow)}</button>
      <button class="btn ghost" data-urge="log">${esc(S.yesLogIt(penalty))}</button>
      <button class="btn ghost" data-urge="nevermind">${esc(S.neverMind)}</button>`;
  } else {
    actions = `<div class="card tight" style="text-align:center"><div class="sub" style="color:var(--ink)">${esc(S.stillWantIt)}</div>
      <div class="row" style="justify-content:center;margin-top:8px"><button class="btn" data-urge="log">${esc(S.yes)}</button><button class="btn ghost" data-urge="resisted">${esc(S.no)}</button></div></div>`;
  }

  const body = `<div class="body-inner" style="display:flex;flex-direction:column;gap:9px">
    <span class="mode">🍪 ${esc(S.urgeTag)}</span>
    <div style="text-align:center;margin-top:4px">${beeHTML(ctx, 'breathe', { size: 96, anim: true })}</div>
    <div class="card" style="border:1.5px solid var(--honey-brd);background:var(--honey-bg)"><div style="font-size:14px;color:#7A5610">${notice}</div></div>
    ${phase === 'counting' ? `<div class="sub" style="text-align:center;font-weight:700" id="urge-count">${esc(S.waitMin(pauseMinutes))} · ${fmtCount(startedAt, pauseMinutes)}</div>` : ''}
    ${actions}
    <div class="foot" style="text-align:center">${esc(S.urgeFooter)}</div>
  </div>`;
  const date = `${fmtDate(D)} · ${formatTime(minutesSinceMidnight(now))}`;
  root.innerHTML = tabPage(ctx, 'log', { date, title: S.wantItem(bad.name.toLowerCase()), honey }, body);
  bind(ctx, root, bad, phase, pauseMinutes, penalty);
  if (phase === 'counting') startTicker(ctx, startedAt, pauseMinutes);
}

function fmtCount(startedAt, pauseMinutes) {
  const left = Math.max(0, Math.round((startedAt + pauseMinutes * 60000 - Date.now()) / 1000));
  return `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
}

function fmtShort(now) {
  return `${now.getHours()}:${String(now.getMinutes()).padStart(2, '0')}`;
}

function startTicker(ctx, startedAt, pauseMinutes) {
  if (ticker) clearInterval(ticker);
  ticker = setInterval(() => {
    const el2 = document.getElementById('urge-count');
    if (el2) el2.textContent = `${ctx.S.waitMin(pauseMinutes)} · ${fmtCount(startedAt, pauseMinutes)}`;
    if (Date.now() >= startedAt + pauseMinutes * 60000) {
      clearInterval(ticker);
      ticker = null;
      ctx.refresh();
    }
  }, 1000);
}

function bind(ctx, root, bad, phase, pauseMinutes, penalty) {
  root.querySelectorAll('[data-urge]').forEach((b) => b.addEventListener('click', () => {
    const cmd = b.getAttribute('data-urge');
    const now = Date.now();
    if (cmd === 'start') {
      ctx.state.urge = { badHabitId: bad.id, startedAt: now, pauseMinutes };
      ctx.save();
      ctx.refresh();
    } else if (cmd === 'resisted') {
      ctx.act.logUrgeResisted(bad.id);
      ctx.state.urge = null;
      ctx.save();
      ctx.goto('log');
    } else if (cmd === 'nevermind') {
      if (phase === 'counting') ctx.act.logUrgeResisted(bad.id);
      ctx.state.urge = null;
      ctx.save();
      ctx.goto('log');
    } else if (cmd === 'log') {
      ctx.act.logBadHabit(bad.id, { source: 'chip' });
      ctx.state.urge = null;
      ctx.save();
      ctx.goto('log');
    }
  }));
}
