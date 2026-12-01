// ── Config ──────────────────────────────────────────────────────────
// IMPORTANT: This calls the OpenAI API directly from the browser, which
// means your API key is visible to anyone who opens devtools. Fine for
// learning — NEVER ship this to production. A real app needs a backend
// proxy that holds the key server-side.
const API_KEY = import.meta.env.VITE_OPENAI_API_KEY;
const MODEL = 'gpt-4o-mini';

// ── Languages ───────────────────────────────────────────────────────
// Source language is auto-detected — this list is the TARGET language.
const LANGUAGES = [
  'French', 'Spanish', 'Japanese',
  'English', 'German', 'Italian', 'Portuguese', 'Dutch',
  'Russian', 'Ukrainian', 'Polish', 'Swedish', 'Norwegian', 'Danish',
  'Finnish', 'Greek', 'Turkish', 'Czech', 'Romanian', 'Hungarian',
  'Arabic', 'Hebrew', 'Hindi', 'Bengali', 'Urdu',
  'Chinese (Simplified)', 'Chinese (Traditional)', 'Korean',
  'Thai', 'Vietnamese', 'Indonesian', 'Malay', 'Filipino', 'Swahili',
];

// ── DOM refs ────────────────────────────────────────────────────────
const inputView = document.getElementById('input-view');
const resultView = document.getElementById('result-view');
const inputText = document.getElementById('input-text');
const targetSelect = document.getElementById('target-lang');
const originalText = document.getElementById('original-text');
const translatedText = document.getElementById('translated-text');
const translateBtn = document.getElementById('translate-btn');
const startOverBtn = document.getElementById('start-over-btn');
const errorBox = document.getElementById('error-box');

// ── Init ────────────────────────────────────────────────────────────
LANGUAGES.forEach((lang) => {
  const opt = document.createElement('option');
  opt.value = lang;
  opt.textContent = lang;
  targetSelect.appendChild(opt);
});
targetSelect.value = 'French';

if (!API_KEY) {
  showError(
    'No API key found. Create a .env file with VITE_OPENAI_API_KEY=your_key and restart the dev server.'
  );
  translateBtn.disabled = true;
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

function showResult(original, translation) {
  originalText.textContent = original;
  translatedText.textContent = translation;
  inputView.hidden = true;
  resultView.hidden = false;
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function showInput() {
  resultView.hidden = true;
  inputView.hidden = false;
  hideError();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ── Translate ───────────────────────────────────────────────────────
async function translate() {
  const text = inputText.value.trim();
  const target = targetSelect.value;

  hideError();

  if (!text) {
    showError('Please enter some text to translate.');
    return;
  }

  setLoading(true);

  const prompt = [
    `Translate the following text into ${target}.`,
    'Detect the source language automatically.',
    'Return only the translation — no explanations, no quotes, no notes.',
    '',
    text,
  ].join('\n');

  try {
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

    showResult(text, translation);
  } catch (err) {
    showError(err.message || 'Something went wrong. Please try again.');
  } finally {
    setLoading(false);
  }
}

// ── Events ──────────────────────────────────────────────────────────
translateBtn.addEventListener('click', translate);

startOverBtn.addEventListener('click', showInput);

inputText.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
    e.preventDefault();
    translate();
  }
});
