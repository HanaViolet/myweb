import {pushLayer, releaseLayer, replaceLayer} from './layers';
import catalog from '../.generated/catalog.json';
import { escapeHtml as e } from './html';
import { preference, storePreference } from './reading';
import './listening.css';

const tracks = catalog.tracks;
type Track = typeof tracks[number];
const albums = tracks.filter(t => 'art' in t && t.art);
const art = (t: Track) => 'art' in t ? t.art : '';
const format = (v:number) => `${Math.floor(v/60)}:${String(Math.floor(v%60)).padStart(2,'0')}`;
const modes = ['顺序','单曲循环','随机'] as const;
let repeat = preference<number>('sakura-repeat',0);
let active = -1;
let dock:HTMLElement;
let audio:HTMLAudioElement;
let lastSave = 0;
let meter: AnalyserNode | undefined;
let context: AudioContext | undefined;
let frame = 0;
let streamSource: MediaStreamAudioSourceNode | undefined;
let shown = -1;
let closed = false;
const q = <T extends HTMLElement = HTMLElement>(sel:string) => dock.querySelector<T>(sel)!;

function colorFrom(image:HTMLImageElement, root:HTMLElement) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 8;
  const ctx = canvas.getContext('2d');
  if (!ctx || !image.naturalWidth) return;
  ctx.drawImage(image,0,0,8,8);
  const pixels = ctx.getImageData(0,0,8,8).data;
  let best = -1;
  for (let i=0;i<pixels.length;i+=4) {
    const rgb = Array.from(pixels.slice(i,i+3));
    const score = Math.max(...rgb) - Math.min(...rgb);
    if (score > best) {
      best = score;
      root.style.setProperty('--album',`rgb(${rgb.join(',')})`);
    }
  }
}

function syncTrackRows() {
  const currentId = active >= 0 && audio && !audio.paused ? tracks[active]?.id : '';
  document.querySelectorAll<HTMLElement>('.blog-tracks section').forEach(sec => {
    const btn = sec.querySelector<HTMLButtonElement>('[data-blog-play]');
    if (!btn) return;
    const on = Boolean(currentId && btn.dataset.blogPlay === currentId);
    if (on) sec.dataset.trackPlaying = 'true';
    else delete sec.dataset.trackPlaying;
    btn.textContent = on ? '正在播放 ♪' : '播放 ↗';
  });
}

