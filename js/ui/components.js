// js/ui/components.js — shared chrome and small building blocks.

import { iconHTML as ic, esc } from '../util.js';
import { combFill, directionWeeklyHoney, weekStartStr, hiveDateStr, directionProgress, habitHoney } from '../logic.js';

export { ic as iconHTML };

// 7 cells in the fill order shown by the mockup combs: centre first, then
// bottom, bottom-left, bottom-right, top, top-right, top-left.
export const CELL_POSITIONS = [
  { left: '50%', top: '50%' },  // centre
  { left: '50%', top: '80%' },  // bottom
  { left: '29%', top: '65%' },  // bottom-left
  { left: '71%', top: '65%' },  // bottom-right
  { left: '50%', top: '20%' },  // top
  { left: '71%', top: '35%' },  // top-right
  { left: '29%', top: '35%' },  // top-left
];

export function honeyPillHTML(value) {
  return `<div class="honeypill"><img src="art/honey-hex-coin.svg" alt=""><b>${esc(value)}</b></div>`;
}

export function topBar(ctx, { date, title, honey, honeyTitle }) {
  return `<div class="top">
    <div class="tl"><div class="date">${esc(date)}</div><div class="title">${esc(title)}</div></div>
    <div class="tr">${honey != null ? honeyPillHTML(honey) : ''}<button class="gear" data-act="settings" aria-label="${esc(ctx.S.gearLabel)}">⚙</button></div>
  </div>`;
}

export function navBar(ctx, active) {
  const tabs = [
    { id: 'buzz', icon: 'art/tab-buzz.svg', label: ctx.S.tabBuzz },
    { id: 'hive', icon: 'art/tab-hive.svg', label: ctx.S.tabHive },
    { id: 'log', icon: 'art/tab-log.svg', label: ctx.S.tabLog, center: true },
    { id: 'nektar', icon: 'art/tab-nektar.svg', label: ctx.S.tabNektar },
    { id: 'history', icon: 'art/tab-history.svg', label: ctx.S.tabHistory },
  ];
  return `<nav class="nav" aria-label="${esc(ctx.S.tabBuzz)} ${esc(ctx.S.tabHive)} ${esc(ctx.S.tabLog)} ${esc(ctx.S.tabNektar)} ${esc(ctx.S.tabHistory)}">
    ${tabs.map((t) => {
      const on = t.id === active ? ' on' : '';
      const logtab = t.center ? ' logtab' : '';
      const inner = t.center
        ? `<span class="logplus"><img src="${t.icon}" alt=""></span><span>${esc(t.label)}</span>`
        : `<img src="${t.icon}" alt=""><span>${esc(t.label)}</span>`;
      return `<button class="tab${on}${logtab}" data-tab="${t.id}" aria-label="${esc(t.label)}" aria-current="${t.id === active ? 'page' : 'false'}">${inner}</button>`;
    }).join('')}
  </nav>`;
}

export function tabPage(ctx, active, { date, title, honey }, bodyHTML) {
  // One theme across all tabs at all times (bug 12): no dark/night palette.
  return `<div class="screen">${topBar(ctx, { date, title, honey })}<div class="body">${bodyHTML}</div>${navBar(ctx, active)}</div>`;
}

export function combHTML(cells) {
  // Only the filled cells are overlaid; the base comb draws the empty ones,
  // exactly like the mockup (no doubled/glossy empty cells).
  const imgs = CELL_POSITIONS.slice(0, Math.max(0, Math.min(7, cells)))
    .map((p) => `<img src="art/comb-cell-full.svg" style="left:${p.left};top:${p.top}" alt="">`).join('');
  return `<div class="comb"><img class="base" src="art/comb-section.svg" alt=""><div class="combcells">${imgs}</div></div>`;
}

export function minicombHTML(cells) {
  const n = Math.max(0, Math.min(7, cells));
  const imgs = CELL_POSITIONS.slice(0, n).map((p) => `<img src="art/comb-cell-full.svg" style="left:${p.left};top:${p.top}" alt="">`).join('');
  return `<div class="minicomb">${imgs}</div>`;
}

export function combStrip(ctx) {
  const state = ctx.state;
  const now = ctx.now();
  const week = weekStartStr(hiveDateStr(now));
  const dirs = (state.directions || []).slice().sort((a, b) => a.order - b.order);
  const cells = ctx.state.seededDemo
    ? [3, 2, 1, 1]
    : dirs.map((d) => {
        const honey = directionWeeklyHoney(state.logs, d.id, week, state);
        return combFill(directionProgress(honey, d.weekly_target_honey)).cells;
      });
  const mini = cells.map((c) => minicombHTML(c)).join('');
  return `<div class="meadow"><img class="scene" src="art/scene-meadow.svg" alt=""><div class="strip">${mini}</div></div>`;
}

