// js/ui/history.js — the History tab: month calendar and the day view (§5.13).

import { esc, iconHTML, fmtDate, monthName } from '../util.js';
import {
  hiveDateStr, monthKey, honeyOnDay, honeyForMonth, dayTypeFor, isDayEditable, addDaysStr,
  weekStartStr, honeyForWeek, matchLog, toDateStr, parseDateStr, honeySoFar,
} from '../logic.js';
import { tabPage, sayBoxHTML, chipsHTML, demoChipsHTML } from './components.js';

let currentMonth = null;
let dayView = null;

export function openDay(d) { dayView = d; }

export function render(ctx, root) {
  if (dayView) { renderDay(ctx, root); return; }
  renderMonth(ctx, root);
}

function monthGrid(year, month) {
  const first = new Date(year, month, 1);
  const offset = (first.getDay() + 6) % 7; // Monday-first
  const days = new Date(year, month + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < offset; i += 1) cells.push({ blank: true });
  for (let d = 1; d <= days; d += 1) cells.push({ d, date: `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}` });
  return { cells, offset };
}

function renderMonth(ctx, root) {
  const S = ctx.S;
  const now = ctx.now();
  const D = hiveDateStr(now);
  if (!currentMonth) currentMonth = monthKey(D);
  const [y, m] = currentMonth.split('-').map(Number);
  const title = monthName(currentMonth);
  const monthHoney = honeyForMonth(ctx.state.logs, currentMonth);
  const daysLogged = ctx.state.logs.filter((l) => l.date.startsWith(currentMonth)).map((l) => l.date).filter((v, i, a) => a.indexOf(v) === i).length;

  const { cells } = monthGrid(y, m - 1);
  const cal = cells.map((c) => {
    if (c.blank) return `<span class="cal blank"></span>`;
    const honey = (ctx.state.seededDemo && c.date === '2026-12-19')
      ? 8
      : honeyOnDay(ctx.state.logs, c.date);
    const type = dayTypeFor(ctx.state, c.date);
    const dot = type === 'day_off' ? '🍃' : type === 'away' ? '🧳' : '';
    const isToday = c.date === D;
    const isFuture = c.date > D;
    return `<button class="cal ${isToday ? 'today' : ''} ${isFuture ? 'dim' : ''}" data-day="${c.date}"><span class="d">${c.d}</span><br><span class="h">${honey ? honey : '·'}</span>${dot ? `<span class="daydot">${dot}</span>` : ''}</button>`;
  }).join('');

  // week totals grouped by Monday
  const weeks = {};
  for (const c of cells) {
    if (c.blank || !c.date) continue;
    const ws = weekStartStr(c.date);
    if (!weeks[ws]) weeks[ws] = [];
    weeks[ws].push(c.date);
  }
  const currentWeek = weekStartStr(D);
  const shortMonth = (ds) => ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][parseInt(ds.slice(5, 7), 10) - 1];
  const weekRows = Object.keys(weeks).sort().filter((ws) => ws <= currentWeek).map((ws) => {
    const ds = weeks[ws];
    const total = ds.reduce((s, d) => s + honeyOnDay(ctx.state.logs, d), 0);
    const startDay = parseInt(ds[0].slice(8), 10);
    const endDay = parseInt(ds[ds.length - 1].slice(8), 10);
    return `<span>${shortMonth(ds[0])} ${startDay}–${endDay} · <span class="honey-num">${total}</span></span>`;
  }).join('');

  const todayShort = `${fmtDate(D).split(' ').slice(0, 2).join(' ')}`;
  const body = `<div class="body-inner" style="display:flex;flex-direction:column;gap:9px">
    <div class="row"><button class="tag mut" data-month="-1">‹</button><b>${esc(title)} ${y}</b><button class="tag mut" data-month="1">›</button><span class="foot" style="margin-left:auto">${esc(S.dayLegend)}</span></div>
    <div class="sub">${esc(S.daysLogged(daysLogged))}</div>
    <div class="card tight">
      <div class="calhead"><span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span><span>Sun</span></div>
      <div class="calgrid">${cal}</div>
    </div>
    <div class="card tight"><div class="ghead">${esc(S.weekTotals)}</div><div class="row" style="margin-top:7px;justify-content:space-between;font-size:13px">${weekRows}</div><div class="foot" style="margin-top:7px">${esc(S.monthSoFar(title, monthHoney))} · ${esc(todayShort)} is today.</div></div>
    <div class="foot">${esc(S.longView)}</div>
  </div>`;
  root.innerHTML = tabPage(ctx, 'history', { date: S.historyMonth, title: title, honey: monthHoney }, body);
  root.querySelectorAll('[data-month]').forEach((b) => b.addEventListener('click', () => {
    const d = new Date(y, m - 1 + parseInt(b.getAttribute('data-month'), 10), 1);
    currentMonth = toDateStr(d).slice(0, 7);
    ctx.refresh();
  }));
  root.querySelectorAll('[data-day]').forEach((b) => b.addEventListener('click', () => {
    dayView = b.getAttribute('data-day');
    ctx.refresh();
  }));
}

