// Shared attribution for OMFS funnel pages (English: Volume 2, Volume 3, and Thank You).
(() => {
  'use strict';

  const pixelId = '1781760952930957';
  const storageKey = 'odontolibrary.omfs.campaign.v1';
  const ttl = 6 * 60 * 60 * 1000;
  const initialSearch = window.location.search;

  function loadStoredParams() {
    try {
      const saved = JSON.parse(sessionStorage.getItem(storageKey) || 'null');
      if (saved && saved.expires > Date.now() && typeof saved.query === 'string') {
        return new URLSearchParams(saved.query);
      }
    } catch { /* Private browsing or storage unavailable. */ }
    return new URLSearchParams();
  }

  function currentParams() {
    const raw = window.location.search || initialSearch;
    const incoming = new URLSearchParams(raw);
    const saved = loadStoredParams();
    if (incoming.toString()) {
      for (const [key, value] of saved) {
        if (!incoming.has(key)) incoming.append(key, value);
      }
      try {
        sessionStorage.setItem(storageKey, JSON.stringify({ query: incoming.toString(), expires: Date.now() + ttl }));
      } catch {}
      return incoming;
    }
    return saved;
  }

  function mergeSearchParams(targetHref) {
    try {
      const url = new URL(targetHref, window.location.href);
      if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
      const incoming = currentParams();
      if (incoming.toString()) {
        const existingKeys = new Set(url.searchParams.keys());
        for (const [key, value] of incoming) {
          if (!existingKeys.has(key)) url.searchParams.append(key, value);
        }
      }
      return url;
    } catch {
      return null;
    }
  }

  function initPixel() {
    if (!window.fbq) {
      const fbq = function () {
        if (fbq.callMethod) fbq.callMethod.apply(fbq, arguments);
        else fbq.queue.push(arguments);
      };
      window.fbq = fbq;
      window._fbq = window._fbq || fbq;
      fbq.push = fbq;
      fbq.loaded = true;
      fbq.version = '2.0';
      fbq.queue = [];
      const script = document.createElement('script');
      script.async = true;
      script.src = 'https://connect.facebook.net/en_US/fbevents.js';
      document.head.appendChild(script);
    }
    window.fbq('init', pixelId);
    window.fbq('trackSingle', pixelId, 'PageView');
  }

  try { initPixel(); } catch { /* Checkout still works if the Pixel is blocked. */ }

  const isCheckout = url => url && (url.origin === 'https://pay.wiapy.com' || url.origin === 'https://pay.hotmart.com');

  function shouldSkipLink(link) {
    if (!link) return true;
    const rawHref = link.getAttribute('href') || '';
    if (!rawHref || rawHref.startsWith('#') || /^(mailto:|tel:|javascript:)/i.test(rawHref)) return true;
    if (link.id === 'zoom' || link.hasAttribute('data-page') || link.classList.contains('preview')) return true;
    return false;
  }

  function applySearchToLink(link) {
    if (shouldSkipLink(link)) return null;
    const url = mergeSearchParams(link.href);
    if (!url) return null;
    if (link.href !== url.href) link.href = url.href;
    return url;
  }

  function updateLinks() {
    currentParams();
    document.querySelectorAll('a[href]').forEach(applySearchToLink);
  }

  document.addEventListener('DOMContentLoaded', updateLinks, { once: true });
  window.addEventListener('pageshow', updateLinks);
  const utmify = document.querySelector('script[src*="cdn.utmify.com.br/scripts/utms/"]');
  utmify?.addEventListener('load', updateLinks, { once: true });

  let navigating = false;
  window.addEventListener('pageshow', () => { navigating = false; });

  document.addEventListener('click', event => {
    const link = event.target.closest?.('a[href]');
    if (!link || event.defaultPrevented || event.button !== 0) return;
    if (shouldSkipLink(link)) return;
    const url = applySearchToLink(link);
    if (!url) return;

    const normalClick = !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey && !link.target;
    const checkout = isCheckout(url) && !!link.dataset.checkoutValue;

    if (checkout) {
      try {
        window.fbq?.('trackSingle', pixelId, 'InitiateCheckout', {
          content_ids: [link.dataset.checkoutId],
          content_name: link.dataset.checkoutName,
          content_type: 'product',
          currency: 'USD',
          value: Number(link.dataset.checkoutValue),
          num_items: 1
        });
      } catch { /* Never block redirect due to tracking error. */ }
    }

    if (normalClick) {
      event.preventDefault();
      if (navigating) return;
      navigating = true;
      const delay = checkout ? 150 : 0;
      if (delay) {
        setTimeout(() => { window.location.href = url.href; }, delay);
      } else {
        window.location.href = url.href;
      }
      setTimeout(() => { navigating = false; }, 1500);
    }
  });
})();
