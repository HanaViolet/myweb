import { records, type ArchiveRecord } from './data';
import { escapeHtml as e } from './html';
import './reading-hud.css';

/**
 * Reading companion.
 * Desktop: two quiet rails in the empty margins beside the sheet (file dossier + live index).
 * Portrait: immersive reading (chrome retreats while scrolling down) and a progress orb
 * that opens the document index as a bottom sheet.
 * Posts also get a "continue reading" block with related files at the end of the body.
 */
type Options = {
  stage: HTMLElement;
  host: HTMLElement;
  root: HTMLElement;
  reduced: () => boolean;
};

const CATEGORY_EN: Record<string, string> = {
  影像档案: 'VISUAL ARCHIVE', 音乐档案: 'MUSIC ARCHIVE', 文章档案: 'JOURNAL ARCHIVE',
  资源档案: 'RESOURCE ARCHIVE', 个人档案: 'PERSONAL ARCHIVE',
};

let o: Options;
let record: ArchiveRecord | undefined;
let headings: HTMLElement[] = [];
let active = -1;
let lastTop = 0;
let travel = 0;
let gestureAt = -Infinity;
let frame = 0;
let dossier: HTMLElement, index: HTMLElement, orb: HTMLButtonElement, sheet: HTMLElement;

const portrait = () => o.stage.dataset.layout === 'portrait';
const detail = () => o.stage.dataset.mode === 'detail';
const overviewPanel = () => o.root.querySelector<HTMLElement>('[data-reading-panel="overview"]');
const onOverview = () => o.root.querySelector('#tab-panel')?.getAttribute('data-active-tab') === 'overview';

function progress() {
  const range = o.root.scrollHeight - o.root.clientHeight;
  return range > 4 ? Math.min(1, Math.max(0, o.root.scrollTop / range)) : 0;
}

function related(r: ArchiveRecord) {
  const time = Date.parse(r.date) || 0;
  return records
    .filter(x => x.kind === 'post' && x.uid !== r.uid)
    .map(x => ({ x, score: x.tags.filter(t => r.tags.includes(t)).length * 3 + (x.department && x.department === r.department ? 2 : 0), gap: Math.abs((Date.parse(x.date) || 0) - time) }))
    .sort((a, b) => b.score - a.score || a.gap - b.gap)
    .slice(0, 2)
    .map(({ x }) => x);
}

function card(r: ArchiveRecord) {
  const media = r.cover
    ? `<img src="${e(r.cover)}" alt="" loading="lazy" decoding="async">`
    : `<span class="read-card-blank" aria-hidden="true">${e(r.id)}</span>`;
  return `<a class="read-card" href="${e(r.route)}"><span class="read-card-media">${media}</span><span class="read-card-body"><small>${e(r.id)}　${e(r.date)}　${r.readingMinutes} 分钟</small><strong>${e(r.title)}</strong><span class="read-card-abstract">${e(r.abstract)}</span></span></a>`;
}

function indexMarkup() {
  if (!headings.length) return '<p class="hud-empty">这份档案没有分节，直接读下去就好。</p>';
  return `<ol>${headings.map((h, i) => `<li class="hud-${h.tagName.toLowerCase()}"><button type="button" data-hud-heading="${i}">${e(h.textContent?.trim() || '')}</button></li>`).join('')}</ol>`;
}

function renderRails() {
  const r = record;
  if (!r) return;
  const post = r.kind === 'post';
  const showIndex = post || headings.length >= 2;
  dossier.hidden = !post;
  index.hidden = !showIndex;
  o.host.dataset.hudRails = post ? 'both' : showIndex ? 'index' : 'false';
  if (post) {
    dossier.innerHTML = `
      <div class="hud-id">${e(r.id)}</div>
      <div class="hud-category">${e(CATEGORY_EN[r.category] ?? 'INTERNAL ARCHIVE')}<span>${e(r.category)}</span></div>
      <dl class="hud-facts">
        <div><dt>日期</dt><dd>${e(r.date)}</dd></div>
        ${r.department ? `<div><dt>分类</dt><dd>${e(r.department)}</dd></div>` : ''}
        <div><dt>篇幅</dt><dd>约 ${r.readingMinutes} 分钟</dd></div>
      </dl>
      ${r.tags.length ? `<div class="hud-tags">${r.tags.map(t => `<a href="/tags/${encodeURIComponent(t)}/">#${e(t)}</a>`).join('')}</div>` : ''}
      <div class="hud-progress" aria-hidden="true"><div class="hud-gauge"><i></i></div><div class="hud-readout"><b data-hud-pct>0%</b><span data-hud-left></span></div></div>`;
  }
  if (showIndex) {
    index.innerHTML = `<div class="hud-head">DOCUMENT INDEX<span>目录</span></div>${indexMarkup()}<button type="button" class="hud-top" data-hud-top>↑ 回到顶部</button>`;
  }
}

function renderSheet() {
  const r = record;
  if (!r) return;
  sheet.querySelector('.hud-sheet-title')!.textContent = r.title;
  sheet.querySelector('.hud-sheet-list')!.innerHTML = indexMarkup();
}