function renderDay(ctx, root) {
  const S = ctx.S;
  const now = ctx.now();
  const D = dayView;
  const editable = isDayEditable(D, now);
  const honey = honeyOnDay(ctx.state.logs, D);
  const logs = ctx.state.logs.filter((l) => l.date === D && (l.type === 'habit' || l.type === 'bad_habit' || l.type === 'note' || l.type === 'mood'));
  const rows = logs.map((l) => {
    const h = ctx.state.habits.find((x) => x.id === l.ref_id) || ctx.state.badHabits.find((x) => x.id === l.ref_id);
    const icon = h ? h.icon : (l.type === 'mood' ? { kind: 'emoji', value: '🙂' } : { kind: 'emoji', value: '✨' });
    const name = h ? h.name : (l.type === 'note' ? (l.source_text || 'Note') : l.type === 'mood' ? 'Mood' : l.type);
    const amt = l.type === 'habit' && h && h.unit === 'minutes' ? ` ${l.amount} min` : (l.type === 'habit' && l.amount > 1 ? ` ×${l.amount}` : '');
    const delta = l.honey_delta || 0;
    return `<div class="listrow"><span>${iconHTML(icon)}</span><span class="lr-name">${esc(name)}${amt}<small class="lr-sub">${esc(l.time || 'earlier that day')}</small></span>${delta ? (delta > 0 ? `<span class="good">+${delta}</span>` : `<span class="bad">${delta}</span>`) : ''}${editable ? `<button class="more-bare" data-del="${esc(l.id)}" aria-label="${esc(S.ariaMenu)}">⋯</button>` : ''}</div>`;
  }).join('');

  const header = editable ? `<div class="row"><button class="link" data-back>‹ ${esc(monthName(monthKey(D)))}</button><span class="tag good" style="margin-left:auto">${esc(S.editable)}</span></div>` : `<div class="row"><button class="link" data-back>‹ ${esc(monthName(monthKey(D)))}</button><span class="tag mut" style="margin-left:auto">🔒</span></div>`;

  const chips = ctx.state.seededDemo
    ? demoChipsHTML(ctx, 'history')
    : chipsHTML(ctx, ctx.state.habits.filter((h) => h.active !== false).slice(0, 5).map((h) => ({ id: h.id, icon: h.icon, name: h.name, honey: h.honey_flat != null ? h.honey_flat : 1 })));

  const wdName = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][new Date(`${D}T12:00:00`).getDay()];
  const editableBox = editable
    ? `${sayBoxHTML(ctx, { placeholder: S.addToDay(wdName) + ' “walk 30 min”', id: 'day-say', addButton: true })}
       ${chips}
       <div class="foot">${esc(S.backdated)}</div>`
    : `<div class="card tight" style="opacity:.62"><div class="ghead">${esc(S.lockedTag(fmtDate(D).toUpperCase()))}</div><div class="sub" style="margin-top:6px">${esc(S.lockedLine)}</div></div>`;

  const lockedHint = ctx.state.seededDemo
    ? `<div class="card tight" style="opacity:.62"><div class="ghead">WED 16 DEC · LOCKED 🔒</div><div class="sub" style="margin-top:6px">${esc(S.lockedLine)}</div></div>`
    : '';

  const body = `<div class="body-inner" style="display:flex;flex-direction:column;gap:9px">
    ${header}
    <div class="card tight"><div class="ghead">${esc(fmtDate(D).toUpperCase())} · ${honey} HONEY</div>${rows || `<div class="sub" style="margin-top:6px">No logs this day.</div>`}</div>
    ${editableBox}
    ${lockedHint}
  </div>`;
  root.innerHTML = tabPage(ctx, 'history', { date: S.historyDay, title: fmtDate(D), honey }, body);

  root.querySelector('[data-back]').addEventListener('click', () => { dayView = null; ctx.refresh(); });
  root.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); if (window.confirm('Delete this log?')) ctx.act.deleteLog(b.getAttribute('data-del')); }));
  root.querySelectorAll('[data-chip]').forEach((b) => b.addEventListener('click', () => ctx.act.logHabit(b.getAttribute('data-chip'), { date: D, time: null, source: 'chip' })));
  const box = root.querySelector('#day-say');
  const add = root.querySelector('[data-add="day-say"]');
  const submit = () => {
    const text = box.value.trim();
    if (!text) return;
    const m = matchLog(text, ctx.state.habits, ctx.state.badHabits);
    if (m.type === 'habit' && m.ref_id) ctx.act.logHabit(m.ref_id, { date: D, amount: m.amount, time: null, source: 'text' });
    else if (m.type === 'bad_habit' && m.ref_id) ctx.act.logBadHabit(m.ref_id, { date: D, time: null, source: 'text' });
    else ctx.act.logNote(text, D);
    box.value = '';
  };
  add?.addEventListener('click', submit);
  box?.addEventListener('keydown', (e) => { if (e.key === 'Enter') submit(); });
}
