/**
 * My Story: one continuous read instead of four half-empty tabs.
 *
 *   1. Journey        milestones scroll past a globe that flies to each city
 *   2. Off the Court  three notes; each one draws the next pass of a play
 *   3. Contact        stack, languages and links
 *
 * renderStory() returns markup, bindStory(scroller) wires it and returns a cleanup.
 */

import { SITE_CONFIG, STORY_DATA } from './data.js';
import { esc, inlineBold, safeUrl } from './html.js';
import { mountGlobe } from './globe.js';

const CITY_LABELS = {
  madrid: 'Madrid, Spain',
  cologne: 'Cologne, Germany',
  singapore: 'Singapore',
};

const FILTERS = [
  { id: 'all', label: 'Everything' },
  { id: 'work', label: 'Work' },
  { id: 'study', label: 'Study' },
  { id: 'club', label: 'Club' },
];

/** In-page sections, also used to build the panel's navigation. */
export const STORY_SECTIONS = [
  { id: 'journey', label: 'Journey' },
  { id: 'off-court', label: 'Off the Court' },
  { id: 'contact', label: 'Contact' },
];

/* ------------------------------- Markup -------------------------------- */

function renderStop(stop, i) {
  const photos = (stop.photos ?? [])
    .map((p) => `<button type="button" class="photo-thumb" data-lightbox-src="${esc(safeUrl(p.src))}" data-lightbox-caption="${esc(p.caption)}" aria-label="View photo: ${esc(p.caption)}">
        <img src="${esc(safeUrl(p.src))}" alt="${esc(p.caption)}" loading="lazy" decoding="async">
      </button>`)
    .join('');
  const points = (stop.points ?? []).map((line) => `<li>${esc(line)}</li>`).join('');

  return `<li class="stop" data-cat="${esc(stop.category)}" data-city="${esc(stop.city)}" data-index="${i}">
    <p class="stop-when">${esc(stop.period)}</p>
    <div class="stop-head">
      ${stop.logo ? `<span class="stop-logo"><img src="${esc(safeUrl(stop.logo))}" alt="" loading="lazy" decoding="async"></span>` : ''}
      <div class="stop-titles">
        <h4 class="stop-title">${esc(stop.title)}</h4>
        <p class="stop-role">${esc(stop.role)}</p>
      </div>
      ${stop.figure ? `<p class="stop-figure"><b>${esc(stop.figure.value)}</b> <span>${esc(stop.figure.label)}</span></p>` : ''}
    </div>
    ${stop.note ? `<p class="stop-note">${esc(stop.note)}</p>` : ''}
    ${points ? `<ul class="stop-points">${points}</ul>` : ''}
    ${photos ? `<div class="stop-photos" data-count="${stop.photos.length}">${photos}</div>` : ''}
  </li>`;
}

function renderJourney() {
  const stops = STORY_DATA.journey;
  return `<section class="journey" data-section="journey" aria-labelledby="journey-title">
    <div class="journey-stage">
      <canvas class="journey-globe" aria-hidden="true"></canvas>
      <p class="journey-place" aria-hidden="true">
        <b data-year>${esc(stops[0].year)}</b>
        <span data-city-label>${esc(CITY_LABELS[stops[0].city])}</span>
      </p>
    </div>
    <div class="journey-main">
      <h3 class="visually-hidden" id="journey-title">Journey</h3>
      <div class="journey-tools">
        <div class="journey-filters" role="group" aria-label="Filter milestones">
          ${FILTERS.map((f, i) => `<button type="button" class="chip" data-filter="${f.id}" aria-pressed="${i === 0}">${f.label}</button>`).join('')}
        </div>
        <button type="button" class="chip chip--play" data-play aria-pressed="false">Play</button>
      </div>
      <ol class="journey-list">${stops.map(renderStop).join('')}</ol>
    </div>
  </section>`;
}

/** Half court to scale (20 units per metre) with a three-step play on top. */
const COURT = `<svg class="court" viewBox="-6 -6 312 298" fill="none" aria-hidden="true">
  <g class="court-lines">
    <path d="M0 0H300V280H0Z"/>
    <path d="M101 0V116H199V0M114 116A36 36 0 0 0 186 116"/>
    <path d="M114 116A36 36 0 0 1 186 116" stroke-dasharray="5 6"/>
    <path d="M18 0V59.8A135 135 0 0 0 282 59.8V0"/>
    <path d="M125 31.5A25 25 0 0 0 175 31.5M114 280A36 36 0 0 1 186 280"/>
    <path d="M132 24H168" stroke-width="3"/>
  </g>
  <circle class="court-hoop" cx="150" cy="31.5" r="4.6"/>
  <g class="court-them">
    <path d="M143 205l10 10m0-10l-10 10M214 138l10 10m0-10l-10 10M70 92l10 10m0-10l-10 10"/>
  </g>
  <defs>
    <mask id="pass-reveal" maskUnits="userSpaceOnUse" x="-6" y="-6" width="312" height="298">
      <path class="play-line" data-step="1" pathLength="1" d="M240 168C190 128 110 96 50 106" stroke="#fff" stroke-width="12"/>
    </mask>
  </defs>
  <path class="play-line play-dribble" data-step="0" pathLength="1" d="M150 238c12-9 18 6 28-5s14 3 24-8 12 1 20-13 6-22 16-34"/>
  <path class="play-pass" d="M240 168C190 128 110 96 50 106" mask="url(#pass-reveal)"/>
  <path class="play-line play-shot" data-step="2" pathLength="1" d="M42 98C62 34 112 4 147 27"/>
  <g class="court-us">
    <circle cx="150" cy="238" r="9"/><circle cx="246" cy="172" r="9"/><circle cx="42" cy="106" r="9"/>
  </g>
</svg>`;

