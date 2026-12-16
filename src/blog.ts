import { mountProfile, mountGallery } from './collections';
import {initListening, mountShelf} from './listening';
import {restoreReading} from './reading';
import content from '../.generated/catalog.json';
import { records, type ArchiveRecord } from './data';
import { escapeHtml as e } from './html';
import './blog.css';

type Bridge = { open: (index: number) => void; overview: () => void; body: () => void; music: (playing: boolean) => void; notify: (message: string) => void };
let bridge: Bridge;
let routing = false;
let activeRoute = '';
let current: ArchiveRecord | undefined;
const decodePath = (path: string) => { try { return decodeURIComponent(path).replace(/index\.html$/, '').replace(/\/?$/, '/'); } catch { return '/404/'; } };
const pageAt = (path: string) => content.pages.find(p => decodePath(p.route) === decodePath(path));
const tracks = content.tracks;

const bodies = new Map<string, Promise<string>>();
function loadBody(url: string) {
  if (!bodies.has(url)) bodies.set(url, fetch(url).then(async response => {
    if (!response.ok) throw new Error('Content unavailable');
    const data = await response.json();
    if (typeof data.html !== 'string') throw new Error('Invalid content');
    return data.html as string;
  }).catch(error => { bodies.delete(url); throw error; }));
  return bodies.get(url)!;
}
function enhanceProse(root: HTMLElement, record: ArchiveRecord) {
  root.querySelectorAll<HTMLPreElement>('pre').forEach(pre => {
    if (pre.parentElement?.classList.contains('code-frame')) return;
    const code = pre.querySelector('code');
    const text = (code?.textContent ?? pre.textContent ?? '').replace(/\n$/, '');
    if (!text.trim()) return;
    const lang = code?.className.match(/language-([\w+-]+)/)?.[1]?.toUpperCase() || 'CODE';
    const wrap = document.createElement('div');
    wrap.className = 'code-frame';
    const head = document.createElement('div');
    head.className = 'code-head';
    const label = document.createElement('span');
    label.textContent = lang;
    const copy = document.createElement('button');
    copy.type = 'button';
    copy.className = 'code-copy';
    copy.dataset.blogCopy = text;
    copy.textContent = '复制';
    head.append(label, copy);
    pre.before(wrap);
    wrap.append(head, pre);
  });
  if (record.kind === 'post') {
    let fig = 0;
    root.querySelectorAll<HTMLImageElement>('p > img').forEach(img => {
      const parent = img.parentElement;
      if (!parent || parent.querySelector('.prose-caption')) return;
      fig += 1;
      parent.classList.add('prose-figure');
      const note = (img.title || img.alt || '').trim();
      if (note) {
        const cap = document.createElement('span');
        cap.className = 'prose-caption';
        cap.textContent = `FIG. ${String(fig).padStart(2, '0')} · ${note}`;
        img.after(cap);
      }
    });
  }
}

