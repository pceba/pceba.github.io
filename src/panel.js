/**
 * Locker panel overlay for the Locker Room portfolio.
 *
 * Renders the "Projects" (Locker 02) and "My Story" (Locker 03) sections
 * inside a single container element, with a built-in photo lightbox.
 *
 * Usage:
 *   const panel = createPanel(document.getElementById('panel'), {
 *     onClose: () => { ... },
 *     onToast: (message) => { ... },
 *   });
 *   panel.open('projects');
 */

import { SITE_CONFIG, PROJECTS_DATA, STORY_DATA } from './data.js';

/* -------------------------------------------------------------------------- */
/* Safety helpers                                                             */
/* -------------------------------------------------------------------------- */

const HTML_ESCAPES = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/** Escape a value for safe interpolation into HTML text or attributes. */
function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => HTML_ESCAPES[ch]);
}

/** Trim a URL and reject script-capable schemes. */
function safeUrl(value) {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  if (/^(?:javascript|vbscript|data):/i.test(raw)) return '';
  return raw;
}

/** Coerce a value into an array without splitting strings. */
function asArray(value) {
  if (value == null) return [];
  return Array.isArray(value) ? value : [value];
}

/** Normalize a photo entry (string or object) into `{ src, caption }`. */
function normalizePhoto(photo) {
  if (typeof photo === 'string') return { src: safeUrl(photo), caption: '' };
  if (!photo || typeof photo !== 'object') return { src: '', caption: '' };
  return {
    src: safeUrl(photo.src ?? photo.url ?? photo.image ?? ''),
    caption: String(photo.caption ?? photo.alt ?? photo.label ?? ''),
  };
}

/** Normalize a pill / list item that may be a string or `{ label, value }`. */
function itemLabel(item) {
  if (item == null) return '';
  if (typeof item === 'string' || typeof item === 'number') return String(item);
  if (typeof item === 'object') {
    const name = item.name ?? item.label ?? item.title ?? '';
    const detail = item.detail ?? item.level ?? item.value ?? '';
    return detail ? `${name} — ${detail}` : String(name);
  }
  return String(item);
}

/** PROJECTS_DATA may be an array of groups or an object keyed by tab name. */
function projectGroups() {
  if (Array.isArray(PROJECTS_DATA)) {
    return PROJECTS_DATA.map((group, index) => ({
      tab: String(group?.tab ?? group?.id ?? group?.name ?? `Tab ${index + 1}`),
      projects: asArray(group?.projects ?? group?.items),
    }));
  }
  if (PROJECTS_DATA && typeof PROJECTS_DATA === 'object') {
    return Object.entries(PROJECTS_DATA).map(([tab, projects]) => ({
      tab,
      projects: asArray(projects),
    }));
  }
  return [];
}

/* -------------------------------------------------------------------------- */
/* Section renderers                                                          */
/* -------------------------------------------------------------------------- */

function renderProject(project) {
  const p = project && typeof project === 'object' ? project : {};
  const name = String(p.name ?? p.title ?? '');
  const subtitle = String(p.subtitle ?? p.sub ?? '');
  const description = String(p.description ?? p.desc ?? '');
  const logo = safeUrl(p.logo);
  const url = safeUrl(p.url ?? p.link ?? p.href ?? '');
  const urlLabel = String(p.urlLabel ?? p.linkLabel ?? 'Visit ↗');
  const stack = asArray(p.stack ?? p.tags).map(itemLabel).filter(Boolean);
  const photos = asArray(p.photos ?? p.images ?? p.gallery)
    .map(normalizePhoto)
    .filter((photo) => photo.src);

  const logoHtml = logo
    ? `<img class="proj-logo" src="${esc(logo)}" alt="${esc(name)} logo" loading="lazy" decoding="async">`
    : '';

  const headHtml = `
    <div class="proj-head">
      ${logoHtml}
      <div class="proj-titles">
        <h3 class="proj-name">${esc(name)}</h3>
        ${subtitle ? `<div class="proj-sub">${esc(subtitle)}</div>` : ''}
      </div>
    </div>`;

  const descHtml = description ? `<p class="proj-desc">${esc(description)}</p>` : '';

  const stackHtml = stack.length
    ? `<div class="stack-pills">${stack.map((tag) => `<span class="pill">${esc(tag)}</span>`).join('')}</div>`
    : '';

  const linkHtml = url
    ? `<a class="proj-link" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(urlLabel)}</a>`
    : '';

  const stripHtml = photos.length
    ? `<div class="photo-strip">${photos
        .map((photo) => {
          const alt = photo.caption || `${name} photo`;
          return `<button type="button" class="photo-thumb" data-lightbox-src="${esc(photo.src)}" data-lightbox-caption="${esc(photo.caption || name)}" aria-label="View photo: ${esc(alt)}">
            <img src="${esc(photo.src)}" alt="${esc(alt)}" loading="lazy" decoding="async">
          </button>`;
        })
        .join('')}</div>`
    : '';

  return `<article class="proj-card">
    ${headHtml}
    ${descHtml}
    ${stackHtml}
    ${linkHtml}
    ${stripHtml}
  </article>`;
}

