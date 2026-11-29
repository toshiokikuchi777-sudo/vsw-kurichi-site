const root = document.querySelector('[data-partner-materials]');
const form = root.querySelector('form');
const input = form.querySelector('input');
const submit = form.querySelector('button');
const status = root.querySelector('[role="status"]');
const view = root.querySelector('[data-partner-view]');
const lockButton = root.querySelector('[data-relock]');
const priceBody = root.querySelector('[data-prices]');
const simulationBody = root.querySelector('[data-simulation]');
let requestId = 0;

function protectedFragment() {
  return location.hash === '#simulation' || location.hash === '#partner-prices';
}

function showGateForFragment() {
  if (view.hidden && protectedFragment()) root.scrollIntoView();
}

function lock() {
  requestId++;
  priceBody.replaceChildren();
  simulationBody.replaceChildren();
  view.hidden = true;
  form.hidden = false;
  form.reset();
  input.removeAttribute('aria-invalid');
  submit.disabled = false;
  status.textContent = '';
}

async function openMaterials(password) {
  const response = await fetch(root.dataset.partnerMaterials, { credentials: 'same-origin' });
  if (!response.ok) throw new Error('Unable to load partner materials');
  const packed = new Uint8Array(await response.arrayBuffer());
  // 16-byte PBKDF2 salt, 12-byte AES-GCM IV, then ciphertext and authentication tag.
  const material = await crypto.subtle.importKey(
    'raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']
  );
  const key = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', iterations: 600000, salt: packed.subarray(0, 16) },
    material, { name: 'AES-GCM', length: 256 }, false, ['decrypt']
  );
  const cleartext = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: packed.subarray(16, 28) }, key, packed.subarray(28)
  );
  const contents = JSON.parse(new TextDecoder().decode(cleartext));
  if (typeof contents.pricing !== 'string' || typeof contents.simulation !== 'string') {
    throw new Error('Invalid partner materials');
  }
  return contents;
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (submit.disabled) return;
  const id = ++requestId;
  submit.disabled = true;
  input.removeAttribute('aria-invalid');
  status.textContent = '資料を開いています…';
  try {
    const contents = await openMaterials(input.value.trim());
    if (id !== requestId) return;
    // Only authenticated markup bundled by VSW is rendered.
    priceBody.innerHTML = contents.pricing;
    simulationBody.innerHTML = contents.simulation;
    form.reset();
    form.hidden = true;
    view.hidden = false;
    status.textContent = '';
    const target = location.hash === '#simulation' ? 'simulation' : 'partner-prices';
    const heading = document.getElementById(target);
    heading.focus({ preventScroll: true });
    heading.scrollIntoView({ block: 'start' });
  } catch (error) {
    if (id !== requestId) return;
    if (error.name === 'OperationError') {
      input.setAttribute('aria-invalid', 'true');
      status.textContent = 'パスワードをご確認ください。';
      input.focus();
      input.select();
    } else {
      status.textContent = '資料を読み込めませんでした。通信環境を確認して、もう一度お試しください。';
    }
  } finally {
    if (id === requestId) submit.disabled = false;
  }
});

lockButton.addEventListener('click', () => {
  lock();
  input.focus();
});
window.addEventListener('hashchange', showGateForFragment);
window.addEventListener('pagehide', lock);
window.addEventListener('pageshow', showGateForFragment);
if (window.crypto?.subtle) {
  form.hidden = false;
  showGateForFragment();
} else {
  status.textContent = '資料の閲覧にはHTTPS対応のブラウザをご利用ください。';
}
