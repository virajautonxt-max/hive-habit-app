// js/ui/sheet.js — shared in-app bottom sheets that replace native
// prompt()/confirm()/alert() everywhere (bug 8: no native dialogs in the app).

import { esc } from '../util.js';

function mount() {
  return document.querySelector('.screen') || document.getElementById('app') || document.body;
}

const INPUT_STYLE = 'font:inherit;font-size:16px;border:1px solid var(--line);border-radius:10px;padding:10px 12px;width:100%;background:#fff;color:var(--ink)';

// Promise-based text/number/time input sheet. Resolves with the trimmed value,
// or null when dismissed.
export function prompt({ title, label, value = '', placeholder = '', inputType = 'text', okLabel = 'Save', hint = '' }) {
  return new Promise((resolve) => {
    const host = document.createElement('div');
    host.innerHTML = `<div class="scrim"></div><div class="sheet">
      <div class="sheeth"><span class="sh-title">${esc(title)}</span><button class="close" data-close>✕</button></div>
      ${label ? `<div class="fieldrow"><label>${esc(label)}</label></div>` : ''}
      <input type="${esc(inputType)}" id="sheet-input" value="${esc(value)}" placeholder="${esc(placeholder)}" style="${INPUT_STYLE}">
      ${hint ? `<div class="foot" style="margin-top:6px">${esc(hint)}</div>` : ''}
      <button class="btn big" style="margin-top:12px" data-ok>${esc(okLabel)}</button>
    </div>`;
    mount().appendChild(host);
    const input = host.querySelector('#sheet-input');
    const close = (val) => { host.remove(); resolve(val); };
    host.querySelector('[data-close]').addEventListener('click', () => close(null));
    host.querySelector('.scrim').addEventListener('click', () => close(null));
    host.querySelector('[data-ok]').addEventListener('click', () => close(input.value.trim()));
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') close(input.value.trim()); });
    setTimeout(() => input.focus(), 50);
  });
}

// Promise-based Yes/No sheet. Resolves true for the affirmative action.
export function confirm({ title, message, okLabel = 'Yes', cancelLabel = 'No' }) {
  return new Promise((resolve) => {
    const host = document.createElement('div');
    host.innerHTML = `<div class="scrim"></div><div class="sheet">
      <div class="sheeth"><span class="sh-title">${esc(title)}</span><button class="close" data-close>✕</button></div>
      <div class="sub" style="color:var(--ink);margin:6px 0 2px">${esc(message)}</div>
      <div class="row" style="margin-top:14px;justify-content:flex-end">
        <button class="btn ghost small" data-no>${esc(cancelLabel)}</button>
        <button class="btn small" data-ok>${esc(okLabel)}</button>
      </div>
    </div>`;
    mount().appendChild(host);
    const close = (val) => { host.remove(); resolve(val); };
    host.querySelector('[data-close]').addEventListener('click', () => close(false));
    host.querySelector('.scrim').addEventListener('click', () => close(false));
    host.querySelector('[data-no]').addEventListener('click', () => close(false));
    host.querySelector('[data-ok]').addEventListener('click', () => close(true));
  });
}

// Promise-based notice sheet. Resolves once acknowledged.
export function alert({ title, message }) {
  return new Promise((resolve) => {
    const host = document.createElement('div');
    host.innerHTML = `<div class="scrim"></div><div class="sheet">
      <div class="sheeth"><span class="sh-title">${esc(title)}</span><button class="close" data-close>✕</button></div>
      <div class="sub" style="color:var(--ink);margin:6px 0 2px">${esc(message)}</div>
      <button class="btn big" style="margin-top:14px" data-ok>OK</button>
    </div>`;
    mount().appendChild(host);
    const close = () => { host.remove(); resolve(); };
    host.querySelector('[data-close]').addEventListener('click', close);
    host.querySelector('.scrim').addEventListener('click', close);
    host.querySelector('[data-ok]').addEventListener('click', close);
  });
}