function collectHeadings() {
  const panel = overviewPanel();
  headings = panel ? [...panel.querySelectorAll<HTMLElement>('.blog-prose h2, .blog-prose h3')].filter(h => !h.closest('.record-room') && h.textContent?.trim()) : [];
  active = -1;
}

function appendRelated() {
  const r = record;
  const panel = overviewPanel();
  if (!r || r.kind !== 'post' || !panel || panel.querySelector('.read-next')) return;
  const items = related(r);
  if (!items.length) return;
  panel.insertAdjacentHTML('beforeend', `<section class="read-next" aria-label="继续调阅"><header><h2>继续调阅</h2><span>NEXT FILES</span></header><div class="read-next-grid">${items.map(card).join('')}</div></section>`);
}

function update() {
  frame = 0;
  if (!record || !detail()) return;
  const p = onOverview() ? progress() : 0;
  o.host.style.setProperty('--hud-read', p.toFixed(4));
  const pct = Math.round(p * 100);
  const pctNode = dossier.querySelector('[data-hud-pct]');
  if (pctNode) pctNode.textContent = `${pct}%`;
  const left = dossier.querySelector('[data-hud-left]');
  if (left) left.textContent = p >= .99 ? '已读完' : `剩余约 ${Math.max(1, Math.ceil(record.readingMinutes * (1 - p)))} 分钟`;
  orb.querySelector('.hud-orb-pct')!.textContent = String(pct);
  sheet.querySelector('[data-hud-sheet-pct]')!.textContent = p >= .99 ? '已读完' : `已读 ${pct}%`;
  // Scroll spy: the last heading above the upper third of the reading pane.
  let next = -1;
  if (onOverview() && headings.length) {
    const box = o.root.getBoundingClientRect();
    const line = box.top + box.height * .3;
    headings.forEach((h, i) => { if (h.getBoundingClientRect().top <= line) next = i; });
  }
  if (next !== active) {
    active = next;
    for (const host of [index, sheet]) host.querySelectorAll<HTMLElement>('[data-hud-heading]').forEach(b => {
      const on = Number(b.dataset.hudHeading) === active;
      b.classList.toggle('active', on);
      if (on) b.setAttribute('aria-current', 'location'); else b.removeAttribute('aria-current');
    });
    const current = index.querySelector<HTMLElement>('[data-hud-heading].active');
    const list = index.querySelector<HTMLElement>('ol');
    if (current && list && list.scrollHeight > list.clientHeight) {
      const top = current.offsetTop - list.offsetTop;
      if (top < list.scrollTop || top > list.scrollTop + list.clientHeight - 30) list.scrollTop = top - list.clientHeight / 3;
    }
  }
  const topBtn = index.querySelector<HTMLElement>('.hud-top');
  if (topBtn) topBtn.hidden = o.root.scrollTop < 160;
  const tall = o.root.scrollHeight > o.root.clientHeight * 1.45;
  orb.hidden = !(portrait() && tall && (o.root.scrollTop > 140 || headings.length >= 2));
}
const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };

/** Portrait only: hide the chrome while reading downward, keeping the text visually still. */
function setImmersive(on: boolean) {
  const stage = o.stage;
  if ((stage.dataset.immersive === 'true') === on) return;
  const before = o.root.getBoundingClientRect().top;
  if (on) stage.dataset.immersive = 'true'; else delete stage.dataset.immersive;
  const after = o.root.getBoundingClientRect().top;
  const ratio = o.root.getBoundingClientRect().height / Math.max(1, o.root.offsetHeight) || 1;
  o.root.scrollTop += (after - before) / ratio;
  lastTop = o.root.scrollTop;
  travel = 0;
}

function onScroll() {
  schedule();
  const top = o.root.scrollTop;
  const delta = top - lastTop;
  lastTop = top;
  if (!portrait() || !detail() || sheetOpen()) return;
  const userDriven = performance.now() - gestureAt < 600;
  travel = Math.sign(delta) === Math.sign(travel) ? travel + delta : delta;
  const end = o.root.scrollHeight - o.root.clientHeight - top < 48;
  if (top < 120 || end) setImmersive(false);
  else if (userDriven && travel > 32 && top > 220) setImmersive(true);
  else if (userDriven && travel < -38) setImmersive(false);
}

const sheetOpen = () => sheet.classList.contains('open');
function openSheet() {
  renderSheet();
  active = -1;
  update();
  sheet.hidden = false;
  requestAnimationFrame(() => sheet.classList.add('open'));
  sheet.querySelector<HTMLElement>('.hud-sheet-panel')?.focus({ preventScroll: true });
}
function closeSheet(restoreFocus = true) {
  if (sheet.hidden) return;
  sheet.classList.remove('open');
  const done = () => { if (!sheetOpen()) sheet.hidden = true; };
  if (o.reduced()) done(); else setTimeout(done, 240);
  if (restoreFocus && !orb.hidden) orb.focus({ preventScroll: true });
}

