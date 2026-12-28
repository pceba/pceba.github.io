import { SITE_CONFIG, HANGING_PHOTOS, FRAMED_PHOTOS } from './data.js';
import { createLockerRoom } from './lockerRoom.js';
import { createPanel } from './panel.js';

const stage = document.getElementById('stage');
const nm = document.getElementById('locker-name');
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

const panel = createPanel(panelRoot, {
  onClose: () => {
    room?.resetToBrowse();
    if (location.hash) history.replaceState(null, '', location.pathname);
    // Resume the locker room only when it is actually the visible view.
    if (!document.body.classList.contains('mode-2d')) room?.setPaused(false);
  },
  onToast: showToast,
});

/**
 * Open a panel section and pause the locker room behind it so the locker room
 * and the Story globe never render at the same time.
 */
function openPanel(sectionId) {
  if (!sectionId) return;
  room?.setPaused(true);
  panel.open(sectionId);
  if (panel.isOpen()) {
    history.replaceState(null, '', `#${sectionId}`);
  }
}

function setMode2D(enabled) {
  document.body.classList.toggle('mode-2d', enabled);
  // Keep the room paused while it is hidden (2D mode) or covered by the panel.
  room?.setPaused(enabled || panel.isOpen());
  if (viewToggle) {
    viewToggle.textContent = enabled ? '3D Locker Room' : '2D View';
    viewToggle.setAttribute('aria-pressed', String(enabled));
  }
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
      onSelectChange: (locker) => {
        if (nm) nm.textContent = locker.label;
      },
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
        }, 900);
      },
    });
    // Respect whichever view is active at the moment the room comes to life.
    room.setPaused(document.body.classList.contains('mode-2d') || panel.isOpen());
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
  const is2D = document.body.classList.contains('mode-2d');
  if (is2D) {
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

// Keyboard navigation (gulipad-style: ← → Enter Esc)
window.addEventListener('keydown', (e) => {
  if (panel.isOpen()) {
    if (e.key === 'Escape') panel.close();
    return;
  }
  if (document.body.classList.contains('mode-2d')) return;
  if (e.key === 'ArrowLeft') room?.prev();
  if (e.key === 'ArrowRight') room?.next();
  if (e.key === 'Enter') room?.openCurrent();
});

// Deep links (#projects or #story)
const initialHash = location.hash.replace('#', '');
if (initialHash === 'projects' || initialHash === 'story') {
  openPanel(initialHash);
}
