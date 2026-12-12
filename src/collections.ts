import {records, type ArchiveRecord} from './data';
import {escapeHtml as e} from './html';
import {preference, storePreference} from './reading';
import './collections.css';

const series:Record<string,[string,string,string]> = {
  小缘:['#ce916b','music','所以我放弃了音乐'],
  花鸟:['#709774','kajin','花人局'],
  彼岸花:['#a43345','odoriko','踊り子'],
  季:['#7e9cae','highway','Highway Driving Car']
};

export function mountGallery(root:HTMLElement,r:ArchiveRecord) {
  const grid = root.querySelector<HTMLElement>('.blog-gallery');
  if (!grid) return;
  const links = [...grid.querySelectorAll<HTMLAnchorElement>('a')];
  const theme = series[r.title];
  root.style.setProperty('--tint',theme?.[0] || '#ba9768');
  const tags = root.querySelector<HTMLElement>('.blog-tags');
  if (tags) {
    tags.classList.add('album-boxes');
    tags.querySelectorAll('a').forEach(a=>{
      const name = a.textContent!;
      const images = links.map(l=>l.querySelector('img')!).filter(img=>img.alt.replace(/\d+$/,'')===name);
      if (!images.length) return;
      a.style.setProperty('--tint',series[name]?.[0] || '#ba9768');
      a.innerHTML = `<img src="${e(images[0].src)}" alt=""><span>${e(name)} <small> / ${images.length}</small></span>`;
    });
  }
  const bar = document.createElement('div');
  bar.className = 'exhibition-tools';
  bar.innerHTML = `${theme ? `<a href="/gallery/">全部系列</a><button data-blog-play="${theme[1]}">♫ ${theme[2]}</button>` : ''}
    <button data-view="wall">照片墙</button><button data-view="space">空间画廊</button>`;
  grid.before(bar);
  const setView = (view:string)=>{
    grid.classList.toggle('space',view==='space');
    bar.querySelectorAll<HTMLButtonElement>('[data-view]').forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.view===view)));
  };
  bar.querySelectorAll<HTMLButtonElement>('[data-view]').forEach(btn=>btn.onclick=()=>{
    setView(btn.dataset.view!);
    storePreference('sakura-exhibition',btn.dataset.view);
  });
  setView(preference('sakura-exhibition','wall'));
  grid.addEventListener('wheel',event=>{
    if (!grid.classList.contains('space') || Math.abs(event.deltaX)>Math.abs(event.deltaY)) return;
    if (event.deltaY<0 ? grid.scrollLeft<1 : grid.scrollWidth-grid.clientWidth-grid.scrollLeft<1) return;
    event.preventDefault();
    grid.scrollLeft+=event.deltaY;
  },{passive:false});
}

export function mountProfile(root:HTMLElement) {
  const portrait = root.querySelector<HTMLElement>('.about-profile__portrait');
  if (!portrait) return;
  const flip = document.createElement('button');
  flip.className='identity';
  flip.setAttribute('aria-pressed','false');
  flip.setAttribute('aria-label','翻转 Sakura 身份卡');
  flip.innerHTML=`<span><img src="/img/avatar.jpg" alt="Sakura"><strong>SAKURA</strong><small>ARCHIVE OWNER　/　01</small></span>
    <span><strong>夜晚的收藏</strong>J-POP · 书籍 · 游戏<br>摄影 · 代码<small>SAKURA.LUXE</small></span>`;
  flip.onclick = ()=>flip.setAttribute('aria-pressed',String(flip.getAttribute('aria-pressed')!=='true'));
  portrait.replaceChildren(flip);
  const posts=records.filter(r=>r.kind==='post').sort((a,b)=>b.date.localeCompare(a.date));
  const latest = posts[0];
  if (!latest) return;
  const set = (sel:string,text:string)=>{
    const node=root.querySelector(sel);
    if(node) node.textContent=text;
  };
  const playing=document.querySelector('.blog-player.playing [data-player-title]')?.textContent;
  set('[data-now-track]',playing || '私人听歌室');
  set('[data-now-track-meta]',playing ? '正在播放' : '从一首喜欢的歌开始');
  set('[data-now-latest-title]',latest.title);
  set('[data-now-latest-meta]',latest.date);
  root.querySelector('[data-now-latest-link]')?.setAttribute('href',latest.route);
  root.querySelectorAll<HTMLElement>('[data-now-card]').forEach(card=>{
    const toggle=()=>card.setAttribute('aria-expanded',String(card.getAttribute('aria-expanded')!=='true'));
    card.onclick=event=>{ if (!(event.target as Element).closest('a')) toggle(); };
    card.onkeydown=event=>{
      if (event.target===card && ['Enter',' '].includes(event.key)) {event.preventDefault(); toggle();}
    };
  });
  const entries = (list:ArchiveRecord[])=>list.map(r=>`<a href="${e(r.route)}"><small>${e(r.date)}</small>${e(r.title)}</a>`).join('');
  root.querySelector('.about-interests')?.insertAdjacentHTML('afterend',`<section class="journal">
    <h2>留在这里的时间线</h2>${entries(posts)}
    <h2>作品与收藏</h2>
    ${['技术杂谈','游戏','书籍'].map(k=>`<details><summary>${k}</summary>${entries(posts.filter(p=>p.department===k || p.tags.includes(k)))}</details>`).join('')}
    <a href="/gallery/">影像收藏 ↗</a><a href="/listening/">私人听歌室 ↗</a>
  </section>`);
}
