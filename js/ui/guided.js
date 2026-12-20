// js/ui/guided.js — the 7-question no-AI setup (§4.1).

import { esc, iconHTML } from '../util.js';
import { suggestIcon } from '../logic.js';
import { applyDraft } from './setup.js';

const GOOD = [
  { name: 'Walk', icon: '🚶', dir: 0, unit: 'minutes', def: 20, per: 0.1 },
  { name: 'Water', icon: '💧', dir: 0, unit: 'glasses', def: 1, flat: 1, cap: 8 },
  { name: 'Medicine', icon: '💊', dir: 0, def: 1, flat: 1, cap: 1 },
  { name: 'Quiet time', icon: '🧘', dir: 1, unit: 'minutes', def: 10, per: 0.1 },
  { name: 'Knit', icon: '🧶', dir: 3, unit: 'minutes', def: 30, flat: 1 },
  { name: 'Read', icon: '📖', dir: 1, def: 1, flat: 1 },
  { name: 'Call a friend', icon: '📞', dir: 2, def: 1, flat: 1 },
  { name: 'Tidy', icon: '🧹', dir: 3, def: 1, flat: 1 },
];
const BAD = [
  { name: 'Snack', icon: '🍪', dir: 0 },
  { name: 'Scroll', icon: '📱', dir: 1 },
  { name: 'Late-night TV', icon: '📺', dir: 1 },
];
const GO = [
  { name: 'Keys', icon: '🔑' }, { name: 'Phone', icon: '📱' }, { name: 'Bag', icon: '🎒' },
  { name: 'Lunch', icon: '🍱' }, { name: 'Water bottle', icon: '🚰' }, { name: 'Umbrella', icon: '☂️' },
];
const TREATS = [
  { name: 'Fancy coffee', icon: '☕', price: 30 }, { name: 'Takeaway night', icon: '🥡', price: 100 },
  { name: 'New book', icon: '📚', price: 300 }, { name: 'Fancy soap set', icon: '🧴', price: 500 },
];
const DIRECTIONS = [
  { name: 'Health', icon: '💚', weekly_target_honey: 15 },
  { name: 'Mind', icon: '🧠', weekly_target_honey: 15 },
  { name: 'People', icon: '💛', weekly_target_honey: 15 },
  { name: 'Home', icon: '🏡', weekly_target_honey: 15 },
];

function g() {
  return stateRef.setup.guided;
}
let stateRef = null;

function pick(ctx, key, item) {
  const a = g().answers;
  if (!a[key]) a[key] = [];
  const i = a[key].findIndex((x) => x.name === item.name);
  if (i >= 0) a[key].splice(i, 1);
  else a[key].push({ ...item });
  ctx.save();
  ctx.refresh();
}

function isPicked(key, name) {
  return (g().answers[key] || []).some((x) => x.name === name);
}

function chipRow(key, items, { limit, addLabel }) {
  const picked = g().answers[key] || [];
  const atLimit = limit && picked.length >= limit;
  const buttons = items.map((it) => {
    const sel = isPicked(key, it.name);
    const price = it.price != null ? ` · ${it.price}` : '';
    return `<button class="chip pic ${sel ? 'sel' : ''}" data-pick="${key}|${it.name}" ${(!sel && atLimit) ? 'disabled' : ''}><span class="e">${esc(it.icon)}</span>${esc(it.name)}${price}</button>`;
  }).join('');
  return `<div class="chips" style="justify-content:center;margin-top:6px">${buttons}<button class="chip pic add" style="border-style:dashed" data-add="${key}"><span class="e">＋</span>${esc(addLabel || 'My own')}</button></div>`;
}

function buildDraft(a) {
  const habits = (a.good || []).map((h) => ({
    name: h.name, icon: { kind: 'emoji', value: h.icon, fallback_letter: h.name[0] },
    direction_index: h.dir != null ? h.dir : 0, unit: h.unit || null, default_amount: h.def != null ? h.def : 1,
    honey_per_unit: h.per != null ? h.per : null, honey_flat: h.flat != null ? h.flat : (h.per == null ? 1 : null),
    daily_cap: h.cap || null, weekdays: [], preferred_time: null, slot: h.unit === 'minutes' ? 'morning' : 'any',
  }));
  const badHabits = (a.bad || []).map((h) => ({
    name: h.name, icon: { kind: 'emoji', value: h.icon, fallback_letter: h.name[0] },
    direction_index: h.dir != null ? h.dir : 0, daily_limit: 1, penalty_honey: 1,
  }));
  const anchors = [];
  if (a.wake) anchors.push({ kind: 'wake', time: a.wake, weekdays: [0, 1, 2, 3, 4, 5, 6], label: 'Wake' });
  if (a.leave && a.leaveTime) anchors.push({ kind: 'leave', time: a.leaveTime, weekdays: [1, 2, 3, 4, 5], label: 'Leave' });
  if (a.bed) anchors.push({ kind: 'bed', time: a.bed, weekdays: [0, 1, 2, 3, 4, 5, 6], label: 'Bed' });
  const workWindow = (a.workStart && a.workEnd) ? { start: a.workStart, end: a.workEnd, weekdays: [1, 2, 3, 4, 5] } : null;
  const goingOut = (a.goingout || []).map((x) => ({ name: x.name, icon: { kind: 'emoji', value: x.icon, fallback_letter: x.name[0] } }));
  const rewards = (a.treats || []).map((x) => ({ name: x.name, icon: { kind: 'emoji', value: x.icon, fallback_letter: x.name[0] }, honey_price: x.price || 30 }));
  return { directions: DIRECTIONS, anchors, workWindow, habits, badHabits, rewards, goingOut, todos: [], nextThings: (a.good || []).slice(0, 3).map((h) => ({ title: h.name, icon: { kind: 'emoji', value: h.icon }, time: null, slot: 'any' })) };
}