export function mountShelf(root:HTMLElement, trackId?:string) {
  if (!albums.length) return;
  const room = document.createElement('section');

  room.className = 'record-room';
  room.innerHTML = `<div class="record-rail" aria-label="唱片收藏">${albums.map((t,i) =>
    `<button type="button" data-album="${i}" aria-label="浏览 ${e(t.title)}"><img src="${art(t)}" alt=""></button>`).join('')}</div>
    <div class="record-copy"><small></small><h3></h3><p></p><button data-listen></button> <a></a></div>`;
  root.prepend(room);
  const copy = room.querySelector('.record-copy')!;
  const buttons = [...room.querySelectorAll<HTMLButtonElement>('[data-album]')];
  const display = (index:number) => {
    const t = albums[(index + albums.length) % albums.length];
    const pick = albums.indexOf(t);
    room.dataset.pick = String(pick);
    buttons.forEach((button,i) => {
      const distance = (i-pick+albums.length+2)%albums.length-2;
      button.style.setProperty('--offset',String(distance));
      button.style.setProperty('--depth',String(Math.abs(distance)));
      button.hidden = Math.abs(distance)>2;
      button.setAttribute('aria-pressed',String(distance===0));
    });
    const image = buttons[pick].querySelector('img')!;
    image.onload = () => colorFrom(image,room);
    if (image.complete) colorFrom(image,room);
    copy.querySelector('small')!.textContent = `0${pick+1}  /  ${t.artist}`;
    copy.querySelector('h3')!.textContent = t.title;
    copy.querySelector('p')!.textContent = t.noteZh || t.about;
    const link = copy.querySelector('a')!;
    link.href = `/listening/${encodeURIComponent(t.id)}/`;
    link.textContent = trackId === t.id ? '查看手记 ↓' : '曲目档案 ↗';
    if (trackId === t.id) link.href = '#track-notes';
    const play = copy.querySelector<HTMLButtonElement>('button')!;
    play.dataset.listen = t.id;
    play.textContent = active >= 0 && tracks[active] === t && !audio.paused ? '正在播放 ↗' : '▶ 播放';
  };
  buttons.forEach((button,i) => button.onclick = () => display(i));
  let start = 0;
  const rail = room.querySelector<HTMLElement>('.record-rail')!;
  rail.ontouchstart = event => { start = event.touches[0].clientX; };
  rail.ontouchend = event => {
    const dx = event.changedTouches[0].clientX-start;
    if (Math.abs(dx)>42) display(Number(room.dataset.pick)-Math.sign(dx));
  };
  let lastWheel = 0;
  rail.addEventListener('wheel',event=>{
    if (Math.abs(event.deltaX)<=Math.abs(event.deltaY)) return;
    event.preventDefault();
    if (performance.now()-lastWheel > 240) {
      display(Number(room.dataset.pick)+Math.sign(event.deltaX)); lastWheel = performance.now();
    }
  },{passive:false});
  const list = root.querySelector<HTMLElement>('.blog-tracks');
  if (list) {
    list.id = 'track-notes';
    list.querySelectorAll<HTMLElement>('section').forEach((sec, idx) => {
      if (sec.classList.contains('track-row')) return;
      const btn = sec.querySelector<HTMLButtonElement>('[data-blog-play]');
      const item = btn ? tracks.find(x => x.id === btn.dataset.blogPlay) : undefined;
      if (!item || !btn) return;
      sec.classList.add('track-row');
      const small = sec.querySelector('small');
      if (small) small.textContent = `${String(idx + 1).padStart(2, '0')} · ${small.textContent}`;
      const copyBox = document.createElement('div');
      copyBox.className = 'track-copy';
      for (const sel of ['small', 'h3', 'p']) {
        const node = sec.querySelector(sel);
        if (node) copyBox.append(node);
      }
      const actions = document.createElement('div');
      actions.className = 'track-actions';
      const link = sec.querySelector('a');
      actions.append(btn);
      if (link) actions.append(link);
      sec.replaceChildren();
      const cover = art(item);
      if (cover) {
        const sleeve = document.createElement('span');
        sleeve.className = 'track-sleeve';
        sleeve.setAttribute('aria-hidden', 'true');
        sleeve.innerHTML = `<img src="${e(cover)}" alt="" loading="lazy"><i class="track-eq"></i>`;
        sleeve.onclick = () => btn.click();
        sec.append(sleeve);
      }
      sec.append(copyBox, actions);
    });
    syncTrackRows();
  }
  display(Math.max(0,albums.findIndex(t=>t.id===(trackId || tracks[active]?.id))));
}

function spectrum() {
  cancelAnimationFrame(frame);
  streamSource?.disconnect();
  streamSource?.mediaStream.getTracks().forEach(t=>t.stop());
  streamSource=undefined;
  if (audio.paused || !dock.classList.contains('expanded') || dock.closest('.reduce-motion')) return;
  // Capture a copy, never reroute playback. Cross-origin sources can remain opaque.
  const capture = (audio as HTMLAudioElement & {captureStream?:()=>MediaStream}).captureStream;
  if (!capture || !art(tracks[active])) return;
  try {
    context ??= new AudioContext();
    void context.resume();
    const stream = capture.call(audio);
    if (!stream.getAudioTracks().length) return;
    streamSource = context.createMediaStreamSource(stream);
    meter ??= context.createAnalyser();
    meter.fftSize = 128;
    streamSource.connect(meter);
    const data = new Uint8Array(64);
    const bars = [...dock.querySelectorAll<HTMLElement>('.spectrum i')];
    function draw() {
      if (!meter || audio.paused || !dock.classList.contains('expanded')) return;
      meter.getByteFrequencyData(data);
      bars.forEach((bar,i)=>bar.style.transform = `scaleY(${Math.max(.05,data[i]/255)})`);
      frame = requestAnimationFrame(draw);
    }
    draw();
  } catch { /* Browsers without media capture keep the static groove. */ }
}

