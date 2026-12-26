const modes = [...document.querySelectorAll('[data-mode]')];
const collections = {
  poses: [...document.querySelectorAll('[data-pose]')],
  seals: [...document.querySelectorAll('[data-seal]')]
};
const dialog = document.querySelector('dialog');
const stage = dialog.querySelector('.stage');
const copyLabel = dialog.querySelector('.copy span');
const modeNames = modes.map(button => button.dataset.mode);
let mode = 'pair';
let collection = 'poses';
let index = 0;
let copyTimer;
let origin;

function showMode(next) {
  mode = next;
  document.body.dataset.view = mode;
  for (const button of modes) {
    button.setAttribute('aria-pressed', String(mode === button.dataset.mode));
  }
}

function resetCopy() {
  clearTimeout(copyTimer);
  copyLabel.textContent = 'リンクをコピー';
}

function showDesign(group, i) {
  collection = group;
  const cards = collections[group];
  index = (i + cards.length) % cards.length;
  const card = cards[index];
  const title = card.querySelector('.caption').textContent;
  const name = group === 'poses' ? modes[modeNames.indexOf(mode)].textContent : 'シール';
  stage.replaceChildren(card.querySelector('.art').cloneNode(true));
  dialog.querySelector('h3').textContent = title;
  dialog.querySelector('.counter').textContent = name + '　' + (index + 1) + ' / ' + cards.length;
  resetCopy();
  if (!dialog.open) {
    origin = card;
    dialog.showModal();
  }
}

function designHash() {
  return '#' + (collection === 'poses' ? mode : 'seal') + '-' + String(index + 1).padStart(2, '0');
}

function step(delta) {
  showDesign(collection, index + delta);
  history.replaceState(history.state, '', designHash());
}

function openCard(group, i) {
  showDesign(group, i);
  history.pushState({gallery: true}, '', designHash());
}

function dismiss() {
  dialog.close();
  origin?.focus({preventScroll: true});
  if (history.state?.gallery) history.back();
  else history.replaceState(null, '', '#' + (collection === 'poses' ? mode : 'seals'));
}

function readUrl() {
  const hash = location.hash.slice(1);
  const match = hash.match(/^(pair|harichi|kurichi|seal)-0([1-9])$/);
  if (match) {
    const group = match[1] === 'seal' ? 'seals' : 'poses';
    const i = Number(match[2]) - 1;
    if (collections[group][i]) {
      if (group === 'poses') showMode(match[1]);
      showDesign(group, i);
      return;
    }
  }
  if (dialog.open) dialog.close();
  if (modeNames.includes(hash)) showMode(hash);
  else if (!hash || hash === 'poses') showMode('pair');
}

modes.forEach(button => button.addEventListener('click', () => {
  showMode(button.dataset.mode);
  history.replaceState(null, '', '#' + mode);
}));
for (const [group, cards] of Object.entries(collections)) {
  cards.forEach((card, i) => card.addEventListener('click', () => openCard(group, i)));
}

dialog.querySelector('[data-prev]').addEventListener('click', () => step(-1));
dialog.querySelector('[data-next]').addEventListener('click', () => step(1));
dialog.querySelector('[data-close]').addEventListener('click', dismiss);
dialog.addEventListener('click', event => {
  if (event.target === dialog) dismiss();
});
dialog.addEventListener('cancel', event => {
  event.preventDefault();
  dismiss();
});
dialog.addEventListener('keydown', event => {
  if (event.altKey || event.metaKey || event.ctrlKey) return;
  if (event.key === 'ArrowLeft') step(-1);
  if (event.key === 'ArrowRight') step(1);
});
let touch;
stage.addEventListener('touchstart', event => {
  touch = event.touches.length === 1 ? event.touches[0] : null;
}, {passive: true});
stage.addEventListener('touchend', event => {
  if (!touch || event.touches.length) return;
  const dx = event.changedTouches[0].clientX - touch.clientX;
  const dy = event.changedTouches[0].clientY - touch.clientY;
  if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.4) step(dx > 0 ? -1 : 1);
  touch = null;
});
dialog.querySelector('.copy').addEventListener('click', async () => {
  const link = location.href;
  try {
    await navigator.clipboard.writeText(link);
    if (link !== location.href) return;
    resetCopy();
    copyLabel.textContent = 'コピーしました';
    copyTimer = setTimeout(resetCopy, 2000);
  } catch {
    window.prompt('このリンクをコピーしてください', link);
  }
});
window.addEventListener('hashchange', readUrl);
readUrl();