export function render(ctx, root) {
  stateRef = ctx.state;
  if (!ctx.state.setup.guided) {
    ctx.state.setup.guided = ctx.state.seededDemo
      ? { q: 4, answers: { good: GOOD.filter((x) => ['Walk', 'Water', 'Medicine'].includes(x.name)) } }
      : { q: 1, answers: {} };
  }
  const S = ctx.S;
  const q = g().q;
  const a = g().answers;
  const total = 7;

  let title, sub, content, primary = S.next, onPrimary;

  const picker = (key, items, limit) => chipRow(key, items, { limit });

  if (q === 1) {
    title = 'When do you wake and go to bed?';
    sub = 'Used for the wake card, wind-down and quiet hours.';
    content = `<div class="card tight" style="width:100%;text-align:left"><div class="fieldrow"><label>Wake</label><input type="time" id="g-wake" value="${esc(a.wake || '06:45')}"></div><div class="fieldrow"><label>Bed</label><input type="time" id="g-bed" value="${esc(a.bed || '22:30')}"></div></div>`;
    onPrimary = () => { a.wake = document.getElementById('g-wake').value; a.bed = document.getElementById('g-bed').value; next(ctx); };
  } else if (q === 2) {
    title = 'Do you leave home on weekdays?';
    sub = 'This turns on the “before leaving” checklist.';
    content = `<div class="card tight" style="width:100%;text-align:left"><div class="fieldrow"><label>Leave</label><select id="g-leave"><option ${a.leave ? 'selected' : ''} value="yes">Yes, most weekdays</option><option ${!a.leave ? 'selected' : ''} value="no">No</option></select></div><div class="fieldrow"><label>Leave by</label><input type="time" id="g-leaveTime" value="${esc(a.leaveTime || '07:45')}"></div></div>`;
    onPrimary = () => { a.leave = document.getElementById('g-leave').value === 'yes'; a.leaveTime = document.getElementById('g-leaveTime').value; next(ctx); };
  } else if (q === 3) {
    title = 'What are your work hours, if any?';
    sub = 'Used for At-work mode and the focus timer.';
    content = `<div class="card tight" style="width:100%;text-align:left"><div class="fieldrow"><label>Start</label><input type="time" id="g-ws" value="${esc(a.workStart || '09:00')}"></div><div class="fieldrow"><label>End</label><input type="time" id="g-we" value="${esc(a.workEnd || '17:00')}"></div></div>`;
    onPrimary = () => { a.workStart = document.getElementById('g-ws').value; a.workEnd = document.getElementById('g-we').value; next(ctx); };
  } else if (q === 4) {
    title = S.guidedHabitsTitle;
    sub = S.guidedHabitsSub;
    content = picker('good', GOOD, 8);
    onPrimary = () => next(ctx);
  } else if (q === 5) {
    title = S.guidedEase;
    sub = 'Pick up to 3. You can log them honestly — a pause comes first.';
    content = picker('bad', BAD, 3);
    onPrimary = () => next(ctx);
  } else if (q === 6) {
    title = S.guidedGoingOut;
    sub = 'Pick 4–6 things to take.';
    content = picker('goingout', GO, 6);
    onPrimary = () => next(ctx);
  } else {
    title = S.guidedTreats;
    sub = 'Pick a few treats to spend honey on.';
    content = picker('treats', TREATS, 8);
    primary = S.finish;
    onPrimary = () => { applyDraft(ctx, buildDraft(a)); ctx.save(); ctx.refresh(); };
  }

  root.innerHTML = `<div class="screen"><div class="top"><div class="tl"><div class="date">${esc(S.guidedTag(q))}</div><div class="title">${esc(S.yourHive)}</div></div><div class="tr"><button class="gear" data-act="settings" aria-label="${esc(S.gearLabel)}">⚙</button></div></div>
    <div class="body nonav" style="align-items:center;text-align:center">
      <img class="beeimg" src="art/bee-hello.svg" style="width:96px;height:96px;margin-top:6px" alt="">
      <div class="h1">${esc(title)}</div>
      <div class="sub">${esc(sub)}</div>
      ${content}
      <div class="foot" style="margin-top:8px">${esc(S.guidedQ(q))} · ${'●'.repeat(q)}${'○'.repeat(total - q)}</div>
      <button class="btn big" style="width:100%;margin-top:10px" data-next>${esc(primary)}</button>
    </div><div class="stepper">${esc(S.noAiFooter)}</div></div>`;

  root.querySelector('[data-next]').addEventListener('click', onPrimary);
  const back = root.querySelector('[data-back]');
  if (back) back.addEventListener('click', () => { g().q = Math.max(1, q - 1); ctx.refresh(); });
  root.querySelectorAll('[data-pick]').forEach((b) => b.addEventListener('click', () => {
    const [key, name] = b.getAttribute('data-pick').split('|');
    const list = { good: GOOD, bad: BAD, goingout: GO, treats: TREATS }[key];
    pick(ctx, key, list.find((x) => x.name === name));
  }));
  root.querySelectorAll('[data-add]').forEach((b) => b.addEventListener('click', () => {
    const key = b.getAttribute('data-add');
    const name = window.prompt(S.name);
    if (!name) return;
    pick(ctx, key, { name, icon: '➕', dir: 0 });
  }));
}

function next(ctx) {
  g().q += 1;
  ctx.save();
  ctx.refresh();
}
