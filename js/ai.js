// js/ai.js — the AI contract (§8) calling an Ollama-compatible endpoint at a
// configurable URL with a 15 s timeout. Every failure falls back to the
// no-AI paths (the local matcher / rules). Every AI output is validated (§8.1).

import {
  matchLog, draftPlanByRules, rulesWeeklySummary, suggestIcon,
  clampAmount, isValidTime,
} from './logic.js';

export const AI_TIMEOUT = 15000;

export function aiAvailable(settings) {
  return !!settings && settings.ai_host !== 'none';
}

export function aiEndpoint(settings) {
  return (settings && settings.ai_url) || 'http://localhost:11434';
}

export function aiModel(settings) {
  return (settings && settings.ai_model) || 'qwen2.5:7b';
}

// Reachability probe so setup can lead with "Set up step by step →" the moment
// it knows no local AI is reachable (the normal case on a phone). A response of
// any kind means a server is listening; a network error / timeout means it isn't.
let _probePromise = null;
let _reachable = null;

export function aiReachable() { return _reachable; }

export function resetAiProbe() { _probePromise = null; _reachable = null; }

export function probeAi(settings) {
  if (_probePromise) return _probePromise;
  if (!settings || settings.ai_host === 'none') {
    _reachable = false;
    _probePromise = Promise.resolve(false);
    return _probePromise;
  }
  _probePromise = (async () => {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4000);
      try {
        await fetch(`${aiEndpoint(settings).replace(/\/$/, '')}/api/tags`, {
          method: 'GET', cache: 'no-store', signal: controller.signal,
        });
        _reachable = true;
      } finally {
        clearTimeout(timer);
      }
    } catch (e) {
      _reachable = false;
    }
    return _reachable;
  })();
  return _probePromise;
}

function stripFences(text) {
  return String(text || '').replace(/```(?:json)?/gi, '').trim();
}

function extractJSON(text) {
  const t = stripFences(text);
  const start = t.indexOf('{');
  const end = t.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) {
    throw new Error('No JSON object in AI response');
  }
  return JSON.parse(t.slice(start, end + 1));
}

export async function callOllama(model, prompt, url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), AI_TIMEOUT);
  try {
    const res = await fetch(`${String(url).replace(/\/$/, '')}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        messages: [{ role: 'user', content: prompt }],
        format: 'json',
        stream: false,
      }),
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`AI HTTP ${res.status}`);
    const data = await res.json();
    const content = data && data.message ? data.message.content : (data && data.response) || '';
    return extractJSON(content);
  } finally {
    clearTimeout(timer);
  }
}

// ---------------------------------------------------------------- §8.2 parse_log

function buildParsePrompt(input) {
  const habits = (input.habits || []).map((h) => ({ id: h.id, name: h.name, aliases: h.aliases, unit: h.unit })).slice(0, 40);
  const bad = (input.bad_habits || []).map((h) => ({ id: h.id, name: h.name, aliases: h.aliases })).slice(0, 20);
  const tasks = (input.tasks || []).map((t) => ({ id: t.id, title: t.title, bucket: t.bucket })).slice(0, 40);
  return [
    'You are the parsing engine of a habit app. Reply with a single JSON object and nothing else.',
    'Schema: { "entries": [ { "type": "habit"|"bad_habit"|"note"|"mood"|"wake_time"|"sleep_time", "ref_id": string|null, "new_item_name": string|null, "amount": number, "date": "YYYY-MM-DD", "time": "HH:MM"|null } ], "tasks": [ { "title": string, "bucket": "now"|"later"|"parked" } ], "day_type_proposal": { "type": "rough"|"away"|"day_off", "from": "YYYY-MM-DD", "to": "YYYY-MM-DD" } | null, "mood": "low"|"ok"|"good"|null, "followups": [string] }',
    `Now: ${input.now}. Mode: ${input.mode}. Day type: ${input.day_type}. Language: ${input.language || 'English'}.`,
    `Habits: ${JSON.stringify(habits)}`,
    `Bad habits: ${JSON.stringify(bad)}`,
    `Open tasks: ${JSON.stringify(tasks)}`,
    'Rules: match text to a habit/bad-habit id (or null for notes/moods). "yesterday"/"kal" targets yesterday if it is still editable. Amounts 0-999. Times must be HH:MM. followups must be at most 3 short clarifying questions. A new item name is proposed only when the text is clearly a new habit.',
    `Text to parse: "${input.text}"`,
  ].join('\n');
}

