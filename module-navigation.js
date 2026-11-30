/* Shared menu, section tracking and page controls for every module study hub. */
(() => {
  'use strict';
  const sidebar = document.querySelector('[data-module-nav]');
  const main = document.querySelector('main');
  if (!sidebar || !main) return;

  const menu = document.querySelector('.menu-toggle, .menu-button, .mobile-menu-button');
  let overlay = document.querySelector('.overlay, .nav-overlay');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.className = 'nav-overlay';
    overlay.setAttribute('aria-hidden', 'true');
    document.body.append(overlay);
  }
  const progress = document.querySelector('#scroll-progress, #progressBar, #progress');
  const backTop = document.querySelector('.back-to-top, .back-top, .to-top');
  const frame = document.getElementById('ip621-archive-frame');
  const frameOffsets = new Map();
  let links = [];
  let records = [];
  let activeLink = null;
  let scheduled = false;

  // Only the user opens menu groups. Revealing body content never changes them.
  sidebar.querySelectorAll('details').forEach(group => { group.open = false; });
  if (!sidebar.id) sidebar.id = 'module-navigation';
  if (menu) menu.setAttribute('aria-controls', sidebar.id);

  function setMenu(open) {
    document.body.classList.toggle('menu-open', open);
    if (menu) {
      menu.setAttribute('aria-expanded', String(open));
      menu.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
    }
  }

  function targetFor(hash) {
    if (!hash || hash === '#') return null;
    try { return document.getElementById(decodeURIComponent(hash.slice(1))); }
    catch { return null; }
  }

  function revealContent(target) {
    for (let node = target; node && main.contains(node); node = node.parentElement) {
      if (node.tagName === 'DETAILS') node.open = true;
    }
  }

  function refreshLinks() {
    links = Array.from(sidebar.querySelectorAll('a[href^="#"]'));
    records = links.flatMap(link => {
      if (link.dataset.archiveTarget) {
        return frame ? [{ link, target: frame, id: link.dataset.archiveTarget, archive: true }] : [];
      }
      const target = targetFor(link.hash);
      return target && main.contains(target) ? [{ link, target, id: target.id }] : [];
    });
    requestFrameIndex();
    scheduleUpdate();
  }

  function isVisible(target) {
    // Some browsers retain layout boxes for content inside closed details.
    // Check disclosure ancestors explicitly; a summary itself stays visible.
    for (let parent = target.parentElement; parent; parent = parent.parentElement) {
      if (parent.tagName === 'DETAILS' && !parent.open
        && !parent.querySelector(':scope > summary')?.contains(target)) return false;
    }
    return target.getClientRects().length > 0;
  }

  function keepActiveLinkVisible(link) {
    if (!link || !isVisible(link)) return;
    const navBox = sidebar.getBoundingClientRect();
    if (navBox.right <= 0) return;
    const box = link.getBoundingClientRect();
    const inset = 24;
    if (box.top < navBox.top + inset) sidebar.scrollTop += box.top - navBox.top - inset;
    else if (box.bottom > navBox.bottom - inset) sidebar.scrollTop += box.bottom - navBox.bottom + inset;
  }

  function setActive(record) {
    const next = record?.link || null;
    const changed = activeLink !== next;
    activeLink = next;
    links.forEach(link => {
      if (link === next) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    });
    sidebar.querySelectorAll('details').forEach(group => {
      group.classList.toggle('is-current', !!next && group.contains(next));
    });
    sidebar.dataset.currentSection = record?.id || '';
    if (changed) keepActiveLinkVisible(next);
  }

  function update() {
    scheduled = false;
    const viewport = window.innerHeight;
    const marker = Math.min(150, viewport * 0.25);
    // Match document position, not menu order or offsetTop (which is relative
    // to an offset parent and is unreliable inside nested content).
    const visible = records.filter(record => isVisible(record.target)
      && (!record.archive || frameOffsets.has(record.id)))
      .map(record => ({ record, top: record.target.getBoundingClientRect().top
        + (record.archive ? frameOffsets.get(record.id) : 0) }))
      .sort((a, b) => a.top - b.top);
    let current = null;
    for (const item of visible) {
      if (item.top > marker) break;
      current = item.record;
    }
    // A cross-reference in a collapsed menu must not steal the highlight
    // from a visible chapter link in the expanded menu the user is reading.
    if (current && !isVisible(current.link)) {
      const ancestors = visible.filter(item => !item.record.archive
        && isVisible(item.record.link)
        && item.record.target.contains(current.target));
      if (ancestors.length) current = ancestors[ancestors.length - 1].record;
    }
    setActive(current);

    const max = document.documentElement.scrollHeight - viewport;
    if (progress) progress.style.width = `${max > 0 ? Math.min(100, Math.max(0, window.scrollY / max * 100)) : 0}%`;
    if (backTop) backTop.classList.toggle('visible', window.scrollY > 500);
  }

  function scheduleUpdate() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(update);
  }

  function navigateToHash() {
    const target = targetFor(location.hash);
    if (target && main.contains(target)) {
      revealContent(target);
      requestAnimationFrame(() => {
        target.scrollIntoView({ block: 'start', behavior: 'instant' });
        scheduleUpdate();
      });
    }
  }

  document.addEventListener('click', event => {
    const link = event.target.closest('a[href^="#"]');
    if (!link || event.defaultPrevented || event.button !== 0
      || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (link.dataset.archiveTarget && frame) {
      event.preventDefault();
      setMenu(false);
      history.pushState(null, '', '#internet-programming-621-reference');
      frame.contentWindow.postMessage({ type: 'ip621-navigate', target: link.dataset.archiveTarget }, '*');
      return;
    }
    const target = targetFor(link.hash);
    if (!target || !main.contains(target)) return;
    event.preventDefault();
    revealContent(target);
    history.pushState(null, '', link.hash);
    target.scrollIntoView({ block: 'start', behavior: 'instant' });
    setMenu(false);
    scheduleUpdate();
  });

  if (menu) menu.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') !== 'true'));
  if (overlay) overlay.addEventListener('click', () => setMenu(false));
  if (backTop) backTop.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu?.getAttribute('aria-expanded') === 'true') {
      setMenu(false);
      menu.focus();
    }
  });
  sidebar.addEventListener('toggle', () => {
    scheduleUpdate();
    // Wait for the newly expanded group to lay out before checking its link.
    requestAnimationFrame(() => keepActiveLinkVisible(activeLink));
  }, true);
  main.addEventListener('toggle', scheduleUpdate, true);
  window.addEventListener('scroll', scheduleUpdate, { passive: true });
  window.addEventListener('resize', () => {
    if (!window.matchMedia('(max-width: 980px)').matches) setMenu(false);
    scheduleUpdate();
  });
  window.addEventListener('hashchange', navigateToHash);
  window.addEventListener('popstate', navigateToHash);
  window.addEventListener('load', scheduleUpdate);
  new ResizeObserver(scheduleUpdate).observe(main);
  new MutationObserver(refreshLinks).observe(sidebar, { childList: true, subtree: true });

  // The sandboxed IP621 document reports its own positions; its DOM is never
  // read across the frame boundary. Scroll tracking otherwise uses the same path.
  function requestFrameIndex() {
    if (!frame) return;
    const ids = links.filter(link => link.dataset.archiveTarget).map(link => link.dataset.archiveTarget);
    frame.contentWindow.postMessage({ type: 'ip621-index-request', ids }, '*');
  }
  if (frame) {
    frame.addEventListener('load', requestFrameIndex);
    window.addEventListener('message', event => {
      if (event.source !== frame.contentWindow) return;
      if (event.data?.type === 'ip621-archive-height' || event.data?.type === 'ip621-index') {
        const height = Number(event.data.height);
        if (Number.isFinite(height) && height > 0) frame.style.height = `${Math.ceil(height) + 20}px`;
        if (event.data.type === 'ip621-index' && Array.isArray(event.data.entries)) {
          frameOffsets.clear();
          for (const entry of event.data.entries) {
            if (typeof entry.id === 'string' && Number.isFinite(entry.top)) frameOffsets.set(entry.id, entry.top);
          }
        } else requestFrameIndex();
        scheduleUpdate();
      }
      if (event.data?.type === 'ip621-navigate-target') {
        const top = Number(event.data.top);
        if (Number.isFinite(top)) window.scrollTo({ top: frame.getBoundingClientRect().top + window.scrollY + top, behavior: 'instant' });
      }
    });
  }

  setMenu(false);
  refreshLinks();
  navigateToHash();
})();