function jump(i: number) {
  const h = headings[i];
  if (!h) return;
  setImmersive(portrait());
  h.scrollIntoView({ block: 'start', behavior: o.reduced() ? 'auto' : 'smooth' });
}

function reset() {
  closeSheet(false);
  setImmersive(false);
  orb.hidden = true;
  o.host.style.setProperty('--hud-read', '0');
}

export function installReadingHud(options: Options) {
  o = options;
  o.host.insertAdjacentHTML('beforeend', `
    <aside class="hud-rail hud-dossier" aria-label="档案信息" hidden></aside>
    <nav class="hud-rail hud-index" aria-label="文档目录" hidden></nav>
    <button type="button" class="hud-orb" aria-label="打开目录与阅读进度" hidden><svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="21" pathLength="100"/><circle class="hud-orb-ring" cx="24" cy="24" r="21" pathLength="100"/></svg><span class="hud-orb-pct">0</span></button>`);
  // The sheet lives on the stage so it can cover the dock and the mini player.
  o.stage.insertAdjacentHTML('beforeend', `
    <div class="hud-sheet" hidden>
      <div class="hud-sheet-backdrop" data-hud-close></div>
      <section class="hud-sheet-panel" role="dialog" aria-modal="true" aria-label="文档目录" tabindex="-1">
        <i class="hud-sheet-grip" aria-hidden="true"></i>
        <header><div><small>DOCUMENT INDEX　<b data-hud-sheet-pct>已读 0%</b></small><strong class="hud-sheet-title"></strong></div><button type="button" data-hud-close aria-label="关闭目录">×</button></header>
        <div class="hud-sheet-list"></div>
        <footer><button type="button" data-hud-top>↑ 回到顶部</button><button type="button" data-hud-end>跳到文末 ↓</button></footer>
      </section>
    </div>`);
  dossier = o.host.querySelector('.hud-dossier')!;
  index = o.host.querySelector('.hud-index')!;
  orb = o.host.querySelector('.hud-orb')!;
  sheet = o.stage.querySelector('.hud-sheet')!;

  const markGesture = () => { gestureAt = performance.now(); };
  o.root.addEventListener('touchmove', markGesture, { passive: true });
  o.root.addEventListener('wheel', markGesture, { passive: true });
  o.root.addEventListener('scroll', onScroll, { passive: true });
  o.root.addEventListener('sakura:content', () => { collectHeadings(); appendRelated(); renderRails(); if (sheetOpen()) renderSheet(); schedule(); });
  // Swipe down on the bottom-sheet header to dismiss cleanly on mobile.
  let sheetTouchY = 0;
  const sheetHeader = sheet.querySelector<HTMLElement>('header')!;
  sheetHeader.addEventListener('touchstart', e => { sheetTouchY = e.touches[0].clientY; }, { passive: true });
  sheetHeader.addEventListener('touchend', e => { if (e.changedTouches[0].clientY - sheetTouchY > 42) closeSheet(); }, { passive: true });
  // Tab switches change what "progress" means; images change the height.
  o.root.addEventListener('click', event => { if ((event.target as Element).closest('[data-tab]')) { setImmersive(false); requestAnimationFrame(schedule); } });
  o.root.addEventListener('load', schedule, true);
  orb.addEventListener('click', openSheet);
  o.stage.addEventListener('click', event => {
    const t = (event.target as Element).closest<HTMLElement>('[data-hud-heading],[data-hud-top],[data-hud-end],[data-hud-close]');
    if (!t || !(index.contains(t) || sheet.contains(t))) return;
    if (t.dataset.hudHeading !== undefined) { closeSheet(false); jump(Number(t.dataset.hudHeading)); }
    else if (t.hasAttribute('data-hud-top')) { closeSheet(false); setImmersive(false); o.root.scrollTo({ top: 0, behavior: o.reduced() ? 'auto' : 'smooth' }); }
    else if (t.hasAttribute('data-hud-end')) { closeSheet(false); o.root.scrollTo({ top: o.root.scrollHeight, behavior: o.reduced() ? 'auto' : 'smooth' }); }
    else closeSheet();
  });
  // The sheet owns the keyboard while it is open (Escape closes it, arrows never page files).
  document.addEventListener('keydown', event => {
    if (!sheetOpen()) return;
    event.stopImmediatePropagation();
    if (event.key === 'Escape') { event.preventDefault(); closeSheet(); }
  }, true);
  // Leaving the reader, rotating the phone or switching layout restores the full chrome.
  new MutationObserver(() => { if (!detail() || !portrait()) reset(); else schedule(); })
    .observe(o.stage, { attributes: true, attributeFilter: ['data-mode', 'data-layout'] });
}

/** Called after the reading sheet has been rendered for a record. */
export function readingHudOpen(r: ArchiveRecord) {
  if (!o) return;
  record = r;
  reset();
  lastTop = 0;
  headings = [];
  active = -1;
  renderRails();
  collectHeadings();
  if (headings.length) { appendRelated(); renderRails(); }
  schedule();
}