function renderOffCourt() {
  const notes = STORY_DATA.offCourt.notes
    .map((note, i) => `<div class="note" data-note="${i}">
        <h4 class="note-title">${esc(note.title)}</h4>
        <p>${inlineBold(note.text)}</p>
      </div>`)
    .join('');
  return `<section class="offcourt" data-section="off-court" aria-labelledby="offcourt-title">
    <div class="offcourt-text">
      <h3 class="story-heading" id="offcourt-title">Off the Court</h3>
      ${notes}
    </div>
    <div class="offcourt-board">${COURT}</div>
  </section>`;
}

function renderContact() {
  const { coreStack, languages } = STORY_DATA.offCourt;
  const link = (href, label) => `<a class="contact-item" href="${esc(safeUrl(href))}" target="_blank" rel="noopener noreferrer"><span>${label}</span><i aria-hidden="true">&#8599;&#xFE0E;</i></a>`;
  return `<section class="contact" data-section="contact" aria-labelledby="contact-title">
    <dl class="contact-facts">
      <div><dt>Core stack</dt><dd>${coreStack.map(esc).join(', ')}</dd></div>
      <div><dt>Languages</dt><dd>${languages.map(esc).join(', ')}</dd></div>
    </dl>
    <h3 class="story-heading" id="contact-title">Contact</h3>
    <div class="contact-list">
      <button type="button" class="contact-item" data-copy-email><span>${esc(SITE_CONFIG.email)}</span><i>Copy</i></button>
      ${link(SITE_CONFIG.linkedinUrl, 'LinkedIn')}
      ${link(SITE_CONFIG.githubUrl, 'GitHub')}
    </div>
  </section>`;
}

export function renderStory() {
  return `<div class="story">${renderJourney()}${renderOffCourt()}${renderContact()}</div>`;
}

/* ------------------------------ Behaviour ------------------------------ */

/**
 * @param {HTMLElement} scroller The panel's scroll container.
 * @param {{ onSection?: (id: string) => void }} [handlers]
 */
