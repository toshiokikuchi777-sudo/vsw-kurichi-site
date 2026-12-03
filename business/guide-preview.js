const guideViewer = document.getElementById('guide-preview');

if (typeof guideViewer?.showModal === 'function') {
  const paper = guideViewer.querySelector('.guide-paper');
  const pages = [...paper.querySelectorAll('img')];
  const count = guideViewer.querySelector('.guide-count');
  const previous = guideViewer.querySelector('[data-guide-prev]');
  const next = guideViewer.querySelector('[data-guide-next]');
  const zoom = guideViewer.querySelector('[data-guide-zoom]');
  let pageIndex = 0;

  function displayPage(index) {
    pages[pageIndex].hidden = true;
    pageIndex = index;
    const page = pages[index];
    if (!page.hasAttribute('src')) page.src = page.dataset.src;
    page.hidden = false;
    previous.disabled = index === 0;
    next.disabled = index === pages.length - 1;
    count.textContent = (index + 1) + ' / ' + pages.length + ' ページ';
    paper.scrollTo(0, 0);
  }

  for (const link of document.querySelectorAll('[data-guide-open]')) {
    link.setAttribute('aria-haspopup', 'dialog');
    link.setAttribute('aria-controls', guideViewer.id);
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      paper.classList.remove('is-zoomed');
      zoom.setAttribute('aria-pressed', 'false');
      guideViewer.showModal();
      displayPage(0);
    });
  }

  previous.addEventListener('click', () => displayPage(pageIndex - 1));
  next.addEventListener('click', () => displayPage(pageIndex + 1));
  zoom.addEventListener('click', () => {
    const enlarged = paper.classList.toggle('is-zoomed');
    zoom.setAttribute('aria-pressed', String(enlarged));
  });
}
