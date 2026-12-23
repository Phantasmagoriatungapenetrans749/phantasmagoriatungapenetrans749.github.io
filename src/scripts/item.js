import { syncSaved } from './saved.js';
export function copyButtons(root) {
  root.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-copy]'); if (!b) return;
    const url = new URL(b.dataset.copy, location.origin).href;
    try { await navigator.clipboard.writeText(url); b.textContent = 'Link copied'; } catch { prompt('Copy this link', url); }
    setTimeout(() => { b.textContent = 'Copy link'; }, 2000);
  });
}
export function slashToSearch() {
  const q = document.getElementById('q');
  addEventListener('keydown', (e) => {
    if (e.key === '/' && !e.ctrlKey && !e.metaKey && !/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName)) { e.preventDefault(); q.focus(); q.select(); }
  });
}
copyButtons(document); slashToSearch(); syncSaved();