export function sayBoxHTML(ctx, { placeholder, value = '', id = 'saybox', withAdd = true, addButton = false }) {
  const add = withAdd
    ? (addButton
      ? `<button class="btn addbtn" data-add="${id}">${esc(ctx.S.add)}</button>`
      : `<button class="add" data-add="${id}">${esc(ctx.S.add)}</button>`)
    : '';
  return `<div class="saybox">
    <button class="mic" data-mic="${id}" aria-label="${esc(ctx.S.sayItOrTapIt)}">🎤</button>
    <input class="field" id="${id}" placeholder="${esc(placeholder)}" value="${esc(value)}" aria-label="${esc(placeholder)}">
    ${add}
  </div>`;
}

export function chipsHTML(ctx, items, { more = false } = {}) {
  return `<div class="chips">${items.map((c) => `
    <button class="chip ${c.warn ? 'warn' : ''}" data-chip="${esc(c.id || '')}" ${c.bad ? 'data-bad="1"' : ''} ${c.title ? `title="${esc(c.title)}"` : ''}>
      ${ic(c.icon)}${esc(c.label || c.name)}${c.honey != null ? ` <b>+${esc(c.honey)}</b>` : ''}${more ? `<span class="chip-more" role="button" tabindex="0" data-chip-more="${esc(c.id || '')}" aria-label="${esc(ctx.S.ariaMenu)}">⋯</span>` : ''}
    </button>`).join('')}</div>`;
}

// The demo chip rows (?seed=demo). Labels and honey are derived from each
// habit's own default_amount + honey rule so a chip always promises exactly what
// a tap logs (§5.7: tap = default amount).
export function demoChipsHTML(ctx, mode) {
  const h = (n) => ctx.state.habits.find((x) => x.name.toLowerCase() === n.toLowerCase());
  const bad = ctx.state.badHabits.find((b) => b.active !== false);
  const item = (x) => x && {
    id: x.id,
    icon: x.icon,
    label: x.unit === 'minutes' ? `${x.name} ${x.default_amount}` : x.name,
    honey: habitHoney(x, x.default_amount),
  };
  if (mode === 'morning') {
    return chipsHTML(ctx, [item(h('Water')), item(h('Walk')), item(h('Medicine'))].filter(Boolean), { more: true });
  }
  if (mode === 'day') {
    return chipsHTML(ctx, [item(h('Water')), item(h('Quiet time')), item(h('Knit'))].filter(Boolean), { more: true });
  }
  if (mode === 'log') {
    return chipsHTML(ctx, [
      item(h('Walk')), item(h('Water')), item(h('Medicine')), item(h('Quiet time')),
      bad ? { id: bad.id, icon: bad.icon, label: `${bad.name} · ${bad.daily_limit != null ? bad.daily_limit : 1} a day`, warn: true, bad: true } : null,
    ].filter(Boolean), { more: true });
  }
  if (mode === 'history') {
    return chipsHTML(ctx, [
      item(h('Water')), item(h('Walk')), item(h('Medicine')), item(h('Quiet time')),
      bad ? { id: bad.id, icon: bad.icon, label: bad.name, warn: true, bad: true } : null,
    ].filter(Boolean), { more: true });
  }
  return chipsHTML(ctx, [], { more: true });
}

export function beeHTML(ctx, pose = 'hello', { size = 64, anim = false } = {}) {
  const animPoses = ['idle', 'breathe', 'cheer', 'cozy', 'focus', 'sleep', 'wake'];
  const staticFallback = { idle: 'hello', breathe: 'hello', wake: 'hello' };
  if (anim && !ctx.reducedMotion && animPoses.includes(pose)) {
    return `<img class="beeimg" src="art/anim/anim-bee-${pose}.svg" style="width:${size}px;height:${size}px" alt="">`;
  }
  const sp = staticFallback[pose] || pose || 'hello';
  return `<img class="beeimg" src="art/bee-${sp}.svg" style="width:${size}px;height:${size}px" alt="">`;
}

// Sparkle/drop feedback anchored to the honey pill (best-effort, cheap).
export function honeyFeedback(ctx, root) {
  if (ctx.reducedMotion) return;
  const pill = root.querySelector('.honeypill');
  if (!pill) return;
  pill.classList.remove('pill-bump');
  void pill.offsetWidth;
  pill.classList.add('pill-bump');
  const drop = document.createElement('img');
  drop.src = 'art/honey-drop.svg';
  drop.className = 'honey-drop-float';
  const r = pill.getBoundingClientRect();
  const pr = root.getBoundingClientRect();
  drop.style.left = `${r.left - pr.left + r.width / 2 - 10}px`;
  drop.style.top = `${r.top - pr.top - 6}px`;
  root.appendChild(drop);
  setTimeout(() => drop.remove(), 500);
}