function renderProjects(projects) {
  if (!projects.length) return '<p class="panel-empty">Projects coming soon.</p>';
  return `<div class="proj-list">${projects.map(renderProject).join('')}</div>`;
}

function renderTimeline() {
  const items = asArray(STORY_DATA?.timeline).filter(Boolean);
  if (!items.length) return '<p class="panel-empty">Timeline coming soon.</p>';

  return `<div class="timeline-list">${items
    .map((item) => {
      const year = item.year ?? '';
      const title = item.title ?? item.label ?? '';
      const subtitle = item.subtitle ?? item.description ?? '';
      return `<div class="timeline-item">
        <div class="timeline-year">${esc(year)}</div>
        <div class="timeline-body">
          <div class="timeline-title">${esc(title)}</div>
          ${subtitle ? `<div class="timeline-sub">${esc(subtitle)}</div>` : ''}
        </div>
      </div>`;
    })
    .join('')}</div>`;
}

function renderExperience() {
  const items = asArray(STORY_DATA?.experience).filter(Boolean);
  if (!items.length) return '<p class="panel-empty">Experience coming soon.</p>';

  return `<div class="exp-list">${items
    .map((exp) => {
      const company = String(exp.company ?? '');
      const logo = safeUrl(exp.logo);
      const role = exp.role ?? '';
      const period = exp.period ?? exp.dates ?? '';
      const location = exp.location ?? '';
      const summary = exp.summary ?? exp.description ?? '';
      const highlights = asArray(exp.highlights ?? exp.bullets)
        .map(itemLabel)
        .filter(Boolean);

      const meta = [period, location]
        .filter(Boolean)
        .map((value, index) => `<span class="${index === 0 ? 'exp-period' : 'exp-loc'}">${esc(value)}</span>`)
        .join('');

      return `<article class="exp-card">
        <div class="exp-head">
          ${logo ? `<span class="logo-chip"><img src="${esc(logo)}" alt="${esc(company)} logo" loading="lazy" decoding="async"></span>` : ''}
          <div class="exp-titles">
            <h3 class="exp-role">${esc(role)}</h3>
            ${company ? `<div class="exp-company">${esc(company)}</div>` : ''}
            ${meta ? `<div class="exp-meta">${meta}</div>` : ''}
          </div>
        </div>
        ${summary ? `<p class="exp-summary">${esc(summary)}</p>` : ''}
        ${
          highlights.length
            ? `<ul class="exp-highlights">${highlights.map((line) => `<li>${esc(line)}</li>`).join('')}</ul>`
            : ''
        }
      </article>`;
    })
    .join('')}</div>`;
}

function renderEducation() {
  const items = asArray(STORY_DATA?.education).filter(Boolean);
  if (!items.length) return '<p class="panel-empty">Education coming soon.</p>';

  return `<div class="edu-grid">${items
    .map((edu) => {
      const school = String(edu.school ?? edu.university ?? '');
      const location = String(edu.location ?? '');
      const logo = safeUrl(edu.logo);
      const photo = safeUrl(edu.photo ?? edu.image ?? '');
      const caption = [school, location].filter(Boolean).join(' · ') || school || 'Campus';
      const period = edu.period ?? edu.dates ?? '';
      const grade = edu.grade ?? '';
      const program = edu.program ?? edu.degree ?? '';
      const highlights = asArray(edu.courses ?? edu.highlights ?? edu.notes)
        .map(itemLabel)
        .filter(Boolean);

      const photoHtml = photo
        ? `<button type="button" class="edu-photo" data-lightbox-src="${esc(photo)}" data-lightbox-caption="${esc(caption)}" aria-label="View photo: ${esc(caption)}">
            <img src="${esc(photo)}" alt="${esc(caption)} campus" loading="lazy" decoding="async">
          </button>`
        : '';

      return `<article class="edu-card">
        ${photoHtml}
        <div class="edu-body">
          <div class="edu-head">
            ${logo ? `<span class="edu-logo"><img src="${esc(logo)}" alt="${esc(school)} logo" loading="lazy" decoding="async"></span>` : ''}
            <div class="edu-titles">
              <h3 class="edu-school">${esc(school)}</h3>
              ${location ? `<div class="edu-loc">${esc(location)}</div>` : ''}
            </div>
          </div>
          ${program ? `<div class="edu-program">${esc(program)}</div>` : ''}
          ${
            period || grade
              ? `<div class="edu-meta">
                  ${period ? `<span class="edu-period">${esc(period)}</span>` : ''}
                  ${grade ? `<span class="edu-grade">${esc(grade)}</span>` : ''}
                </div>`
              : ''
          }
          ${
            highlights.length
              ? `<ul class="edu-highlights">${highlights.map((line) => `<li>${esc(line)}</li>`).join('')}</ul>`
              : ''
          }
        </div>
      </article>`;
    })
    .join('')}</div>`;
}

