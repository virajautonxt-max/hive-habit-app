// js/ui/hive.js — the Hive tab: four combs, four directions (§5.11).
// The combs and direction rows are tappable and open a direction detail sheet
// (bug 13), and the four combs fit at 360–412 px.

import { esc, iconHTML, fmtDate } from '../util.js';
import {
  hiveDateStr, weekStartStr, addDaysStr, directionWeeklyHoney, directionProgress, combFill,
  honeyForWeek, todayDirection,
} from '../logic.js';
import { tabPage, combHTML } from './components.js';

export function render(ctx, root) {
  const S = ctx.S;
  const now = ctx.now();
  const D = hiveDateStr(now);
  const week = weekStartStr(D);
  const dirs = ctx.state.directions.slice().sort((a, b) => a.order - b.order);
  const isDemo = !!ctx.state.seededDemo;
  // The week pill always derives from the logs, so Hive and History agree on
  // the same Monday–Sunday total (§10 acceptance 17).
  const weekHoney = honeyForWeek(ctx.state.logs, week);
  const DEMO_CELLS = [6, 4, 2, 1];
  const DEMO_DOTS = [4, 3, 2, 1];

  const combs = dirs.map((d, i) => {
    const honey = directionWeeklyHoney(ctx.state.logs, d.id, week, ctx.state);
    const cells = isDemo ? (DEMO_CELLS[i] || 0) : combFill(directionProgress(honey, d.weekly_target_honey)).cells;
    return `<button class="combwrap" data-dir="${esc(d.id)}" aria-label="${esc(d.name)}">${combHTML(cells)}<span class="comblabel">${esc(d.name)} <span class="chev">›</span></span></button>`;
  }).join('');

  const list = dirs.map((d, i) => {
    const honey = directionWeeklyHoney(ctx.state.logs, d.id, week, ctx.state);
    const dots = isDemo ? (DEMO_DOTS[i] || 0) : combFill(directionProgress(honey, d.weekly_target_honey)).dots;
    const feeds = ctx.state.habits.filter((h) => h.direction_id === d.id && h.active !== false).map((h) => h.name.toLowerCase()).join(' · ');
    return `<button class="listrow dirrow" data-dir="${esc(d.id)}"><span style="width:12px;height:12px;border-radius:50%;background:${esc(d.colour)};display:inline-block;flex:none"></span><span class="lr-name">${esc(d.name)}<small class="lr-sub">${esc(feeds || S.noHabitsYet)}</small></span><span class="honey-num">${[0, 1, 2, 3, 4].map((j) => `<span class="dot ${j < dots ? 'on' : ''}"></span>`).join('')}</span><span class="chev">›</span></button>`;
  }).join('');

  const td = todayDirection(ctx.state.logs, dirs, D, ctx.state);
  const footer = td.honey > 0 && td.direction ? S.todayPoints(td.direction.name) : S.noHoneyToday;

  const body = `<div class="body-inner" style="display:flex;flex-direction:column;gap:9px">
    <div class="sub">${esc(S.hiveSub)}</div>
    <div style="position:relative;margin-top:4px">
      <img class="beeimg" src="art/bee-hello.svg" style="position:absolute;top:-8px;left:50%;transform:translateX(-50%);width:40px;height:40px;z-index:2" alt="">
      <div class="combgrid">${combs}</div>
    </div>
    <div class="card tight">${list}</div>
    <div class="foot" style="text-align:center">${footer}</div>
  </div>`;
  root.innerHTML = tabPage(ctx, 'hive', { date: `${fmtDate(D)} · ${S.thisWeek}`, title: S.hiveTitle, honey: weekHoney }, body);
  bind(ctx, root);
}

function bind(ctx, root) {
  root.querySelectorAll('[data-dir]').forEach((el2) => {
    el2.addEventListener('click', () => {
      const id = el2.getAttribute('data-dir');
      const dir = ctx.state.directions.find((d) => d.id === id);
      if (dir) openDirection(ctx, root, dir);
    });
  });
}

// A direction detail sheet: this week's honey, the feeding habits and the
// week's positive logs for that direction (§5.11 + bug 13).
function openDirection(ctx, root, dir) {
  const S = ctx.S;
  const now = ctx.now();
  const week = weekStartStr(hiveDateStr(now));
  const end = addDaysStr(week, 6);
  const honey = directionWeeklyHoney(ctx.state.logs, dir.id, week, ctx.state);
  const target = dir.weekly_target_honey || 15;
  const feeds = ctx.state.habits.filter((h) => h.direction_id === dir.id && h.active !== false);
  const logs = ctx.state.logs
    .filter((l) => l.direction_id === dir.id && l.date >= week && l.date <= end && l.honey_delta > 0)
    .sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')));

  const feedRows = feeds.length
    ? feeds.map((h) => `<div class="listrow"><span>${iconHTML(h.icon)}</span><span class="lr-name">${esc(h.name)}</span></div>`).join('')
    : `<div class="sub" style="margin-top:6px">${esc(S.noHabitsYet)}</div>`;

  const logRows = logs.length
    ? logs.slice(-12).reverse().map((l) => {
        const h = ctx.state.habits.find((x) => x.id === l.ref_id);
        const name = h ? h.name : (l.type === 'wake_time' ? 'Woke up' : l.type === 'leave' ? 'Out the door' : l.type === 'arrival' ? 'Arrived' : 'Log');
        return `<div class="listrow"><span>${h ? iconHTML(h.icon) : '✨'}</span><span class="lr-name">${esc(name)}<small class="lr-sub">${esc(fmtDate(l.date))}${l.time ? ' ' + esc(l.time) : ''}</small></span><span class="good">+${esc(l.honey_delta)}</span></div>`;
      }).join('')
    : `<div class="sub" style="margin-top:6px">${esc(S.noHoneyYetWeek)}</div>`;

  const host = document.createElement('div');
  host.innerHTML = `<div class="scrim"></div><div class="sheet">
    <div class="sheeth"><span class="sh-title"><span style="width:12px;height:12px;border-radius:50%;background:${esc(dir.colour)};display:inline-block;margin-right:6px"></span>${esc(dir.name)}</span><button class="close" data-close>✕</button></div>
    <div class="sub" style="color:var(--ink)">${esc(S.directionWeek(honey, target))}</div>
    <div class="ghead" style="margin-top:12px">${esc(S.feedingHabits)}</div>
    <div class="card tight" style="margin-top:6px;padding:0">${feedRows}</div>
    <div class="ghead" style="margin-top:12px">${esc(S.thisWeeksLogs)}</div>
    <div class="card tight" style="margin-top:6px;padding:0">${logRows}</div>
  </div>`;
  (root.querySelector('.screen') || root).appendChild(host);
  host.querySelector('[data-close]').addEventListener('click', () => host.remove());
  host.querySelector('.scrim').addEventListener('click', () => host.remove());
}