function persist() {
  if (active < 0) return;
  lastSave = Date.now();
  storePreference('sakura-rhine-player',{id:tracks[active].id,time:audio.currentTime,volume:audio.volume,closed});
}
function tick() {
  if (active < 0) return;
  const range = q<HTMLInputElement>('[data-player-seek]');
  const duration = Number.isFinite(audio.duration) ? audio.duration : 0;
  range.disabled = !duration;
  if (!range.matches(':active')) range.value = String(duration ? 100*audio.currentTime/duration : 0);
  q('[data-player-time]').textContent = `${format(audio.currentTime)} / ${format(duration)}`;
  if (Date.now()-lastSave > 3000) persist();
}
function update() {
  const t = tracks[active];
  if (!t) return;
  dock.hidden = closed;
  dock.classList.toggle('playing',!audio.paused);
  q('[data-player-toggle]').textContent = audio.paused ? '播放' : '暂停';
  const currentRoom = document.querySelector(".record-room");
  if (currentRoom) {
    const button = currentRoom.querySelector<HTMLButtonElement>('[data-listen]')!;
    button.textContent = button.dataset.listen === t.id && !audio.paused ? '正在播放 ↗' : '▶ 播放';
  }
  syncTrackRows();
  if (shown !== active) {
    shown = active;
    q('[data-player-title]').textContent = t.title;
    q('[data-player-meta]').textContent = t.artist;
    q('[data-player-note]').textContent = [t.noteJa,t.noteZh,t.about].filter(Boolean).join('\n');
    q<HTMLAnchorElement>('[data-player-link]').href = `/listening/?track=${encodeURIComponent(t.id)}`;
    const img = q<HTMLImageElement>('.album-art');
    img.onload = () => colorFrom(img,dock);
    img.src = art(t) || '/img/avatar.jpg';
    dock.querySelectorAll<HTMLElement>('[data-queue-index]').forEach(b=>b.setAttribute('aria-current',String(Number(b.dataset.queueIndex)===active)));
    if ('mediaSession' in navigator && 'MediaMetadata' in window) navigator.mediaSession.metadata =
      new MediaMetadata({ title:t.title,artist:t.artist,artwork:[{src:img.src}] });
  }
  tick();
}

