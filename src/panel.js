/**
 * Locker panel overlay for the Locker Room portfolio.
 *
 * Renders the "Projects" (Locker 02) and "My Story" (Locker 03) sections
 * inside a single full-width vertical container, with a built-in photo lightbox.
 *
 * Usage:
 *   const panel = createPanel(document.getElementById('panel'), {
 *     onClose: () => { ... },
 *     onToast: (message) => { ... },
 *   });
 *   panel.open('projects');
 */

import { SITE_CONFIG, PROJECTS_DATA, STORY_DATA } from './data.js';
import { mountTimelineGlobe } from './timeline3d.js';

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

/** Escape HTML and convert **bold** spans into <strong> tags. */
function renderInlineBold(value) {
  return esc(value).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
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

/** Normalize a list item that may be a string or `{ label, value }`. */
function itemLabel(item) {
  if (item == null) return '';
  if (typeof item === 'string' || typeof item === 'number') return String(item);
  if (typeof item === 'object') {
    const name = item.name ?? item.label ?? item.title ?? '';
    const detail = item.detail ?? item.level ?? item.value ?? '';
    return detail ? `${name}: ${detail}` : String(name);
  }
  return String(item);
}

/** Join non-empty strings with a clean typographic slash separator. */
function joinSlash(items) {
  return items
    .map((item) => String(item ?? '').trim())
    .filter(Boolean)
    .map(esc)
    .join(' <span class="sep">/</span> ');
}

/**
 * Flatten PROJECTS_DATA safely whether it is a flat array of projects,
 * a legacy array of `{ tab, projects }` groups, or an object keyed by tab.
 */
function allProjects() {
  if (Array.isArray(PROJECTS_DATA)) {
    const list = [];
    for (const entry of PROJECTS_DATA) {
      if (!entry || typeof entry !== 'object') continue;
      if (Array.isArray(entry.projects)) {
        list.push(...entry.projects);
      } else if (Array.isArray(entry.items)) {
        list.push(...entry.items);
      } else {
        list.push(entry);
      }
    }
    return list.filter((item) => item && typeof item === 'object');
  }
  if (PROJECTS_DATA && typeof PROJECTS_DATA === 'object') {
    return Object.values(PROJECTS_DATA)
      .flatMap((group) => asArray(group))
      .filter((item) => item && typeof item === 'object');
  }
  return [];
}

/* -------------------------------------------------------------------------- */
/* Projects renderer                                                          */
/* -------------------------------------------------------------------------- */

const PROJECT_HIGHLIGHTS_DEFAULTS = {
  path: ['300+ cited claims', 'Rust / WASM matcher', 'Spanish uni guide'],
  daimiel: ['$0 full stack', '37x4 evals', 'Live ESPN + DuckDB'],
  beacon: ['Android + Web', 'Push-to-Talk AI', 'Remote Claude MCP'],
  club: ['400+ members', 'Founded Sep 2025', 'Madrid'],
};

function projectId(project) {
  const raw = String(project?.id ?? project?.slug ?? project?.name ?? project?.title ?? '')
    .trim()
    .toLowerCase();
  const slug = raw.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  if (!project?.id && slug.includes('club')) return 'club';
  return slug;
}

function renderStageFx(id) {
  if (id === 'path') {
    return `<div class="proj-stage-fx fx-compass" aria-hidden="true">
      <svg class="fx-compass-svg" viewBox="0 0 220 220" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle class="fx-compass-ring fx-compass-ring--outer" cx="110" cy="110" r="96" stroke="currentColor" stroke-width="1" stroke-dasharray="3 5" />
        <circle class="fx-compass-ring fx-compass-ring--mid" cx="110" cy="110" r="74" stroke="currentColor" stroke-width="1" />
        <circle class="fx-compass-ring fx-compass-ring--inner" cx="110" cy="110" r="52" stroke="currentColor" stroke-width="0.75" stroke-dasharray="2 4" />
        <line x1="110" y1="6" x2="110" y2="24" stroke="currentColor" stroke-width="1.5" />
        <line x1="110" y1="196" x2="110" y2="214" stroke="currentColor" stroke-width="1.5" />
        <line x1="6" y1="110" x2="24" y2="110" stroke="currentColor" stroke-width="1.5" />
        <line x1="196" y1="110" x2="214" y2="110" stroke="currentColor" stroke-width="1.5" />
        <line x1="37" y1="37" x2="47" y2="47" stroke="currentColor" stroke-width="1" />
        <line x1="173" y1="37" x2="183" y2="47" stroke="currentColor" stroke-width="1" />
        <line x1="37" y1="183" x2="47" y2="173" stroke="currentColor" stroke-width="1" />
        <line x1="173" y1="183" x2="183" y2="173" stroke="currentColor" stroke-width="1" />
        <text x="110" y="34" text-anchor="middle" fill="currentColor" font-size="9" font-weight="600" letter-spacing="1">N</text>
        <text x="110" y="191" text-anchor="middle" fill="currentColor" font-size="9" font-weight="600" letter-spacing="1">S</text>
        <text x="188" y="113" text-anchor="middle" fill="currentColor" font-size="9" font-weight="600" letter-spacing="1">E</text>
        <text x="32" y="113" text-anchor="middle" fill="currentColor" font-size="9" font-weight="600" letter-spacing="1">W</text>
      </svg>
    </div>`;
  }
  if (id === 'daimiel') {
    return `<div class="proj-stage-fx fx-eq" aria-hidden="true">
      <span></span><span></span><span></span><span></span><span></span><span></span><span></span>
    </div>`;
  }
  if (id === 'beacon') {
    return `<div class="proj-stage-fx fx-radar" aria-hidden="true">
      <span class="fx-radar-ring"></span>
      <span class="fx-radar-ring"></span>
      <span class="fx-radar-ring"></span>
      <span class="fx-radar-orbit"><span class="fx-radar-dot"></span></span>
    </div>`;
  }
  if (id === 'club') {
    return `<div class="proj-stage-fx fx-club" aria-hidden="true">
      <svg class="fx-club-svg" viewBox="0 0 280 180" fill="none" xmlns="http://www.w3.org/2000/svg">
        <line x1="-20" y1="180" x2="160" y2="0" stroke="currentColor" stroke-width="0.75" />
        <line x1="20" y1="180" x2="200" y2="0" stroke="currentColor" stroke-width="0.75" />
        <line x1="60" y1="180" x2="240" y2="0" stroke="currentColor" stroke-width="0.75" />
        <line x1="100" y1="180" x2="280" y2="0" stroke="currentColor" stroke-width="0.75" />
        <line x1="140" y1="180" x2="320" y2="0" stroke="currentColor" stroke-width="0.75" />
        <line x1="120" y1="180" x2="-60" y2="0" stroke="currentColor" stroke-width="0.75" />
        <line x1="180" y1="180" x2="0" y2="0" stroke="currentColor" stroke-width="0.75" />
        <line x1="240" y1="180" x2="60" y2="0" stroke="currentColor" stroke-width="0.75" />
        <line x1="300" y1="180" x2="120" y2="0" stroke="currentColor" stroke-width="0.75" />
        <rect x="44" y="24" width="192" height="132" stroke="currentColor" stroke-width="0.75" stroke-dasharray="3 5" />
      </svg>
    </div>`;
  }
  return '<div class="proj-stage-fx" aria-hidden="true"></div>';
}

function renderFeaturedProject(project, idx) {
  const p = project && typeof project === 'object' ? project : {};
  const id = projectId(p);
  const name = String(p.name ?? p.title ?? '');
  const subtitle = String(p.subtitle ?? p.sub ?? '');
  const description = String(p.description ?? p.desc ?? '');
  const logo = safeUrl(p.logo);
  const url = safeUrl(p.url ?? p.link ?? p.href ?? '');
  const ctaLabel = String(p.ctaLabel ?? p.urlLabel ?? p.linkLabel ?? 'Explore')
    .replace(/\s*\u2197\s*$/, '')
    .trim();

  const rawHighlights = asArray(p.highlights).map(itemLabel).filter(Boolean);
  const highlights = rawHighlights.length
    ? rawHighlights
    : asArray(PROJECT_HIGHLIGHTS_DEFAULTS[id]);
  const stack = asArray(p.stack ?? p.tags).map(itemLabel).filter(Boolean);
  const photos = asArray(p.photos ?? p.images ?? p.gallery)
    .map(normalizePhoto)
    .filter((photo) => photo.src);

  const stageHtml = `<div class="proj-stage">
    <div class="proj-stage-glare" aria-hidden="true"></div>
    ${renderStageFx(id)}
    <div class="proj-emblem">
      ${
        logo
          ? `<img class="proj-emblem-img" src="${esc(logo)}" alt="${esc(name)} logo" loading="lazy" decoding="async">`
          : ''
      }
    </div>
  </div>`;

  const metricsHtml = highlights.length
    ? `<p class="proj-metrics">${joinSlash(highlights)}</p>`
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

  const stackHtml = stack.length
    ? `<p class="proj-stack">${joinSlash(stack)}</p>`
    : '';

  const ctaHtml = url
    ? `<a class="proj-cta" href="${esc(url)}" target="_blank" rel="noopener noreferrer"><span class="proj-cta-label">${esc(ctaLabel)}</span><span class="proj-cta-arrow" aria-hidden="true">&#8599;</span></a>`
    : '';

  return `<article class="proj-card proj-card--featured" data-project="${esc(id)}" data-proj-index="${idx}" tabindex="0" role="listitem">
    ${stageHtml}
    <div class="proj-body">
      <h3 class="proj-name">${esc(name)}</h3>
      ${subtitle ? `<p class="proj-sub">${esc(subtitle)}</p>` : ''}
      ${metricsHtml}
      ${description ? `<p class="proj-desc">${esc(description)}</p>` : ''}
      ${stripHtml}
      ${stackHtml}
      ${ctaHtml}
    </div>
  </article>`;
}

function renderProjects() {
  const projects = allProjects();
  if (!projects.length) return '<p class="panel-empty">Projects coming soon.</p>';
  return `<div class="proj-showcase" role="list">${projects
    .map((project, idx) => renderFeaturedProject(project, idx))
    .join('')}</div>`;
}

/* -------------------------------------------------------------------------- */
/* Story renderers                                                            */
/* -------------------------------------------------------------------------- */

const TIMELINE_CITY_LABELS = {
  madrid: 'Madrid, Spain',
  cologne: 'Cologne, Germany',
  singapore: 'Singapore',
};

const TIMELINE_CAT_LABELS = {
  work: 'Work',
  study: 'Study',
  club: 'Club',
  now: 'Now',
};

const TIMELINE_LEGEND = [
  { cat: 'work', label: 'Work' },
  { cat: 'study', label: 'Study' },
  { cat: 'club', label: 'Club' },
  { cat: 'now', label: 'Now' },
];

function normalizeTimelineCity(raw, item) {
  const hay = `${raw ?? ''} ${item?.title ?? ''} ${item?.subtitle ?? ''}`.toLowerCase();
  if (hay.includes('singapore') || hay.includes('smu')) return 'singapore';
  if (hay.includes('cologne') || hay.includes('koln') || hay.includes('köln') || hay.includes('cbs')) {
    return 'cologne';
  }
  return 'madrid';
}

function normalizeTimelineCat(raw, item, idx) {
  const key = String(raw ?? '').trim().toLowerCase();
  if (key === 'study' || key === 'work' || key === 'club' || key === 'now') return key;
  const hay = `${item?.title ?? ''} ${item?.subtitle ?? ''}`.toLowerCase();
  if (hay.includes('singapore') || hay.includes('smu')) return 'now';
  if (hay.includes('club')) return 'club';
  if (hay.includes('kearney') || hay.includes('oliver wyman') || hay.includes('intern')) return 'work';
  if (idx === 5) return 'now';
  return 'study';
}

function getTimelineItems() {
  return asArray(STORY_DATA?.timeline)
    .filter(Boolean)
    .map((item, idx) => {
      const city = normalizeTimelineCity(item.city, item);
      const cat = normalizeTimelineCat(item.cat ?? item.category, item, idx);
      const year = String(item.year ?? '');
      const title = String(item.title ?? item.label ?? '');
      const subtitle = String(item.subtitle ?? item.sub ?? '');
      const note = String(item.note ?? item.description ?? subtitle);
      const cityLabel = String(item.cityLabel ?? TIMELINE_CITY_LABELS[city] ?? 'Madrid, Spain');
      return { year, title, subtitle, city, cityLabel, cat, note };
    });
}

function getDefaultTimelineIndex(items) {
  if (!items.length) return 0;
  const nowIdx = items.findIndex((item) => item.cat === 'now');
  if (nowIdx >= 0) return nowIdx;
  const sgIdx = items.findIndex((item) => item.city === 'singapore');
  if (sgIdx >= 0) return sgIdx;
  return Math.min(5, items.length - 1);
}

function renderTimelineSpotlightMarkup(item) {
  const catLabel = TIMELINE_CAT_LABELS[item.cat] || '';
  const metaLine = joinSlash([item.year, item.cityLabel, catLabel]);
  return `<p class="tl-spotlight-meta">${metaLine}</p>
    <h3 class="tl-spotlight-title">${esc(item.title)}</h3>
    ${item.note ? `<p class="tl-spotlight-note">${esc(item.note)}</p>` : ''}`;
}

function renderTimeline() {
  const items = getTimelineItems();
  if (!items.length) return '<p class="panel-empty">Timeline coming soon.</p>';

  const activeIdx = getDefaultTimelineIndex(items);
  const activeItem = items[activeIdx];
  const progressPct = items.length > 1 ? (activeIdx / (items.length - 1)) * 100 : 100;

  const nodesHtml = items
    .map((item, idx) => {
      const isTop = idx % 2 === 0;
      const isActive = idx === activeIdx;
      const showPulse = item.cat === 'now' || isActive;
      return `<button type="button" class="tl-node ${isTop ? 'is-top' : 'is-bottom'}${isActive ? ' is-active' : ''}" data-tl-cat="${esc(item.cat)}" data-tl-index="${idx}" aria-pressed="${isActive ? 'true' : 'false'}">
        <span class="tl-node-copy">
          ${item.year ? `<span class="tl-node-year">${esc(item.year)}</span>` : ''}
          <span class="tl-node-title">${esc(item.title)}</span>
          ${item.subtitle ? `<span class="tl-node-sub">${esc(item.subtitle)}</span>` : ''}
        </span>
        <span class="tl-stem" aria-hidden="true"></span>
        <span class="tl-dot" aria-hidden="true">${showPulse ? '<span class="tl-pulse"></span>' : ''}</span>
      </button>`;
    })
    .join('');

  const legendHtml = TIMELINE_LEGEND.map(
    (entry) =>
      `<span class="tl-legend-item" data-tl-cat="${esc(entry.cat)}"><span class="tl-legend-swatch" aria-hidden="true"></span><span>${esc(entry.label)}</span></span>`,
  ).join('');

  return `<section class="tl-shell" data-tl-default="${activeIdx}">
    <header class="tl-head">
      <div class="tl-head-copy">
        <span class="tl-head-title">Timeline</span>
        <span class="sep">/</span>
        <span class="tl-head-hint">Select any milestone or drag the globe</span>
      </div>
      <button type="button" class="tl-play-btn" data-tl-play="true" aria-pressed="false">&#9654; Play journey</button>
    </header>
    <div class="tl-stage">
      <div class="tl-globe-wrap">
        <canvas class="tl-globe-canvas" aria-label="Interactive 3D route globe showing Madrid, Cologne, and Singapore"></canvas>
        <div class="tl-city-pill" data-tl-city-pill="true">${esc(activeItem.cityLabel)}</div>
      </div>
      <div class="tl-main">
        <div class="tl-track-wrap" style="--tl-progress: ${progressPct.toFixed(2)}%">
          <div class="tl-line-bg" aria-hidden="true"></div>
          <div class="tl-line-fill" data-tl-fill="true" style="width: ${progressPct.toFixed(2)}%" aria-hidden="true"></div>
          <div class="tl-nodes">${nodesHtml}</div>
        </div>
        <div class="tl-spotlight" data-tl-spotlight="true" aria-live="polite">
          ${renderTimelineSpotlightMarkup(activeItem)}
        </div>
      </div>
    </div>
    <footer class="tl-legend" aria-label="Timeline categories">${legendHtml}</footer>
  </section>`;
}

function renderExperience() {
  const items = asArray(STORY_DATA?.experience).filter(Boolean);
  if (!items.length) return '<p class="panel-empty">Experience coming soon.</p>';

  return `<div class="story-grid story-grid--exp">${items
    .map((exp) => {
      const company = String(exp.company ?? '');
      const logo = safeUrl(exp.logo);
      const role = String(exp.role ?? '');
      const period = String(exp.period ?? exp.dates ?? '');
      const location = String(exp.location ?? '');
      const summary = String(exp.summary ?? exp.description ?? '');
      const highlights = asArray(exp.highlights ?? exp.bullets)
        .map(itemLabel)
        .filter(Boolean);

      const metaLine = joinSlash([period, location]);

      const stageHtml = `<div class="story-stage story-stage--logo">
        ${
          logo
            ? `<div class="exp-logo-wrap"><img class="exp-logo-img" src="${esc(logo)}" alt="${esc(company)} logo" loading="lazy" decoding="async"></div>`
            : ''
        }
      </div>`;

      return `<article class="story-card exp-card">
        ${stageHtml}
        <div class="story-card-body">
          ${company ? `<h3 class="exp-company">${esc(company)}</h3>` : ''}
          ${role ? `<p class="exp-role">${esc(role)}</p>` : ''}
          ${metaLine ? `<p class="story-meta-line exp-meta">${metaLine}</p>` : ''}
          ${summary ? `<p class="exp-summary">${esc(summary)}</p>` : ''}
          ${
            highlights.length
              ? `<ul class="exp-highlights">${highlights.map((line) => `<li>${esc(line)}</li>`).join('')}</ul>`
              : ''
          }
        </div>
      </article>`;
    })
    .join('')}</div>`;
}

function renderEducation() {
  const items = asArray(STORY_DATA?.education).filter(Boolean);
  if (!items.length) return '<p class="panel-empty">Education coming soon.</p>';

  return `<div class="story-grid story-grid--edu">${items
    .map((edu) => {
      const school = String(edu.school ?? edu.university ?? '');
      const location = String(edu.location ?? '');
      const logo = safeUrl(edu.logo);
      const photo = safeUrl(edu.photo ?? edu.image ?? '');
      const caption = [school, location].filter(Boolean).join(', ') || school || 'Campus';
      const period = String(edu.period ?? edu.dates ?? '');
      const grade = String(edu.grade ?? '');
      const program = String(edu.program ?? edu.degree ?? '');
      const courses = asArray(edu.courses ?? edu.highlights ?? edu.notes)
        .map(itemLabel)
        .filter(Boolean);

      const photoHtml = photo
        ? `<button type="button" class="edu-photo" data-lightbox-src="${esc(photo)}" data-lightbox-caption="${esc(caption)}" aria-label="View photo: ${esc(caption)}">
            <img src="${esc(photo)}" alt="${esc(caption)} campus" loading="lazy" decoding="async">
          </button>`
        : '';

      const metaLine = joinSlash([location, period, grade]);
      const coursesLine = joinSlash(courses);

      return `<article class="story-card edu-card">
        ${photoHtml}
        <div class="story-card-body edu-body">
          <div class="edu-head">
            ${logo ? `<span class="edu-logo"><img src="${esc(logo)}" alt="${esc(school)} logo" loading="lazy" decoding="async"></span>` : ''}
            <h3 class="edu-school">${esc(school)}</h3>
          </div>
          ${metaLine ? `<p class="story-meta-line edu-meta">${metaLine}</p>` : ''}
          ${program ? `<p class="edu-program">${esc(program)}</p>` : ''}
          ${coursesLine ? `<p class="story-meta-line edu-courses">${coursesLine}</p>` : ''}
        </div>
      </article>`;
    })
    .join('')}</div>`;
}

function renderOffCourt() {
  const off = STORY_DATA?.offCourt ?? {};
  const email = String(SITE_CONFIG?.email ?? '');
  const linkedin = safeUrl(SITE_CONFIG?.linkedinUrl ?? SITE_CONFIG?.linkedin ?? '');
  const github = safeUrl(SITE_CONFIG?.githubUrl ?? SITE_CONFIG?.github ?? '');
  const coreStack = asArray(off.coreStack).map(itemLabel).filter(Boolean);
  const languages = asArray(off.languages).map(itemLabel).filter(Boolean);

  let paragraphs = asArray(off.paragraphs)
    .map((p) => String(p ?? '').trim())
    .filter(Boolean);

  if (!paragraphs.length) {
    const fallbackGroups = [off.basketball, off.beyondTheCourt ?? off.beyond]
      .map((block) =>
        asArray(block && typeof block === 'object' && !Array.isArray(block) ? block.items : block)
          .map(itemLabel)
          .filter(Boolean)
          .join('. '),
      )
      .filter(Boolean);
    paragraphs = fallbackGroups;
  }

  const paragraphsHtml = paragraphs
    .map((paragraph) => `<p>${renderInlineBold(paragraph)}</p>`)
    .join('');

  const contactLinks = [
    linkedin
      ? `<a class="contact-link" href="${esc(linkedin)}" target="_blank" rel="noopener noreferrer">LinkedIn &#8599;</a>`
      : '',
    github
      ? `<a class="contact-link" href="${esc(github)}" target="_blank" rel="noopener noreferrer">GitHub &#8599;</a>`
      : '',
    email
      ? `<button type="button" class="contact-copy" data-copy-email="true" title="${esc(email)}" aria-label="Copy email address ${esc(email)} to clipboard">Copy email</button>`
      : '',
  ]
    .filter(Boolean)
    .join('');

  const hasFooter = coreStack.length || languages.length || contactLinks;

  return `<article class="offcourt-editorial">
    ${paragraphsHtml ? `<div class="offcourt-prose">${paragraphsHtml}</div>` : ''}
    ${
      hasFooter
        ? `<div class="offcourt-divider" aria-hidden="true"></div>
          <footer class="offcourt-footer">
            ${
              coreStack.length
                ? `<div class="offcourt-group">
                    <h3 class="offcourt-title">Core Stack</h3>
                    <p class="story-meta-line">${joinSlash(coreStack)}</p>
                  </div>`
                : ''
            }
            ${
              languages.length
                ? `<div class="offcourt-group">
                    <h3 class="offcourt-title">Languages</h3>
                    <p class="story-meta-line">${joinSlash(languages)}</p>
                  </div>`
                : ''
            }
            ${
              contactLinks
                ? `<div class="offcourt-group offcourt-contact">
                    <h3 class="offcourt-title">Contact</h3>
                    <div class="contact-row">${contactLinks}</div>
                  </div>`
                : ''
            }
          </footer>`
        : ''
    }
  </article>`;
}

const STORY_TABS = [
  { id: 'timeline', label: 'Timeline', render: renderTimeline },
  { id: 'experience', label: 'Experience', render: renderExperience },
  { id: 'education', label: 'Education', render: renderEducation },
  { id: 'off-court', label: 'Off the Court', render: renderOffCourt },
];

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
  innerEl.className = 'panel-inner panel-inner--wide';
  innerEl.setAttribute('role', 'dialog');
  innerEl.setAttribute('aria-modal', 'true');

  const lightboxEl = document.createElement('div');
  lightboxEl.className = 'lightbox';
  lightboxEl.setAttribute('role', 'dialog');
  lightboxEl.setAttribute('aria-modal', 'true');
  lightboxEl.setAttribute('aria-hidden', 'true');
  lightboxEl.setAttribute('aria-label', 'Photo preview');
  lightboxEl.innerHTML = `
    <button type="button" class="lightbox-close" data-lightbox-close="true" aria-label="Close photo">&times;</button>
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
  let cleanupTimeline = null;

  function teardownTimeline() {
    if (typeof cleanupTimeline === 'function') {
      cleanupTimeline();
      cleanupTimeline = null;
    }
  }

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

  /* ------------------------- Showcase tilt/focus ---------------------- */

  function resetCardTilt(card) {
    if (!card) return;
    card.style.setProperty('--rx', '0deg');
    card.style.setProperty('--ry', '0deg');
    card.style.setProperty('--px', '0px');
    card.style.setProperty('--py', '0px');
  }

  function toggleShowcaseFocus(showcaseEl, card) {
    if (!showcaseEl || !card) return;
    const wasFocused = card.classList.contains('is-focused');
    showcaseEl.querySelectorAll('.proj-card--featured.is-focused').forEach((el) => {
      el.classList.remove('is-focused');
    });
    if (wasFocused) {
      showcaseEl.classList.remove('has-focus');
    } else {
      card.classList.add('is-focused');
      showcaseEl.classList.add('has-focus');
    }
  }

  function bindShowcaseInteractions(showcaseEl) {
    if (!showcaseEl) return;
    const reducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let activeTiltCard = null;

    if (!reducedMotion) {
      showcaseEl.addEventListener('pointermove', (event) => {
        const target = event.target instanceof Element ? event.target : null;
        const card = target ? target.closest('.proj-card--featured') : null;

        if (activeTiltCard && activeTiltCard !== card) {
          resetCardTilt(activeTiltCard);
        }
        activeTiltCard = card;
        if (!card) return;

        const rect = card.getBoundingClientRect();
        if (!rect.width || !rect.height) return;

        const x = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
        const y = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height));

        card.style.setProperty('--mx', `${(x * 100).toFixed(2)}%`);
        card.style.setProperty('--my', `${(y * 100).toFixed(2)}%`);
        card.style.setProperty('--rx', `${((0.5 - y) * 9).toFixed(2)}deg`);
        card.style.setProperty('--ry', `${((x - 0.5) * 11).toFixed(2)}deg`);
        card.style.setProperty('--px', `${((x - 0.5) * 16).toFixed(2)}px`);
        card.style.setProperty('--py', `${((y - 0.5) * 12).toFixed(2)}px`);
      });

      const clearTilt = () => {
        resetCardTilt(activeTiltCard);
        activeTiltCard = null;
      };

      showcaseEl.addEventListener('pointerleave', clearTilt);
      showcaseEl.addEventListener('pointercancel', clearTilt);
    }

    showcaseEl.addEventListener('click', (event) => {
      const target = event.target instanceof Element ? event.target : null;
      if (!target) return;
      if (target.closest('.proj-cta, a, button')) return;
      const card = target.closest('.proj-card--featured');
      if (!card || !showcaseEl.contains(card)) return;
      toggleShowcaseFocus(showcaseEl, card);
    });
  }

  /* ----------------------------- Timeline ----------------------------- */

  function bindTimelineInteractions(shellEl) {
    if (!shellEl) return null;
    const items = getTimelineItems();
    if (!items.length) return null;

    const canvas = shellEl.querySelector('.tl-globe-canvas');
    const trackWrap = shellEl.querySelector('.tl-track-wrap');
    const fillEl = shellEl.querySelector('[data-tl-fill]');
    const pillEl = shellEl.querySelector('[data-tl-city-pill]');
    const spotlightEl = shellEl.querySelector('[data-tl-spotlight]');
    const playBtn = shellEl.querySelector('[data-tl-play]');
    const nodeEls = Array.from(shellEl.querySelectorAll('.tl-node'));

    let activeIndex = Number(shellEl.dataset.tlDefault);
    if (!Number.isFinite(activeIndex) || activeIndex < 0 || activeIndex >= items.length) {
      activeIndex = getDefaultTimelineIndex(items);
    }

    const globe = mountTimelineGlobe(canvas, { initialCity: items[activeIndex].city });

    let playTimer = 0;
    let fadeTimer = 0;
    let isPlaying = false;

    function syncPlayButton() {
      if (!playBtn) return;
      playBtn.classList.toggle('is-playing', isPlaying);
      playBtn.setAttribute('aria-pressed', isPlaying ? 'true' : 'false');
      playBtn.innerHTML = isPlaying ? '&#9208; Pause' : '&#9654; Play journey';
    }

    function stopAutoplay() {
      if (playTimer) {
        window.clearInterval(playTimer);
        playTimer = 0;
      }
      if (isPlaying) {
        isPlaying = false;
        syncPlayButton();
      }
    }

    function selectMilestone(index) {
      const clamped = Math.max(0, Math.min(items.length - 1, index));
      const item = items[clamped];
      activeIndex = clamped;

      const pct = items.length > 1 ? (clamped / (items.length - 1)) * 100 : 100;
      if (trackWrap) trackWrap.style.setProperty('--tl-progress', `${pct.toFixed(2)}%`);
      if (fillEl) fillEl.style.width = `${pct.toFixed(2)}%`;
      if (pillEl) pillEl.textContent = item.cityLabel;

      nodeEls.forEach((btn, idx) => {
        const isActive = idx === clamped;
        btn.classList.toggle('is-active', isActive);
        btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
        const dotEl = btn.querySelector('.tl-dot');
        if (dotEl) {
          const shouldPulse = isActive || btn.dataset.tlCat === 'now';
          const existingPulse = dotEl.querySelector('.tl-pulse');
          if (shouldPulse && !existingPulse) {
            const pulseSpan = document.createElement('span');
            pulseSpan.className = 'tl-pulse';
            dotEl.appendChild(pulseSpan);
          } else if (!shouldPulse && existingPulse) {
            existingPulse.remove();
          }
        }
      });

      if (spotlightEl) {
        if (fadeTimer) {
          window.clearTimeout(fadeTimer);
          fadeTimer = 0;
        }
        spotlightEl.classList.add('is-fading');
        fadeTimer = window.setTimeout(() => {
          fadeTimer = 0;
          spotlightEl.innerHTML = renderTimelineSpotlightMarkup(item);
          spotlightEl.classList.remove('is-fading');
        }, 120);
      }

      globe.focusCity(item.city);
    }

    function startAutoplay() {
      stopAutoplay();
      isPlaying = true;
      syncPlayButton();
      let step = 0;
      selectMilestone(step);
      playTimer = window.setInterval(() => {
        step += 1;
        if (step >= items.length) {
          stopAutoplay();
          return;
        }
        selectMilestone(step);
      }, 2200);
    }

    function onShellClick(event) {
      const target = event.target instanceof Element ? event.target : null;
      if (!target) return;

      const playTrigger = target.closest('[data-tl-play]');
      if (playTrigger && shellEl.contains(playTrigger)) {
        if (isPlaying) stopAutoplay();
        else startAutoplay();
        return;
      }

      const nodeBtn = target.closest('.tl-node');
      if (nodeBtn && shellEl.contains(nodeBtn)) {
        stopAutoplay();
        const idx = Number(nodeBtn.dataset.tlIndex);
        if (Number.isFinite(idx)) selectMilestone(idx);
      }
    }

    shellEl.addEventListener('click', onShellClick);

    return () => {
      stopAutoplay();
      if (fadeTimer) {
        window.clearTimeout(fadeTimer);
        fadeTimer = 0;
      }
      shellEl.removeEventListener('click', onShellClick);
      globe.dispose();
    };
  }

  /* ------------------------------- Views ------------------------------ */

  function activateStoryTab(index, { focus = false } = {}) {
    if (!state || !contentEl || !state.tabs.length) return;
    teardownTimeline();
    const tabs = state.tabs;
    const nextIndex = ((index % tabs.length) + tabs.length) % tabs.length;
    state.activeIndex = nextIndex;
    const activeTab = tabs[nextIndex];

    innerEl.querySelectorAll('.story-tab').forEach((button, i) => {
      const active = i === nextIndex;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-selected', active ? 'true' : 'false');
      button.tabIndex = active ? 0 : -1;
      if (active && focus) button.focus({ preventScroll: true });
    });

    contentEl.setAttribute('aria-labelledby', `story-tab-${nextIndex}`);
    contentEl.innerHTML = activeTab.render();
    contentEl.scrollTop = 0;
    if (typeof innerEl.scrollTo === 'function') innerEl.scrollTo({ top: 0 });

    if (activeTab.id === 'timeline') {
      const tlShell = contentEl.querySelector('.tl-shell');
      if (tlShell) cleanupTimeline = bindTimelineInteractions(tlShell);
    }
  }

  function renderShell() {
    if (!state) return;
    teardownTimeline();
    const section = SECTIONS[state.sectionId];
    const isStory = state.sectionId === 'story';

    innerEl.classList.add('panel-inner--wide');
    innerEl.setAttribute('aria-label', section.title);

    const tabsHtml = isStory
      ? `<nav class="story-tabs" role="tablist" aria-label="${esc(section.title)} sections">
          ${state.tabs
            .map(
              (tab, index) =>
                `<button type="button" class="story-tab" role="tab" id="story-tab-${index}" aria-controls="panel-content" aria-selected="false" tabindex="-1" data-tab-index="${index}">${esc(tab.label)}</button>`,
            )
            .join('')}
        </nav>`
      : '';

    const contentRole = isStory ? ' role="tabpanel"' : '';

    innerEl.innerHTML = `
      <header class="panel-head">
        <div class="panel-heading">
          <h2 class="panel-title">${esc(section.title)}</h2>
        </div>
        <button type="button" class="panel-close" data-panel-close="true">Esc / Back</button>
      </header>
      ${tabsHtml}
      <div class="panel-content" id="panel-content"${contentRole} tabindex="-1"></div>`;

    contentEl = innerEl.querySelector('.panel-content');

    if (isStory) {
      activateStoryTab(0);
    } else {
      contentEl.innerHTML = renderProjects();
      const showcaseEl = contentEl.querySelector('.proj-showcase');
      if (showcaseEl) bindShowcaseInteractions(showcaseEl);
      contentEl.scrollTop = 0;
    }
  }

  /* ------------------------------ Actions ----------------------------- */

  function open(sectionId) {
    if (!Object.prototype.hasOwnProperty.call(SECTIONS, sectionId)) return;

    closeLightbox();
    teardownTimeline();

    state = {
      sectionId,
      tabs: sectionId === 'story' ? STORY_TABS : [],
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
    teardownTimeline();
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
    else onToast('Could not copy email, copy it manually');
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

    const tabButton = target.closest('.story-tab');
    if (tabButton && innerEl.contains(tabButton)) {
      activateStoryTab(Number(tabButton.dataset.tabIndex) || 0);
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

    if (
      (event.key === 'Enter' || event.key === ' ') &&
      target.classList.contains('proj-card--featured')
    ) {
      const showcaseEl = target.closest('.proj-showcase');
      if (showcaseEl) {
        event.preventDefault();
        toggleShowcaseFocus(showcaseEl, target);
      }
      return;
    }

    const tabButton = target.closest('.story-tab');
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
    activateStoryTab(nextIndex, { focus: true });
  });

  window.addEventListener(
    'keydown',
    (event) => {
      if (!isOpen()) return;

      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        if (isLightboxOpen()) closeLightbox();
        else close();
        return;
      }

      if (
        !isLightboxOpen() &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey &&
        (event.key === '1' || event.key === '2' || event.key === '3' || event.key === '4')
      ) {
        const activeTag = document.activeElement?.tagName;
        if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') return;
        const showcaseEl = contentEl?.querySelector('.proj-showcase');
        if (!showcaseEl) return;
        const idx = Number(event.key) - 1;
        const card = showcaseEl.querySelector(`.proj-card--featured[data-proj-index="${idx}"]`);
        if (!card) return;
        event.preventDefault();
        toggleShowcaseFocus(showcaseEl, card);
      }
    },
    true,
  );

  return { open, close, isOpen };
}
