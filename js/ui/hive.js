// js/ui/hive.js — the Hive tab: four combs, four directions (§5.11).

import { esc, iconHTML, fmtDate } from '../util.js';
import {
  hiveDateStr, weekStartStr, directionWeeklyHoney, directionProgress, combFill,
  honeyForWeek, todayDirection,
} from '../logic.js';
import { tabPage, combHTML, beeHTML } from './components.js';

export function render(ctx, root) {
  const S = ctx.S;
  const now = ctx.now();
  const D = hiveDateStr(now);
  const week = weekStartStr(D);
  const dirs = ctx.state.directions.slice().sort((a, b) => a.order - b.order);
  const isDemo = !!ctx.state.seededDemo;
  const weekHoney = isDemo ? 29 : honeyForWeek(ctx.state.logs, week);
  const DEMO_CELLS = [6, 4, 2, 1];
  const DEMO_DOTS = [4, 3, 2, 1];

  const combs = dirs.map((d, i) => {
    const honey = directionWeeklyHoney(ctx.state.logs, d.id, week);
    const cells = isDemo ? (DEMO_CELLS[i] || 0) : combFill(directionProgress(honey, d.weekly_target_honey)).cells;
    return `<div class="combwrap">${combHTML(cells)}<span class="comblabel">${esc(d.name)}</span></div>`;
  }).join('');

  const list = dirs.map((d, i) => {
    const honey = directionWeeklyHoney(ctx.state.logs, d.id, week);
    const dots = isDemo ? (DEMO_DOTS[i] || 0) : combFill(directionProgress(honey, d.weekly_target_honey)).dots;
    const feeds = ctx.state.habits.filter((h) => h.direction_id === d.id && h.active !== false).map((h) => h.name.toLowerCase()).join(' · ');
    return `<div class="listrow"><span style="width:12px;height:12px;border-radius:50%;background:${esc(d.colour)};display:inline-block;flex:none"></span><span class="lr-name">${esc(d.name)}<small class="lr-sub">${esc(feeds)}</small></span><span class="honey-num">${[0, 1, 2, 3, 4].map((j) => `<span class="dot ${j < dots ? 'on' : ''}"></span>`).join('')}</span></div>`;
  }).join('');

  const td = todayDirection(ctx.state.logs, dirs, D);
  const footer = td.honey > 0 && td.direction ? S.todayPoints(td.direction.name) : S.noHoneyToday;

  const body = `<div class="body-inner" style="display:flex;flex-direction:column;gap:9px">
    <div class="sub">${esc(S.hiveSub)}</div>
    <div style="position:relative;margin-top:4px">
      <img class="beeimg" src="art/bee-hello.svg" style="position:absolute;top:-8px;left:50%;transform:translateX(-50%);width:40px;height:40px;z-index:2" alt="">
      <div style="display:flex;justify-content:space-between;padding-top:8px">${combs}</div>
    </div>
    <div class="card tight">${list}</div>
    <div class="foot" style="text-align:center">${footer}</div>
  </div>`;
  root.innerHTML = tabPage(ctx, 'hive', { date: `${fmtDate(D)} · ${S.thisWeek}`, title: S.hiveTitle, honey: weekHoney }, body);
  bind(ctx, root);
}

function bind(ctx, root) {
  const dirs = ctx.state.directions.slice().sort((a, b) => a.order - b.order);
  root.querySelectorAll('.combwrap').forEach((el2, i) => {
    el2.addEventListener('click', () => {
      // Direction tap → edit direction via settings routine (phase 1: no-op hint).
    });
  });
}