export function validateParseOutput(json, habits, badHabits) {
  const habitIds = new Set((habits || []).map((h) => h.id));
  const badIds = new Set((badHabits || []).map((b) => b.id));
  const entries = Array.isArray(json.entries) ? json.entries.slice(0, 20).map((e) => {
    const out = { ...e };
    if (e.type === 'habit' && e.ref_id && !habitIds.has(e.ref_id)) { out.ref_id = null; out.type = 'note'; }
    if (e.type === 'bad_habit' && e.ref_id && !badIds.has(e.ref_id)) { out.ref_id = null; out.type = 'note'; }
    if (!['habit', 'bad_habit', 'note', 'mood', 'wake_time', 'sleep_time'].includes(out.type)) out.type = 'note';
    out.amount = clampAmount(e.amount);
    if (e.time && !isValidTime(e.time)) out.time = null;
    return out;
  }) : [];
  const tasks = Array.isArray(json.tasks) ? json.tasks.slice(0, 10).map((t) => ({
    title: String(t.title || '').slice(0, 80),
    bucket: ['now', 'later', 'parked'].includes(t.bucket) ? t.bucket : 'later',
  })).filter((t) => t.title) : [];
  let dayTypeProposal = null;
  if (json.day_type_proposal && ['rough', 'away', 'day_off'].includes(json.day_type_proposal.type)) {
    dayTypeProposal = {
      type: json.day_type_proposal.type,
      from: json.day_type_proposal.from || null,
      to: json.day_type_proposal.to || json.day_type_proposal.from || null,
    };
  }
  const followups = Array.isArray(json.followups) ? json.followups.slice(0, 3).map((f) => String(f).slice(0, 120)) : [];
  return { entries, tasks, dayTypeProposal, mood: ['low', 'ok', 'good'].includes(json.mood) ? json.mood : null, followups };
}

export async function parseLog(input, settings) {
  if (!aiAvailable(settings)) {
    const m = matchLog(input.text, input.habits, input.bad_habits);
    return {
      source: 'local',
      entries: [{
        type: m.type, ref_id: m.ref_id, new_item_name: null, amount: m.amount,
        date: m.yesterday ? input.yesterdayDate || input.date : input.date, time: null,
      }],
      tasks: [], dayTypeProposal: null, mood: null,
      followups: m.matched ? [] : [input.text],
    };
  }
  try {
    const json = await callOllama(aiModel(settings), buildParsePrompt(input), aiEndpoint(settings));
    return { source: 'ai', ...validateParseOutput(json, input.habits, input.bad_habits) };
  } catch (e) {
    return parseLog({ ...input, aiHost: 'none' }, { ...settings, ai_host: 'none' });
  }
}

// ---------------------------------------------------------------- §8.3 draft_setup

function buildSetupPrompt(input) {
  return [
    'You are the setup drafter of a habit app. Reply with a single JSON object and nothing else.',
    'Schema: { "directions": [ { "name": string, "icon": emoji, "weekly_target_honey": number } ], "anchors": [ { "kind": "wake"|"leave"|"activity"|"bed", "time": "HH:MM", "weekdays": number[], "label": string } ], "work_window": { "start": "HH:MM", "end": "HH:MM", "weekdays": number[] } | null, "habits": [ { "name": string, "icon": emoji, "direction": number, "unit": string|null, "default_amount": number|null, "honey_per_unit": number|null, "honey_flat": number|null, "daily_cap": number|null, "weekdays": number[], "preferred_time": "HH:MM"|null, "slot": "morning"|"day"|"evening"|"any" } ], "bad_habits": [ { "name": string, "icon": emoji, "direction": number, "daily_limit": number, "penalty_honey": number } ], "rewards": [ { "name": string, "icon": emoji, "honey_price": number } ], "going_out": [ { "name": string, "icon": emoji } ], "todos": [ { "title": string, "icon": emoji } ], "next_things": [ { "title": string, "icon": emoji, "time": "HH:MM"|null, "slot": string } ] }',
    'weekdays are 0=Sunday..6=Saturday. direction is 0..3 (the index into directions). Use exactly 4 directions. Max 12 habits, 3 bad habits, 8 rewards, 4-6 going-out items, 5 todos. Default weekly_target_honey is 15. Language: ' + (input.language || 'English'),
    `Ideal day: "${input.ideal_day_text}"`,
  ].join('\n');
}

