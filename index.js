// ── Config ──────────────────────────────────────────────────────────
// IMPORTANT: This calls the OpenAI API directly from the browser, which
// means your API key is visible to anyone who opens devtools. Fine for
// learning — NEVER ship this to production. A real app needs a backend
// proxy that holds the key server-side.
const API_KEY = import.meta.env?.VITE_OPENAI_API_KEY || '';
const MODEL = 'gpt-4o-mini';

// Chat state — declared before init so updateSpeakerLabel() can read it.
let speaker = 'you'; // 'you' | 'them' — who the NEXT message is from

// ── DOM refs ────────────────────────────────────────────────────────
const appHeader = document.getElementById('app-header');
const appFooter = document.getElementById('app-footer');
const modeToggle = document.getElementById('mode-toggle');
const modeSingleBtn = document.getElementById('mode-single');
const modeChatBtn = document.getElementById('mode-chat');

const inputView = document.getElementById('input-view');
const resultView = document.getElementById('result-view');
const chatView = document.getElementById('chat-view');

const inputText = document.getElementById('input-text');
const targetSelect = document.getElementById('target-lang');
const originalText = document.getElementById('original-text');
const translatedText = document.getElementById('translated-text');
const translateBtn = document.getElementById('translate-btn');
const startOverBtn = document.getElementById('start-over-btn');
const errorBox = document.getElementById('error-box');

const chatLangYou = document.getElementById('chat-lang-you');
const chatLangThem = document.getElementById('chat-lang-them');
const chatSwapBtn = document.getElementById('chat-swap');
const chatSpeaker = document.getElementById('chat-speaker');
const chatMessages = document.getElementById('chat-messages');
const chatInput = document.getElementById('chat-input');
const chatSendBtn = document.getElementById('chat-send');
const chatClearBtn = document.getElementById('chat-clear');

// ── Init ────────────────────────────────────────────────────────────
// Single-mode language options are hardcoded in index.html.
// Chat-mode dropdowns are populated from those same options.
populateChatSelects();
updateSpeakerLabel();

if (!API_KEY) {
  showError(
    'No API key found. Create a .env file with VITE_OPENAI_API_KEY=your_key and restart the dev server.'
  );
  translateBtn.disabled = true;
  chatSendBtn.disabled = true;
}

// ── Screen manager ──────────────────────────────────────────────────
// Three screens: 'input' (single home), 'result' (single result),
// 'chat' (conversation home). Header/footer/mode-toggle visibility
// is derived from the active screen.
function showScreen(screen) {
  const isResult = screen === 'result';
  appHeader.hidden = isResult;
  modeToggle.hidden = isResult;
  appFooter.hidden = !isResult;
  inputView.hidden = screen !== 'input';
  resultView.hidden = screen !== 'result';
  chatView.hidden = screen !== 'chat';
}

function setActiveMode(mode) {
  const isChat = mode === 'chat';
  modeChatBtn.classList.toggle('active', isChat);
  modeSingleBtn.classList.toggle('active', !isChat);
  modeChatBtn.setAttribute('aria-selected', String(isChat));
  modeSingleBtn.setAttribute('aria-selected', String(!isChat));
}

