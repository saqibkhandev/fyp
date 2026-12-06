(() => {
  const wishlistKey = 'nest-and-find-wishlist';
  const readWishlist = () => {
    try {
      const saved = JSON.parse(window.localStorage.getItem(wishlistKey) || '[]');
      return Array.isArray(saved) ? saved : [];
    } catch (_error) {
      return [];
    }
  };

  const syncWishlistButtons = () => {
    const savedIds = new Set(readWishlist().map((item) => String(item.id)));
    document.querySelectorAll('[data-sg-wishlist]').forEach((button) => {
      const isSaved = savedIds.has(String(button.dataset.productId));
      button.setAttribute('aria-pressed', String(isSaved));
      button.setAttribute(
        'aria-label',
        `${isSaved ? 'Remove' : 'Save'} ${button.dataset.productTitle || 'product'} ${isSaved ? 'from' : 'to'} wishlist`
      );
    });
  };

  const mountModelBadges = (root = document) => {
    root.querySelectorAll('.sg-collection-media-badges').forEach((badge) => {
      const gallery = badge.closest('.product-grid__item')?.querySelector('.card-gallery');
      if (gallery && badge.parentElement !== gallery) gallery.appendChild(badge);
    });
  };

  document.addEventListener('click', (event) => {
    const wishlistButton = event.target.closest('[data-sg-wishlist]');
    if (wishlistButton) {
      event.preventDefault();
      event.stopPropagation();
      const productId = String(wishlistButton.dataset.productId || '');
      if (!productId) return;

      const wishlist = readWishlist();
      const existingIndex = wishlist.findIndex((item) => String(item.id) === productId);
      if (existingIndex >= 0) {
        wishlist.splice(existingIndex, 1);
      } else {
        wishlist.push({
          id: productId,
          title: wishlistButton.dataset.productTitle || '',
          url: wishlistButton.dataset.productUrl || '',
        });
      }

      try {
        window.localStorage.setItem(wishlistKey, JSON.stringify(wishlist));
      } catch (_error) {
        // The button still updates for this page session when storage is unavailable.
      }
      syncWishlistButtons();
      return;
    }

    const viewButton = event.target.closest('[data-sg-collection-view]');
    if (!viewButton) return;
    const grid = document.querySelector('.sg-collection-hero')?.closest('main')?.querySelector('.product-grid');
    if (!grid) return;

    const listView = viewButton.dataset.sgCollectionView === 'list';
    grid.classList.toggle('sg-collection-list-view', listView);
    document.querySelectorAll('[data-sg-collection-view]').forEach((button) => {
      button.setAttribute('aria-pressed', String(button === viewButton));
    });
  });

  syncWishlistButtons();
  mountModelBadges();
  document.addEventListener('shopify:section:load', syncWishlistButtons);

  const resultsList = document.querySelector('results-list');
  if (resultsList) {
    const resultsObserver = new MutationObserver(() => {
      syncWishlistButtons();
      mountModelBadges(resultsList);
    });
    resultsObserver.observe(resultsList, { childList: true, subtree: true });
  }
})();
