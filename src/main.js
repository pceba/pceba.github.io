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
const panel = createPanel(panelRoot, {
  onClose: () => {
    room?.resetToBrowse();
    if (location.hash) history.replaceState(null, '', location.pathname);
  },
  onToast: showToast,
});

function setMode2D(enabled) {
  document.body.classList.toggle('mode-2d', enabled);
  room?.setPaused(enabled);
  if (viewToggle) {
    viewToggle.textContent = enabled ? '3D Locker Room' : '2D View';
    viewToggle.setAttribute('aria-pressed', String(enabled));
  }
}

const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
if (prefersReduced) {
  setMode2D(true);
}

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
        panel.open(locker.id);
        markOpen();
        history.replaceState(null, '', `#${locker.id}`);
      }, 900);
    },
  });
  if (prefersReduced) room.setPaused(true);
} catch (err) {
  console.warn('WebGL unavailable, falling back to 2D mode:', err);
  setMode2D(true);
  if (viewToggle) viewToggle.hidden = true;
}

btnPrev?.addEventListener('click', () => room?.prev());
btnNext?.addEventListener('click', () => room?.next());
btnOpen?.addEventListener('click', () => room?.openCurrent());

viewToggle?.addEventListener('click', () => {
  setMode2D(!document.body.classList.contains('mode-2d'));
});

// 2D fallback locker buttons
document.querySelectorAll('[data-open-section]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const sec = btn.getAttribute('data-open-section');
    if (sec === 'github') {
      window.open(SITE_CONFIG.githubUrl, '_blank', 'noopener,noreferrer');
    } else if (sec) {
      panel.open(sec);
      history.replaceState(null, '', `#${sec}`);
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
  panel.open(initialHash);
}