export function validateSetupOutput(json) {
  const directions = (Array.isArray(json.directions) ? json.directions : []).slice(0, 4).map((d, i) => ({
    name: String(d.name || `Direction ${i + 1}`).slice(0, 24),
    icon: d.icon ? { kind: 'emoji', value: d.icon, fallback_letter: (d.name || 'D')[0].toUpperCase() } : suggestIcon(d.name || 'D'),
    weekly_target_honey: clampAmount(d.weekly_target_honey || 15) || 15,
  }));
  const icons = (n) => (n ? { kind: 'emoji', value: n, fallback_letter: (n[0] || '•').toUpperCase() } : suggestIcon(''));
  const habits = (Array.isArray(json.habits) ? json.habits : []).slice(0, 12).map((h) => ({
    name: String(h.name || '').slice(0, 40),
    icon: icons(h.icon),
    direction_index: Math.min(3, Math.max(0, Number(h.direction) || 0)),
    unit: h.unit || null,
    default_amount: h.default_amount != null ? clampAmount(h.default_amount) : 1,
    honey_per_unit: h.honey_per_unit != null ? Number(h.honey_per_unit) : null,
    honey_flat: h.honey_flat != null ? Number(h.honey_flat) : null,
    daily_cap: h.daily_cap != null ? clampAmount(h.daily_cap) : null,
    weekdays: Array.isArray(h.weekdays) ? h.weekdays.filter((w) => w >= 0 && w <= 6) : [],
    preferred_time: isValidTime(h.preferred_time) ? h.preferred_time : null,
    slot: ['morning', 'day', 'evening', 'any'].includes(h.slot) ? h.slot : 'any',
  })).filter((h) => h.name);
  const badHabits = (Array.isArray(json.bad_habits) ? json.bad_habits : []).slice(0, 3).map((h) => ({
    name: String(h.name || '').slice(0, 40),
    icon: icons(h.icon),
    direction_index: Math.min(3, Math.max(0, Number(h.direction) || 0)),
    daily_limit: clampAmount(h.daily_limit || 1) || 1,
    penalty_honey: clampAmount(h.penalty_honey || 1),
  })).filter((h) => h.name);
  const rewards = (Array.isArray(json.rewards) ? json.rewards : []).slice(0, 8).map((r) => ({
    name: String(r.name || '').slice(0, 40),
    icon: icons(r.icon),
    honey_price: clampAmount(r.honey_price) || 30,
  })).filter((r) => r.name);
  const goingOut = (Array.isArray(json.going_out) ? json.going_out : []).slice(0, 6).map((g) => ({
    name: String(g.name || '').slice(0, 40),
    icon: icons(g.icon),
  })).filter((g) => g.name);
  const todos = (Array.isArray(json.todos) ? json.todos : []).slice(0, 5).map((t) => ({
    title: String(t.title || '').slice(0, 80),
    icon: t.icon ? icons(t.icon) : { kind: 'emoji', value: '📌', fallback_letter: 'P' },
  })).filter((t) => t.title);
  const anchors = (Array.isArray(json.anchors) ? json.anchors : []).slice(0, 8).map((a) => ({
    kind: ['wake', 'leave', 'activity', 'bed'].includes(a.kind) ? a.kind : 'activity',
    time: isValidTime(a.time) ? a.time : '08:00',
    weekdays: Array.isArray(a.weekdays) ? a.weekdays.filter((w) => w >= 0 && w <= 6) : [1, 2, 3, 4, 5],
    label: a.label ? String(a.label).slice(0, 40) : null,
  }));
  const workWindow = json.work_window && json.work_window.start && json.work_window.end
    ? { start: isValidTime(json.work_window.start) ? json.work_window.start : '09:00', end: isValidTime(json.work_window.end) ? json.work_window.end : '17:00', weekdays: Array.isArray(json.work_window.weekdays) ? json.work_window.weekdays.filter((w) => w >= 0 && w <= 6) : [1, 2, 3, 4, 5] }
    : null;
  const nextThings = (Array.isArray(json.next_things) ? json.next_things : []).slice(0, 6).map((n) => ({
    title: String(n.title || '').slice(0, 80),
    icon: icons(n.icon),
    time: isValidTime(n.time) ? n.time : null,
    slot: ['morning', 'day', 'evening', 'any'].includes(n.slot) ? n.slot : 'any',
  })).filter((n) => n.title);
  return { directions, anchors, workWindow, habits, badHabits, rewards, goingOut, todos, nextThings };
}

export async function draftSetup(input, settings) {
  if (!aiAvailable(settings)) return { source: 'local', draft: null };
  try {
    const json = await callOllama(aiModel(settings), buildSetupPrompt(input), aiEndpoint(settings));
    return { source: 'ai', draft: validateSetupOutput(json) };
  } catch (e) {
    return { source: 'local', draft: null };
  }
}

// ---------------------------------------------------------------- §8.4 draft_plan

function buildPlanPrompt(input) {
  const habits = (input.habits || []).map((h) => ({ id: h.id, name: h.name, weekdays: h.weekdays, preferred_time: h.preferred_time, slot: h.slot })).slice(0, 40);
  const anchors = (input.anchors || []).map((a) => ({ id: a.id, kind: a.kind, time: a.time, weekdays: a.weekdays, label: a.label })).slice(0, 10);
  const tasks = (input.open_tasks || []).map((t) => ({ id: t.id, title: t.title })).slice(0, 20);
  return [
    'You are the planner of a habit app. Reply with a single JSON object and nothing else.',
    'Schema: { "items": [ { "title": string, "icon": emoji, "time": "HH:MM"|null, "slot": "morning"|"day"|"evening"|"any", "ref_id": string|null } ] }',
    'Pick at most 4 items for the day, in order. ref_id must be an existing habit or anchor id from the lists below, or null for a new optional suggestion.',
    `Date: ${input.date}. Day type: ${input.day_type}.`,
    `Habits: ${JSON.stringify(habits)}`,
    `Anchors: ${JSON.stringify(anchors)}`,
    `Open tasks: ${JSON.stringify(tasks)}`,
    `Ideal day: ${input.ideal_day_text || ''}`,
  ].join('\n');
}

