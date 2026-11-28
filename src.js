import './style.css';
import { initializeApp } from 'firebase/app';
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check';
import { getAI, getGenerativeModel, GoogleAIBackend, InferenceMode, InferenceSource } from 'firebase/ai';
import { makePrompt, parseBrief } from './brief.js';

const form = document.querySelector('#note-form');
const note = document.querySelector('#note');
const status = document.querySelector('#status');
const prepare = document.querySelector('#prepare');
const generate = document.querySelector('#generate');
const summary = document.querySelector('#summary');
const tasks = document.querySelector('#tasks');
const source = document.querySelector('#source');
const connection = document.querySelector('#connection');

const samples = {
  private: 'Fictional household visit: Sam reported that the appointment letter never arrived. Lee agreed to request a replacement by Friday and confirm receipt with Sam next Monday. The family requested that the visit details stay private.',
  general: 'Fictional community center inspection: The west entrance sign is faded. Facilities will replace it by Friday. The coordinator will check the new sign at the next visit. No other issues were recorded.',
};

const env = import.meta.env;
const config = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  appId: env.VITE_FIREBASE_APP_ID,
};
const siteKey = env.VITE_RECAPTCHA_ENTERPRISE_SITE_KEY;
const models = new Map();
if (Object.values(config).every(Boolean) && siteKey) {
  const app = initializeApp(config);
  initializeAppCheck(app, {
    provider: new ReCaptchaEnterpriseProvider(siteKey),
    isTokenAutoRefreshEnabled: true,
  });
  const ai = getAI(app, { backend: new GoogleAIBackend() });
  models.set('private', getGenerativeModel(ai, { mode: InferenceMode.ONLY_ON_DEVICE }));
  models.set('general', getGenerativeModel(ai, { mode: InferenceMode.PREFER_ON_DEVICE }));
} else {
  status.textContent = 'Connect a Firebase project and App Check to enable generation.';
  generate.disabled = true;
  prepare.disabled = true;
}

function updateConnection() {
  connection.textContent = navigator.onLine ? 'Online' : 'Offline';
}
updateConnection();
window.addEventListener('online', updateConnection);
window.addEventListener('offline', updateConnection);

for (const button of document.querySelectorAll('[data-sample]')) {
  button.addEventListener('click', () => {
    note.value = samples[button.dataset.sample];
    form.elements.mode.value = button.dataset.sample;
    note.focus();
  });
}

prepare.addEventListener('click', async () => {
  prepare.disabled = true;
  generate.disabled = true;
  status.textContent = 'Preparing the local model…';
  try {
    await models.get('private').initializeDeviceModel((progress) => {
      status.textContent = 'Downloading local model… ' + Math.round(progress * 100) + '%';
    });
    status.textContent = 'Local model ready.';
  } catch {
    status.textContent = 'Local model unavailable. Check the Chrome setup in the README.';
  } finally {
    prepare.disabled = false;
    generate.disabled = false;
  }
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const input = note.value.trim();
  if (!input || generate.disabled) return;

  const mode = form.elements.mode.value;
  const model = models.get(mode);
  if (!model) return;
  generate.disabled = true;
  prepare.disabled = true;
  status.textContent = mode === 'private' ? 'Processing on this device…' : 'Generating the visit brief…';
  try {
    const readiness = model.initializeDeviceModel();
    if (mode === 'private') await readiness;
    else void readiness.catch(() => {});
    const result = await model.generateContent(makePrompt(input));
    const origin = result.response.inferenceSource;
    if (mode === 'private' && origin !== InferenceSource.ON_DEVICE) throw new Error('Unexpected inference source');
    const brief = parseBrief(result.response.text());
    summary.value = brief.summary;
    tasks.replaceChildren();
    for (const task of brief.tasks) addTask(task);
    source.textContent = { [InferenceSource.ON_DEVICE]: 'On-device', [InferenceSource.IN_CLOUD]: 'Cloud' }[origin] ?? 'Source unavailable';
    source.hidden = false;
    document.querySelector('#empty').hidden = true;
    document.querySelector('#output').hidden = false;
    status.textContent = 'Brief ready to review.';
  } catch {
    status.textContent = mode === 'private'
      ? 'Could not generate locally. Check the model setup or retry with a shorter note. Cloud fallback is disabled for this mode.'
      : 'Could not generate the brief. Check connectivity and Firebase setup, or retry with a shorter note.';
  } finally {
    generate.disabled = false;
    prepare.disabled = false;
  }
});

function addTask(value = '') {
  const row = document.createElement('div');
  row.className = 'task';
  const check = document.createElement('input');
  check.type = 'checkbox';
  check.setAttribute('aria-label', 'Mark action complete');
  const text = document.createElement('textarea');
  text.rows = 1;
  text.value = value;
  text.setAttribute('aria-label', 'Follow-up action');
  const remove = document.createElement('button');
  remove.type = 'button';
  remove.textContent = 'Remove';
  remove.addEventListener('click', () => row.remove());
  row.append(check, text, remove);
  tasks.append(row);
  return text;
}
document.querySelector('#add').addEventListener('click', () => addTask().focus());
document.querySelector('#download').addEventListener('click', () => {
  const actions = Array.from(tasks.children).flatMap((row) => {
    const text = row.querySelector('textarea').value.trim();
    const state = row.querySelector('input').checked ? 'x' : ' ';
    return text ? ['- [' + state + '] ' + text] : [];
  });
  const file = new Blob(['# Visit brief\n\n', summary.value, '\n\n## Follow-up actions\n', actions.join('\n'), '\n'], { type: 'text/markdown' });
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'fieldbrief.md';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
