(() => {
  'use strict';

  /**
   * CENTRAL OFFER CONFIGURATION (edit checkout links, base USD prices, and Pixel ID here)
   */
  const OFFER_CONFIG = {
    baseCurrency: 'USD',
    autoCurrencyByIp: false, // Prices stay fixed in USD; Hotmart handles local currency conversion & taxes at checkout
    metaPixelId: '1781760952930957',
    regularPriceUsd: 49.0,
    basic: {
      name: 'Essential Edition — Visual Atlas of OMFS Vol. 1',
      price: 14.9,
      checkoutUrl: 'https://pay.hotmart.com/Y108903735A?off=wa7e55c8&checkoutMode=10'
    },
    complete: {
      name: 'Complete Collection — Atlas Vol. 1 + 3 Companion Guides',
      price: 24.9,
      checkoutUrl: 'https://pay.hotmart.com/Y108903735A?off=nkblb0dj&checkoutMode=10'
    },
    upgrade: {
      name: 'Complete Collection — Special Upgrade Offer',
      price: 19.9,
      checkoutUrl: 'https://pay.hotmart.com/Y108903735A?off=5kqt5uqg&checkoutMode=10'
    }
  };

  // Target countries + fallback FX rates (overridden by live rates when available)
  const COUNTRY_TO_CURRENCY = {
    US: 'USD',
    CA: 'CAD',
    GB: 'GBP',
    UK: 'GBP',
    AU: 'AUD',
    NZ: 'NZD',
    IE: 'EUR',
    DE: 'EUR',
    FR: 'EUR',
    ES: 'EUR',
    IT: 'EUR',
    PT: 'EUR',
    NL: 'EUR',
    BR: 'BRL'
  };

  const CURRENCY_META = {
    USD: { symbol: '$', locale: 'en-US' },
    CAD: { symbol: 'CA$', locale: 'en-CA' },
    GBP: { symbol: '£', locale: 'en-GB' },
    AUD: { symbol: 'A$', locale: 'en-AU' },
    NZD: { symbol: 'NZ$', locale: 'en-NZ' },
    EUR: { symbol: '€', locale: 'en-IE' },
    BRL: { symbol: 'R$', locale: 'pt-BR' }
  };

  const FALLBACK_RATES = {
    USD: 1,
    CAD: 1.43,
    GBP: 0.77,
    AUD: 1.52,
    NZD: 1.84,
    EUR: 0.92,
    BRL: 5.70
  };

  const $ = id => document.getElementById(id);
  const sampleDataEl = $('sample-data');
  if (!sampleDataEl) return;

  const allSamples = JSON.parse(sampleDataEl.textContent);
  // First 16 samples belong to the main Atlas (8 two-page spreads)
  const atlasSpreads = allSamples.filter(s => s.group === 'atlas');
  const guideSamples = allSamples.filter(s => s.group === 'guides');
  const narrow = matchMedia('(max-width:640px)');
  const step = () => (narrow.matches ? 1 : 2);
  const imageCache = new Map();

  function loadedImage(path) {
    const url = new URL(path, document.baseURI);
    if (!imageCache.has(url.href)) {
      const promise = new Promise((resolve, reject) => {
        const im = new Image();
        im.onload = async () => {
          try {
            await im.decode();
            if (!im.naturalWidth) throw new Error('Empty image');
            resolve(url.href);
          } catch (err) {
            reject(err);
          }
        };
        im.onerror = () => reject(new Error('Image unavailable'));
        im.src = url.href;
      });
      imageCache.set(url.href, promise);
      promise.catch(() => imageCache.delete(url.href));
    }
    return imageCache.get(url.href);
  }

  async function pageImage(sample) {
    try {
      return await loadedImage(sample.src);
    } catch {
      return loadedImage(sample.thumb);
    }
  }

  /* ========================================================================
     INTERACTIVE TWO-PAGE SPREAD BOOK (ANATOMY & CONCEPT | CLINICAL PROCEDURE)
     ======================================================================== */
  let bookIndex = 0;
  let bookOpened = false;
  let bookBusy = false;
  let bookRequest = 0;

  function updateBookButtons() {
    const prevBtn = $('book-prev');
    const nextBtn = $('book-next');
    if (prevBtn) prevBtn.disabled = !bookOpened || bookBusy || bookIndex === 0;
    if (nextBtn) nextBtn.disabled = !bookOpened || bookBusy || bookIndex + step() >= atlasSpreads.length;
  }

  async function renderBook(nextIndex = bookIndex) {
    const request = ++bookRequest;
    nextIndex = Math.max(0, Math.min(atlasSpreads.length - step(), nextIndex));
    if (step() === 2 && nextIndex % 2 !== 0) nextIndex = Math.max(0, nextIndex - 1);
    bookBusy = true;
    updateBookButtons();

    const bookLabel = $('book-label');
    if (bookLabel) bookLabel.textContent = 'Loading real pages…';

    try {
      const chosen = atlasSpreads.slice(nextIndex, nextIndex + step());
      const urls = await Promise.all(chosen.map(pageImage));
      if (request !== bookRequest || !bookOpened) return;

      chosen.forEach((s, i) => {
        const btn = $(i === 0 ? 'book-left' : 'book-right');
        if (!btn) return;
        const im = btn.querySelector('img');
        if (im) {
          im.src = urls[i];
          im.alt = s.title;
        }
        btn.hidden = false;
        btn.setAttribute('aria-label', 'Zoom in: ' + s.title);
        btn.onclick = () => openSample(s.id);
      });

      const bookRight = $('book-right');
      if (bookRight) bookRight.hidden = step() === 1;

      const bookOpen = $('book-open');
      if (bookOpen) bookOpen.hidden = true;

      const bookSpread = $('book-spread');
      if (bookSpread) bookSpread.hidden = false;

      const bookClose = $('book-close');
      if (bookClose) bookClose.hidden = false;

      bookIndex = nextIndex;
      const bookCount = $('book-count');
      if (bookCount) {
        bookCount.textContent =
          (bookIndex + 1) + (step() === 2 ? '–' + (bookIndex + 2) : '') + ' / ' + atlasSpreads.length;
      }
      if (bookLabel) {
        bookLabel.textContent = atlasSpreads[bookIndex].book + ' · Page ' + atlasSpreads[bookIndex].page;
      }

      atlasSpreads.slice(bookIndex + step(), bookIndex + step() * 2).forEach(s => pageImage(s).catch(() => {}));
    } catch {
      if (bookLabel) bookLabel.textContent = 'Could not load pages. Please try again.';
    } finally {
      if (request === bookRequest) {
        bookBusy = false;
        updateBookButtons();
      }
    }
  }

  const bookOpenBtn = $('book-open');
  if (bookOpenBtn) {
    bookOpenBtn.onclick = async () => {
      bookOpened = true;
      await renderBook(0);
      const nextBtn = $('book-next');
      if (nextBtn && !nextBtn.disabled) nextBtn.focus({ preventScroll: true });
    };
  }

  const bookCloseBtn = $('book-close');
  if (bookCloseBtn) {
    bookCloseBtn.onclick = () => {
      bookRequest++;
      bookOpened = false;
      bookBusy = false;
      if ($('book-open')) $('book-open').hidden = false;
      if ($('book-spread')) $('book-spread').hidden = true;
      bookCloseBtn.hidden = true;
      if ($('book-count')) $('book-count').textContent = 'ATLAS VOL. 1';
      if ($('book-label')) $('book-label').textContent = 'TAP TO FLIP PAGES';
      updateBookButtons();
      if ($('book-open')) $('book-open').focus({ preventScroll: true });
    };
  }

  function turn(dir) {
    if (bookOpened && !bookBusy) renderBook(bookIndex + dir * step());
  }

  if ($('book-prev')) $('book-prev').onclick = () => turn(-1);
  if ($('book-next')) $('book-next').onclick = () => turn(1);

  const bookStage = $('book-stage');
  if (bookStage) {
    bookStage.addEventListener('keydown', e => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        turn(e.key === 'ArrowRight' ? 1 : -1);
      }
    });
    let startX = 0;
    bookStage.addEventListener('touchstart', e => { startX = e.changedTouches[0].screenX; }, { passive: true });
    bookStage.addEventListener('touchend', e => {
      const dx = e.changedTouches[0].screenX - startX;
      if (Math.abs(dx) > 60) turn(dx < 0 ? 1 : -1);
    }, { passive: true });
  }

  narrow.addEventListener('change', () => {
    if (bookOpened) renderBook(bookIndex);
  });

  /* ========================================================================
     HIGH-RES PDF SAMPLE ZOOM MODAL
     ======================================================================== */
  const modal = $('sample-dialog');
  let modalSamples = allSamples;
  let modalIndex = 0;
  let modalBusy = false;
  let modalRequest = 0;

  async function renderSample(index) {
    const request = ++modalRequest;
    modalBusy = true;
    const sPrev = $('sample-prev');
    const sNext = $('sample-next');
    if (sPrev) sPrev.disabled = true;
    if (sNext) sNext.disabled = true;

    try {
      const sample = modalSamples[index];
      const url = await pageImage(sample);
      if (request !== modalRequest) return;

      const sampleFull = $('sample-full');
      if (sampleFull) {
        sampleFull.src = url;
        await sampleFull.decode();
        if (request !== modalRequest) return;
        sampleFull.alt = sample.title;
        sampleFull.classList.remove('zoomed');
        sampleFull.title = 'Tap to zoom in';
      }

      if ($('sample-title')) $('sample-title').textContent = sample.title;
      if ($('sample-origin')) $('sample-origin').textContent = sample.book + ' · Page ' + sample.page;
      if ($('sample-scroll')) {
        $('sample-scroll').scrollTop = 0;
        $('sample-scroll').scrollLeft = 0;
      }

      modalIndex = index;
      if ($('sample-count')) $('sample-count').textContent = (index + 1) + ' / ' + modalSamples.length;

      if (modal && !modal.open) {
        modal.showModal();
        document.body.classList.add('modal-open');
      }

      if (modalSamples[index + 1]) pageImage(modalSamples[index + 1]).catch(() => {});
    } catch {
      if ($('sample-count')) $('sample-count').textContent = 'Error loading page.';
    } finally {
      if (request === modalRequest) {
        modalBusy = false;
        if (sPrev) sPrev.disabled = modalIndex === 0;
        if (sNext) sNext.disabled = modalIndex === modalSamples.length - 1;
      }
    }
  }

  function openSample(id) {
    const item = allSamples.find(s => s.id === id);
    if (!item) return;
    if (item.group === 'atlas') {
      modalSamples = atlasSpreads;
      renderSample(atlasSpreads.findIndex(s => s.id === id));
    } else if (item.group === 'guides') {
      modalSamples = guideSamples;
      renderSample(guideSamples.findIndex(s => s.id === id));
    } else {
      modalSamples = allSamples;
      renderSample(allSamples.findIndex(s => s.id === id));
    }
  }

  if ($('sample-close') && modal) $('sample-close').onclick = () => modal.close();
  if ($('sample-prev')) {
    $('sample-prev').onclick = () => {
      if (!modalBusy && modalIndex > 0) renderSample(modalIndex - 1);
    };
  }
  if ($('sample-next')) {
    $('sample-next').onclick = () => {
      if (!modalBusy && modalIndex < modalSamples.length - 1) renderSample(modalIndex + 1);
    };
  }
  if ($('sample-full')) {
    $('sample-full').onclick = () => {
      const zoomed = $('sample-full').classList.toggle('zoomed');
      $('sample-full').title = zoomed ? 'Tap to fit screen' : 'Tap to zoom in';
    };
  }

  document.querySelectorAll('[data-sample]').forEach(el => {
    el.addEventListener('click', () => openSample(el.dataset.sample));
  });

  if (modal) {
    modal.addEventListener('keydown', e => {
      if (e.key === 'ArrowLeft' && $('sample-prev')) $('sample-prev').click();
      if (e.key === 'ArrowRight' && $('sample-next')) $('sample-next').click();
    });
  }

  /* ========================================================================
     CAROUSEL PAUSE / RESUME
     ======================================================================== */
  document.querySelectorAll('[data-carousel-pause]').forEach(btn => {
    const gallery = btn.closest('.ctbmf_gallery');
    if (!gallery) return;
    const reduced = matchMedia('(prefers-reduced-motion:reduce)').matches;
    gallery.dataset.paused = String(reduced);

    function syncLabel() {
      const paused = gallery.dataset.paused === 'true';
      btn.setAttribute('aria-pressed', String(paused));
      btn.textContent = paused ? 'Resume carousel ▶' : 'Pause carousel Ⅱ';
    }
    syncLabel();
    btn.onclick = () => {
      gallery.dataset.paused = String(gallery.dataset.paused !== 'true');
      syncLabel();
      btn.blur();
    };
  });

  /* ========================================================================
     GEO-IP CURRENCY, CHECKOUT, PIXEL & UPGRADE MODAL
     ======================================================================== */
  const activePricing = {
    currency: OFFER_CONFIG.baseCurrency,
    rate: 1
  };

  function currencyMeta(code) {
    return CURRENCY_META[code] || { symbol: `${code} `, locale: 'en-US' };
  }

  function convertUsd(usdAmount, rate = activePricing.rate) {
    return Math.round(usdAmount * rate * 100) / 100;
  }

  function renderPricing(code = activePricing.currency, rate = activePricing.rate) {
    activePricing.currency = code;
    activePricing.rate = rate;
    const meta = currencyMeta(code);

    const priceBasicEl = $('price-basic');
    const priceCompleteEl = $('price-complete');
    const priceRegularEl = $('price-regular');
    const sectionCompletePriceEl = $('section-complete-price');
    const upgradePlanDiffEl = $('upgrade-plan-diff');
    const upgradeDiffEl = $('upgrade-diff');
    const upgradeTotalEl = $('upgrade-total');
    const upgradeAcceptBtn = $('upgrade-accept');
    const upgradeDeclineBtn = $('upgrade-decline');
    const paymentNoteBasicEl = $('payment-note-basic');
    const paymentNoteCompleteEl = $('payment-note-complete');
    const completeCta = $('cta-complete');
    const basicCta = $('cta-basic');

    const basicConverted = convertUsd(OFFER_CONFIG.basic.price, rate);
    const completeConverted = convertUsd(OFFER_CONFIG.complete.price, rate);
    const upgradeConverted = convertUsd(OFFER_CONFIG.upgrade.price, rate);
    const regularConverted = convertUsd(OFFER_CONFIG.regularPriceUsd, rate);
    const planDiff = Math.max(0, completeConverted - basicConverted);
    const popupDiff = Math.max(0, upgradeConverted - basicConverted);

    if (priceBasicEl) priceBasicEl.innerHTML = `<small>${meta.symbol}</small>${basicConverted.toFixed(2)}`;
    if (priceCompleteEl) priceCompleteEl.innerHTML = `<small>${meta.symbol}</small>${completeConverted.toFixed(2)}`;
    if (priceRegularEl) priceRegularEl.textContent = `${meta.symbol}${regularConverted.toFixed(2)}`;
    if (sectionCompletePriceEl) sectionCompletePriceEl.textContent = `${meta.symbol}${completeConverted.toFixed(2)}`;
    if (upgradePlanDiffEl) upgradePlanDiffEl.textContent = `${meta.symbol}${planDiff.toFixed(2)}`;
    if (upgradeDiffEl) upgradeDiffEl.textContent = `${meta.symbol}${popupDiff.toFixed(2)}`;
    if (upgradeTotalEl) upgradeTotalEl.textContent = `${meta.symbol}${upgradeConverted.toFixed(2)}`;

    if (completeCta) completeCta.href = buildCheckoutUrl(OFFER_CONFIG.complete.checkoutUrl);
    if (basicCta) basicCta.href = buildCheckoutUrl(OFFER_CONFIG.basic.checkoutUrl);
    if (upgradeAcceptBtn) {
      upgradeAcceptBtn.href = buildCheckoutUrl(OFFER_CONFIG.upgrade.checkoutUrl);
      upgradeAcceptBtn.textContent = `Yes, I want the Complete Collection for ${meta.symbol}${upgradeConverted.toFixed(2)} →`;
    }
    if (upgradeDeclineBtn) {
      upgradeDeclineBtn.href = buildCheckoutUrl(OFFER_CONFIG.basic.checkoutUrl);
      upgradeDeclineBtn.textContent = `No thanks, I’ll take only the Atlas for ${meta.symbol}${basicConverted.toFixed(2)}`;
    }

    const isBaseUsd = code === OFFER_CONFIG.baseCurrency;
    if (paymentNoteBasicEl) {
      paymentNoteBasicEl.innerHTML = isBaseUsd
        ? 'Lifetime access · <strong>Prices in USD (converted to local currency at checkout)</strong> · 7-day guarantee'
        : `Lifetime access · Estimated in ${code} (auto-converted at checkout) · 7-day guarantee`;
    }
    if (paymentNoteCompleteEl) {
      paymentNoteCompleteEl.innerHTML = isBaseUsd
        ? 'Instant download · <strong>Prices in USD (converted to local currency at checkout)</strong> · 7-day guarantee'
        : `Instant download · Estimated in ${code} (auto-converted at checkout) · 7-day guarantee`;
    }
  }

  async function fetchJsonWithTimeout(url, ms = 2500) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), ms);
    try {
      const res = await fetch(url, { signal: ctrl.signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } finally {
      clearTimeout(timer);
    }
  }

  async function detectCountryAndCurrency() {
    const params = new URLSearchParams(window.location.search);
    const paramCurrency = (params.get('currency') || '').toUpperCase();
    const paramCountry = (params.get('country') || '').toUpperCase();
    if (paramCurrency && CURRENCY_META[paramCurrency]) {
      return { currency: paramCurrency, manual: true };
    }
    if (paramCountry && COUNTRY_TO_CURRENCY[paramCountry]) {
      return { currency: COUNTRY_TO_CURRENCY[paramCountry], manual: true };
    }

    const endpoints = [
      async () => {
        const d = await fetchJsonWithTimeout('https://ipwho.is/', 2500);
        if (d && d.success !== false && d.country_code) {
          return COUNTRY_TO_CURRENCY[d.country_code.toUpperCase()] || (d.currency && d.currency.code) || 'USD';
        }
        throw new Error('ipwho.is invalid');
      },
      async () => {
        const d = await fetchJsonWithTimeout('https://ipapi.co/json/', 2500);
        if (d && d.country_code) {
          return COUNTRY_TO_CURRENCY[d.country_code.toUpperCase()] || d.currency || 'USD';
        }
        throw new Error('ipapi.co invalid');
      }
    ];

    for (const fn of endpoints) {
      try {
        const code = (await fn()).toUpperCase();
        if (CURRENCY_META[code] || FALLBACK_RATES[code]) {
          return { currency: code, manual: false };
        }
      } catch {}
    }
    return { currency: OFFER_CONFIG.baseCurrency, manual: false };
  }

  async function fetchUsdRate(targetCurrency) {
    if (targetCurrency === 'USD') return 1;
    const rateEndpoints = [
      async () => {
        const d = await fetchJsonWithTimeout('https://open.er-api.com/v6/latest/USD', 2500);
        if (d && d.rates && typeof d.rates[targetCurrency] === 'number') return d.rates[targetCurrency];
        throw new Error('open.er-api missing rate');
      },
      async () => {
        const d = await fetchJsonWithTimeout(`https://api.frankfurter.app/latest?from=USD&to=${encodeURIComponent(targetCurrency)}`, 2500);
        if (d && d.rates && typeof d.rates[targetCurrency] === 'number') return d.rates[targetCurrency];
        throw new Error('frankfurter missing rate');
      }
    ];

    for (const fn of rateEndpoints) {
      try {
        const rate = await fn();
        if (rate > 0) return rate;
      } catch {}
    }
    return FALLBACK_RATES[targetCurrency] || 1;
  }

  async function initAutoCurrency() {
    renderPricing(OFFER_CONFIG.baseCurrency, 1);
    if (!OFFER_CONFIG.autoCurrencyByIp) return;

    const CACHE_KEY = 'omfs_geo_fx_v1';
    const hasParamOverride = new URLSearchParams(window.location.search).has('country') ||
      new URLSearchParams(window.location.search).has('currency');

    if (!hasParamOverride) {
      try {
        const cached = JSON.parse(sessionStorage.getItem(CACHE_KEY) || 'null');
        if (cached && Date.now() - cached.ts < 30 * 60 * 1000 && cached.currency && cached.rate > 0) {
          renderPricing(cached.currency, cached.rate);
          return;
        }
      } catch {}
    }

    const { currency, manual } = await detectCountryAndCurrency();
    if (!CURRENCY_META[currency] && !FALLBACK_RATES[currency]) return;

    const rate = await fetchUsdRate(currency);
    renderPricing(currency, rate);

    if (!manual) {
      try {
        sessionStorage.setItem(CACHE_KEY, JSON.stringify({ currency, rate, ts: Date.now() }));
      } catch {}
    }
  }

  const initialSearch = window.location.search;

  function buildCheckoutUrl(baseUrl) {
    const rawSearch = window.location.search || initialSearch;
    if (!rawSearch || rawSearch === '?') return baseUrl;
    try {
      const dest = new URL(baseUrl, window.location.href);
      const incoming = new URLSearchParams(rawSearch);
      incoming.forEach((value, key) => {
        if (!dest.searchParams.has(key)) {
          dest.searchParams.set(key, value);
        }
      });
      return dest.toString();
    } catch {
      const separator = baseUrl.includes('?') ? '&' : '?';
      return baseUrl + separator + rawSearch.slice(1);
    }
  }

  let isRedirecting = false;
  let redirectResetTimer = null;

  window.addEventListener('pageshow', () => {
    isRedirecting = false;
    if (redirectResetTimer) {
      clearTimeout(redirectResetTimer);
      redirectResetTimer = null;
    }
  });

  function redirectToCheckout(url, planKey) {
    if (!url || isRedirecting) return;
    isRedirecting = true;
    redirectResetTimer = setTimeout(() => {
      isRedirecting = false;
      redirectResetTimer = null;
    }, 1500);
    const finalUrl = buildCheckoutUrl(url);
    const pixelFired = trackPixel('InitiateCheckout', planKey);
    if (pixelFired) {
      setTimeout(() => { window.location.href = finalUrl; }, 250);
    } else {
      window.location.href = finalUrl;
    }
  }

  function trackPixel(eventName, planKey) {
    if (!OFFER_CONFIG.metaPixelId || typeof window.fbq !== 'function') return false;
    try {
      const plan = OFFER_CONFIG[planKey];
      window.fbq('track', eventName, plan ? {
        currency: activePricing.currency,
        value: convertUsd(plan.price),
        content_name: plan.name,
        content_ids: [`omfs-atlas-${planKey}`],
        content_type: 'product',
        num_items: 1
      } : undefined);
      return true;
    } catch {
      return false;
    }
  }

  initAutoCurrency();

  const upgradeDialog = $('upgrade-dialog');
  const closeUpgrade = $('close-upgrade');
  const basicCta = $('cta-basic');
  const completeCta = $('cta-complete');
  const upgradeAcceptBtn = $('upgrade-accept');
  const upgradeDeclineBtn = $('upgrade-decline');

  if (basicCta && upgradeDialog) {
    basicCta.addEventListener('click', e => {
      if (!e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) {
        e.preventDefault();
        if (!upgradeDialog.open) upgradeDialog.showModal();
        document.body.classList.add('modal-open');
      }
    });
  }
  if (closeUpgrade && upgradeDialog) {
    closeUpgrade.onclick = () => upgradeDialog.close();
  }
  if (completeCta) {
    completeCta.addEventListener('click', e => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) {
        trackPixel('InitiateCheckout', 'complete');
        return;
      }
      e.preventDefault();
      redirectToCheckout(OFFER_CONFIG.complete.checkoutUrl, 'complete');
    });
  }
  if (upgradeAcceptBtn) {
    upgradeAcceptBtn.addEventListener('click', e => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) {
        trackPixel('InitiateCheckout', 'upgrade');
        upgradeDialog?.close();
        return;
      }
      e.preventDefault();
      upgradeDialog?.close();
      redirectToCheckout(OFFER_CONFIG.upgrade.checkoutUrl, 'upgrade');
    });
  }
  if (upgradeDeclineBtn) {
    upgradeDeclineBtn.addEventListener('click', e => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) {
        trackPixel('InitiateCheckout', 'basic');
        upgradeDialog?.close();
        return;
      }
      e.preventDefault();
      upgradeDialog?.close();
      redirectToCheckout(OFFER_CONFIG.basic.checkoutUrl, 'basic');
    });
  }

  [modal, upgradeDialog].forEach(d => {
    if (!d) return;
    d.addEventListener('click', e => {
      if (e.target === d) d.close();
    });
    d.addEventListener('close', () => document.body.classList.remove('modal-open'));
  });
})();