function expand(on:boolean) {
  if (on) pushLayer('player',()=>expand(false));
  else releaseLayer('player');
  dock.classList.toggle('expanded',on);
  q('[data-expand]').setAttribute('aria-expanded',String(on));
  q('[data-expand]').setAttribute('aria-label',on?'收起播放器':'展开播放器');
  q<HTMLDetailsElement>('details').open = false;
  spectrum();
}
export function initListening(api:{music:(playing:boolean)=>void;notify:(message:string)=>void}) {
  audio = new Audio();
  audio.preload = 'none';
  dock = document.createElement('aside');
  dock.className = 'blog-player';
  dock.hidden = true;
  dock.setAttribute('aria-label','音乐播放器');
  dock.innerHTML = `<button data-expand aria-expanded="false" aria-label="展开播放器"><img class="album-art" alt=""></button>
    <div class="music-info"><a data-player-link><strong data-player-title></strong></a><small data-player-meta></small>
    <div class="spectrum" aria-hidden="true">${'<i></i>'.repeat(36)}</div><div data-player-note></div></div>
    <div class="blog-player-controls"><button data-player-prev aria-label="上一首">⏮</button><button data-player-toggle>播放</button><button data-player-next aria-label="下一首">⏭</button><button data-collapse aria-label="收起播放器">收起</button><button data-player-close aria-label="停止并关闭播放器">×</button></div>
    <div class="music-extras"><input type="range" min="0" max="100" step="0.1" value="0" data-player-seek aria-label="播放进度"><small data-player-time></small>
    <label>音量 <input type="range" min="0" max="1" step="0.05" data-player-volume aria-label="音乐音量"></label>
    <button data-repeat>${modes[repeat]}</button>
    <details class="player-queue"><summary>播放队列</summary><ol>${tracks.map((t,i)=>`<li><button data-queue-index="${i}">${e(t.title)} · ${e(t.artist)}</button></li>`).join('')}</ol></details></div>`;
  document.querySelector('#stage')!.append(dock);
  const state = preference<{id:string;time:number;volume:number;closed:boolean}|null>('sakura-rhine-player',null);
  active = tracks.findIndex(t=>t.id===state?.id);
  audio.volume = Math.max(0,Math.min(1,Number(state?.volume) || (state?.volume===0?0:.65)));
  q<HTMLInputElement>('[data-player-volume]').value = String(audio.volume);
  if (state && active>=0) {
    closed = !!state.closed;
    audio.src = tracks[active].src;
    if (Number.isFinite(state.time)) audio.currentTime = state.time;
    update();
  }
  async function play(index:number) {
    if (!tracks[index]) return;
    closed = false;
    if (index!==active) { active=index; audio.src=tracks[index].src; }
    update();
    try { await audio.play(); }
    catch (error) { if (index===active && (error as Error).name!=='AbortError') api.notify('播放暂不可用，请重试。'); }
  }
  function step(direction:number) {
    const change = repeat === 2 ? 1+Math.floor(Math.random()*(tracks.length-1)) : direction;
    void play((active+change+tracks.length)%tracks.length);
  }
  audio.ontimeupdate = tick;
  audio.onloadedmetadata = tick;
  audio.onseeked = persist;
  audio.onvolumechange = persist;
  audio.onplaying = spectrum;
  audio.onplay = () => { api.music(true); update(); };
  audio.onpause = () => { spectrum(); api.music(false); update(); persist(); };
  audio.onerror = () => { api.music(false); api.notify('音频未能载入，可重试或查看原始来源。'); };
  audio.onended = () => repeat===1 ? void play(active) : step(1);
  window.addEventListener('pagehide',persist);
  if ('mediaSession' in navigator) {
    navigator.mediaSession.setActionHandler('play',()=>void play(active));
    navigator.mediaSession.setActionHandler('pause',()=>audio.pause());
    navigator.mediaSession.setActionHandler('nexttrack',()=>step(1));
    navigator.mediaSession.setActionHandler('previoustrack',()=>step(-1));
  }
  q('[data-player-toggle]').onclick = () => audio.paused ? void play(active) : audio.pause();
  q('[data-player-prev]').onclick = () => step(-1);
  q('[data-player-next]').onclick = () => step(1);
  q('[data-player-close]').onclick = () => { closed=true; audio.pause(); expand(false); dock.hidden=true; persist(); };
  q('[data-expand]').onclick = () => expand(!dock.classList.contains('expanded'));
  q('[data-collapse]').onclick = () => expand(false);
  q('[data-player-link]').onclick = () => { replaceLayer('player'); expand(false); };
  q('[data-repeat]').onclick = () => {
    repeat=(repeat+1)%modes.length;
    storePreference('sakura-repeat',repeat);
    q('[data-repeat]').textContent=modes[repeat];
  };
  dock.oninput = event => {
    const input = event.target as HTMLInputElement;
    if (input.hasAttribute('data-player-seek') && Number.isFinite(audio.duration)) audio.currentTime = Number(input.value)/100*audio.duration;
    if (input.hasAttribute('data-player-volume')) audio.volume=Number(input.value);
  };
  document.addEventListener('keydown',event=>{
    if (event.key==='Escape' && dock.classList.contains('expanded') && !dock.inert && !document.querySelector('dialog[open]')) {
      event.stopImmediatePropagation(); expand(false); q('[data-expand]').focus();
    }
  },true);
  document.addEventListener('click',event=>{
    if (dock.classList.contains('expanded') && !dock.contains(event.target as Node)) {
      replaceLayer('player');
      expand(false);
    }
  },true);
  document.addEventListener('click',event=>{
    const button=(event.target as Element).closest<HTMLButtonElement>('button');
    if (!button) return;
    if (button.dataset.queueIndex!==undefined) void play(Number(button.dataset.queueIndex));
    const id=button.dataset.blogPlay || button.dataset.listen;
    if (id) {
      const index = tracks.findIndex(t=>t.id===id);
      if (index !== active || audio.paused) void play(index);
      if (button.dataset.listen && index>=0) expand(true);
    }
  });
}
