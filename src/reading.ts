import { records, type ArchiveRecord } from './data';
import { escapeHtml as e } from './html';

type Mark = { top: number; progress: number; date: string; at: number };
const key = 'sakura-reading-v1';
export function preference<T>(name: string, fallback: T): T {
  try { return JSON.parse(localStorage.getItem(name) || 'null') ?? fallback; }
  catch { return fallback; }
}
export function storePreference(name: string, value: unknown) {
  try { localStorage.setItem(name, JSON.stringify(value)); } catch {}
}
let marks = preference<Record<string, Mark>>(key, {});
export const resumeEnabled = () => preference('sakura-resume', true);
export function lastRead() {
  return records.filter(r => marks[r.uid]?.progress > 0 && marks[r.uid].progress < .99)
    .sort((a,b) => marks[b.uid].at - marks[a.uid].at)[0];
}
export function readStatus(r: ArchiveRecord) {
  const mark = marks[r.uid];
  if (!mark) return Date.now() - Date.parse(r.date) < 604800000 ? 'NEW' : '';
  if (mark.date !== r.date) return 'UPDATED';
  return mark.progress >= .99 ? '已读' : mark.progress ? Math.round(mark.progress * 100) + '%' : '已打开';
}
export function heading(r: ArchiveRecord) {
  const info = r.kind === 'post' ? [r.department,r.date,r.readingMinutes + ' 分钟'].filter(Boolean).join('　·　') : r.en;
  return `<header class="sheet-heading">
    <div class="detail-kicker"><span>FILE / ${e(r.id)}　 ${e(r.category)}</span><span>${e(r.clearance)}</span></div>
    ${r.kind === 'post' && r.cover ? `<div class="sheet-cover"><img src="${e(r.cover)}" alt="" fetchpriority="high"></div>` : ''}
    <h1>${e(r.title)}</h1><div class="sheet-meta detail-title-cn">${e(info)}</div>
  </header>`;
}

let save = () => {};
let timer = 0;
export function flushReading() { clearTimeout(timer); save(); save = () => {}; }
export function clearReading() { flushReading(); storePreference('sakura-recent',null); marks = {}; storePreference(key, marks); }

export function installReading(root: HTMLElement, step: (d: number) => void) {
  root.addEventListener('scroll', () => {
    if (root.dataset.kind !== 'post' || root.querySelector('#tab-panel')?.getAttribute('data-active-tab') !== 'overview'
      || root.querySelector('[aria-busy=true]') || !root.clientHeight || root.closest('[inert]')) return;
    const range = root.scrollHeight - root.clientHeight;
    const progress = Math.min(1, root.scrollTop / Math.max(1,range));
    root.style.setProperty('--read', String(progress));
    const r = records[Number(root.dataset.index)];
    if (!r || !resumeEnabled() || !marks[r.uid]) return;
    marks[r.uid] = { top: root.scrollTop, progress, at: Date.now(), date: r.date };
    clearTimeout(timer);
    save = () => storePreference(key,marks);
    timer = window.setTimeout(flushReading, 240);
  }, { passive:true });
  window.addEventListener('pagehide', flushReading);
  let start: Touch | undefined;
  root.addEventListener('touchstart', event => {
    const target = event.target as Element;
    start = root.dataset.kind === 'post' && event.touches.length === 1 &&
      !target.closest('a, button, input, pre, table, video, iframe') ? event.touches[0] : undefined;
  }, {passive:true});
  root.addEventListener('touchcancel', () => { start = undefined; });
  root.addEventListener('touchend', event => {
    if (!start) return;
    const dx = event.changedTouches[0].clientX - start.clientX;
    const dy = event.changedTouches[0].clientY - start.clientY;
    if (start.clientX > 25 && start.clientX < innerWidth - 25 && Math.abs(dx) > Math.max(70, Math.abs(dy)*2)
      && !window.getSelection()?.toString()) step(dx < 0 ? 1 : -1);
    start = undefined;
  }, {passive:true});
}
export function restoreReading(body: HTMLElement, r: ArchiveRecord) {
  const root = body.closest<HTMLElement>('#detail-content');
  if (!root || r.kind !== 'post' || body.closest('[hidden]')) return;
  const mark = marks[r.uid];
  if (!resumeEnabled()) return;
  if (!mark || mark.date !== r.date) {
    marks[r.uid] = { top:0, progress:0, date:r.date, at:Date.now() };
    storePreference(key,marks);
  } else if (mark.top && !root.scrollTop && !location.hash) {
    root.scrollTop = mark.top;
  }
}
