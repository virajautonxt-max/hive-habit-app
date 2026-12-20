// js/ui/guided.js — the 7-question no-AI setup (§4.1).

import { esc, iconHTML } from '../util.js';
import { suggestIcon } from '../logic.js';
import { applyDraft } from './setup.js';

const GOOD = [
  { name: 'Walk', icon: '🚶', dir: 0, unit: 'minutes', def: 20, per: 0.1, aliases: ['walking', 'stroll', 'paidal'] },
  { name: 'Water', icon: '💧', dir: 0, unit: 'glasses', def: 1, per: 1, cap: 8, aliases: ['water', 'paani', 'pani'] },
  { name: 'Medicine', icon: '💊', dir: 0, def: 1, flat: 1, cap: 1, aliases: ['meds', 'dawa', 'dawai', 'goli'] },
  { name: 'Quiet time', icon: '🧘', dir: 1, unit: 'minutes', def: 10, per: 0.1, aliases: ['meditate', 'pray', 'dhyan'] },
  { name: 'Knit', icon: '🧶', dir: 3, unit: 'minutes', def: 30, flat: 1, aliases: ['craft', 'crochet', 'bunai'] },
  { name: 'Read', icon: '📖', dir: 1, def: 1, flat: 1, aliases: ['book', 'padhna', 'kitaab'] },
  { name: 'Call a friend', icon: '📞', dir: 2, def: 1, flat: 1, aliases: ['friend'] },
  { name: 'Tidy', icon: '🧹', dir: 3, def: 1, flat: 1, aliases: ['clean', 'safai'] },
];
const BAD = [
  { name: 'Snack', icon: '🍪', dir: 0, aliases: ['sugar', 'mithai', 'chocolate'] },
  { name: 'Scroll', icon: '📱', dir: 1, aliases: ['phone', 'reels'] },
  { name: 'Late-night TV', icon: '📺', dir: 1, aliases: ['tv', 'netflix'] },
];
const GO = [
  { name: 'Keys', icon: '🔑', aliases: ['chabi'] }, { name: 'Phone', icon: '📱', aliases: ['mobile'] }, { name: 'Bag', icon: '🎒', aliases: ['backpack', 'thaila'] },
  { name: 'Lunch', icon: '🍱', aliases: ['tiffin'] }, { name: 'Water bottle', icon: '🚰', aliases: ['bottle'] }, { name: 'Umbrella', icon: '☂️', aliases: ['chatri'] },
];
const TREATS = [
  { name: 'Fancy coffee', icon: '☕', price: 30 }, { name: 'Takeaway night', icon: '🥡', price: 100 },
  { name: 'New book', icon: '📚', price: 300 }, { name: 'Fancy soap set', icon: '🧴', price: 500 },
];
const DIRECTIONS = [
  { name: 'Health', icon: { kind: 'emoji', value: '💚', fallback_letter: 'H' }, weekly_target_honey: 15 },
  { name: 'Mind', icon: { kind: 'emoji', value: '🧠', fallback_letter: 'M' }, weekly_target_honey: 15 },
  { name: 'People', icon: { kind: 'emoji', value: '💛', fallback_letter: 'P' }, weekly_target_honey: 15 },
  { name: 'Home', icon: { kind: 'emoji', value: '🏡', fallback_letter: 'H' }, weekly_target_honey: 15 },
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

function iconObjFor(name) {
  return suggestIcon(name);
}

function chipRow(key, items, { limit, addLabel }) {
  const picked = g().answers[key] || [];
  const atLimit = limit && picked.length >= limit;
  const known = new Set(items.map((it) => it.name));
  const buttons = items.map((it) => {
    const sel = isPicked(key, it.name);
    const price = it.price != null ? ` · ${it.price}` : '';
    return `<button class="chip pic ${sel ? 'sel' : ''}" data-pick="${key}|${it.name}" ${(!sel && atLimit) ? 'disabled' : ''}><span class="e">${esc(it.icon)}</span><span class="chip-label">${esc(it.name)}${price}</span>${sel ? '<span class="chip-check">✓</span>' : ''}</button>`;
  }).join('');
  // Custom "+ My own" entries must show up at once as selected chips.
  const custom = picked.filter((p) => !known.has(p.name)).map((p) => {
    const price = p.price != null ? ` · ${p.price}` : '';
    const ic = p.iconObj || { kind: 'emoji', value: p.icon, fallback_letter: (p.name || '')[0] };
    return `<button class="chip pic sel" data-pick="${key}|${p.name}"><span class="e">${iconHTML(ic)}</span><span class="chip-label">${esc(p.name)}${price}</span><span class="chip-check">✓</span></button>`;
  }).join('');
  return `<div class="chips" style="justify-content:center;margin-top:6px">${buttons}${custom}<button class="chip pic add" style="border-style:dashed" data-add="${key}"><span class="e">＋</span>${esc(addLabel || 'My own')}</button></div><div class="foot" style="margin-top:5px">${picked.length} chosen</div>`;
}

function buildDraft(a) {
  const habits = (a.good || []).map((h) => ({
    name: h.name, icon: h.iconObj || { kind: 'emoji', value: h.icon, fallback_letter: h.name[0] },
    direction_index: h.dir != null ? h.dir : 0, unit: h.unit || null, default_amount: h.def != null ? h.def : 1,
    honey_per_unit: h.per != null ? h.per : null, honey_flat: h.flat != null ? h.flat : (h.per == null ? 1 : null),
    daily_cap: h.cap || null, weekdays: [], preferred_time: null, slot: h.unit === 'minutes' ? 'morning' : 'any',
    aliases: h.aliases || [],
  }));
  const badHabits = (a.bad || []).map((h) => ({
    name: h.name, icon: h.iconObj || { kind: 'emoji', value: h.icon, fallback_letter: h.name[0] },
    direction_index: h.dir != null ? h.dir : 0, daily_limit: 1, penalty_honey: 1,
    aliases: h.aliases || [],
  }));
  const anchors = [];
  if (a.wake) anchors.push({ kind: 'wake', time: a.wake, weekdays: [0, 1, 2, 3, 4, 5, 6], label: 'Wake' });
  if (a.leave && a.leaveTime) anchors.push({ kind: 'leave', time: a.leaveTime, weekdays: (a.leaveDays && a.leaveDays.length) ? a.leaveDays : [1, 2, 3, 4, 5], label: 'Leave' });
  if (a.bed) anchors.push({ kind: 'bed', time: a.bed, weekdays: [0, 1, 2, 3, 4, 5, 6], label: 'Bed' });
  const workWindow = (a.workStart && a.workEnd) ? { start: a.workStart, end: a.workEnd, weekdays: [1, 2, 3, 4, 5] } : null;
  const goingOut = (a.goingout || []).map((x) => ({ name: x.name, icon: x.iconObj || { kind: 'emoji', value: x.icon, fallback_letter: x.name[0] } }));
  const rewards = (a.treats || []).map((x) => ({ name: x.name, icon: x.iconObj || { kind: 'emoji', value: x.icon, fallback_letter: x.name[0] }, honey_price: x.price || 30 }));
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
    content = `<div class="card tight" style="width:100%;text-align:left"><div class="fieldrow"><label>Wake</label><input type="time" id="g-wake" value="${esc(a.wake || '')}"></div><div class="fieldrow"><label>Bed</label><input type="time" id="g-bed" value="${esc(a.bed || '')}"></div></div>`;
    onPrimary = () => { a.wake = document.getElementById('g-wake').value; a.bed = document.getElementById('g-bed').value; next(ctx); };
  } else if (q === 2) {
    title = 'On weekdays, do you head out?';
    sub = 'This turns on the “before leaving” checklist.';
    const mode = a.leaveMode || (a.leave === false ? 'stay' : ((a.leaveDays && a.leaveDays.length && a.leaveDays.length < 5) ? 'some' : 'most'));
    const modeChip = (id, label, ic) => `<button class="chip pic ${mode === id ? 'sel' : ''}" data-leave="${id}"><span class="e">${ic}</span>${label}</button>`;
    const days = ['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, di) => {
      const on = (a.leaveDays || [1, 2, 3, 4, 5]).includes(di);
      return `<button class="chip pic ${on ? 'sel' : ''}" data-leaveday="${di}"><span class="e">${d}</span></button>`;
    }).join('');
    content = `<div class="chips" style="justify-content:center;margin-top:6px">${modeChip('most', 'Most days', '🏢')}${modeChip('some', 'Some days', '🏠')}${modeChip('stay', 'I stay home', '🛋')}</div>
      <div class="card tight" style="width:100%;text-align:left;margin-top:8px"><div class="fieldrow"><label>Leave by</label><input type="time" id="g-leaveTime" value="${esc(a.leaveTime || '')}"></div>${mode === 'some' ? `<div class="fieldrow"><label>Days</label><div class="val" style="gap:4px">${days}</div></div>` : ''}</div>`;
    onPrimary = () => { a.leaveTime = document.getElementById('g-leaveTime').value; if (a.leave == null) { a.leave = true; a.leaveDays = [1, 2, 3, 4, 5]; a.leaveMode = 'most'; } next(ctx); };
  } else if (q === 3) {
    title = 'What are your work hours, if any?';
    sub = 'Used for At-work mode and the focus timer.';
    content = `<div class="card tight" style="width:100%;text-align:left"><div class="fieldrow"><label>Start</label><input type="time" id="g-ws" value="${esc(a.workStart || '')}"></div><div class="fieldrow"><label>End</label><input type="time" id="g-we" value="${esc(a.workEnd || '')}"></div></div>`;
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
    sub = 'Honey you earn buys these — redeeming always asks first.';
    content = picker('treats', TREATS, 8);
    primary = S.finish;
    onPrimary = () => { applyDraft(ctx, buildDraft(a)); ctx.save(); ctx.refresh(); };
  }

  root.innerHTML = `<div class="screen"><div class="top"><div class="tl"><div class="date">${esc(S.guidedTag(q))}</div><div class="title">${esc(S.yourHive)}</div></div><div class="tr"><button class="gear" data-act="settings" aria-label="${esc(S.gearLabel)}">⚙</button></div></div>
    <div class="body nonav hasfooter" style="align-items:center;text-align:center">
      <img class="beeimg" src="art/bee-hello.svg" style="width:96px;height:96px;margin-top:6px" alt="">
      <div class="h1">${esc(title)}</div>
      <div class="sub">${esc(sub)}</div>
      ${content}
      <div class="foot" style="margin-top:8px">${'●'.repeat(q)}${'○'.repeat(total - q)}</div>
      <button class="btn big" style="width:100%;margin-top:10px" data-next>${esc(primary)}</button>
    </div><div class="stepper">${esc(S.noAiFooter)}</div></div>`;

  root.querySelector('[data-next]').addEventListener('click', onPrimary);
  // Keep free-text answers live so tapping a chip (which saves + refreshes)
  // never wipes what the user just typed (bug class: input that doesn't save).
  [['g-wake', 'wake'], ['g-bed', 'bed'], ['g-leaveTime', 'leaveTime'], ['g-ws', 'workStart'], ['g-we', 'workEnd']].forEach(([id, key]) => {
    const inp = root.querySelector('#' + id);
    if (inp) inp.addEventListener('input', () => { a[key] = inp.value; });
  });
  const back = root.querySelector('[data-back]');
  if (back) back.addEventListener('click', () => { g().q = Math.max(1, q - 1); ctx.refresh(); });
  root.querySelectorAll('[data-pick]').forEach((b) => b.addEventListener('click', () => {
    const [key, name] = b.getAttribute('data-pick').split('|');
    const list = { good: GOOD, bad: BAD, goingout: GO, treats: TREATS }[key];
    const found = list.find((x) => x.name === name)
      || (g().answers[key] || []).find((x) => x.name === name)
      || { name, iconObj: iconObjFor(name), dir: 0 };
    pick(ctx, key, found);
  }));
  root.querySelectorAll('[data-leave]').forEach((b) => b.addEventListener('click', () => {
    const id = b.getAttribute('data-leave');
    a.leaveMode = id;
    if (id === 'stay') { a.leave = false; a.leaveDays = []; }
    else if (id === 'most') { a.leave = true; a.leaveDays = [1, 2, 3, 4, 5]; }
    else {
      a.leave = true;
      const prev = a.leaveDays || [];
      const wasMost = prev.length === 5 && [1, 2, 3, 4, 5].every((d, i) => prev[i] === d);
      a.leaveDays = (wasMost || !prev.length) ? [1, 2, 3] : prev;
    }
    ctx.save();
    ctx.refresh();
  }));
  root.querySelectorAll('[data-leaveday]').forEach((b) => b.addEventListener('click', () => {
    const di = parseInt(b.getAttribute('data-leaveday'), 10);
    a.leaveDays = a.leaveDays || [1, 2, 3, 4, 5];
    const idx = a.leaveDays.indexOf(di);
    if (idx >= 0) a.leaveDays.splice(idx, 1); else a.leaveDays.push(di);
    a.leaveDays.sort((x, y) => x - y);
    a.leave = a.leaveDays.length > 0;
    a.leaveMode = a.leaveDays.length === 5 ? 'most' : (a.leaveDays.length ? 'some' : 'stay');
    ctx.save();
    ctx.refresh();
  }));
  root.querySelectorAll('[data-add]').forEach((b) => b.addEventListener('click', () => {
    const key = b.getAttribute('data-add');
    addSheet(ctx, root, key);
  }));
}

