// ── Config ──────────────────────────────────────────────────────────
// All OpenAI calls go through serverless proxy functions (/api/chat,
// /api/image) so the API key stays server-side and is never exposed
// to the browser. See the api/ folder.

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
const generateImageBtn = document.getElementById('generate-image-btn');
const imageBlock = document.getElementById('image-block');
const generatedImage = document.getElementById('generated-image');

// ── Init ────────────────────────────────────────────────────────────
// Language options are hardcoded in index.html — nothing to populate.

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
  imageBlock.hidden = true;
  hideResultError();
  showScreen('result');
  requestAnimationFrame(() => {
    resultView.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
}

function showInput() {
  inputText.value = '';
  imageBlock.hidden = true;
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
  translateBtn.disabled = loading;
  translateBtn.textContent = loading ? 'Translating…' : 'Translate';
}

// ── Error helpers ──────────────────────────────────────────────────
// Map proxy/OpenAI error responses to user-friendly messages.
// The /api functions return { error: "message" } on failure.
function friendlyError(err, status) {
  const msg =
    typeof err?.error === 'string'
      ? err.error
      : err?.error?.message || err?.message || '';

  if (status === 401) {
    return 'Invalid API key configured on the server.';
  }
  if (status === 429) {
    return 'Rate limit or quota reached. Wait a moment or check your OpenAI billing.';
  }
  if (status === 500 && /OPENAI_API_KEY/.test(msg)) {
    return 'Server is missing its API key configuration.';
  }
  if (/content.?filter|safety/i.test(msg)) {
    return 'That text was flagged by the content filter. Try different wording.';
  }
  return msg || `Request failed with status ${status}.`;
}

// Turn any thrown error (network failure, etc.) into a friendly message.
function toFriendlyMessage(err) {
  if (err instanceof TypeError || /failed to fetch|network|load failed/i.test(err.message)) {
    return 'Network error. Check your connection and try again.';
  }
  return err.message || 'Something went wrong. Please try again.';
}

// ── Shared proxy call ──────────────────────────────────────────────
// Sends the prompt to the /api/chat serverless function, which holds
// the OpenAI key server-side and returns { text }.
async function callOpenAI(prompt) {
  const res = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt }),
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(friendlyError(data, res.status));
  }
  if (!data.text) throw new Error('Empty response from the model.');
  return data.text;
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
    showError(toFriendlyMessage(err));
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
    showError(toFriendlyMessage(err));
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
    showResultError(toFriendlyMessage(err));
  } finally {
    refineBtn.disabled = false;
    refineBtn.textContent = 'Refine';
  }
}

// ── AI image generation ────────────────────────────────────────────
// Sends the prompt to the /api/image serverless function, which holds
// the OpenAI key server-side and returns { url }.
async function generateImage(prompt) {
  const res = await fetch('/api/image', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt }),
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(friendlyError(data, res.status));
  }
  if (!data.url) throw new Error('No image returned from the model.');
  return data.url;
}

async function generateImageHandler() {
  const translation = translatedText.textContent.trim();
  hideResultError();

  if (!translation) return;

  generateImageBtn.disabled = true;
  generateImageBtn.textContent = 'Generating…';
  imageBlock.hidden = true;

  try {
    const prompt = `Create a clear, simple, colorful illustration that visually represents the meaning of this text: "${translation.slice(0, 800)}". Style: clean educational flashcard illustration, no text.`;
    const url = await generateImage(prompt);
    generatedImage.src = url;
    imageBlock.hidden = false;
  } catch (err) {
    showResultError(toFriendlyMessage(err));
  } finally {
    generateImageBtn.disabled = false;
    generateImageBtn.textContent = 'Generate image';
  }
}

// ── Events ──────────────────────────────────────────────────────────
translateBtn.addEventListener('click', translate);
startOverBtn.addEventListener('click', showInput);
fixTextBtn.addEventListener('click', fixText);
refineBtn.addEventListener('click', refineTranslationHandler);
generateImageBtn.addEventListener('click', generateImageHandler);

inputText.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
    e.preventDefault();
    translate();
  }
});
