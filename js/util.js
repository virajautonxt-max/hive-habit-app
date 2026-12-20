// js/util.js — shared DOM + misc helpers (not pure: DOM / randomness live here).

export function uid(prefix = 'id') {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36).slice(-4)}`;
}

export function clamp(n, a, b) {
  return Math.min(b, Math.max(a, n));
}

export function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

// Render an icon to HTML. icon: { kind:'emoji'|'image', value, fallback_letter }.
export function iconHTML(icon, sizeClass = '') {
  if (!icon) return `<span class="ic-letter">•</span>`;
  if (icon.kind === 'image' && icon.value) {
    return `<img class="ic-img ${sizeClass}" src="${esc(icon.value)}" alt="">`;
  }
  if (icon.kind === 'emoji' && icon.value) {
    return `<span class="ic-emoji ${sizeClass}">${esc(icon.value)}</span>`;
  }
  return `<span class="ic-letter ${sizeClass}">${esc(icon.fallback_letter || '•')}</span>`;
}

export function reducedMotion() {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function vibrate(pattern) {
  if (navigator.vibrate) {
    try { navigator.vibrate(pattern); } catch (e) { /* ignore */ }
  }
}

// Friendly date heading, e.g. "Sat 19 Dec".
export function fmtDate(dateStr) {
  const d = new Date(dateStr + 'T12:00:00');
  const wd = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()];
  const mo = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()];
  return `${wd} ${d.getDate()} ${mo}`;
}

export function monthName(dateStr) {
  const d = new Date(dateStr + '-01T12:00:00');
  return ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][d.getMonth()];
}

export function weekdaysShort() {
  return ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
}

export function debounce(fn, ms) {
  let t;
  return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
}

// Build a DOM node from an HTML string, then run a binder over queryable nodes.
export function renderHTML(root, html) {
  root.innerHTML = html;
  return root;
}
