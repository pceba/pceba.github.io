/** Small helpers for building HTML strings safely. */

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/** Escape a value for HTML text or attributes. */
export function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ESCAPES[ch]);
}

/** Escape HTML and turn **bold** spans into <strong>. */
export function inlineBold(value) {
  return esc(value).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
}

/** Trim a URL and reject script-capable schemes. */
export function safeUrl(value) {
  const raw = String(value ?? '').trim();
  return /^(?:javascript|vbscript|data):/i.test(raw) ? '' : raw;
}
