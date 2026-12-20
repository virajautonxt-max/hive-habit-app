// js/ui/daytype.js — the day-type sheet (Normal · Day off · Rough day · Away).

import { esc } from '../util.js';
import { addDaysStr } from '../logic.js';

export function open(ctx, root, dateStr) {
  const S = ctx.S;
  const current = ctx.state.dayStates.find((d) => d.date === dateStr);
  const curType = current ? current.type : 'normal';
  let sel = curType;
  const maxStr = addDaysStr(dateStr, 14);

  const options = [
    { id: 'normal', icon: '🌼', name: S.normalDayShort, desc: S.normalDesc },
    { id: 'day_off', icon: '🍃', name: S.dayOff, desc: S.dayOffDesc },
    { id: 'rough', icon: '🕯', name: S.roughDay, desc: S.roughDesc },
    { id: 'away', icon: '🧳', name: S.away, desc: S.awayDesc },
  ];

  const host = document.createElement('div');
  host.className = 'daytype-host';
  (root.querySelector('.screen') || root).appendChild(host);

  const close = () => { host.remove(); };
  const doneLabel = () => {
    if (sel === 'normal' || sel === 'rough') return S.done;
    const from = host.querySelector('#dt-from')?.value || dateStr;
    const to = host.querySelector('#dt-to')?.value || from;
    return `${sel === 'away' ? S.away : S.dayOff} · ${fmtRange(from, to)}`;
  };
  const render = () => {
    const rangeVisible = sel === 'away' || sel === 'day_off';
    host.innerHTML = `<div class="scrim"></div><div class="sheet">
      <div class="sheeth"><span class="sh-title">${esc(S.dayType)}</span><button class="close" data-close>✕</button></div>
      ${options.map((o) => `<button class="dayopt ${o.id === sel ? 'sel' : ''}" data-opt="${o.id}"><span class="dicon">${o.icon}</span><span><span class="dname">${esc(o.name)}</span><span class="ddesc">${esc(o.desc)}</span></span><span class="tick">${o.id === sel ? '✓' : ''}</span></button>`).join('')}
      <div class="card tight range" style="${rangeVisible ? '' : 'display:none'};background:#FFF6E3;border:1px dashed var(--honey-d)">
        <div class="ghead">${esc(sel === 'away' ? S.awayRange : S.dayOffRange)}</div>
        <div class="row" style="margin-top:8px;font-size:14px"><b>${esc(S.from)}</b><input type="date" id="dt-from" value="${esc(dateStr)}" min="${esc(dateStr)}" max="${esc(maxStr)}" style="margin-left:auto;font:inherit;border:1px solid var(--line);border-radius:10px;padding:6px 8px"></div>
        <div class="row" style="margin-top:6px;font-size:14px"><b>${esc(S.to)}</b><input type="date" id="dt-to" value="${esc(dateStr)}" min="${esc(dateStr)}" max="${esc(maxStr)}" style="margin-left:auto;font:inherit;border:1px solid var(--line);border-radius:10px;padding:6px 8px"></div>
      </div>
      <button class="btn ghost" style="width:100%;margin-top:10px" data-done>${esc(doneLabel())}</button>
    </div>`;
    host.querySelector('[data-close]').addEventListener('click', close);
    host.querySelector('.scrim').addEventListener('click', close);
    host.querySelectorAll('[data-opt]').forEach((b) => b.addEventListener('click', () => {
      sel = b.getAttribute('data-opt');
      render();
    }));
    host.querySelectorAll('#dt-from, #dt-to').forEach((inp) => inp.addEventListener('input', () => {
      const btn = host.querySelector('[data-done]');
      if (btn) btn.textContent = doneLabel();
    }));
    host.querySelector('[data-done]').addEventListener('click', () => {
      const range = sel === 'away' || sel === 'day_off';
      if (!range) { ctx.act.forceDayType(dateStr, sel, { source: 'manual' }); close(); return; }
      const clampDate = (v, fallback) => {
        let d = v || fallback;
        if (d < dateStr) d = dateStr;
        if (d > maxStr) d = maxStr;
        return d;
      };
      const from = clampDate(host.querySelector('#dt-from')?.value, dateStr);
      const to = clampDate(host.querySelector('#dt-to')?.value, from);
      ctx.act.setDayTypeRange(sel, from <= to ? from : to, from <= to ? to : from, { source: 'manual' });
      close();
    });
  };
  render();
}

function fmtRange(from, to) {
  const f = fmtShort(from);
  const t = fmtShort(to);
  return f === t ? f : `${f}–${t}`;
}

function fmtShort(ds) {
  const d = new Date(ds + 'T12:00:00');
  const wd = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()];
  const mo = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()];
  return `${wd} ${d.getDate()} ${mo}`;
}
