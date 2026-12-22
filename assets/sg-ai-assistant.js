(() => {
  /** @typedef {{source?: string, title?: string, price?: number, total_price?: number, shipping_note?: string, variant_id?: string | number, url?: string, is_best_match?: boolean}} ComparisonOffer */
  /** @typedef {{reply?: string, comparison?: ComparisonOffer[], detail?: string, error?: string}} ChatResponse */

  /** @param {HTMLElement} root */
  const initialize = (root) => {
    if (root.dataset.chatBound) return;
    root.dataset.chatBound = 'true';

    const endpoint = root.dataset.chatEndpoint || '/apps/shop-genie/chat';
    const shopDomain = root.dataset.shopDomain;
    const form = root.querySelector('form[data-assistant-composer]');
    const input = root.querySelector('textarea[data-assistant-input]');
    const messages = root.querySelector('div[data-chat-messages]');
    const results = root.querySelector('div[data-chat-results]');
    const recommendations = root.querySelector('aside[data-assistant-results]');
    const workspace = root.querySelector('div.sg-assistant__workspace');
    const scrollArea = root.querySelector('div[data-chat-scroll]');
    const welcome = root.querySelector('div.sg-assistant__welcome');
    const submit = form?.querySelector('button[type="submit"]');

    if (!(form instanceof HTMLFormElement) || !(input instanceof HTMLTextAreaElement) || !(messages instanceof HTMLElement) || !(results instanceof HTMLElement) || !(recommendations instanceof HTMLElement) || !(workspace instanceof HTMLElement) || !(scrollArea instanceof HTMLElement) || !(welcome instanceof HTMLElement) || !(submit instanceof HTMLButtonElement)) return;
    const idleSubmitLabel = submit.textContent.trim();

    let conversationId = localStorage.getItem('sg_conversation_id');
    if (!conversationId) {
      conversationId = `sg_${Math.random().toString(36).slice(2, 11)}`;
      localStorage.setItem('sg_conversation_id', conversationId);
    }

    /**
     * @param {string} text
     * @param {'user' | 'assistant'} role
     * @param {{loading?: boolean}} [options]
     */
    const appendMessage = (text, role, options = {}) => {
      welcome.hidden = true;
      const message = document.createElement('article');
      message.className = `sg-assistant__message sg-assistant__message--${role}`;
      message.setAttribute('data-chat-message', '');
      if (options.loading) message.setAttribute('aria-busy', 'true');

      const label = document.createElement('span');
      label.className = 'sg-assistant__message-label';
      label.textContent = role === 'user' ? 'You' : 'Shop Genie';
      const body = document.createElement('p');
      body.className = 'sg-assistant__message-text';
      body.textContent = text;
      message.append(label, body);
      messages.append(message);
      scrollArea.scrollTop = scrollArea.scrollHeight;
      return { message, body };
    };

    /** @param {number | string | undefined} value */
    const formatPrice = (value) => {
      const amount = Number(value);
      return Number.isFinite(amount) ? `$${amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : 'Price unavailable';
    };

    /** @param {unknown} value */
    const safeOfferUrl = (value) => {
      if (typeof value !== 'string' || !value.trim()) return '';
      try {
        const url = new URL(value, window.location.origin);
        return ['https:', 'http:'].includes(url.protocol) ? url.href : '';
      } catch {
        return '';
      }
    };

    /** @param {ComparisonOffer[] | undefined} offers */
    const renderOffers = (offers) => {
      results.replaceChildren();
      if (!Array.isArray(offers) || offers.length === 0) {
        recommendations.hidden = true;
        workspace.classList.remove('has-recommendations');
        return;
      }

      recommendations.hidden = false;
      workspace.classList.add('has-recommendations');

      offers.forEach((offer) => {
        const card = document.createElement('article');
        card.className = `sg-assistant-card${offer.is_best_match ? ' is-best' : ''}`;
        if (offer.is_best_match) {
          const badge = document.createElement('span');
          badge.className = 'sg-assistant-card__badge';
          badge.textContent = 'Best match';
          card.append(badge);
        }

        const source = document.createElement('p');
        source.className = 'sg-assistant-card__source';
        source.textContent = offer.source || 'Retailer';
        const title = document.createElement('h3');
        title.className = 'sg-assistant-card__title';
        title.textContent = offer.title || 'Product offer';
        const price = document.createElement('p');
        price.className = 'sg-assistant-card__price';
        price.textContent = formatPrice(offer.total_price ?? offer.price);
        const shipping = document.createElement('p');
        shipping.className = 'sg-assistant-card__delivery';
        shipping.textContent = offer.shipping_note || 'Shipping details at retailer';
        card.append(source, title, price, shipping);

        const variantId = offer.variant_id;
        if (offer.source === 'Our Store' && variantId) {
          const addButton = document.createElement('button');
          addButton.className = 'sg-assistant-card__button sg-assistant-card__button--primary';
          addButton.type = 'button';
          addButton.textContent = 'Add to cart';
          addButton.addEventListener('click', () => addToCart(variantId, addButton));
          card.append(addButton);
        } else {
          const url = safeOfferUrl(offer.url);
          if (url) {
            const link = document.createElement('a');
            link.className = 'sg-assistant-card__button';
            link.href = url;
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
            link.textContent = 'View offer';
            card.append(link);
          }
        }
        results.append(card);
      });
    };

    /** @param {string | number} variantId @param {HTMLButtonElement} button */
    const addToCart = async (variantId, button) => {
      button.disabled = true;
      button.textContent = 'Adding...';
      try {
        const response = await fetch('/cart/add.js', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ items: [{ id: Number(variantId), quantity: 1 }] }),
        });
        if (!response.ok) throw new Error('Cart request failed');
        button.textContent = 'Added to cart';
      } catch {
        button.disabled = false;
        button.textContent = 'Try again';
      }
    };

    /** @param {string} text */
    const ask = async (text) => {
      const prompt = text.trim();
      if (!prompt || form.dataset.pending === 'true') return;
      form.dataset.pending = 'true';
      input.value = '';
      input.disabled = true;
      submit.disabled = true;
      appendMessage(prompt, 'user');
      const pending = appendMessage('Searching the store and comparing available offers...', 'assistant', { loading: true });
      submit.textContent = 'Searching';

      try {
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({
            conversation_id: conversationId,
            shop_domain: shopDomain,
            message: prompt,
            context_product: '',
          }),
        });
        const responseText = await response.text();
        /** @type {ChatResponse} */
        let data;
        try {
          data = JSON.parse(responseText);
        } catch {
          throw new Error(response.ok
            ? 'The assistant returned an unreadable response. Please try again.'
            : `Assistant request failed (${response.status}). Please try again.`);
        }
        if (!data || typeof data !== 'object') throw new Error('The assistant returned an invalid response. Please try again.');
        if (!response.ok) throw new Error(data.detail || data.error || `Assistant request failed (${response.status})`);
        pending.message.removeAttribute('aria-busy');
        pending.body.textContent = data.reply || 'I found these options for you.';
        renderOffers(data.comparison);
        scrollArea.scrollTop = scrollArea.scrollHeight;
      } catch (error) {
        pending.message.removeAttribute('aria-busy');
        pending.message.classList.add('is-error');
        pending.body.textContent = error instanceof Error ? error.message : 'I could not reach the assistant. Please try again.';
      } finally {
        form.dataset.pending = 'false';
        input.disabled = false;
        submit.disabled = false;
        submit.textContent = idleSubmitLabel;
        input.focus();
      }
    };

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      ask(input.value);
    });

    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' && !event.shiftKey) {
        event.preventDefault();
        form.requestSubmit();
      }
    });

    root.querySelectorAll('button[data-assistant-prompt]').forEach((element) => {
      if (!(element instanceof HTMLButtonElement)) return;
      const button = element;
      button.addEventListener('click', () => ask(button.dataset.assistantPrompt || ''));
    });
  };

  const initializeAll = () => document.querySelectorAll('[data-assistant-page]').forEach((element) => {
    if (element instanceof HTMLElement) initialize(element);
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initializeAll, { once: true });
  else initializeAll();
  document.addEventListener('shopify:section:load', (event) => {
    if (event.target instanceof Element) {
      event.target.querySelectorAll('[data-assistant-page]').forEach((element) => {
        if (element instanceof HTMLElement) initialize(element);
      });
    }
  });
})();
