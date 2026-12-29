/**
 * Overlay panel for the Locker Room portfolio.
 *
 * Shows "Projects" and "My Story" over the room, plus a photo lightbox that the
 * room itself can also open.
 *
 * Usage:
 *   const panel = createPanel(document.getElementById('panel-root'), {
 *     onClose, onToast, onLightbox,
 *   });
 *   panel.open('projects');
 */

import { SITE_CONFIG, PROJECTS_DATA } from './data.js';
import { esc, safeUrl } from './html.js';
import { mountStages } from './stages.js';
import { STORY_SECTIONS, bindStory, renderStory } from './story.js';

const joinSlash = (items) => items.map(esc).join(' <span class="sep">/</span> ');

/* -------------------------------------------------------------------------- */
/* Projects                                                                   */
/* -------------------------------------------------------------------------- */

function renderProject(p) {
  const photos = p.photos
    .map((photo) => `<button type="button" class="photo-thumb" data-lightbox-src="${esc(safeUrl(photo.src))}" data-lightbox-caption="${esc(photo.caption)}" aria-label="View photo: ${esc(photo.caption)}">
        <img src="${esc(safeUrl(photo.src))}" alt="${esc(photo.caption)}" loading="lazy" decoding="async">
      </button>`)
    .join('');

  return `<article class="proj-card" data-project="${esc(p.id)}" role="listitem">
    <div class="proj-stage">
      <canvas class="proj-canvas" data-stage="${esc(p.id)}" aria-hidden="true"></canvas>
      <div class="proj-emblem"><img class="proj-emblem-img" src="${esc(safeUrl(p.logo))}" alt="" decoding="async"></div>
    </div>
    <div class="proj-body">
      <h3 class="proj-name">${esc(p.name)}</h3>
      <p class="proj-sub">${esc(p.subtitle)}</p>
      <p class="proj-desc">${esc(p.description)}</p>
      ${photos ? `<div class="photo-strip">${photos}</div>` : ''}
      <p class="proj-metrics">${joinSlash(p.highlights)}</p>
      <p class="proj-stack">${joinSlash(p.stack)}</p>
      ${p.url ? `<a class="proj-cta" href="${esc(safeUrl(p.url))}" target="_blank" rel="noopener noreferrer"><span>${esc(p.ctaLabel)}</span><span class="proj-cta-arrow" aria-hidden="true">&#8599;&#xFE0E;</span></a>` : ''}
    </div>
  </article>`;
}

function renderProjects() {
  return `<div class="proj-showcase" role="list">${PROJECTS_DATA.map(renderProject).join('')}</div>`;
}

/** Feed the pointer position to CSS: the card leans a little and the emblem floats. */
function bindTilt(showcase) {
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  showcase.querySelectorAll('.proj-card').forEach((card) => {
    card.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      const box = card.getBoundingClientRect();
      card.style.setProperty('--tx', ((e.clientX - box.left) / box.width - 0.5).toFixed(3));
      card.style.setProperty('--ty', ((e.clientY - box.top) / box.height - 0.5).toFixed(3));
    });
    card.addEventListener('pointerleave', () => {
      card.style.setProperty('--tx', '0');
      card.style.setProperty('--ty', '0');
    });
  });
}

const SECTIONS = {
  projects: { title: 'Projects' },
  story: { title: 'My Story' },
};

/* -------------------------------------------------------------------------- */
/* Clipboard                                                                  */
/* -------------------------------------------------------------------------- */

function legacyCopy(text) {
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.top = '-1000px';
  area.style.opacity = '0';
  document.body.appendChild(area);
  area.select();
  let copied = false;
  try {
    copied = document.execCommand('copy');
  } catch {
    copied = false;
  }
  area.remove();
  return copied;
}

async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to the legacy path.
  }
  return legacyCopy(text);
}

/* -------------------------------------------------------------------------- */
/* Panel                                                                      */
/* -------------------------------------------------------------------------- */

/**
 * @param {HTMLElement} containerEl Element that becomes the `.panel` overlay.
 * @param {{ onClose?: () => void, onToast?: (message: string) => void, onLightbox?: (open: boolean) => void }} [handlers]
 */
export function createPanel(containerEl, {
  onClose = () => {}, onToast = () => {}, onLightbox = () => {},
} = {}) {
  const reducedMotion = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  containerEl.classList.add('panel');
  containerEl.inert = true;
  containerEl.innerHTML = '<div class="panel-inner" role="dialog" aria-modal="true"></div>';
  const innerEl = containerEl.firstElementChild;

  const lightboxEl = document.createElement('div');
  lightboxEl.className = 'lightbox';
  lightboxEl.setAttribute('role', 'dialog');
  lightboxEl.setAttribute('aria-modal', 'true');
  lightboxEl.setAttribute('aria-label', 'Photo preview');
  lightboxEl.inert = true;
  lightboxEl.innerHTML = `
    <button type="button" class="lightbox-close" aria-label="Close photo">&times;</button>
    <figure class="lightbox-figure">
      <img class="lightbox-img" alt="">
      <figcaption class="lightbox-caption"></figcaption>
    </figure>`;
  // Lives on <body>, not inside the panel, so photos in the 3D room can use it too.
  document.body.append(lightboxEl);
  const lightboxImg = lightboxEl.querySelector('.lightbox-img');
  const lightboxCaption = lightboxEl.querySelector('.lightbox-caption');

  let cleanups = [];
  let story = null;
  let photoTrigger = null;

  const isOpen = () => containerEl.classList.contains('open');
  const isLightboxOpen = () => lightboxEl.classList.contains('open');

  function teardown() {
    cleanups.forEach((fn) => fn());
    cleanups = [];
    story = null;
  }

  /* ----------------------------- Lightbox ----------------------------- */

  /**
   * @param {{ src: string, caption?: string }} photo
   * @param {{ trigger?: HTMLElement, x?: number, y?: number }} [origin] Where the photo grows from.
   */
  function openPhoto({ src, caption = '' }, { trigger = null, x, y } = {}) {
    const url = safeUrl(src);
    if (!url) return;
    photoTrigger = trigger;
    lightboxImg.src = url;
    lightboxImg.alt = caption;
    lightboxCaption.textContent = caption;
    lightboxEl.inert = false;
    containerEl.inert = true;
    lightboxEl.classList.add('open');
    lightboxEl.querySelector('.lightbox-close').focus({ preventScroll: true });
    onLightbox(true);

    if (reducedMotion()) return;
    const from = trigger?.getBoundingClientRect() ?? { left: x - 40, top: y - 40, width: 80, height: 80 };
    lightboxImg.decode().then(() => {
      if (!isLightboxOpen()) return;
      const to = lightboxImg.getBoundingClientRect();
      const dx = from.left + from.width / 2 - (to.left + to.width / 2);
      const dy = from.top + from.height / 2 - (to.top + to.height / 2);
      lightboxImg.animate(
        [
          { transform: `translate(${dx}px, ${dy}px) scale(${from.width / to.width})`, opacity: 0.4 },
          { transform: 'none', opacity: 1 },
        ],
        { duration: 460, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
      );
    }).catch(() => {});
  }

  function closeLightbox() {
    if (!isLightboxOpen()) return;
    lightboxEl.classList.remove('open');
    lightboxEl.inert = true;
    containerEl.inert = !isOpen();
    photoTrigger?.focus?.({ preventScroll: true });
    photoTrigger = null;
    onLightbox(false);
  }

  /* ------------------------------ Actions ----------------------------- */

  function open(sectionId) {
    const section = SECTIONS[sectionId];
    if (!section) return;
    closeLightbox();
    teardown();

    const isStory = sectionId === 'story';
    const nav = isStory
      ? `<nav class="panel-nav" aria-label="My Story sections"><ul>${STORY_SECTIONS
          .map((s) => `<li><button type="button" data-go="${s.id}">${esc(s.label)}</button></li>`)
          .join('')}</ul></nav>`
      : '';
    innerEl.setAttribute('aria-label', section.title);
    innerEl.innerHTML = `
      <header class="panel-head">
        <h2 class="panel-title">${esc(section.title)}</h2>
        ${nav}
        <button type="button" class="panel-close" data-panel-close><span>Close</span><kbd>Esc</kbd></button>
      </header>
      <div class="panel-content" tabindex="-1">${isStory ? renderStory() : renderProjects()}</div>`;

    containerEl.classList.add('open');
    containerEl.inert = false;
    const content = innerEl.querySelector('.panel-content');
    content.scrollTop = 0;
    // Focus the scroller: arrow keys scroll right away and no button lights up unasked.
    content.focus({ preventScroll: true });

    if (isStory) {
      story = bindStory(content, {
        onSection: (id) => innerEl.querySelectorAll('[data-go]').forEach((b) => {
          if (b.dataset.go === id) b.setAttribute('aria-current', 'true');
          else b.removeAttribute('aria-current');
        }),
      });
      cleanups.push(story.dispose);
    } else {
      bindTilt(content.firstElementChild);
      cleanups.push(mountStages(content));
    }
  }

  function close() {
    closeLightbox();
    if (!isOpen()) return;
    teardown();
    containerEl.classList.remove('open');
    containerEl.inert = true;
    onClose();
  }

  /* ------------------------------ Events ------------------------------ */

  containerEl.addEventListener('click', async (event) => {
    const { target } = event;
    if (target === containerEl || target.closest('[data-panel-close]')) {
      close();
      return;
    }
    const go = target.closest('[data-go]');
    if (go) {
      story?.goTo(go.dataset.go);
      return;
    }
    const thumb = target.closest('[data-lightbox-src]');
    if (thumb) {
      openPhoto({ src: thumb.dataset.lightboxSrc, caption: thumb.dataset.lightboxCaption }, { trigger: thumb });
      return;
    }
    if (target.closest('[data-copy-email]')) {
      const copied = await copyText(SITE_CONFIG.email);
      onToast(copied ? 'Email copied to clipboard' : 'Could not copy email, copy it manually');
    }
  });

  lightboxEl.addEventListener('click', (event) => {
    if (!event.target.closest('.lightbox-figure')) closeLightbox();
  });

  // Capture phase, so an open overlay gets its keys before the room does.
  window.addEventListener('keydown', (event) => {
    if (!isOpen() && !isLightboxOpen()) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      if (isLightboxOpen()) closeLightbox();
      else close();
    }
  }, true);

  return { open, close, isOpen, isLightboxOpen, openPhoto };
}
