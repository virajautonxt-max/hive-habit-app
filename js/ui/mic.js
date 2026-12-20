// js/ui/mic.js — shared speech-input behaviour with visible feedback.
// Every mic gets: a pulsing state, a "Listening… tap to stop" line, live words
// in the box, and a clear message when speech is unavailable or denied.

let current = null;

function setInput(input, text) {
  if (!input) return;
  const tag = input.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') input.value = text;
  else input.textContent = text;
}

function ensureStatus(button) {
  const saybox = button.closest('.saybox');
  if (saybox) {
    let status = saybox.nextElementSibling;
    if (status && status.classList.contains('mic-status')) return status;
    status = document.createElement('div');
    status.className = 'mic-status';
    saybox.insertAdjacentElement('afterend', status);
    return status;
  }
  let status = document.createElement('div');
  status.className = 'mic-status';
  button.insertAdjacentElement('afterend', status);
  return status;
}

function cleanup() {
  if (!current) return;
  const { button, status } = current;
  if (button) button.classList.remove('listening');
  if (status && status.classList.contains('listening')) {
    status.textContent = '';
    status.className = 'mic-status';
  }
  current = null;
}

function stopCurrent() {
  if (!current) return;
  const rec = current.rec;
  try { rec.stop(); } catch (e) { /* already stopped */ }
  cleanup();
}

export function startVoice({ button, input, lang }) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const status = ensureStatus(button);

  if (!SR) {
    status.textContent = 'Speech isn\u2019t available on this browser \u2014 type instead.';
    status.className = 'mic-status warn';
    if (input) input.focus();
    return;
  }

  // Tap while listening stops the session.
  if (current && current.button === button) {
    stopCurrent();
    return;
  }
  stopCurrent();

  const rec = new SR();
  rec.lang = lang || 'en-US';
  rec.interimResults = true;
  rec.continuous = false;

  rec.onstart = () => {
    button.classList.add('listening');
    status.textContent = 'Listening\u2026 tap to stop';
    status.className = 'mic-status listening';
  };
  rec.onresult = (e) => {
    let interim = '';
    let final = '';
    for (let i = e.resultIndex; i < e.results.length; i += 1) {
      const r = e.results[i];
      if (r.isFinal) final += r[0].transcript;
      else interim += r[0].transcript;
    }
    if (final) setInput(input, final);
    else if (interim) setInput(input, interim);
  };
  rec.onerror = (e) => {
    const err = e.error || '';
    const msg = (err === 'not-allowed' || err === 'service-not-allowed')
      ? 'Microphone access was denied \u2014 allow it in the browser, or type.'
      : err === 'no-speech'
        ? 'No speech heard \u2014 try again, or type.'
        : err === 'audio-capture'
          ? 'No microphone found \u2014 type instead.'
          : 'Speech failed \u2014 type instead.';
    status.textContent = msg;
    status.className = 'mic-status warn';
    cleanup();
  };
  rec.onend = () => {
    if (current && current.rec === rec) cleanup();
  };

  current = { rec, button, input, status };
  try {
    rec.start();
  } catch (e) {
    status.textContent = 'Could not start speech \u2014 type instead.';
    status.className = 'mic-status warn';
    cleanup();
  }
}