export function blogBody(record: ArchiveRecord) {
  current = record;
  const alias = pageAt(activeRoute);
  const page = alias?.recordId === record.id ? alias : pageAt(record.route);
  if (!page) return '<p>内容暂不可用。</p>';
  const url = page.bodyUrl;
  void loadBody(url).then(html => {
    document.querySelectorAll<HTMLElement>('[data-content-url]').forEach(root => {
      if (root.dataset.contentUrl !== url) return;
      root.innerHTML = html;
      enhanceProse(root, record);
      if (record.route === '/listening/' || record.trackId) mountShelf(root,record.trackId);
      if (record.route === '/about/') mountProfile(root);
      if (record.kind === 'gallery') mountGallery(root,record);
      restoreReading(root, record);
      root.removeAttribute('aria-busy');
      root.closest('#detail-content')?.dispatchEvent(new CustomEvent('sakura:content'));
    });
  }).catch(() => {
    document.querySelectorAll<HTMLElement>('[data-content-url]').forEach(root => {
      if (root.dataset.contentUrl !== url) return;
      root.innerHTML = '<p>内容未能载入。</p><button type="button" data-content-retry>重试</button>';
      root.removeAttribute('aria-busy');
    });
  });
  return `<div class="blog-prose" data-content-url="${e(url)}" aria-busy="true"><p role="status">正在载入档案…</p></div>`;
}
export function blogNotes(record: ArchiveRecord) {
  const headings = record.headings;
  return `<div class="blog-prose"><div class="panel-label">DOCUMENT INDEX / 目录</div>${headings.length ? `<ol>${headings.map((h, i) => `<li><button type="button" data-blog-heading="${i}">${e(h.title)}</button></li>`).join('')}</ol>` : `<p>${e(record.abstract)}</p>`}<div class="blog-tags">${record.tags.map(t => `<a href="/tags/${encodeURIComponent(t)}/">#${e(t)}</a>`).join('')}</div><p><a href="${e(record.route)}?reader=1">轻量阅读 ↗</a> · <button type="button" data-blog-share>复制链接</button></p><p><a href="/archives/">文章目录</a> · <a href="/categories/">分类</a> · <a href="/tags/">标签</a></p></div>`;
}
export function blogDiscussion(record: ArchiveRecord) {
  return `<div class="blog-prose"><p>${record.comments ? '在原有 GitHub Discussions 中继续交流。' : '这份档案未开启评论。'}</p>${record.comments ? '<button type="button" data-blog-comments>加载留言</button><div id="blog-comments"></div>' : ''}<p><a href="${e(record.route)}?reader=1">轻量阅读 ↗</a> · <button type="button" data-blog-share>复制链接</button></p></div>`;
}
function metadata(record?: ArchiveRecord) {
  const page = pageAt(location.pathname);
  document.title = record ? `${page?.title || record.title} · Sakura` : content.config.title;
  document.querySelector('meta[name="description"]')?.setAttribute('content', record?.abstract || content.config.description);
  let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!canonical) { canonical = document.createElement('link'); canonical.rel = 'canonical'; document.head.append(canonical); }
  canonical.href = content.config.url + location.pathname;
}
export function blogMode(mode: string, record: ArchiveRecord) {
  if (!bridge || routing) return;
  if (mode === 'detail') {
    if (pageAt(location.pathname)?.recordId !== record.id || location.pathname === '/') {
      if (current && location.pathname !== '/') history.replaceState(history.state, '', record.route);
      else history.pushState({fromArchive:true}, '', record.route);
      activeRoute = record.route;
    }
    current = record;
    metadata(record);
  } else if (mode === 'archive' && current) {
    history.replaceState({}, '', '/'); activeRoute = ''; current = undefined; metadata();
  }
}
function route() {
  const query = new URLSearchParams(location.search);
  const track = query.get('track');
  const path = track && tracks.some(t => t.id === track)
    ? (pageAt(`/listening/${track}/`) ? `/listening/${track}/` : '/listening/discovery/') : location.pathname;
  const page = pageAt(path);
  if (!page || decodePath(path) === '/') return false;
  const index = records.findIndex(r => r.id === page.recordId);
  if (index < 0) return false;
  routing = true; activeRoute = path;
  bridge.open(index); current = records[index]; metadata(current);
  routing = false;
  return true;
}
export function startBlog() {
  const page = pageAt(location.pathname);
  if (page && !page.recordId && location.pathname !== '/' && !new URLSearchParams(location.search).has('reader')) {
    location.replace(`${page.route}?reader=1`);
    return false;
  }
  return route();
}
export function initBlog(api: Bridge) {
  bridge = api;
  document.querySelector('.system-footer > span:nth-child(2)')!.firstChild!.textContent = 'SAKURA ';
  initListening(api);
  document.addEventListener('click', async event => {
    const target = (event.target as Element).closest<HTMLElement>('a,button');
    if (!target) return;
    if (target.hasAttribute('data-content-retry') && current) { target.closest('[data-content-url]')!.outerHTML = blogBody(current); return; }
    if (target.hasAttribute('data-blog-heading')) {
      api.body();
      document.querySelectorAll('.blog-prose h2,.blog-prose h3')[Number(target.dataset.blogHeading)]?.scrollIntoView({ block: 'start' });
      return;
    }
    if (target.dataset.blogCopy || target.hasAttribute('data-blog-share')) {
      try {
        await navigator.clipboard.writeText(target.dataset.blogCopy || content.config.url + (current?.route || '/'));
        if (target.classList.contains('code-copy')) { target.textContent = '已复制 ✓'; setTimeout(() => { target.textContent = '复制'; }, 1600); }
        api.notify('已复制');
      }
      catch { api.notify('复制失败，请手动复制地址或提取码。'); }
    }
    if (target.hasAttribute('data-blog-comments') && current?.comments) {
      const root = document.querySelector('#blog-comments'); if (!root || root.childElementCount) return;
      const script = document.createElement('script'); script.src = 'https://giscus.app/client.js'; script.async = true; script.crossOrigin = 'anonymous';
      const attrs = { repo: content.config.giscus.repo, 'repo-id': content.config.giscus.repoId, category: content.config.giscus.category, 'category-id': content.config.giscus.categoryId, mapping: 'specific', term: current.route, strict: '0', 'reactions-enabled': '1', 'emit-metadata': '0', 'input-position': 'bottom', theme: 'preferred_color_scheme', lang: 'zh-CN' };
      for (const [key, value] of Object.entries(attrs)) script.setAttribute(`data-${key}`, value);
      root.append(script); target.hidden = true;
    }
    if (!(target instanceof HTMLAnchorElement) || target.target === '_blank' || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
    const url = new URL(target.href, location.href);
    const page = pageAt(url.pathname);
    if (url.origin !== location.origin || url.searchParams.has('reader') || !page) return;
    if (page.recordId && target.closest('#modal-root')) {
      const index = records.findIndex(record=>record.id===page.recordId);
      if (index>=0) { event.preventDefault(); api.open(index); return; }
    }
    if (!page.recordId) {
      if (page.route === '/') return;
      event.preventDefault();
      location.href = `${page.route}?reader=1`;
      return;
    }
    if (url.pathname === location.pathname && url.hash && !url.searchParams.has("track")) {
      const anchor = [...document.querySelectorAll<HTMLElement>('#detail-content [id]')].find(el => el.id === decodeURIComponent(url.hash.slice(1)));
      if (anchor) { event.preventDefault(); anchor.scrollIntoView({ block: 'start' }); }
      return;
    }
    event.preventDefault();
    history.pushState({internal:true}, '', url.pathname + url.search + url.hash);
    if (!route()) { routing = true; current = undefined; activeRoute = ''; api.overview(); metadata(); routing = false; }
  });
  window.addEventListener('popstate', () => {
    if (!route()) { routing = true; current = undefined; activeRoute = ''; api.overview(); metadata(); routing = false; }
  });
}
