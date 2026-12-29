import { SITE_CONFIG, HANGING_PHOTOS, FRAMED_PHOTOS } from './data.js';
import { LOCKERS, createLockerRoom } from './lockerRoom.js';
import { createPanel } from './panel.js';

const stage = document.getElementById('stage');
const chrome = document.querySelectorAll('.stage > :not(canvas)');
const nm = document.getElementById('locker-name');
const hintEl = document.getElementById('locker-hint');
const btnPrev = document.getElementById('btn-prev');
const btnNext = document.getElementById('btn-next');
const btnOpen = document.getElementById('btn-open');
const viewToggle = document.getElementById('view-toggle');
const toastEl = document.getElementById('toast');
const panelRoot = document.getElementById('panel-root');

let toastTimer = null;
function showToast(msg) {
  if (!toastEl) return;
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2400);
}

let room = null;
let roomUnavailable = false;
let returnFocus = null;

const is2D = () => document.body.classList.contains('mode-2d');

/** The room only runs while it is the thing on screen, never behind an overlay. */
function syncRoom() {
  const covered = panel.isOpen() || panel.isLightboxOpen();
  room?.setPaused(is2D() || covered);
  chrome.forEach((el) => { el.inert = covered; });
}

const panel = createPanel(panelRoot, {
  onClose: () => {
    room?.resetToBrowse();
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    syncRoom();
    returnFocus?.focus({ preventScroll: true });
    returnFocus = null;
  },
  onToast: showToast,
  onLightbox: syncRoom,
});

/**
 * Open a panel section and pause the locker room behind it so the locker room
 * and the Story globe never render at the same time.
 */
function openPanel(sectionId) {
  if (!sectionId) return;
  const { activeElement } = document;
  returnFocus = activeElement === document.body ? null : activeElement;
  panel.open(sectionId);
  syncRoom();
  if (panel.isOpen()) {
    history.replaceState(null, '', `#${sectionId}`);
  }
}

function setMode2D(enabled) {
  document.body.classList.toggle('mode-2d', enabled);
  syncRoom();
  if (viewToggle) {
    viewToggle.textContent = enabled ? '3D room' : '2D view';
    viewToggle.setAttribute('aria-pressed', String(enabled));
  }
}

let shownIndex = 1;
/** Swap the locker name, sliding it in from the side the selection moved to. */
function showLocker(locker) {
  const index = LOCKERS.findIndex((l) => l.id === locker.id);
  // Going past either end wraps around, but should still feel like one step.
  const step = Math.sign(index - shownIndex) * (Math.abs(index - shownIndex) > 1 ? -1 : 1);
  shownIndex = index;
  nm.textContent = locker.label;
  hintEl.textContent = locker.hint;
  if (!step || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  [nm, hintEl].forEach((el, i) => el.animate(
    [{ opacity: 0, transform: `translateX(${step * 22}px)` }, { opacity: 1, transform: 'none' }],
    { duration: 300, delay: i * 45, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'backwards' },
  ));
}

/**
 * Create the 3D locker room on demand. When the page boots in 2D mode
 * (prefers-reduced-motion), no WebGL context is created until the user asks
 * for the 3D view.
 */
function ensureRoom() {
  if (room || roomUnavailable) return room;
  try {
    room = createLockerRoom(stage, {
      photos: HANGING_PHOTOS,
      frames: FRAMED_PHOTOS,
      onSelectChange: showLocker,
      onOpenPhoto: (photo, point) => panel.openPhoto(photo, point),
      onOpenLocker: (locker, backToBrowse, markOpen) => {
        if (locker.id === 'github') {
          showToast('Opening github.com/pceba\u2026');
          setTimeout(() => {
            window.open(SITE_CONFIG.githubUrl, '_blank', 'noopener,noreferrer');
            backToBrowse();
          }, 650);
          return;
        }
        setTimeout(() => {
          openPanel(locker.id);
          markOpen();
        }, 680);
      },
    });
    // Respect whichever view is active at the moment the room comes to life.
    syncRoom();
    document.body.classList.add('room-ready');
  } catch (err) {
    room = null;
    roomUnavailable = true;
    console.warn('WebGL unavailable, falling back to 2D mode:', err);
    setMode2D(true);
    if (viewToggle) viewToggle.hidden = true;
  }
  return room;
}

const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
if (prefersReduced) {
  // 2D-first boot: the 3D room is created lazily from the view toggle.
  setMode2D(true);
} else {
  ensureRoom();
}

btnPrev?.addEventListener('click', () => room?.prev());
btnNext?.addEventListener('click', () => room?.next());
btnOpen?.addEventListener('click', () => room?.openCurrent());

viewToggle?.addEventListener('click', () => {
  if (is2D()) {
    // Switching 2D -> 3D: create the locker room on first use.
    if (!ensureRoom()) return;
    setMode2D(false);
  } else {
    setMode2D(true);
  }
});

// 2D fallback locker buttons
document.querySelectorAll('[data-open-section]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const sec = btn.getAttribute('data-open-section');
    if (sec === 'github') {
      window.open(SITE_CONFIG.githubUrl, '_blank', 'noopener,noreferrer');
    } else if (sec) {
      openPanel(sec);
    }
  });
});

document.querySelectorAll('[data-email]').forEach((el) => {
  el.href = `mailto:${SITE_CONFIG.email}`;
});
document.querySelectorAll('[data-linkedin]').forEach((el) => {
  el.href = SITE_CONFIG.linkedinUrl;
});

// Keyboard navigation: arrows, Enter, Esc (overlays handle their own keys first).
window.addEventListener('keydown', (e) => {
  if (panel.isOpen() || panel.isLightboxOpen() || is2D()) return;
  if (e.key === 'ArrowLeft') room?.prev();
  if (e.key === 'ArrowRight') room?.next();
  // A focused button or link already handles its own Enter.
  if (e.key === 'Enter' && !e.target.closest?.('button, a')) room?.openCurrent();
});

// Deep links (#projects or #story)
const initialHash = location.hash.replace('#', '');
if (initialHash === 'projects' || initialHash === 'story') {
  room?.select(LOCKERS.findIndex((l) => l.id === initialHash));
  openPanel(initialHash);
}