function showResult(original, translation) {
  originalText.textContent = original;
  translatedText.textContent = translation;
  showScreen('result');
  requestAnimationFrame(() => {
    resultView.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
}

function showInput() {
  inputText.value = '';
  hideError();
  setActiveMode('single');
  showScreen('input');
  requestAnimationFrame(() => {
    inputView.scrollIntoView({ behavior: 'smooth', block: 'start' });
    inputText.focus({ preventScroll: true });
  });
}

function showChat() {
  setActiveMode('chat');
  showScreen('chat');
  requestAnimationFrame(() => {
    chatView.scrollIntoView({ behavior: 'smooth', block: 'start' });
    chatInput.focus({ preventScroll: true });
  });
}

// ── Helpers ─────────────────────────────────────────────────────────
function showError(message) {
  errorBox.textContent = message;
  errorBox.hidden = false;
}

function hideError() {
  errorBox.hidden = true;
  errorBox.textContent = '';
}

function setLoading(loading) {
  translateBtn.disabled = loading || !API_KEY;
  translateBtn.textContent = loading ? 'Translating…' : 'Translate';
}

// ── Shared OpenAI translation ───────────────────────────────────────
// sourceInstruction tells the model how to detect the source language.
async function translateText(text, sourceInstruction, targetLang) {
  const prompt = [
    `Translate the following text into ${targetLang}.`,
    sourceInstruction,
    'Return only the translation — no explanations, no quotes, no notes.',
    '',
    text,
  ].join('\n');

  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${API_KEY}`,
    },
    body: JSON.stringify({
      model: MODEL,
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.3,
    }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `Request failed with status ${res.status}`);
  }

  const data = await res.json();
  const translation = data.choices?.[0]?.message?.content?.trim();
  if (!translation) throw new Error('Empty response from the model.');
  return translation;
}

// ── Single translate ────────────────────────────────────────────────
async function translate() {
  const text = inputText.value.trim();
  const target = targetSelect.value;

  hideError();

  if (!text) {
    showError('Please enter some text to translate.');
    return;
  }

  setLoading(true);

  try {
    const translation = await translateText(
      text,
      'Detect the source language automatically.',
      target
    );
    showResult(text, translation);
  } catch (err) {
    showError(err.message || 'Something went wrong. Please try again.');
  } finally {
    setLoading(false);
  }
}

// ── Chat mode ───────────────────────────────────────────────────────
function populateChatSelects() {
  const options = Array.from(targetSelect.options);
  [chatLangYou, chatLangThem].forEach((sel) => {
    sel.innerHTML = '';
    options.forEach((opt) => {
      const o = document.createElement('option');
      o.value = opt.value;
      o.textContent = opt.textContent;
      sel.appendChild(o);
    });
  });
  chatLangYou.value = 'English';
  chatLangThem.value = 'French';
}

function updateSpeakerLabel() {
  chatSpeaker.textContent = speaker === 'you' ? 'You → Them' : 'Them → You';
}

function appendBubble(side, original) {
  const empty = chatMessages.querySelector('.chat-empty');
  if (empty) empty.remove();

  const msg = document.createElement('div');
  msg.className = `chat-msg chat-msg--${side}`;
  msg.innerHTML =
    '<div class="chat-bubble">' +
    '<p class="chat-original"></p>' +
    '<p class="chat-translation">…</p>' +
    '</div>';
  msg.querySelector('.chat-original').textContent = original;
  chatMessages.appendChild(msg);
  chatMessages.scrollTop = chatMessages.scrollHeight;
  return msg.querySelector('.chat-translation');
}

async function sendChatMessage() {
  const text = chatInput.value.trim();
  if (!text) return;
  if (!API_KEY) return;

  const fromLang = speaker === 'you' ? chatLangYou.value : chatLangThem.value;
  const toLang = speaker === 'you' ? chatLangThem.value : chatLangYou.value;
  const side = speaker;

  const transEl = appendBubble(side, text);
  chatInput.value = '';
  chatSendBtn.disabled = true;

  try {
    const translation = await translateText(
      text,
      `The source language is ${fromLang}.`,
      toLang
    );
    transEl.textContent = translation;
  } catch (err) {
    transEl.textContent = `⚠️ ${err.message || 'Translation failed.'}`;
  } finally {
    chatSendBtn.disabled = false;
    // Auto-flip speaker for natural back-and-forth.
    speaker = speaker === 'you' ? 'them' : 'you';
    updateSpeakerLabel();
    chatMessages.scrollTop = chatMessages.scrollHeight;
    chatInput.focus({ preventScroll: true });
  }
}

// ── Events ──────────────────────────────────────────────────────────
translateBtn.addEventListener('click', translate);
startOverBtn.addEventListener('click', showInput);

modeSingleBtn.addEventListener('click', showInput);
modeChatBtn.addEventListener('click', showChat);

inputText.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
    e.preventDefault();
    translate();
  }
});

chatSendBtn.addEventListener('click', sendChatMessage);
chatInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    sendChatMessage();
  }
});

chatSpeaker.addEventListener('click', () => {
  speaker = speaker === 'you' ? 'them' : 'you';
  updateSpeakerLabel();
});

chatSwapBtn.addEventListener('click', () => {
  const tmp = chatLangYou.value;
  chatLangYou.value = chatLangThem.value;
  chatLangThem.value = tmp;
  updateSpeakerLabel();
});

chatLangYou.addEventListener('change', updateSpeakerLabel);
chatLangThem.addEventListener('change', updateSpeakerLabel);

chatClearBtn.addEventListener('click', () => {
  chatMessages.innerHTML =
    '<p class="chat-empty">No messages yet. Type below to start the conversation.</p>';
});
