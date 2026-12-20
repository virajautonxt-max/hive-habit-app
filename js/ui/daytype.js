// js/ui/daytype.js — the day-type sheet (Normal · Day off · Rough day · Away).

import { esc } from '../util.js';
import { addDaysStr } from '../logic.js';

export function open(ctx, root, dateStr) {
  const S = ctx.S;
  const current = ctx.state.dayStates.find((d) => d.date === dateStr);
  const curType = current ? current.type : 'normal';
  let sel = curType;

  const options = [
    { id: 'normal', icon: '🌼', name: S.normalDayShort, desc: S.normalDesc },
    { id: 'day_off', icon: '🍃', name: S.dayOff, desc: S.dayOffDesc },
    { id: 'rough', icon: '🕯', name: S.roughDay, desc: S.roughDesc },
    { id: 'away', icon: '🧳', name: S.away, desc: S.awayDesc },
  ];

  const host = document.createElement('div');
  host.className = 'daytype-host';
  const demo = !!ctx.state.seededDemo;
  const rangeVisible = demo || sel === 'away' || sel === 'day_off';
  const rangeFrom = demo
    ? `<span class="pill" style="margin-left:auto">Wed 23 Dec ▾</span>`
    : `<input type="date" id="dt-from" value="${esc(dateStr)}" style="margin-left:auto;font:inherit;border:1px solid var(--line);border-radius:10px;padding:6px 8px">`;
  const rangeTo = demo
    ? `<span class="pill" style="margin-left:auto">Thu 24 Dec ▾</span>`
    : `<input type="date" id="dt-to" value="${esc(addDaysStr(dateStr, 1))}" style="margin-left:auto;font:inherit;border:1px solid var(--line);border-radius:10px;padding:6px 8px">`;
  host.innerHTML = `<div class="scrim"></div><div class="sheet">
    <div class="sheeth"><span class="sh-title">${esc(S.dayType)}</span><button class="close" data-close>✕</button></div>
    ${options.map((o) => `<button class="dayopt ${o.id === sel ? 'sel' : ''}" data-opt="${o.id}"><span class="dicon">${o.icon}</span><span><span class="dname">${esc(o.name)}</span><span class="ddesc">${esc(o.desc)}</span></span><span class="tick">${o.id === sel ? '✓' : ''}</span></button>`).join('')}
    <div class="card tight range" style="${rangeVisible ? '' : 'display:none'};background:#FFF6E3;border:1px dashed var(--honey-d)">
      <div class="ghead">${esc(S.awayRange)}</div>
      <div class="row" style="margin-top:8px;font-size:14px"><b>${esc(S.from)}</b>${rangeFrom}</div>
      <div class="row" style="margin-top:6px;font-size:14px"><b>${esc(S.to)}</b>${rangeTo}</div>
    </div>
    <button class="btn ghost" style="width:100%;margin-top:10px" data-done>${esc(S.done)}</button>
  </div>`;
  (root.querySelector('.screen') || root).appendChild(host);

  const close = () => { host.remove(); };
  host.querySelector('[data-close]').addEventListener('click', close);
  host.querySelector('.scrim').addEventListener('click', close);

  const refreshOpts = () => {
    host.querySelectorAll('[data-opt]').forEach((b) => {
      const id = b.getAttribute('data-opt');
      b.classList.toggle('sel', id === sel);
      b.querySelector('.tick').textContent = id === sel ? '✓' : '';
    });
    host.querySelector('.range').style.display = (demo || sel === 'away' || sel === 'day_off') ? '' : 'none';
  };
  host.querySelectorAll('[data-opt]').forEach((b) => b.addEventListener('click', () => {
    sel = b.getAttribute('data-opt');
    refreshOpts();
  }));
  host.querySelector('[data-done]').addEventListener('click', () => {
    const from = host.querySelector('#dt-from')?.value || dateStr;
    const to = host.querySelector('#dt-to')?.value || dateStr;
    const range = sel === 'away' || sel === 'day_off';
    if (range) {
      ctx.act.setDayTypeRange(sel, from <= to ? from : to, from <= to ? to : from, { source: 'manual' });
    } else {
      ctx.act.forceDayType(dateStr, sel, { source: 'manual' });
    }
  });
}
