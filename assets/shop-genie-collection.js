(() => {
  /** @param {Document | Element} [root=document] */
  const mountModelBadges = (root = document) => {
    root.querySelectorAll('.sg-collection-media-badges').forEach((badge) => {
      const gallery = badge.closest('.product-grid__item')?.querySelector('.card-gallery');
      if (gallery && badge.parentElement !== gallery) gallery.appendChild(badge);
    });
  };

  document.addEventListener('click', (event) => {
    const viewButton = event.target instanceof Element ? event.target.closest('[data-sg-collection-view]') : null;
    if (!(viewButton instanceof HTMLElement)) return;
    const grid = document.querySelector('.sg-collection-hero')?.closest('main')?.querySelector('.product-grid');
    if (!grid) return;

    const listView = viewButton.dataset.sgCollectionView === 'list';
    grid.classList.toggle('sg-collection-list-view', listView);
    document.querySelectorAll('[data-sg-collection-view]').forEach((button) => {
      button.setAttribute('aria-pressed', String(button === viewButton));
    });
  });

  mountModelBadges();
  document.addEventListener('shopify:section:load', () => mountModelBadges());

  const resultsList = document.querySelector('results-list');
  if (resultsList) {
    const resultsObserver = new MutationObserver(() => {
      mountModelBadges(resultsList);
    });
    resultsObserver.observe(resultsList, { childList: true, subtree: true });
  }
})();