function next(ctx) {
  g().q += 1;
  ctx.save();
  ctx.refresh();
}

function addSheet(ctx, root, key) {
  const host = document.createElement('div');
  host.innerHTML = `<div class="scrim"></div><div class="sheet">
    <div class="sheeth"><span class="sh-title">${esc(ctx.S.myOwn)}</span><button class="close" data-close>✕</button></div>
    <input type="text" id="add-name" placeholder="${esc(ctx.S.name)}" style="font:inherit;font-size:16px;border:1px solid var(--line);border-radius:10px;padding:10px 12px;width:100%">
    <button class="btn big" style="margin-top:10px" data-add-save>${esc(ctx.S.addLabel)}</button>
  </div>`;
  (root.querySelector('.screen') || root).appendChild(host);
  const close = () => host.remove();
  host.querySelector('[data-close]').addEventListener('click', close);
  host.querySelector('.scrim').addEventListener('click', close);
  const input = host.querySelector('#add-name');
  setTimeout(() => input.focus(), 50);
  host.querySelector('[data-add-save]').addEventListener('click', () => {
    const name = input.value.trim();
    if (!name) return;
    pick(ctx, key, { name, iconObj: iconObjFor(name), dir: 0 });
    close();
  });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') host.querySelector('[data-add-save]').click(); });
}
