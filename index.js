// ── Config ──────────────────────────────────────────────────────────
// IMPORTANT: This calls the OpenAI API directly from the browser, which
// means your API key is visible to anyone who opens devtools. Fine for
// learning — NEVER ship this to production. A real app needs a backend
// proxy that holds the key server-side.
const API_KEY = import.meta.env.VITE_OPENAI_API_KEY;
const MODEL = 'gpt-4o-mini';

// ── Languages ───────────────────────────────────────────────────────
const SOURCE_LANGUAGES = [
  'Detect language',
  'English', 'Spanish', 'French', 'German', 'Italian', 'Portuguese',
  'Dutch', 'Russian', 'Ukrainian', 'Polish', 'Swedish', 'Norwegian',
  'Danish', 'Finnish', 'Greek', 'Turkish', 'Czech', 'Romanian',
  'Hungarian', 'Arabic', 'Hebrew', 'Hindi', 'Bengali', 'Urdu',
  'Chinese (Simplified)', 'Chinese (Traditional)', 'Japanese', 'Korean',
  'Thai', 'Vietnamese', 'Indonesian', 'Malay', 'Filipino', 'Swahili',
];

const TARGET_LANGUAGES = SOURCE_LANGUAGES.filter((l) => l !== 'Detect language');

// ── DOM refs ────────────────────────────────────────────────────────
const sourceSelect = document.getElementById('source-lang');
const targetSelect = document.getElementById('target-lang');
const inputText = document.getElementById('input-text');
const outputText = document.getElementById('output-text');
const translateBtn = document.getElementById('translate-btn');
const clearBtn = document.getElementById('clear-btn');
const swapBtn = document.getElementById('swap-btn');
const errorBox = document.getElementById('error-box');

// ── Init ────────────────────────────────────────────────────────────
function populateSelect(select, languages, selected) {
  languages.forEach((lang) => {
    const opt = document.createElement('option');
    opt.value = lang;
    opt.textContent = lang;
    if (lang === selected) opt.selected = true;
    select.appendChild(opt);
  });
}

populateSelect(sourceSelect, SOURCE_LANGUAGES, 'Detect language');
populateSelect(targetSelect, TARGET_LANGUAGES, 'Spanish');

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
  if (loading) {
    outputText.textContent = 'Translating…';
    outputText.className = 'output loading';
  }
}

// ── Translate ───────────────────────────────────────────────────────
async function translate() {
  const text = inputText.value.trim();
  const source = sourceSelect.value;
  const target = targetSelect.value;

  hideError();

  if (!text) {
    showError('Please enter some text to translate.');
    return;
  }
  if (source !== 'Detect language' && source === target) {
    showError('Source and target languages are the same.');
    return;
  }

  setLoading(true);

  const sourceInstruction =
    source === 'Detect language'
      ? 'Detect the source language automatically.'
      : `The source language is ${source}.`;

  const prompt = [
    `Translate the following text into ${target}.`,
    sourceInstruction,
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

    outputText.textContent = translation;
    outputText.className = 'output';
  } catch (err) {
    outputText.textContent = '';
    outputText.className = 'output placeholder';
    showError(err.message || 'Something went wrong. Please try again.');
  } finally {
    setLoading(false);
  }
}

// ── Events ──────────────────────────────────────────────────────────
translateBtn.addEventListener('click', translate);

clearBtn.addEventListener('click', () => {
  inputText.value = '';
  outputText.textContent = 'Your translation will appear here…';
  outputText.className = 'output placeholder';
  hideError();
  inputText.focus();
});

swapBtn.addEventListener('click', () => {
  if (sourceSelect.value === 'Detect language') {
    // Can't swap "Detect language" into the target dropdown —
    // promote the target to source and default target to English.
    const prevTarget = targetSelect.value;
    sourceSelect.value = prevTarget;
    targetSelect.value = prevTarget === 'English' ? 'Spanish' : 'English';
  } else {
    const tmp = sourceSelect.value;
    sourceSelect.value = targetSelect.value;
    targetSelect.value = tmp;
  }
});

inputText.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
    e.preventDefault();
    translate();
  }
});
