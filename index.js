// ── Config ──────────────────────────────────────────────────────────
// IMPORTANT: This calls the OpenAI API directly from the browser, which
// means your API key is visible to anyone who opens devtools. Fine for
// learning — NEVER ship this to production. A real app needs a backend
// proxy that holds the key server-side.
const API_KEY = import.meta.env?.VITE_OPENAI_API_KEY || '';
const MODEL = 'gpt-4o-mini';

// ── DOM refs ────────────────────────────────────────────────────────
const appHeader = document.getElementById('app-header');
const appFooter = document.getElementById('app-footer');
const inputView = document.getElementById('input-view');
const resultView = document.getElementById('result-view');

const inputText = document.getElementById('input-text');
const targetSelect = document.getElementById('target-lang');
const originalText = document.getElementById('original-text');
const translatedText = document.getElementById('translated-text');
const translateBtn = document.getElementById('translate-btn');
const startOverBtn = document.getElementById('start-over-btn');
const errorBox = document.getElementById('error-box');
const fixTextBtn = document.getElementById('fix-text-btn');
const refineBtn = document.getElementById('refine-btn');
const resultError = document.getElementById('result-error');

// ── Init ────────────────────────────────────────────────────────────
if (!API_KEY) {
  showError(
    'No API key found. Create a .env file with VITE_OPENAI_API_KEY=your_key and restart the dev server.'
  );
  translateBtn.disabled = true;
  fixTextBtn.disabled = true;
  refineBtn.disabled = true;
}

// ── Screen manager ──────────────────────────────────────────────────
// Two screens: 'input' (home) and 'result'. Header/footer visibility
// is derived from the active screen.
function showScreen(screen) {
  const isResult = screen === 'result';
  appHeader.hidden = isResult;
  appFooter.hidden = !isResult;
  inputView.hidden = screen !== 'input';
  resultView.hidden = screen !== 'result';
}

function showResult(original, translation) {
  originalText.textContent = original;
  translatedText.textContent = translation;
  hideResultError();
  showScreen('result');
  requestAnimationFrame(() => {
    resultView.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
}

function showInput() {
  inputText.value = '';
  hideError();
  hideResultError();
  showScreen('input');
  requestAnimationFrame(() => {
    inputView.scrollIntoView({ behavior: 'smooth', block: 'start' });
    inputText.focus({ preventScroll: true });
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

function showResultError(message) {
  resultError.textContent = message;
  resultError.hidden = false;
}

function hideResultError() {
  resultError.hidden = true;
  resultError.textContent = '';
}

function setLoading(loading) {
  translateBtn.disabled = loading || !API_KEY;
  translateBtn.textContent = loading ? 'Translating…' : 'Translate';
}

// ── Shared OpenAI call ──────────────────────────────────────────────
async function callOpenAI(prompt) {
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
  const text = data.choices?.[0]?.message?.content?.trim();
  if (!text) throw new Error('Empty response from the model.');
  return text;
}

// ── Translation ────────────────────────────────────────────────────
// sourceInstruction tells the model how to detect the source language.
async function translateText(text, sourceInstruction, targetLang) {
  const prompt = [
    `Translate the following text into ${targetLang}.`,
    sourceInstruction,
    'Return only the translation — no explanations, no quotes, no notes.',
    '',
    text,
  ].join('\n');
  return callOpenAI(prompt);
}

// ── Correct input text ─────────────────────────────────────────────
async function correctText(text) {
  const prompt = [
    'Correct the grammar, spelling, and punctuation of the following text.',
    'Return only the corrected text — no explanations, no quotes, no notes.',
    '',
    text,
  ].join('\n');
  return callOpenAI(prompt);
}

// ── Refine translation ─────────────────────────────────────────────
async function refineTranslation(translation, targetLang) {
  const prompt = [
    `Improve the naturalness, fluency, and correctness of the following ${targetLang} translation.`,
    'Return only the improved translation — no explanations, no quotes, no notes.',
    '',
    translation,
  ].join('\n');
  return callOpenAI(prompt);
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

// ── Correct input ──────────────────────────────────────────────────
async function fixText() {
  const text = inputText.value.trim();
  hideError();

  if (!text) {
    showError('Please enter some text to correct.');
    return;
  }

  fixTextBtn.disabled = true;
  fixTextBtn.textContent = 'Fixing…';

  try {
    const corrected = await correctText(text);
    inputText.value = corrected;
  } catch (err) {
    showError(err.message || 'Could not correct the text.');
  } finally {
    fixTextBtn.disabled = false;
    fixTextBtn.textContent = 'Fix text';
  }
}

// ── Refine translation ─────────────────────────────────────────────
async function refineTranslationHandler() {
  const translation = translatedText.textContent.trim();
  const target = targetSelect.value;
  hideResultError();

  if (!translation) return;

  refineBtn.disabled = true;
  refineBtn.textContent = 'Refining…';

  try {
    const refined = await refineTranslation(translation, target);
    translatedText.textContent = refined;
  } catch (err) {
    showResultError(err.message || 'Could not refine the translation.');
  } finally {
    refineBtn.disabled = false;
    refineBtn.textContent = 'Refine';
  }
}

// ── Events ──────────────────────────────────────────────────────────
translateBtn.addEventListener('click', translate);
startOverBtn.addEventListener('click', showInput);
fixTextBtn.addEventListener('click', fixText);
refineBtn.addEventListener('click', refineTranslationHandler);

inputText.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
    e.preventDefault();
    translate();
  }
});
