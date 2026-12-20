// js/ui/review.js — the weekly review (§5.14 / §6.8).

import { esc, fmtDate } from '../util.js';
import { hiveDateStr, addDaysStr, rulesWeeklySummary, parseTime, formatTime } from '../logic.js';
import { tabPage, beeHTML } from './components.js';
import * as ai from '../ai.js';

export function render(ctx, root) {
  if (ctx.state.seededDemo) {
    renderDemo(ctx, root);
    return;
  }
  const S = ctx.S;
  const now = ctx.now();
  const D = hiveDateStr(now);
  const days = [];
  for (let i = 6; i >= 0; i -= 1) {
    const d = addDaysStr(D, -i);
    if (ctx.state.dayStates.find((x) => x.date === d)?.type !== 'away') days.push(d);
  }
  const scoped = ctx.state.logs.filter((l) => days.includes(l.date));
  const earliest = scoped.length ? scoped.map((l) => l.date).sort()[0] : null;
  const weekHoney = scoped.reduce((s, l) => s + (l.honey_delta || 0), 0);
  const todayHoney = ctx.act.todayHoney();

  // first week notice
  if (!earliest || earliest >= addDaysStr(D, -3)) {
    const next = addDaysStr(D, 1);
    const body = `<div class="body-inner" style="display:flex;flex-direction:column;gap:9px">
      <span class="mode">📆 ${esc(S.weeklyReviewTag)}</span>
      <div class="row" style="gap:12px">${beeHTML(ctx, 'hello', { size: 56 })}<div class="sub" style="flex:1">${esc(S.firstReview(fmtDate(next)))}</div></div>
      <button class="btn ghost" data-back>${esc(S.later)}</button>
    </div>`;
    root.innerHTML = tabPage(ctx, 'buzz', { date: `${fmtDate(D)} · ${formatTime(now.getHours() * 60 + now.getMinutes())}`, title: S.weeklyReviewTitle, honey: ctx.act.todayHoney() }, body);
    root.querySelector('[data-back]').addEventListener('click', () => ctx.goto('buzz'));
    return;
  }

  const summary = rulesWeeklySummary({ logs: scoped, habits: ctx.state.habits, anchors: ctx.state.anchors, days });
  const held = summary.held.map((h) => `<div class="listrow"><span>✅</span><span class="lr-name">${esc(h)}</span><span class="tag good">${esc(S.heldTag)}</span></div>`).join('') || `<div class="sub" style="margin-top:6px">—</div>`;
  const hard = summary.hard.map((h) => `<div class="listrow"><span>🌱</span><span class="lr-name">${esc(h)}</span></div>`).join('') || `<div class="sub" style="margin-top:6px">—</div>`;
  const patterns = summary.patterns.map((p) => `<div class="listrow"><span>🕐</span><span class="lr-name">${esc(p)}</span></div>`).join('') || `<div class="sub" style="margin-top:6px">—</div>`;

  let sugHTML = '';
  if (summary.suggestions && summary.suggestions.length) {
    sugHTML = summary.suggestions.map((s, i) => `<div class="listrow" data-sug="${i}"><span class="tickbox">✓</span><span class="lr-name">${esc(s.change_text)}<small class="lr-sub">${esc(s.before)} → ${esc(s.after)} · ${esc(s.why)}</small></span></div>`).join('');
  }

  const body = `<div class="body-inner" style="display:flex;flex-direction:column;gap:9px">
    <span class="mode">📆 ${esc(S.weeklyReviewTag)}</span>
    <div class="row" style="gap:12px">${beeHTML(ctx, 'hello', { size: 56 })}<div class="sub" style="flex:1">${esc(S.weeklyReviewSub)}</div></div>
    <div class="card tight"><div class="ghead">${esc(S.whatHeld)}</div>${held}</div>
    <div class="card tight"><div class="ghead">${esc(S.whatWasHard)}</div>${hard}</div>
    <div class="card tight"><div class="ghead">${esc(S.patterns)}</div>${patterns}</div>
    ${sugHTML ? `<div class="card tight"><div class="ghead">${esc(S.suggestedChanges)}</div>${sugHTML}</div>` : ''}
    <div class="review-actions">
      ${summary.suggestions && summary.suggestions.length ? `<button class="btn big" data-accept>${esc(S.acceptChanges)}</button>` : ''}
      <button class="btn ghost small" data-skip>${esc(S.skipWeek)}</button>
      <button class="btn ghost small" data-unusual>${esc(S.unusualWeek)}</button>
    </div>
  </div>`;
  const dateLine = `This week: ${weekHoney} honey · today: ${todayHoney}`;
  root.innerHTML = tabPage(ctx, 'buzz', { date: dateLine, title: S.weeklyReviewTitle, honey: todayHoney }, body);

  root.querySelectorAll('[data-sug]').forEach((b) => b.addEventListener('click', () => {
    const i = parseInt(b.getAttribute('data-sug'), 10);
    const s = summary.suggestions[i];
    if (s) s.accepted = !s.accepted;
    b.querySelector('.tickbox').textContent = s.accepted ? '✓' : '';
  }));
  root.querySelector('[data-accept]')?.addEventListener('click', () => applySuggestions(ctx, summary.suggestions.filter((s) => s.accepted)));
  root.querySelector('[data-skip]').addEventListener('click', () => ctx.goto('buzz'));
  root.querySelector('[data-unusual]').addEventListener('click', () => ctx.goto('buzz'));
}