export function bindStory(scroller, { onSection = () => {} } = {}) {
  const reduced = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const behavior = reduced ? 'auto' : 'smooth';
  const $ = (sel) => scroller.querySelector(sel);
  const stops = [...scroller.querySelectorAll('.stop')];
  const sections = [...scroller.querySelectorAll('[data-section]')];
  const list = $('.journey-list');
  const stage = $('.journey-stage');
  const yearEl = $('[data-year]');
  const cityEl = $('[data-city-label]');
  const playBtn = $('[data-play]');
  const globe = mountGlobe($('.journey-globe'), { initialCity: STORY_DATA.journey[0].city });

  let active = -1;
  let section = '';
  let queued = 0;
  let playTimer = 0;

  const shown = () => stops.filter((el) => !el.hidden);
  /** On phones the globe is a strip pinned above the list, so content starts below it. */
  const stageOnTop = () => stage.offsetWidth > scroller.clientWidth * 0.7;
  const inset = () => (stageOnTop() ? stage.offsetHeight : 0);

  function setActive(el) {
    const index = Number(el.dataset.index);
    if (index === active) return;
    active = index;
    const stop = STORY_DATA.journey[index];
    stops.forEach((s) => s.classList.toggle('is-active', s === el));
    globe.focusCity(stop.city);
    [[yearEl, stop.year], [cityEl, CITY_LABELS[stop.city]]].forEach(([node, text]) => {
      if (node.textContent === text) return;
      node.textContent = text;
      if (!reduced) {
        node.animate(
          [{ opacity: 0, transform: 'translateY(0.35em)' }, { opacity: 1, transform: 'none' }],
          { duration: 420, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
        );
      }
    });
  }

  function sync() {
    queued = 0;
    const box = scroller.getBoundingClientRect();
    const line = box.top + inset() + (box.height - inset()) * 0.36;
    const visible = shown();
    const current = visible.filter((el) => el.getBoundingClientRect().top <= line).pop() ?? visible[0];
    if (current) setActive(current);

    const rail = list.getBoundingClientRect();
    list.style.setProperty('--read', Math.min(1, Math.max(0, (line - rail.top) / rail.height)).toFixed(4));

    // The last section is short, so reaching the end of the scroll counts as being in it.
    const atEnd = scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 4;
    const here = atEnd
      ? sections[sections.length - 1]
      : sections.filter((s) => s.getBoundingClientRect().top <= box.top + box.height * 0.4).pop() ?? sections[0];
    if (here.dataset.section !== section) {
      section = here.dataset.section;
      onSection(section);
    }
  }
  const onScroll = () => { queued ||= requestAnimationFrame(sync); };

  const scrollToEl = (el, gap) => scroller.scrollTo({
    top: scroller.scrollTop + el.getBoundingClientRect().top - scroller.getBoundingClientRect().top - gap,
    behavior,
  });
  const scrollToStop = (el) => scrollToEl(el, inset() + (scroller.clientHeight - inset()) * 0.2);

  function stopPlaying() {
    if (!playTimer) return;
    clearInterval(playTimer);
    playTimer = 0;
    playBtn.textContent = 'Play';
    playBtn.setAttribute('aria-pressed', 'false');
  }

  function startPlaying() {
    const route = shown();
    let i = 0;
    playBtn.textContent = 'Pause';
    playBtn.setAttribute('aria-pressed', 'true');
    scrollToStop(route[0]);
    playTimer = setInterval(() => {
      i += 1;
      if (i >= route.length) stopPlaying();
      else scrollToStop(route[i]);
    }, 3200);
  }

  function applyFilter(id) {
    stopPlaying();
    scroller.querySelectorAll('[data-filter]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.filter === id)));
    stops.forEach((el) => { el.hidden = id !== 'all' && el.dataset.cat !== id; });
    if (!reduced) {
      shown().forEach((el, i) => el.animate(
        [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }],
        { duration: 380, delay: i * 45, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'backwards' },
      ));
    }
    sync();
  }

  function onClick(e) {
    const filter = e.target.closest('[data-filter]');
    if (filter) applyFilter(filter.dataset.filter);
    else if (e.target.closest('[data-play]')) {
      if (playTimer) stopPlaying();
      else startPlaying();
    }
  }
  const onKey = (e) => { if (/^(Arrow|Page|Home|End| )/.test(e.key) && !e.target.closest('[data-play]')) stopPlaying(); };

  // Each note draws its step of the play the first time it is read.
  const notes = [...scroller.querySelectorAll('.note')];
  const court = $('.court');
  const drawStep = (i) => {
    court.querySelectorAll(`[data-step="${i}"]`).forEach((p) => p.classList.add('is-drawn'));
    if (i === 2) court.classList.add('is-scored');
  };
  const noteObserver = new IntersectionObserver((entries) => {
    entries.forEach(({ target, isIntersecting }) => {
      if (!isIntersecting) return;
      noteObserver.unobserve(target);
      const i = Number(target.dataset.note);
      // Notes can arrive together on tall screens; the play still runs in order.
      setTimeout(() => drawStep(i), reduced ? 0 : i * 650);
    });
  }, { root: scroller, rootMargin: '0px 0px -22% 0px' });
  // Stacked layout: the court is gone by the time you read the notes, so run the play on sight.
  const board = $('.offcourt-board');
  const stacked = board.offsetWidth > scroller.clientWidth * 0.5 || stageOnTop();
  const boardObserver = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    boardObserver.disconnect();
    notes.forEach((_, i) => setTimeout(() => drawStep(i), reduced ? 0 : i * 800));
  }, { root: scroller, threshold: 0.6 });
  if (stacked) boardObserver.observe(board);
  else notes.forEach((n) => noteObserver.observe(n));

  scroller.addEventListener('scroll', onScroll, { passive: true });
  scroller.addEventListener('click', onClick);
  scroller.addEventListener('keydown', onKey);
  scroller.addEventListener('wheel', stopPlaying, { passive: true });
  scroller.addEventListener('touchstart', stopPlaying, { passive: true });
  const resizeObserver = new ResizeObserver(onScroll);
  resizeObserver.observe(scroller);
  sync();

  return {
    goTo(id) {
      stopPlaying();
      const el = sections.find((s) => s.dataset.section === id);
      if (el) scrollToEl(el, 0);
    },
    dispose() {
      stopPlaying();
      cancelAnimationFrame(queued);
      noteObserver.disconnect();
      boardObserver.disconnect();
      resizeObserver.disconnect();
      scroller.removeEventListener('scroll', onScroll);
      scroller.removeEventListener('click', onClick);
      scroller.removeEventListener('keydown', onKey);
      scroller.removeEventListener('wheel', stopPlaying);
      scroller.removeEventListener('touchstart', stopPlaying);
      globe.dispose();
    },
  };
}
