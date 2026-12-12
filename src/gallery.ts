import {pushLayer, releaseLayer} from './layers';
import './gallery.css';

// Native modal owns focus and makes the underlying terminal inert.
export function initGallery() {
  const dialog = document.createElement('dialog');
  dialog.className = 'gallery-viewer';
  dialog.setAttribute('aria-label', '影像查看器');
  dialog.innerHTML = '<header><span data-gallery-count></span><button data-slide>幻灯播放</button><button data-zoom>放大</button><button type="button" data-gallery-close aria-label="关闭影像查看器">关闭 ×</button></header><figure><img alt=""><figcaption></figcaption></figure><footer><button type="button" data-gallery-prev>← 上一张</button><a target="_blank" rel="noopener">原图 ↗</a><button type="button" data-gallery-next>下一张 →</button></footer>';
  document.body.append(dialog);
  let items: { src: string; alt: string }[] = [];
  let index = 0;
  const show = (next: number) => {
    index = (next + items.length) % items.length;
    reset();
    const item = items[index];
    const img = dialog.querySelector('img')!;
    dialog.dataset.imageState = 'loading';
    img.src = item.src; img.alt = item.alt;
    dialog.querySelector('figcaption')!.textContent = item.alt;
    dialog.querySelector('[data-gallery-count]')!.textContent = `${index + 1} / ${items.length}`;
    dialog.querySelector('a')!.href = item.src;
  };
  const image = dialog.querySelector('img')!;
  image.addEventListener('load', () => { dialog.dataset.imageState = 'ready'; });
  image.addEventListener('error', () => {
    dialog.dataset.imageState = 'error';
    dialog.querySelector('figcaption')!.textContent = '图片载入失败，可通过原图链接重试。';
  });
  const slide = dialog.querySelector<HTMLButtonElement>('[data-slide]')!;
  const zoom = dialog.querySelector<HTMLButtonElement>('[data-zoom]')!;
  let timer = 0;
  let scale = 1, x = 0, y = 0, initial = 0;
  const pointers = new Map<number,{x:number;y:number}>();
  function transform() {
    x = Math.max(-image.width*(scale-1)/2,Math.min(x,image.width*(scale-1)/2));
    y = Math.max(-image.height*(scale-1)/2,Math.min(y,image.height*(scale-1)/2));
    image.style.transform = 'translate('+x+'px,'+y+'px) scale('+scale+')';
    zoom.textContent = scale > 1 ? '复位' : '放大';
  }
  function reset() { scale = 1; x = y = initial = 0; pointers.clear(); transform(); }
  function stop() { clearInterval(timer); timer=0; slide.textContent='幻灯播放'; }
  slide.onclick = () => {
    if (timer) return stop();
    slide.textContent='暂停';
    timer=window.setInterval(()=>{ if (!document.hidden) show(index+1); },5000);
  };
  zoom.onclick = image.ondblclick = () => { stop(); scale = scale>1 ? 1 : 2; transform(); };
  function distance() {
    const [a,b]=[...pointers.values()];
    return Math.hypot(a.x-b.x,a.y-b.y);
  }
  image.onpointerdown = event => {
    stop();
    image.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
    if(pointers.size===2) initial=distance()/scale;
  };
  image.onpointermove = event => {
    const p=pointers.get(event.pointerId);
    if (!p) return;
    if (pointers.size===2 && initial) {
      p.x=event.clientX; p.y=event.clientY;
      scale=Math.min(5,Math.max(1,distance()/initial)); transform();
    } else if(scale>1) {
      x+=event.clientX-p.x; y+=event.clientY-p.y;
      p.x=event.clientX; p.y=event.clientY; transform();
    }
  };
  image.onpointerup = event => {
    const p=pointers.get(event.pointerId);
    pointers.delete(event.pointerId);
    if(!p || scale>1 || initial) { if(!pointers.size) initial=0; return; }
    const dx=event.clientX-p.x,dy=event.clientY-p.y;
    if(Math.abs(dx)>Math.max(48,Math.abs(dy)*1.5)) show(index+(dx<0?1:-1));
    else if(dy>80 && dy>Math.abs(dx)*1.5) dialog.close();
  };
  image.onpointercancel = reset;
  dialog.addEventListener('close', () => { stop(); reset(); releaseLayer('gallery'); });
  document.addEventListener('click', event => {
    const target = event.target as Element;
    const photo = target.closest<HTMLImageElement>('[data-kind=post] .blog-prose img');
    if (photo && !photo.closest('a') && !window.getSelection()?.toString()) {
      const photos = [...photo.closest('.blog-prose')!.querySelectorAll('img')];
      items = photos.map(img=>({src:img.src,alt:img.alt}));
      show(photos.indexOf(photo));
      dialog.showModal();
      pushLayer('gallery',()=>dialog.close());
      return;
    }
    const link = target.closest<HTMLAnchorElement>('.blog-gallery a');
    if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
    const grid = link.closest('.blog-gallery')!;
    const links = [...grid.querySelectorAll<HTMLAnchorElement>('a')];
    items = links.map(a => ({ src: a.href, alt: a.querySelector('img')?.alt ?? '' }));
    event.preventDefault();
    show(links.indexOf(link));
    dialog.showModal();
    pushLayer('gallery',()=>dialog.close());
  });
  dialog.querySelector('[data-gallery-close]')!.addEventListener('click', () => dialog.close());
  dialog.querySelector('[data-gallery-prev]')!.addEventListener('click', () => show(index - 1));
  dialog.querySelector('[data-gallery-next]')!.addEventListener('click', () => show(index + 1));
  dialog.addEventListener('keydown', event => {
    event.stopPropagation();
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault(); show(index + (event.key === 'ArrowRight' ? 1 : -1));
    }
  });
}
