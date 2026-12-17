(() => {
  'use strict';

  const accessUrl = ''; // Optional. Without a URL, shows email access instructions.

  if (accessUrl) {
    document.querySelectorAll('[data-access]').forEach(link => { link.href = accessUrl; });
  }

  // Ensures the real page directory even on URLs without a trailing slash (e.g. /volume-2).
  function currentDirUrl() {
    const url = new URL(location.href);
    url.search = '';
    url.hash = '';
    if (/\.html?$/i.test(url.pathname)) {
      url.pathname = url.pathname.replace(/[^/]+$/, '');
    } else if (!url.pathname.endsWith('/')) {
      url.pathname += '/';
    }
    return url.href;
  }

  const nextOffer = document.getElementById('continue');
  if (nextOffer) {
    const target = location.protocol === 'file:' ? 'continue/index.html' : 'continue/';
    const nextUrl = new URL(target, currentDirUrl());
    nextUrl.search = window.location.search;
    nextOffer.href = nextUrl.href;
  }

  const zoom = document.getElementById('zoom');
  const cover = document.getElementById('cover');
  if (typeof cover.showModal !== 'function') return;

  document.querySelectorAll('#zoom, [data-page]').forEach(link => {
    link.addEventListener('click', event => {
      event.preventDefault();
      const image = cover.querySelector('img');
      image.src = link.href;
      image.alt = link.querySelector('img').alt;
      cover.setAttribute('aria-label', image.alt);
      cover.showModal();
    });
  });
  cover.addEventListener('click', () => cover.close());

  const reader = document.getElementById('reader');
  if (!reader) return;

  const pages = [
    { number: 2, label: 'Contents', cover: 'Visual Atlas of OMFS, Volume 2', title: 'Table of contents — 10 modules' },
    { number: 29, label: 'Module 02', cover: 'Surgical approaches to the facial skeleton', title: 'Surgical anatomy of the extracranial facial nerve' },
    { number: 87, label: 'Module 04', cover: 'Zygomaticomaxillary complex and zygomatic arch', title: 'Anatomy of the zygomatic tetrapod' },
    { number: 158, label: 'Module 07', cover: 'Major surgical pathology', title: 'Odontogenic tumors and imaging staging' }
  ];
  const frame = reader.querySelector('.theater');
  const sample = document.getElementById('sample');
  const moduleCover = document.getElementById('module-cover');
  const zoomButtons = reader.querySelectorAll('.reader-page button');
  const previous = document.getElementById('previous');
  const next = document.getElementById('next');
  const motion = typeof AtlasMotion === 'function' ? new AtlasMotion(reader, zoom) : null;
  // In all four selected spreads, the module cover sits on the page preceding the sample.
  const spreads = pages.map(({ number }) => ({
    left: `../assets/samples/vol2-${number - 1}.webp`,
    right: `../assets/samples/vol2-${number}.webp`
  }));
  let index = 0;

  const bookmarks = reader.querySelector('.bookmarks');
  pages.forEach(({ number, label, title }, position) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label', `${label}, page ${number}, ${title}`);
    button.innerHTML = `<span>${label}</span><b>${String(number).padStart(2, '0')}</b>`;
    button.addEventListener('click', () => showPage(position));
    bookmarks.appendChild(button);
  });

  function setZoom(selected = null) {
    const { number, cover, title, label } = pages[index];
    const left = selected?.id === 'enlarge-cover';
    reader.classList.toggle('zoomed', !!selected);
    reader.classList.toggle('zoom-left', left);
    zoomButtons.forEach(button => {
      const active = button === selected;
      button.setAttribute('aria-pressed', String(active));
      button.setAttribute('aria-label', active ? 'Return to two-page spread' : 'Zoom in on ' + button.firstElementChild.alt);
      button.parentElement.scrollTo(0, 0);
    });
    const position = selected ? `Page ${left ? number - 1 : number}` : `Pages ${number - 1}–${number}`;
    document.getElementById('sample-page').textContent = `Volume 2 · ${label} · ${position} of 253`;
    document.getElementById('sample-title').textContent = left ? cover : title;
  }

  function showPage(position) {
    if (position < 0 || position >= pages.length) return;
    motion?.finish();
    const from = index;
    index = position;
    moduleCover.alt = 'cover of ' + pages[index].cover;
    moduleCover.src = spreads[index].left;
    sample.alt = pages[index].title;
    sample.src = spreads[index].right;
    setZoom();
    previous.disabled = index === 0;
    next.disabled = index === pages.length - 1;
    Array.from(bookmarks.children).forEach((button, position) => {
      if (position === index) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    });
    if (reader.open && from !== index) {
      const first = Math.min(index, from);
      const stack = spreads.slice(first, Math.max(index, from) + 1);
      motion?.turn(stack, index < from);
    }
  }

  document.querySelector('.preview').addEventListener('click', event => {
    event.preventDefault();
    showPage(0);
    reader.showModal();
    motion?.open(spreads);
  });
  document.getElementById('reader-close').addEventListener('click', () => reader.close());
  reader.addEventListener('click', event => {
    if (event.target === reader || event.target.classList.contains('theater')) reader.close();
  });
  zoomButtons.forEach(button => button.addEventListener('click', () => {
    motion?.finish();
    setZoom(button.getAttribute('aria-pressed') === 'true' ? null : button);
  }));
  previous.addEventListener('click', () => showPage(index - 1));
  next.addEventListener('click', () => showPage(index + 1));
  reader.addEventListener('keydown', event => {
    if (reader.classList.contains('zoomed')) return;
    if (event.key === 'ArrowLeft') previous.click();
    if (event.key === 'ArrowRight') next.click();
  });

  let start;
  frame.addEventListener('touchstart', event => {
    start = event.touches.length === 1 ? event.touches[0] : null;
  }, { passive: true });
  frame.addEventListener('touchend', event => {
    if (!start || reader.classList.contains('zoomed')) return;
    const touch = event.changedTouches[0];
    const dx = touch.clientX - start.clientX;
    const dy = touch.clientY - start.clientY;
    if (Math.abs(dx) > Math.max(50, Math.abs(dy))) showPage(index + (dx < 0 ? 1 : -1));
  }, { passive: true });
})();