export function validatePlanOutput(json) {
  if (!json || !Array.isArray(json.items)) return [];
  return json.items.slice(0, 4).map((it) => ({
    title: String(it.title || '').slice(0, 80),
    icon: it.icon ? { kind: 'emoji', value: it.icon, fallback_letter: (it.title || '•')[0].toUpperCase() } : suggestIcon(it.title || ''),
    time: isValidTime(it.time) ? it.time : null,
    slot: ['morning', 'day', 'evening', 'any'].includes(it.slot) ? it.slot : 'any',
    ref_id: it.ref_id || null,
  })).filter((it) => it.title);
}

export async function draftPlan(input, settings) {
  if (!aiAvailable(settings)) {
    return { source: 'local', items: draftPlanByRules(input) };
  }
  try {
    const json = await callOllama(aiModel(settings), buildPlanPrompt(input), aiEndpoint(settings));
    const items = validatePlanOutput(json).map((it) => ({
      date: input.date,
      title: it.title,
      icon: it.icon,
      time: it.time,
      slot: it.slot,
      ref_id: it.ref_id,
      status: 'planned',
      created_by: 'ai',
      accepted: false,
      auto_accepted: false,
      optional: false,
    }));
    return { source: 'ai', items };
  } catch (e) {
    return { source: 'local', items: draftPlanByRules(input) };
  }
}

// ---------------------------------------------------------------- §8.5 weekly_review

function buildReviewPrompt(input) {
  return [
    'You are the weekly reviewer of a habit app. Be kind and neutral. Reply with a single JSON object and nothing else.',
    'Schema: { "held": [string], "hard": [string], "patterns": [string], "suggestions": [ { "change_text": string, "why": string, "target_type": "habit"|"anchor"|"plan", "target_id": string, "field": string, "before": string, "after": string } ] }',
    'Max 3 held, 3 hard, 2 patterns, 4 suggestions. Never use the words failed, missed, slipped, late or bad.',
    `Habits: ${JSON.stringify((input.habits || []).map((h) => ({ id: h.id, name: h.name, preferred_time: h.preferred_time, default_amount: h.default_amount }))) }`,
    `Anchors: ${JSON.stringify((input.anchors || []).map((a) => ({ id: a.id, kind: a.kind, time: a.time }))) }`,
    `Away days: ${JSON.stringify(input.away_days || [])}`,
    'Read the last 7 non-away days of logs and plans and suggest small changes.',
    `Logs: ${JSON.stringify(input.logs_7d || []).slice(0, 4000)}`,
    `Plans: ${JSON.stringify(input.plans_7d || []).slice(0, 4000)}`,
  ].join('\n');
}

export function validateReviewOutput(json) {
  const held = (Array.isArray(json.held) ? json.held : []).slice(0, 3).map((s) => String(s).slice(0, 120));
  const hard = (Array.isArray(json.hard) ? json.hard : []).slice(0, 3).map((s) => String(s).slice(0, 120));
  const patterns = (Array.isArray(json.patterns) ? json.patterns : []).slice(0, 2).map((s) => String(s).slice(0, 120));
  const suggestions = (Array.isArray(json.suggestions) ? json.suggestions : []).slice(0, 4).map((s) => ({
    change_text: String(s.change_text || '').slice(0, 120),
    why: String(s.why || '').slice(0, 160),
    target_type: ['habit', 'anchor', 'plan'].includes(s.target_type) ? s.target_type : 'habit',
    target_id: s.target_id || null,
    field: String(s.field || '').slice(0, 40),
    before: String(s.before != null ? s.before : '').slice(0, 40),
    after: String(s.after != null ? s.after : '').slice(0, 40),
    accepted: true,
  }));
  return { held, hard, patterns, suggestions };
}

export async function weeklyReview(input, settings) {
  if (!aiAvailable(settings)) {
    return { source: 'local', review: rulesWeeklySummary(input) };
  }
  try {
    const json = await callOllama(aiModel(settings), buildReviewPrompt(input), aiEndpoint(settings));
    return { source: 'ai', review: validateReviewOutput(json) };
  } catch (e) {
    return { source: 'local', review: rulesWeeklySummary(input) };
  }
}
