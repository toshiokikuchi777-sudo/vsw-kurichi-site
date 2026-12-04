const menuToggle = document.querySelector('.menu-toggle');
const primaryNav = document.querySelector('.primary-nav');

const landFilm = document.querySelector('.end-film video');
if (landFilm && 'IntersectionObserver' in window) {
  let firstVisit = true;
  const filmObserver = new IntersectionObserver(([entry]) => {
    if (firstVisit && entry.intersectionRatio >= 0.25) {
      firstVisit = false;
      if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        landFilm.play().catch(() => { /* Native controls remain available. */ });
      }
    } else if (!entry.isIntersecting && !landFilm.paused && document.pictureInPictureElement !== landFilm) {
      landFilm.pause();
    }
  }, { threshold: [0, 0.25] });
  filmObserver.observe(landFilm);
}

function closeMenu() {
  menuToggle?.setAttribute('aria-expanded', 'false');
  menuToggle?.setAttribute('aria-label', 'メニューを開く');
  primaryNav?.classList.remove('is-open');
}

menuToggle?.addEventListener('click', () => {
  const nextOpen = menuToggle.getAttribute('aria-expanded') !== 'true';
  menuToggle.setAttribute('aria-expanded', String(nextOpen));
  menuToggle.setAttribute('aria-label', nextOpen ? 'メニューを閉じる' : 'メニューを開く');
  primaryNav.classList.toggle('is-open', nextOpen);
});

primaryNav?.querySelectorAll('a').forEach((link) => link.addEventListener('click', closeMenu));
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeMenu();
});
document.addEventListener('click', (event) => {
  if (primaryNav?.classList.contains('is-open') && !primaryNav.contains(event.target) && !menuToggle.contains(event.target)) closeMenu();
});

const flavors = {
  strawberry: { name: 'STRAWBERRY', jp: 'ドライいちご', description: 'ドライいちごの甘酸っぱさと、クリームチーズのまろやかさ。' },
  chocolate: { name: 'CHOCOLATE', jp: 'チョコ', description: 'なめらかなクリームチーズにチョコチップを混ぜました。' },
  rumraisin: { name: 'RUM RAISIN', jp: 'ラムレーズン', description: 'ラムの香るレーズンを、まろやかなクリームチーズに合わせました。' },
  marron: { name: 'MARRON', jp: 'マロン', description: 'マロンクリームとクリームチーズに、栗の粒とパイクラムを混ぜました。' },
  plain: { name: 'PLAIN', jp: 'プレーン', description: 'クリームチーズのコクを、まっすぐ楽しむ。王道のひとくち。' },
  cranberry: { name: 'CRANBERRY NUTS', jp: 'クランベリーナッツ', description: 'クリームチーズに、甘酸っぱいクランベリーと香ばしいくるみを合わせました。' },
  lemon: { name: 'LEMON', jp: 'レモン', description: 'レモンの爽やかな風味を、まろやかなクリームチーズに。' }
};

const flavorDialog = document.querySelector('.flavor-dialog');
let lastFlavorLink;
if (flavorDialog && typeof flavorDialog.showModal === 'function') {
  document.querySelectorAll('.flavor-card[data-flavor]').forEach((link) => {
    link.addEventListener('click', (event) => {
      const flavor = flavors[link.dataset.flavor];
      if (!flavor || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      lastFlavorLink = link;
      const image = document.querySelector('#flavor-dialog-image');
      image.src = link.href;
      image.alt = `${flavor.jp}のWoopee #kurichi`;
      document.querySelector('#flavor-dialog-title').textContent = flavor.name;
      document.querySelector('#flavor-dialog-jp').textContent = flavor.jp;
      document.querySelector('#flavor-dialog-description').textContent = flavor.description;
      flavorDialog.showModal();
    });
  });
  flavorDialog.querySelector('.flavor-dialog-close').addEventListener('click', () => flavorDialog.close());
  flavorDialog.addEventListener('click', (event) => {
    if (event.target !== flavorDialog) return;
    const rect = flavorDialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) flavorDialog.close();
  });
  flavorDialog.addEventListener('close', () => lastFlavorLink?.focus());
}

// Product details use the browser's modal focus and Escape handling.
document.querySelectorAll('.lineup-detail[data-lineup-dialog]').forEach((button) => {
  const dialog = document.getElementById(button.dataset.lineupDialog);
  if (!(dialog instanceof HTMLDialogElement)) return;
  button.addEventListener('click', () => {
    if (!dialog.open) dialog.showModal();
  });
  dialog.addEventListener('close', () => button.focus());
});

document.querySelectorAll('.lineup-dialog').forEach((dialog) => {
  dialog.querySelector('.p-modal-close')?.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
});