function renderOffCourtList(block, fallbackTitle, modifier) {
  const title = block && typeof block === 'object' && !Array.isArray(block) ? block.title ?? fallbackTitle : fallbackTitle;
  const rawItems = block && typeof block === 'object' && !Array.isArray(block) ? block.items ?? [] : block;
  const items = asArray(rawItems).map(itemLabel).filter(Boolean);
  if (!items.length) return '';
  return `<section class="offcourt-block offcourt-${modifier}">
    <h3 class="offcourt-title">${esc(title)}</h3>
    <ul class="offcourt-list">${items.map((item) => `<li>${esc(item)}</li>`).join('')}</ul>
  </section>`;
}

function renderOffTheCourt() {
  const off = STORY_DATA?.offCourt ?? {};
  const email = String(SITE_CONFIG?.email ?? '');
  const linkedin = safeUrl(SITE_CONFIG?.linkedinUrl ?? SITE_CONFIG?.linkedin ?? '');
  const github = safeUrl(SITE_CONFIG?.githubUrl ?? SITE_CONFIG?.github ?? '');
  const coreStack = asArray(off.coreStack).map(itemLabel).filter(Boolean);
  const languages = asArray(off.languages).map(itemLabel).filter(Boolean);

  const basketball = renderOffCourtList(off.basketball, 'Basketball & NBA', 'basketball');
  const beyond = renderOffCourtList(off.beyondTheCourt ?? off.beyond, 'Beyond the Court', 'beyond');

  const coreStackHtml = coreStack.length
    ? `<section class="offcourt-block offcourt-stack">
        <h3 class="offcourt-title">Core Stack</h3>
        <div class="stack-pills">${coreStack.map((item) => `<span class="pill">${esc(item)}</span>`).join('')}</div>
      </section>`
    : '';

  const languagesHtml = languages.length
    ? `<section class="offcourt-block offcourt-languages">
        <h3 class="offcourt-title">Languages</h3>
        <div class="stack-pills">${languages.map((item) => `<span class="pill">${esc(item)}</span>`).join('')}</div>
      </section>`
    : '';

  const contact = [
    linkedin
      ? `<a class="contact-link" href="${esc(linkedin)}" target="_blank" rel="noopener noreferrer">LinkedIn ↗</a>`
      : '',
    github
      ? `<a class="contact-link" href="${esc(github)}" target="_blank" rel="noopener noreferrer">GitHub ↗</a>`
      : '',
    email
      ? `<button type="button" class="contact-copy" data-copy-email="true" title="${esc(email)}" aria-label="Copy email address ${esc(email)} to clipboard">Copy email</button>`
      : '',
  ]
    .filter(Boolean)
    .join('');

  return `<div class="offcourt">
    ${basketball || beyond ? `<div class="offcourt-grid">${basketball}${beyond}</div>` : ''}
    ${coreStackHtml}
    ${languagesHtml}
    ${contact ? `<div class="contact-row">${contact}</div>` : ''}
  </div>`;
}

const STORY_TABS = [
  { id: 'timeline', label: 'Timeline', render: renderTimeline },
  { id: 'experience', label: 'Experience', render: renderExperience },
  { id: 'education', label: 'Education', render: renderEducation },
  { id: 'off-court', label: 'Off the Court', render: renderOffTheCourt },
];

