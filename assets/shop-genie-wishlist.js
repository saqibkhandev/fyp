(() => {
  /** @typedef {{id: string, title: string, url: string, image?: string, price?: string}} WishlistItem */
  const storageKey = 'nest-and-find-wishlist';
  const dialog = document.querySelector('[data-sg-wishlist-dialog]');
  /** @type {WishlistItem[] | null} */
  let memoryWishlist = null;

  /** @param {unknown} item @returns {item is WishlistItem} */
  const isWishlistItem = (item) => Boolean(item && typeof item === 'object' && 'id' in item && typeof item.id === 'string');

  /** @returns {WishlistItem[]} */
  const readWishlist = () => {
    try {
      /** @type {unknown} */
      const value = JSON.parse(window.localStorage.getItem(storageKey) || '[]');
      if (!Array.isArray(value)) return [];
      memoryWishlist = value.filter(isWishlistItem);
      return memoryWishlist;
    } catch {
      return memoryWishlist || [];
    }
  };

  /** @param {WishlistItem[]} items */
  const writeWishlist = (items) => {
    memoryWishlist = items;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(items));
    } catch {
      // Keep changes for this page session when browser storage is unavailable.
    }
  };

  /** @param {string | undefined} value @returns {string} */
  const safeProductUrl = (value) => {
    if (!value) return '';
    try {
      const url = new URL(value, window.location.origin);
      return url.origin === window.location.origin ? `${url.pathname}${url.search}${url.hash}` : '';
    } catch {
      return '';
    }
  };

  /** @param {WishlistItem[]} items */
  const syncButtonsAndHeader = (items) => {
    const savedIds = new Set(items.map((item) => String(item.id)));
    document.querySelectorAll('[data-sg-wishlist][data-product-id]').forEach((element) => {
      if (!(element instanceof HTMLButtonElement)) return;
      const button = element;
      const isSaved = savedIds.has(String(button.dataset.productId));
      const title = button.dataset.productTitle || 'product';
      button.setAttribute('aria-pressed', String(isSaved));
      button.setAttribute('aria-label', `${isSaved ? 'Remove' : 'Save'} ${title} ${isSaved ? 'from' : 'to'} wishlist`);
    });

    document.querySelectorAll('[data-sg-wishlist-count]').forEach((element) => {
      if (!(element instanceof HTMLElement)) return;
      const badge = element;
      if (badge.textContent !== String(items.length)) badge.textContent = String(items.length);
      badge.hidden = items.length === 0;
    });
    document.querySelectorAll('[data-sg-wishlist-link]').forEach((element) => {
      if (element instanceof HTMLElement) {
        element.setAttribute('aria-label', `Wishlist, ${items.length} ${items.length === 1 ? 'product' : 'products'} saved`);
      }
    });
  };

  /** @param {WishlistItem[]} items */
  const renderWishlist = (items) => {
    document.querySelectorAll('[data-sg-wishlist-page]').forEach((page) => {
      const grid = page.querySelector('[data-sg-wishlist-list]');
      const empty = page.querySelector('[data-sg-wishlist-empty]');
      const summary = page.querySelector('[data-sg-wishlist-summary]');
      const clear = page.querySelector('[data-sg-wishlist-clear]');
      const share = page.querySelector('[data-sg-wishlist-share]');
      if (!(grid instanceof HTMLElement) || !(empty instanceof HTMLElement) || !(summary instanceof HTMLElement) || !(clear instanceof HTMLButtonElement) || !(share instanceof HTMLButtonElement)) return;

      grid.replaceChildren();
      empty.hidden = items.length > 0;
      grid.hidden = items.length === 0;
      clear.hidden = items.length === 0;
      share.hidden = items.length === 0;
      summary.textContent = items.length === 0
        ? 'Your saved products will appear here.'
        : `${items.length} ${items.length === 1 ? 'product' : 'products'} saved for later`;

      items.forEach((item) => {
      const card = document.createElement('article');
      card.className = 'sg-wishlist-card';
      const productUrl = safeProductUrl(item.url);

      const imageLink = document.createElement('a');
      imageLink.className = 'sg-wishlist-card__image-link';
      imageLink.href = productUrl || '/collections/all';
      imageLink.setAttribute('aria-label', `View ${item.title}`);
      if (item.image) {
        const image = document.createElement('img');
        image.src = item.image;
        image.alt = '';
        image.loading = 'lazy';
        imageLink.append(image);
      } else {
        const placeholder = document.createElement('span');
        placeholder.className = 'sg-wishlist-card__placeholder';
        placeholder.textContent = 'Shop Genie';
        imageLink.append(placeholder);
      }

      const remove = document.createElement('button');
      remove.className = 'sg-wishlist-button sg-wishlist-button--saved';
      remove.type = 'button';
      remove.dataset.sgWishlist = '';
      remove.dataset.productId = item.id;
      remove.dataset.productTitle = item.title;
      remove.setAttribute('aria-pressed', 'true');
      remove.setAttribute('aria-label', `Remove ${item.title} from wishlist`);
      const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      icon.setAttribute('aria-hidden', 'true');
      icon.setAttribute('viewBox', '0 0 24 24');
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', 'M20.8 8.8c0 5.1-8.8 10.2-8.8 10.2S3.2 13.9 3.2 8.8a4.3 4.3 0 0 1 7.4-2.9L12 7.4l1.4-1.5a4.3 4.3 0 0 1 7.4 2.9Z');
      icon.append(path);
      remove.append(icon);

      const details = document.createElement('div');
      details.className = 'sg-wishlist-card__details';
      const title = document.createElement('h2');
      const titleLink = document.createElement('a');
      titleLink.href = productUrl || '/collections/all';
      titleLink.textContent = item.title || 'Saved product';
      title.append(titleLink);
      details.append(title);
      if (item.price) {
        const price = document.createElement('p');
        price.className = 'sg-wishlist-card__price';
        price.textContent = item.price;
        details.append(price);
      }
      card.append(imageLink, remove, details);
        grid.append(card);
      });
    });
  };

  document.addEventListener('click', async (event) => {
    if (!(event.target instanceof Element)) return;
    const openButton = event.target.closest('[data-sg-wishlist-open]');
    if (openButton instanceof HTMLButtonElement && dialog instanceof HTMLDialogElement) {
      dialog.showModal();
      syncAndRender();
      const closeButton = dialog.querySelector('[data-sg-wishlist-close]');
      if (closeButton instanceof HTMLElement) closeButton.focus();
      return;
    }
    const closeButton = event.target.closest('[data-sg-wishlist-close]');
    if (closeButton && dialog instanceof HTMLDialogElement) {
      dialog.close();
      return;
    }
    if (event.target.closest('[data-sg-wishlist-close-link]') && dialog instanceof HTMLDialogElement) {
      dialog.close();
      return;
    }
    const button = event.target.closest('[data-sg-wishlist][data-product-id]');
    if (button instanceof HTMLButtonElement) {
      event.preventDefault();
      event.stopPropagation();
      const id = String(button.dataset.productId || '');
      if (!id) return;
      const items = readWishlist();
      const savedIndex = items.findIndex((item) => item.id === id);
      if (savedIndex >= 0) items.splice(savedIndex, 1);
      else {
        items.push({
          id,
          title: button.dataset.productTitle || 'Saved product',
          url: button.dataset.productUrl || '',
          image: button.dataset.productImage || '',
          price: button.dataset.productPrice || '',
        });
      }
      writeWishlist(items);
      syncAndRender();
      return;
    }

    if (event.target.closest('[data-sg-wishlist-clear]')) {
      writeWishlist([]);
      syncAndRender();
      return;
    }

    if (event.target.closest('[data-sg-wishlist-share]')) {
      const items = readWishlist();
      if (items.length === 0) return;
      const productList = items.map((item) => {
        const productPath = safeProductUrl(item.url);
        const productUrl = productPath ? new URL(productPath, window.location.origin).href : window.location.origin;
        return `${item.title}: ${productUrl}`;
      }).join('\n');
      const message = `My Shop Genie wishlist\n${productList}`;
      const feedback = event.target.closest('[data-sg-wishlist-page]')?.querySelector('[data-sg-wishlist-feedback]');
      try {
        if (navigator.share) {
          await navigator.share({ title: 'My wishlist', text: message });
        } else if (navigator.clipboard) {
          await navigator.clipboard.writeText(message);
          if (feedback instanceof HTMLElement) feedback.textContent = 'Wishlist details copied. You can paste them into a message.';
        } else if (feedback instanceof HTMLElement) {
          feedback.textContent = 'Sharing is not available in this browser.';
        }
      } catch (error) {
        if (error instanceof Error && error.name !== 'AbortError' && feedback instanceof HTMLElement) {
          feedback.textContent = 'Could not share the wishlist. Please try again.';
        }
      }
    }
  });

  dialog?.addEventListener('click', (event) => {
    if (event.target === dialog && dialog instanceof HTMLDialogElement) dialog.close();
  });

  window.addEventListener('storage', (event) => {
    if (event.key === storageKey) syncAndRender();
  });
  document.addEventListener('shopify:section:load', syncAndRender);

  /** Sync dynamically inserted collection and search cards without repainting the wishlist grid. */
  const dynamicProductList = document.querySelector('results-list');
  if (dynamicProductList) {
    const observer = new MutationObserver(() => syncButtonsAndHeader(readWishlist()));
    observer.observe(dynamicProductList, { childList: true, subtree: true });
  }

  function syncAndRender() {
    const items = readWishlist();
    syncButtonsAndHeader(items);
    renderWishlist(items);
  }

  syncAndRender();
})();