function renderDemo(ctx, root) {
  const S = ctx.S;
  const now = ctx.now();
  const D = hiveDateStr(now);
  const date = `${fmtDate(D)} · ${formatTime(now.getHours() * 60 + now.getMinutes())}`;
  const row = (icon, title, right = '') => `<div class="listrow"><span>${icon}</span><span class="lr-name">${title}</span>${right}</div>`;
  const body = `<div class="body-inner" style="display:flex;flex-direction:column;gap:9px">
    <span class="mode">📆 ${esc(S.weeklyReviewTag)}</span>
    <div class="row" style="gap:12px">${beeHTML(ctx, 'hello', { size: 56 })}<div class="sub" style="flex:1">${esc(S.weeklyReviewSub)}</div></div>
    <div class="card tight"><div class="ghead">${esc(S.whatHeld)}</div>
      ${row('🚶', 'Walk most mornings', `<span class="tag good">${esc(S.heldTag)}</span>`)}
      ${row('💧', 'Water every day', `<span class="tag good">${esc(S.heldTag)}</span>`)}
      ${row('🧘', 'Quiet time 4 evenings', `<span class="tag good">${esc(S.heldTag)}</span>`)}
    </div>
    <div class="card tight"><div class="ghead">${esc(S.whatWasHard)}</div>
      ${row('💊', 'Medicine on busy days')}
      ${row('📖', 'Reading kept getting pushed to the evening')}
    </div>
    <div class="card tight"><div class="ghead">${esc(S.patterns)}</div>
      ${row('🕐', 'Wake time drifts on weekends')}
      ${row('🍪', 'Snack urge around 15:00')}
    </div>
    <div class="card tight"><div class="ghead">${esc(S.suggestedChanges)}</div>
      ${row('<span class="tickbox">✓</span>', 'Medicine right after breakfast<small class="lr-sub">08:00 → 07:30 · easier once you\u2019ve eaten</small>')}
      ${row('<span class="tickbox">✓</span>', 'Shorter walk<small class="lr-sub">20 min → 15 min · keeps it doable on busy mornings</small>')}
      ${row('<span class="tickbox">✓</span>', 'Quiet time earlier<small class="lr-sub">21:00 → 20:30 · you were too sleepy by then</small>')}
      ${row('<span class="tickbox">✓</span>', 'Water nudge at 11:00<small class="lr-sub">water dips mid-morning</small>')}
    </div>
    <div class="review-actions">
      <button class="btn big" data-accept>${esc(S.acceptChanges)}</button>
      <button class="btn ghost small" data-skip>${esc(S.skipWeek)}</button>
      <button class="btn ghost small" data-unusual>${esc(S.unusualWeek)}</button>
    </div>
  </div>`;
  root.innerHTML = tabPage(ctx, 'buzz', { date: 'This week: 6 honey · today: 6', title: S.weeklyReviewTitle, honey: 6 }, body);
  root.querySelector('[data-accept]').addEventListener('click', () => ctx.goto('buzz'));
  root.querySelector('[data-skip]').addEventListener('click', () => ctx.goto('buzz'));
  root.querySelector('[data-unusual]').addEventListener('click', () => ctx.goto('buzz'));
}

function applySuggestions(ctx, suggestions) {
  for (const s of suggestions) {
    if (s.target_type === 'habit' && s.target_id) {
      const h = ctx.state.habits.find((x) => x.id === s.target_id);
      if (h && s.field === 'preferred_time' && s.after) h.preferred_time = s.after;
      if (h && s.field === 'default_amount' && s.after) h.default_amount = parseInt(s.after, 10) || h.default_amount;
    } else if (s.target_type === 'anchor' && s.target_id) {
      const a = ctx.state.anchors.find((x) => x.id === s.target_id);
      if (a && s.field === 'time' && s.after) a.time = s.after;
    }
  }
  ctx.state.weeklyReviews.push({ week_start: hiveDateStr(ctx.now()), status: 'done', held: [], hard: [], patterns: [], suggestions });
  ctx.save();
  ctx.goto('buzz');
}