const SECTIONS = {
  projects: { eyebrow: 'Locker 02', title: 'Projects' },
  story: { eyebrow: 'Locker 03', title: 'My Story' },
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
 * Create the locker panel controller bound to `containerEl`.
 *
 * @param {HTMLElement} containerEl Element that becomes the `.panel` overlay.
 * @param {{ onClose?: () => void, onToast?: (message: string) => void }} [handlers]
 * @returns {{ open(sectionId: 'projects' | 'story'): void, close(): void, isOpen(): boolean }}
 */
export function createPanel(containerEl, { onClose = () => {}, onToast = () => {} } = {}) {
  if (!containerEl || containerEl.nodeType !== 1) {
    throw new Error('createPanel: a container element is required');
  }

  containerEl.classList.add('panel');
  containerEl.setAttribute('aria-hidden', 'true');

  /* Build the static skeleton once; the panel body is re-rendered on open. */
  containerEl.innerHTML = '';

  const backdropEl = document.createElement('div');
  backdropEl.className = 'panel-backdrop';
  backdropEl.setAttribute('aria-hidden', 'true');

  const innerEl = document.createElement('div');
  innerEl.className = 'panel-inner';
  innerEl.setAttribute('role', 'dialog');
  innerEl.setAttribute('aria-modal', 'true');

  const lightboxEl = document.createElement('div');
  lightboxEl.className = 'lightbox';
  lightboxEl.setAttribute('role', 'dialog');
  lightboxEl.setAttribute('aria-modal', 'true');
  lightboxEl.setAttribute('aria-hidden', 'true');
  lightboxEl.setAttribute('aria-label', 'Photo preview');
  lightboxEl.innerHTML = `
    <button type="button" class="lightbox-close" data-lightbox-close="true" aria-label="Close photo">×</button>
    <figure class="lightbox-figure">
      <img class="lightbox-img" alt="">
      <figcaption class="lightbox-caption"></figcaption>
    </figure>`;

  containerEl.append(backdropEl, innerEl, lightboxEl);

  const lightboxImg = lightboxEl.querySelector('.lightbox-img');
  const lightboxCaption = lightboxEl.querySelector('.lightbox-caption');

  /** @type {{ sectionId: string, tabs: { id: string, label: string, render: () => string }[], activeIndex: number } | null} */
  let state = null;
  let contentEl = null;
  let lastTrigger = null;

  /* ----------------------------- Lightbox ----------------------------- */

  function isLightboxOpen() {
    return lightboxEl.classList.contains('open');
  }

  function openLightbox(src, caption, alt, trigger) {
    const url = safeUrl(src);
    if (!url) return;
    lastTrigger = trigger || null;
    lightboxImg.src = url;
    lightboxImg.alt = alt || caption || 'Photo';
    lightboxCaption.textContent = caption || '';
    lightboxCaption.hidden = !caption;
    lightboxEl.classList.add('open');
    lightboxEl.setAttribute('aria-hidden', 'false');
    const closeBtn = lightboxEl.querySelector('.lightbox-close');
    if (closeBtn) closeBtn.focus({ preventScroll: true });
  }

  function closeLightbox() {
    if (!isLightboxOpen()) return;
    lightboxEl.classList.remove('open');
    lightboxEl.setAttribute('aria-hidden', 'true');
    lightboxImg.alt = '';
    lightboxCaption.textContent = '';
    if (lastTrigger && typeof lastTrigger.focus === 'function' && document.contains(lastTrigger)) {
      lastTrigger.focus({ preventScroll: true });
    }
    lastTrigger = null;
  }

  /* ------------------------------- Tabs ------------------------------- */

  function buildTabs(sectionId) {
    if (sectionId === 'projects') {
      const groups = projectGroups();
      return groups.map((group) => ({
        id: group.tab,
        label: group.tab,
        render: () => renderProjects(group.projects),
      }));
    }
    if (sectionId === 'story') {
      return STORY_TABS.map((tab) => ({
        id: tab.id,
        label: tab.label,
        render: tab.render,
      }));
    }
    return [];
  }

  function activateTab(index, { focus = false } = {}) {
    if (!state || !contentEl) return;
    const tabs = state.tabs;
    if (!tabs.length) return;
    const nextIndex = ((index % tabs.length) + tabs.length) % tabs.length;
    state.activeIndex = nextIndex;

    innerEl.querySelectorAll('.panel-tab').forEach((button, i) => {
      const active = i === nextIndex;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-selected', active ? 'true' : 'false');
      button.tabIndex = active ? 0 : -1;
      if (active && focus) button.focus({ preventScroll: true });
    });

    contentEl.innerHTML = tabs[nextIndex].render();
    contentEl.scrollTop = 0;
    if (typeof innerEl.scrollTo === 'function') innerEl.scrollTo({ top: 0 });
  }

  function renderShell() {
    if (!state) return;
    const section = SECTIONS[state.sectionId];
    const tabs = state.tabs;

    innerEl.setAttribute('aria-label', section.title);
    innerEl.innerHTML = `
      <header class="panel-head">
        <div class="panel-heading">
          <div class="panel-eyebrow">${esc(section.eyebrow)}</div>
          <h2 class="panel-title">${esc(section.title)}</h2>
        </div>
        <button type="button" class="panel-close" data-panel-close="true">Esc · Back</button>
      </header>
      <nav class="panel-tabs" role="tablist" aria-label="${esc(section.title)} sections">
        ${tabs
          .map(
            (tab, index) =>
              `<button type="button" class="panel-tab" role="tab" id="panel-tab-${index}" aria-controls="panel-content" aria-selected="false" tabindex="-1" data-tab-index="${index}">${esc(tab.label)}</button>`,
          )
          .join('')}
      </nav>
      <div class="panel-content" id="panel-content" role="tabpanel" tabindex="-1"></div>`;

    contentEl = innerEl.querySelector('.panel-content');
    activateTab(0);
  }

  /* ------------------------------ Actions ----------------------------- */

  function open(sectionId) {
    if (!Object.prototype.hasOwnProperty.call(SECTIONS, sectionId)) return;

    closeLightbox();

    state = {
      sectionId,
      tabs: buildTabs(sectionId),
      activeIndex: 0,
    };

    renderShell();
    containerEl.classList.add('open');
    containerEl.setAttribute('aria-hidden', 'false');
    if (typeof innerEl.scrollTo === 'function') innerEl.scrollTo({ top: 0 });

    const closeBtn = innerEl.querySelector('.panel-close');
    if (closeBtn) closeBtn.focus({ preventScroll: true });
  }

  function close() {
    closeLightbox();
    if (!isOpen()) return;
    containerEl.classList.remove('open');
    containerEl.setAttribute('aria-hidden', 'true');
    state = null;
    contentEl = null;
    onClose();
  }

  function isOpen() {
    return containerEl.classList.contains('open');
  }

  async function handleCopyEmail() {
    const email = String(SITE_CONFIG?.email ?? '').trim();
    if (!email) return;
    const copied = await copyText(email);
    if (copied) onToast('Email copied to clipboard');
    else onToast('Could not copy email — copy it manually');
  }

  /* ------------------------------ Events ------------------------------ */

  containerEl.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;

    // Lightbox interactions first: the overlay lives above the panel.
    const lightboxClose = target.closest('[data-lightbox-close]');
    if (lightboxClose || target === lightboxEl) {
      closeLightbox();
      return;
    }

    // The lightbox is open: clicks inside it must not reach panel controls.
    if (isLightboxOpen()) return;

    const tabButton = target.closest('.panel-tab');
    if (tabButton && innerEl.contains(tabButton)) {
      activateTab(Number(tabButton.dataset.tabIndex) || 0);
      return;
    }

    const closeButton = target.closest('[data-panel-close]');
    if (closeButton) {
      close();
      return;
    }

    // Clicking the backdrop or the empty overlay outside `.panel-inner` closes.
    if (target === backdropEl || target === containerEl) {
      close();
      return;
    }

    const photoTrigger = target.closest('[data-lightbox-src]');
    if (photoTrigger) {
      const img = photoTrigger.querySelector('img');
      openLightbox(
        photoTrigger.dataset.lightboxSrc,
        photoTrigger.dataset.lightboxCaption || '',
        img?.alt || '',
        photoTrigger,
      );
      return;
    }

    const copyButton = target.closest('[data-copy-email]');
    if (copyButton) {
      handleCopyEmail();
    }
  });

  containerEl.addEventListener('keydown', (event) => {
    if (!state) return;
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;

    if (event.key === 'Escape') {
      // Handled globally in capture phase; nothing to do here.
      return;
    }

    const tabButton = target.closest('.panel-tab');
    if (!tabButton) return;

    const count = state.tabs.length;
    if (!count) return;

    let nextIndex = null;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') nextIndex = state.activeIndex + 1;
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') nextIndex = state.activeIndex - 1;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = count - 1;

    if (nextIndex === null) return;
    event.preventDefault();
    activateTab(nextIndex, { focus: true });
  });

  window.addEventListener(
    'keydown',
    (event) => {
      if (event.key !== 'Escape' || !isOpen()) return;
      event.preventDefault();
      event.stopPropagation();
      if (isLightboxOpen()) closeLightbox();
      else close();
    },
    true,
  );

  return { open, close, isOpen };
}
