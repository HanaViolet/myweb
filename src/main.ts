import {pushLayer, releaseLayer} from './layers';
import { heading, installReading, readStatus, flushReading, resumeEnabled, clearReading, storePreference, preference, lastRead } from './reading';
import { installReadingHud, readingHudOpen } from './reading-hud';
import './experience.css';
import { DetailPresentation } from './detail-presentation';
import { CHECKPOINT_KEY, parseCheckpoint } from './session-checkpoint';
import { migrateBookmarks } from './bookmarks';
import { createRollingClock } from "./rolling-clock";
import { initBlog, startBlog, blogMode, blogBody, blogNotes, blogDiscussion } from "./blog";
import { InspectionOverlay } from "./inspection-overlay";
import { DocumentDecryption } from "./document-decryption";
import "./document-decryption.css";
import "./decryption.css";
import { escapeHtml } from "./html";
import {
  normalizeQuality,
  qualityPresets,
  type QualityPreset,
  type RenderQuality,
} from "./render-quality";
import { qualityMarkup, syncQualityUI } from "./quality-settings";
import { superPerformanceQuality, wallpaperQuality } from "./wallpaper-quality";
import "@kitlangton/rolling-number/styles.css";
import "./style.css";
import "./quality-settings.css";
import "./responsive.css";
import { viewportLayout, openingLayout } from "./viewport-layout";
import { assetUrl } from "./asset-url";
import { initPwa, pwaSettingsMarkup } from "./pwa";
import {
  createRollingNumber,
  createRollingText,
} from "@kitlangton/rolling-number";
import type { ArchiveScene } from "./scene";
import type { ModelViewer } from "./model-viewer";
import { ContentTransition, SurfaceTransition, motionLanguage } from "./ui-transitions";
import { BootSequence } from "./boot";
import { loadBootWebfonts } from "./boot-lettering";
import { wrap, type ArchiveNavigation } from "./archive-loop";
import {
  records,
  categories,
  archiveColumns, arrange,
  columnFiles,
  fileLocation,
} from "./data";
import { TerminalAudio } from "./audio";
import { audioSettingsMarkup } from "./audio-settings";
import {
  createMotionPreferences,
  fullMotion,
  motionEnabled,
  motionPresetFor,
  motionSettingsMarkup,
  motionSummary,
  reducedMotion,
  type MotionKey,
  type MotionPreset,
  type StoredMotion,
} from "./motion-preferences";
import { StartupGate } from "./startup";
import {
  isWallpaper,
  wallpaperHost,
  wallpaperFrame,
  type WallpaperProperties,
} from "./wallpaper";
import "./startup.css";
import "./wallpaper.css";
import { Workbench } from "./workbench";
let workbench: Workbench | undefined;
import { ArchivePlayground } from "./archive-playground";
import { ARRAY_OPENING_END, openingShowsDetail } from "./wallpaper-opening";
import { paintTheme, themeSettingsMarkup } from "./theme-ui";
let playground: ArchivePlayground | undefined;
import { WallpaperEffects } from "./wallpaper-effects";
import { WallpaperBackground } from "./wallpaper-background";
import { enableGamepad, isGamepadEvent, onInputDevice } from "./gamepad";
let wallpaperEffects: WallpaperEffects | undefined;

const $ = <T extends HTMLElement = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!;
import { logo, brandHeading } from "./brand";

const CATEGORY_EN: Record<string, string> = {
  影像档案: "VISUAL ARCHIVE",
  音乐档案: "MUSIC ARCHIVE",
  文章档案: "JOURNAL ARCHIVE",
  资源档案: "RESOURCE ARCHIVE",
  个人档案: "PERSONAL ARCHIVE",
};

$("#stage").innerHTML = `
  <div id="three-scene" class="three-scene"></div>
  <div class="scene-atmosphere archive-atmosphere"></div>
  <div id="boot-background" class="boot-background"><svg viewBox="0 0 1920 1080" preserveAspectRatio="none"><g fill="none" stroke="#fff" stroke-width="3"><path d="M-210 705C-45 705 182 704 247 567C337 377 99 306 4 435S27 680 169 631C309 584 227 314 279 111S568-113 568-113"/><path d="M1560-80C1374 114 1671 168 1601 323S1371 367 1431 480S1692 666 1559 787S1329 886 1498 1130"/><circle cx="1450" cy="648" r="346"/><circle cx="1450" cy="648" r="348"/></g></svg></div>
  <header class="brand">${brandHeading}</header>
  <nav class="system-nav" aria-label="系统导航">
    <button data-action="search" aria-label="打开内容目录与检索" title="内容目录 / 检索（/）"><span class="nav-glyph">⌕</span><span class="nav-label">ARCHIVE INDEX</span><span class="nav-cn">内容目录</span><span class="nav-count">${records.length}</span><span class="key">/</span></button>
    <button data-action="saved" aria-label="查看收藏档案" title="收藏档案">＋ 收藏 <span id="saved-count">00</span></button>
    <button class="settings-button" data-action="settings" aria-label="系统设置" title="系统设置"><span class="settings-glyph" aria-hidden="true">◷</span><span class="settings-label">设置</span></button>
  </nav>
  <button id="skip" class="skip" data-action="skip">ENTER SYSTEM <span>↗</span></button>
  <section id="boot" class="boot" aria-label="系统启动">
    <div class="access-text">ACCESS</div>
    <div class="boot-logo">${logo}</div>
    <div class="auth-status"><span>▪</span> <span id="auth-message"></span><i></i></div>
    <div class="scan"><svg viewBox="0 0 1920 1080" aria-hidden="true"><g fill="none" stroke="#080a08" stroke-width="2" stroke-linecap="round"><path/><path stroke="#fff"/><path/><path/><path/><path/><circle class="orbit-dot" r="8" fill="#ed821b" stroke="none"/><circle class="orbit-dot" r="8" fill="#ed821b" stroke="none"/><circle class="scan-core" cx="960" cy="540" r="5" fill="#080a08" stroke="none"/></g></svg><span>PERMISSION AUTHORIZED</span></div>
    <div class="welcome"><div class="welcome-panel"></div><div class="welcome-heading">WELCOME TO</div><div class="welcome-company"><strong>RHINE LAB.LLC.</strong><strong class="welcome-highlight" aria-hidden="true">RHINE LAB.LLC.</strong></div><div class="welcome-database">INTERNAL DATABASE</div><div class="welcome-logo">${logo}</div></div>
  </section>
  <svg id="inspection-marks" viewBox="0 0 1920 1080" aria-hidden="true"><path id="inspection-lines"/><g id="inspection-corners"></g><circle id="inspection-point" r="1.8"/></svg>
  <div id="inspection-text" aria-hidden="true">CONFIDENTIALITY:<strong>GENERAL BUSINESS USE</strong></div>
  <section id="archive-ui" class="archive-ui" aria-label="档案选择">
    <div class="archive-callout"><div class="eyebrow"><span id="archive-eyebrow">PERSONAL ARCHIVE</span><span class="eyebrow-sep">／</span><span id="archive-category">个人档案</span></div><button class="file-title" data-action="open"><span id="file-prefix" class="file-prefix"></span><span id="selected-id">X-<span id="selected-code">001</span></span><span class="file-open">↗</span></button><div class="callout-rule"><i></i></div><div class="file-summary"><span id="selected-title">关于 Sakura</span><span id="selected-clearance">PUBLIC ARCHIVE</span></div><p id="selected-abstract" class="file-abstract">${escapeHtml(records[0]?.abstract ?? "")}</p><button class="read-file" data-action="open">打开档案 <span>→</span></button></div>
    <div id="hover-label" class="hover-label" hidden>X-<span id="hover-code">001</span> / <span id="hover-title"></span></div>
    <div class="archive-counter"><span class="tiny-label">ARCHIVE / SELECT</span><div><span id="selected-number">01</span><i>/</i><span class="count-total">12</span></div><button class="archive-directory" data-action="directory">内容目录 <span>${records.length}</span> ↗</button></div>
    <div class="archive-navigation"><button data-action="prev" aria-label="上一个档案">↑</button><div id="file-ticks" class="file-ticks"></div><button data-action="next" aria-label="下一个档案">↓</button></div>
    <div class="column-navigation"><button data-action="column-prev" aria-label="上一列">←</button><div><span id="column-number">COLUMN <span id="column-index">03</span> / <span id="column-total">05</span></span><strong id="column-name">机构档案</strong></div><button data-action="column-next" aria-label="下一列">→</button></div>
    <button class="clear-array" data-action="clear-array" hidden></button>
    <div class="archive-hint"><kbd>←</kbd> <kbd>→</kbd> 切换列 <span>／</span> <kbd>↑</kbd> <kbd>↓</kbd> 前后档案 <span>／</span> <kbd>ENTER</kbd> 读取 <span>／</span> <kbd>R</kbd> 随机</div>
  </section>
  <section id="detail-ui" class="detail-ui" aria-label="档案内容" hidden>
    <nav class="sheet-tools" aria-label="档案操作">
      <button data-action="back">← 返回</button>
      <span id="object-id"></span>
      <button data-action="prev-file" aria-label="上一份档案">←</button>
      <button data-action="next-file" aria-label="下一份档案">→</button>
      <button data-action="model-viewer">查看模型</button>
      <button data-action="dismiss" aria-label="关闭档案">×</button>
    </nav>
    <article id="detail-content" class="detail-content"></article>
  </section>
  <nav class="mobile-dock" aria-label="常用入口">
    <button data-action="start-page">首页</button><button data-action="library">目录</button>
    <a href="/listening/">听歌室</a><a href="/gallery/">影像</a><a href="/about/">关于我</a>
  </nav>
  <div class="powered">POWERED BY <b>RHINE LAB</b><i></i></div>
  <footer class="system-footer"><span><i class="status-light"></i> SESSION AUTHORIZED${isWallpaper ? '<button type="button" class="three-toggle" data-action="toggle-three" aria-pressed="true" title="卸载三维模型，保留 2D 界面">3D 开启</button>' : ""}</span><span>JOYCE MOORE <i>／</i> <span id="clock">00:00:00</span></span><button data-action="replay" title="重播启动流程">REINITIALIZE ↗</button></footer>
  <div id="pwa-update-notice" class="pwa-update-notice" role="status" hidden><span>新版本已就绪</span><button data-pwa-action="update">更新并重启 ↻</button></div>
  <div id="modal-root"></div><div id="toast" class="toast" role="status"></div>
  <div id="loading" class="loading"><div class="loading-mark">${logo}</div><span>CONNECTING TO INTERNAL DATABASE</span><i></i></div>
`;

$("#boot-background").insertAdjacentHTML(
  "beforeend",
  '<div class="boot-white"></div>',
);
const bootSequence = new BootSequence($("#stage"));
// Append the home trigger after BootSequence captures the 3 brandHeading lines.
$(".brand").insertAdjacentHTML(
  "beforeend",
  '<button data-action="home" aria-label="回到首页"></button>',
);
$("#viewport").insertAdjacentHTML(
  "beforeend",
  '<button class="mobile-entry" data-action="skip">进入档案 <span>→</span></button>',
);

type Mode = "boot" | "archive" | "detail";
let mode: Mode = "boot",
  selected = 0,
  bootStart = 0,
  lastStep = "",
  ready = false;
const priorSearch = resumeEnabled() ? preference<{query:string;category:string;order:"asc"|"desc"}|null>("sakura-directory",null) : null;
let modal: "search" | "saved" | "settings" | null = null,
  searchQuery = typeof priorSearch?.query === 'string' ? priorSearch.query : "",
  filter = priorSearch && categories.includes(priorSearch.category) ? priorSearch.category : "全部档案",
  sortOrder: "asc" | "desc" = priorSearch?.order === 'desc' ? 'desc' : 'asc';
let activeTab = "overview";
const tabScroll = new Map<string, number>();
let detailRecordId = "";
const reviewParams = new URLSearchParams(location.search);
let frozenTime =
  reviewParams.get("freeze") === "1"
    ? Number(reviewParams.get("time") ?? 0)
    : null;
if (reviewParams.get("review") === "1") {
  $("#stage").dataset.review = "true";
  window.addEventListener("message", (event) => {
    if (
      event.origin !== location.origin ||
      event.source !== window.parent ||
      event.data?.type !== "rhine-review-frame"
    )
      return;
    const t = Number(event.data.time);
    if (!Number.isFinite(t) || t < 0 || t >= 35) return;
    frozenTime = t;
    if (ready && mode !== "boot") setMode("boot");
  });
}
let toastTimer: ReturnType<typeof setTimeout>;
let previousFocus: HTMLElement | null = null;
const detailTransition = new SurfaceTransition(
  $("#detail-ui"),
  undefined,
  motionLanguage.base,
  motionLanguage.fast,
);
const tabTransition = new ContentTransition();
let modalTransition: SurfaceTransition | undefined;
let modalClosing = false;
let modalSiblings: { node: HTMLElement; inert: boolean }[] = [];
let pendingDetailFocus = false;
const detailPresentation = new DetailPresentation();
let presentationFrameTime = 0;
let clearedByFallback = false;
let resumeCheckpoint = (() => {
  try { return parseCheckpoint(sessionStorage.getItem(CHECKPOINT_KEY), location.pathname + location.search); }
  catch { return null; }
})();
let pendingRestore = false;
for (const event of ['pointerdown', 'wheel', 'keydown']) document.addEventListener(event, () => {
  // A deliberate user action takes precedence over a late network response.
  if (pendingRestore) { pendingRestore = false; resumeCheckpoint = null; }
}, { capture: true, passive: true });
function snapshot() {
  if (mode !== 'archive' && mode !== 'detail') return;
  try {
    sessionStorage.setItem(CHECKPOINT_KEY, JSON.stringify({ version: 1, at: Date.now(),
      path: location.pathname + location.search, uid: records[selected].uid, mode, tab: activeTab,
      scroll: document.querySelector('#detail-content')?.scrollTop ?? 0 }));
  } catch {}
}
document.addEventListener('sakura:before-update', snapshot);
window.addEventListener('pagehide', () => {
  if (resumeEnabled() && started && !reviewParams.size) {
    snapshot();
    storePreference('sakura-recent', mode === 'detail' ? {at:Date.now(),uid:records[selected].uid} : null);
  }
});
let bookmarkFeedback: Animation | undefined;
function readLocal<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") ?? fallback;
  } catch {
    return fallback;
  }
}
let saved = new Set<string>(readLocal<string[]>("rhine-saved", []));
// One-time migration for bookmarks created before the archive was renumbered.
// The stable route/permalink is unchanged; only the visible catalog ID moved.
const LEGACY_SAVED_IDS: Record<string, string> = {
  "X-001": "X-035",
  "X-002": "X-034",
  "X-003": "X-033",
  "X-004": "X-032",
  "X-005": "X-031",
  "X-006": "X-030",
  "X-007": "X-029",
  "X-008": "X-028",
  "X-009": "X-004",
  "X-010": "X-005",
  "X-011": "X-006",
  "X-012": "X-007",
  "X-013": "X-008",
  "X-014": "X-009",
  "X-015": "X-010",
  "X-016": "X-011",
  "X-017": "X-012",
  "X-018": "X-013",
  "X-019": "X-014",
  "X-020": "X-015",
  "X-021": "X-016",
  "X-022": "X-017",
  "X-024": "X-018",
  "X-025": "X-019",
  "X-026": "X-020",
  "X-027": "X-021",
  "X-028": "X-022",
  "X-029": "X-023",
  "X-030": "X-024",
  "X-031": "X-025",
  "X-032": "X-026",
  "X-033": "X-027",
  "X-034": "X-001",
  "X-035": "X-002",
  "X-036": "X-003",
};
// Migrate once from the untouched legacy snapshot into permanent identities.
const stableSaved = readLocal<string[] | null>("sakura-saved-v2", null);
let needsRenumbering = false;
try { needsRenumbering = localStorage.getItem("rhine-saved-version") !== "2026-10-22-x-sequential"; } catch {}
saved = new Set(stableSaved ?? migrateBookmarks([...saved], LEGACY_SAVED_IDS, records, needsRenumbering));
try { localStorage.setItem("sakura-saved-v2", JSON.stringify([...saved])); } catch {}
const storedPrefs = readLocal<
  Partial<{
    sound: boolean;
    music: boolean;
    soundVolume: number;
    musicVolume: number;
    reduced: boolean;
    quality: boolean;
    rendering: RenderQuality;
    superPerformance: boolean;
    colorTheme: "light" | "dark";
    motion: StoredMotion;
    motionPreset: MotionPreset;
  }>
>("rhine-settings", {});
const initialMotion = createMotionPreferences(
  storedPrefs.motion,
  storedPrefs.reduced ??
    (storedPrefs.motion === undefined
      ? matchMedia("(prefers-reduced-motion: reduce)").matches
      : undefined),
);
const initialMotionPreset = motionPresetFor(initialMotion);
const prefs = {
  sound: storedPrefs.sound ?? true,
  music: storedPrefs.music ?? storedPrefs.sound ?? true,
  soundVolume: storedPrefs.soundVolume ?? 0.55,
  musicVolume: storedPrefs.musicVolume ?? 0.5,
  motion: initialMotion,
  motionPreset: initialMotionPreset,
  quality: storedPrefs.quality ?? true,
  superPerformance: storedPrefs.superPerformance ?? false,
  rendering: normalizeQuality(
    storedPrefs.rendering,
    storedPrefs.quality !== false,
  ),
  colorTheme: storedPrefs.colorTheme === "dark" ? "dark" : "light",
};
const motionActive = (key: MotionKey) => motionEnabled(prefs.motion, key);
const motionIsReduced = () =>
  Object.values(prefs.motion).every((value) => !value);
paintTheme(prefs.colorTheme === "dark" ? 1 : 0);
const rollingMotion = {
  duration: 460,
  motionBlur: true,
  animated: motionActive("rollingNumbers"),
};
const updateFooterClock = createRollingClock($("#clock"));
const numberOptions = {
  ...rollingMotion,
  locales: "en-US",
  format: { minimumIntegerDigits: 2, useGrouping: false },
};
const fileCounter = createRollingNumber($("#selected-number"), {
  ...numberOptions,
  value: 1,
});
const columnCounter = createRollingNumber($("#column-index"), {
  ...numberOptions,
  value: 3,
});
const codeOptions = {
  ...numberOptions,
  format: { minimumIntegerDigits: 3, useGrouping: false },
  value: 1,
};
const textOptions = {
  ...rollingMotion,
  animated: motionActive("rollingText"),
  transition: "direct" as const,
  stagger: "none" as const,
};
const selectionTitle = createRollingText($("#selected-title"), {
  ...textOptions,
  text: $("#selected-title").textContent ?? "",
});
const columnTitle = createRollingText($("#column-name"), {
  ...textOptions,
  text: $("#column-name").textContent ?? "",
});
const hoverTitle = createRollingText($("#hover-title"), {
  ...textOptions,
  text: "",
});
const categoryTitle = createRollingText($("#archive-category"), {
  ...textOptions,
  text: $("#archive-category").textContent ?? "",
});
const clearanceTitle = createRollingText($("#selected-clearance"), {
  ...textOptions,
  text: $("#selected-clearance").textContent ?? "",
});
const rollingTitles = [
  selectionTitle,
  columnTitle,
  hoverTitle,
  categoryTitle,
  clearanceTitle,
];
const selectedCode = createRollingNumber($("#selected-code"), codeOptions);
const hoverCode = createRollingNumber($("#hover-code"), codeOptions);
const audio = new TerminalAudio();
let musicSuppressed = false;
function configureAudio() {
  audio.configure({ ...prefs, music: prefs.music && !musicSuppressed });
}
configureAudio();
const reviewEntry =
  reviewParams.has("scene") ||
  reviewParams.has("time") ||
  reviewParams.get("review") === "1";
let started = false;
const loading = $("#loading");
// The entry screen uses the actual viewport, including portrait phones; the
// reference animation still uses its calibrated 1920 x 1080 stage.
$("#viewport").append(loading);
$("#stage").inert = true;
$(".mobile-entry").inert = true;
const entry =
  !isWallpaper && !reviewEntry && (prefs.sound || prefs.music)
    ? new StartupGate({
        root: loading,
        unlock: () => audio.unlock(),
        cancel: () => audio.cancelEntry(),
        start: (silent) => completeStartup(silent),
      })
    : undefined;
if (entry) {
  audio.holdForEntry();
  if (prefs.music)
    void audio.prepareMusic().catch(() => {
      /* Entry offers retry. */
    });
}
let audioPreview = false,
  audioPreviewRequest = 0;
let scene: ArchiveScene | undefined;
let loadingScene: Promise<void> | undefined;
let sceneActiveUntil = 0;
function wakeScene() { sceneActiveUntil = performance.now() + 5000; }
let viewerRequest = 0;
function cancelViewerRequest() {
  viewerRequest++;
  const button = $('[data-action="model-viewer"]');
  button.textContent = "查看模型";
  button.removeAttribute("aria-busy");
}
let threeState: "on" | "closing" | "off" | "loading" = "on";
let resumeCell: { lane: number; row: number } | undefined;
let resumeSelection = -1;
let viewer: ModelViewer | undefined;
const accessLog: { id: string; time: string }[] = [];
const columnMemory = archiveColumns.map((_, lane) => columnFiles(lane)[0]);
function recordAccess() {
  accessLog.unshift({
    id: records[selected].id,
    time: new Date().toLocaleTimeString("en-GB"),
  });
}
function saveAudioPrefs() {
  try {
    localStorage.setItem("rhine-settings", JSON.stringify(prefs));
  } catch {}
  configureAudio();
}
function superPerformanceEnabled() {
  return isWallpaper
    ? wallpaperHost()?.properties.superperformance?.value === true
    : prefs.superPerformance;
}
function effectiveRenderQuality() {
  return superPerformanceEnabled() ? superPerformanceQuality : prefs.rendering;
}
function savePrefs() {
  wakeScene();
  saveAudioPrefs();
  if (!motionActive("rollingText"))
    rollingTitles.forEach((title) => title.finish());
  if (!motionActive("rollingNumbers"))
    [fileCounter, columnCounter, selectedCode, hoverCode].forEach((counter) =>
      counter.finish(),
    );
  if (!motionActive("surfaceTransitions")) {
    detailTransition.finish();
    modalTransition?.finish();
    tabTransition.finish();
    bookmarkFeedback?.cancel();
  }
  scene?.setMotion(prefs.motion);
  scene?.setTheme(
    prefs.colorTheme === "dark",
    !motionActive("surfaceTransitions") || !started,
  );
  document
    .querySelectorAll<HTMLElement>("[data-color-theme]")
    .forEach((button) =>
      button.setAttribute(
        "aria-pressed",
        String(button.dataset.colorTheme === prefs.colorTheme),
      ),
    );
  scene?.setSuperPerformance(superPerformanceEnabled());
  viewer?.setSuperPerformance(superPerformanceEnabled());
  scene?.setQuality(effectiveRenderQuality());
  viewer?.setQuality(effectiveRenderQuality());
  viewer?.setMotion(prefs.motion);
  syncQualityUI(prefs.rendering);
  updateQualitySummary();
  fileCounter.update({
    animated: motionActive("rollingNumbers") && mode === "archive",
  });
  rollingTitles.forEach((title) =>
    title.update({
      animated: motionActive("rollingText") && mode === "archive",
    }),
  );
  columnCounter.update({
    animated: motionActive("rollingNumbers") && mode === "archive",
  });
  selectedCode.update({
    animated: motionActive("rollingNumbers") && mode === "archive",
  });
  hoverCode.update({
    animated: motionActive("rollingNumbers") && mode === "archive",
  });
  $("#stage").classList.toggle("reduce-motion", motionIsReduced());
  $("#stage").classList.toggle(
    "reduce-surfaces",
    !motionActive("surfaceTransitions"),
  );
  workbench?.setMotion(prefs.motion);
  updateFooterClock(new Date(), motionActive("rollingNumbers"));
  syncWallpaperBackground();
}
let previousLayout = "";
function fit() {
  wakeScene();
  const stage = $("#stage");
  const viewport = $("#viewport");
  const coarse = matchMedia("(pointer: coarse)").matches;
  const reference =
    reviewParams.has("time") || reviewParams.get("review") === "1";
  const { width, height, scale, kind } =
    mode === "boot" && !reference
      ? openingLayout(viewport.clientWidth, viewport.clientHeight)
      : viewportLayout(
          viewport.clientWidth,
          viewport.clientHeight,
          coarse,
          mode === "boot",
        );
  stage.style.width = `${width}px`;
  stage.style.height = `${height}px`;
  stage.style.transform = `translate(-50%, -50%) scale(${scale})`;
  stage.dataset.layout = kind;
  stage.dataset.touch = String(coarse);
  viewport.dataset.mobileBoot = String(
    mode === "boot" && (coarse || viewport.clientWidth < 1100),
  );
  stage.style.setProperty("--stage-scale", String(scale));
  stage.style.setProperty("--opening-width", `${width}px`);
  stage.style.setProperty("--opening-height", `${height}px`);
  stage.style.setProperty(
    "--opening-scan-scale",
    String(Math.min(1, width / 1920)),
  );
  stage.dataset.openingPortrait = String(width < height);
  // The software keyboard resizes dialogs without recomposing the 3D scene.
  const visible = window.visualViewport;
  const stageTop = (viewport.clientHeight - height * scale) / 2;
  stage.style.setProperty(
    "--modal-top",
    `${Math.max(0, (visible?.offsetTop ?? 0) - stageTop) / scale}px`,
  );
  stage.style.setProperty(
    "--modal-height",
    `${Math.min(height, (visible?.height ?? viewport.clientHeight) / scale)}px`,
  );
  $("#viewport").style.setProperty("--scale", String(scale));
  const marks = document.querySelector("#inspection-marks");
  marks?.setAttribute("viewBox", `0 0 ${width} ${height}`);
  const layoutKey = JSON.stringify([
    width,
    height,
    scale,
    kind,
    devicePixelRatio,
  ]);
  if (layoutKey !== previousLayout) {
    previousLayout = layoutKey;
    scene?.resize();
    viewer?.resize();
  }
  updateQualitySummary();
  // Re-measure line covers and tab underline after wrapping changes.
  requestAnimationFrame(() => {
    documentDecryption.refresh();
    const tab = document.querySelector<HTMLElement>(
      ".detail-tabs button.active",
    );
    const indicator = document.querySelector<HTMLElement>(".tab-indicator");
    if (tab && indicator)
      indicator.style.transform = `translateX(${tab.offsetLeft}px) scaleX(${tab.offsetWidth})`;
  });
}
window.addEventListener("resize", fit);
window.visualViewport?.addEventListener("resize", fit);
window.visualViewport?.addEventListener("scroll", fit);
matchMedia("(pointer: coarse)").addEventListener("change", fit);
fit();
$("#file-ticks").innerHTML = Array.from({ length: Math.max(...archiveColumns.map((_, lane) => columnFiles(lane).length)) }, (_, index) => index)
  .map((index) => `<button data-select="${index}"></button>`)
  .join("");
const fileTicks = [
  ...$("#file-ticks").querySelectorAll<HTMLButtonElement>("button"),
];

let restoreSelection: {index:number;memory:number[];lanes?:number[]} | undefined;
function rememberArray() {
  if (mode !== "archive" || restoreSelection) return;
  restoreSelection = { index:selected, memory:[...columnMemory],
    lanes:beforeFilter ? archiveColumns.flatMap((_,lane)=>columnFiles(lane)) : undefined };
}
function setMode(next: Mode) {
  if (workbench?.enabled && next === "detail") next = "archive";
  const previousMode = mode;
  if (next !== "detail") document.querySelectorAll(".mobile-dock [aria-current]").forEach(a=>a.removeAttribute("aria-current"));
  if (mode === 'detail' && next !== mode) {
    cancelViewerRequest();
    if (!isWallpaper && !scene) void ensureScene();
    flushReading();
    updateSelection();
    storePreference('sakura-recent', null);
  }
  rollingTitles.forEach((title) =>
    title.update({
      animated: motionActive("rollingText") && next === "archive",
    }),
  );
  if (next !== "archive") {
    rollingTitles.forEach((title) => title.finish());
    hoverCode.finish();
    $("#hover-label").hidden = true;
  }
  if (next === "detail" && mode !== "detail") {
    rememberArray();
    recordAccess();
  }
  if (next === "boot") restoreSelection = undefined;
  mode = next;
  blogMode(next, records[selected]);
  syncWallpaperBackground();
  audio.setScene(next);
  if (next !== "boot" && audioPreview) {
    audioPreview = false;
    audioPreviewRequest++;
    configureAudio();
  }
  $("#stage").dataset.mode = next;
  $(".mobile-dock").inert = next === "boot" || Boolean(modal);
  workbench?.syncVisibility();
  if (previousMode !== next) fit();
  $("#boot").inert = next !== "boot";
  $("#boot").setAttribute("aria-hidden", String(next !== "boot"));
  $("#archive-ui").inert =
    next !== "archive" || Boolean(modal) || Boolean(workbench?.enabled);
  $("#archive-ui").setAttribute(
    "aria-hidden",
    String(next !== "archive" || Boolean(workbench?.enabled)),
  );
  $(".system-nav").inert = next === "boot" || Boolean(modal);
  $(".system-footer").inert = next === "boot" || Boolean(modal);
  if (next === "detail") {
    if (previousMode !== "detail")
      detailTransition.show(
        !motionActive("surfaceTransitions"),
        motionLanguage.instant,
      );
  } else if (
    previousMode === "detail" ||
    (next === "boot" && !$("#detail-ui").hidden)
  ) {
    unfoldCover(false);
    detailPresentation.close();
    pendingRestore = false;
    pendingDetailFocus = false;
    tabTransition.cancel();
    detailTransition.hide(
      !motionActive("surfaceTransitions") || next === "boot",
    );
    if (!modal && next === "archive")
      $(".read-file").focus({ preventScroll: true });
  }
  $("#detail-ui").inert = next !== "detail" || Boolean(modal);
  scene?.setMode(next === "boot" ? "hidden" : next);
  if (next === "archive" && restoreSelection) {
    const {index,memory,lanes} = restoreSelection;
    restoreSelection = undefined;
    if (lanes && !beforeFilter) {
      applyArray(lanes);
    }
    columnMemory.splice(0,columnMemory.length,...memory);
    if (selected !== index) {
      selected = index;
      scene?.select(index);
      updateSelection();
    }
  }
  if (next !== "boot") {
    bootSequence.reset();
    $("#file-prefix").textContent = "";
    $("#stage").dataset.boot = "done";
  }
  if (next === "detail" && previousMode !== "detail") {
    detailPresentation.open(true);
    presentationFrameTime = performance.now();
    renderDetail();
    pendingDetailFocus = true;
    if (!scene) {
      $("#detail-content").style.opacity = "1";
      $("#detail-content").style.translate = "0 0";
      $("#detail-content").inert = false;
    }
  }
}
function select(index: number, navigation?: ArchiveNavigation) {
  selected = (index + records.length) % records.length;
  columnMemory[fileLocation(selected).lane] = selected;
  if (mode === "detail") setMode("archive");
  activeTab = "overview";
  scene?.select(selected, navigation);
  updateSelection(navigation);
  const columnMove =
    navigation && "axis" in navigation && navigation.axis === "lane";
  audio.play(
    columnMove ? "column" : "tick",
    columnMove ? navigation.direction * 0.45 : 0,
  );
}
function stepFile(direction: number) {
  const files = columnFiles(fileLocation(selected).lane);
  if (files.length < 2) return;
  select(
    files[(files.indexOf(selected) + direction + files.length) % files.length],
    { axis: "row", direction },
  );
}
function navigateRecord(index: number) {
  rememberArray();
  if (beforeFilter && !columnFiles(archiveColumns.indexOf(records[index].category))?.includes(index)) resetArray();
  if (mode !== "detail") { select(index); openFile(); return; }
  flushReading();
  selected = index;
  columnMemory[fileLocation(index).lane] = index;
  scene?.select(index);
  updateSelection();
  renderDetail();
  blogMode("detail", records[index]);
  recordAccess();
  pendingDetailFocus = true;
}
function stepFileInDetail(direction: number) {
  const files = columnFiles(fileLocation(selected).lane);
  if (files.length < 2) return;
  navigateRecord(files[(files.indexOf(selected) + direction + files.length) % files.length]);
}
function stepColumn(direction: number) {
  const lane = fileLocation(selected).lane;
  const next = wrap(lane + direction, archiveColumns.length);
  select(columnMemory[next], { axis: "lane", direction });
}
function updateSelection(navigation?: ArchiveNavigation) {
  const r = records[selected];
  const { lane } = fileLocation(selected);
  const files = columnFiles(lane);
  $("#column-total").textContent = String(archiveColumns.length).padStart(2,"0");
  selectionTitle.update({
    text: r.title,
    animated: motionActive("rollingText") && mode === "archive",
  });
  $("#selected-abstract").textContent = r.abstract || "";
  clearanceTitle.update({
    text: [saved.has(r.uid) ? "★" : "",readStatus(r),r.date || r.clearance].filter(Boolean).join(" · "),
    animated: motionActive("rollingText") && mode === "archive",
  });
  categoryTitle.update({
    text: r.category,
    animated: motionActive("rollingText") && mode === "archive",
  });
  $("#archive-eyebrow").textContent =
    CATEGORY_EN[r.category] ?? "INTERNAL ARCHIVE";
  const direction =
    navigation && "axis" in navigation
      ? navigation.direction > 0
        ? "up"
        : "down"
      : "auto";
  selectedCode.update({
    value: Number(r.id.slice(2)),
    animated: motionActive("rollingNumbers") && mode === "archive",
    direction,
  });
  fileCounter.update({
    value: files.indexOf(selected) + 1,
    animated: motionActive("rollingNumbers") && mode === "archive",
    direction:
      navigation && "axis" in navigation && navigation.axis === "row"
        ? direction
        : "auto",
  });
  $(".count-total").textContent = String(files.length).padStart(2, "0");
  columnCounter.update({
    value: lane + 1,
    animated: motionActive("rollingNumbers") && mode === "archive",
    direction:
      navigation && "axis" in navigation && navigation.axis === "lane"
        ? direction
        : "auto",
  });
  columnTitle.update({
    text: archiveColumns[lane],
    animated: motionActive("rollingText") && mode === "archive",
  });
  $<HTMLButtonElement>('[data-action="column-prev"]').disabled = false;
  $<HTMLButtonElement>('[data-action="column-next"]').disabled = false;
  fileTicks.forEach((button, slot) => {
    const index = files[slot],
      record = records[index];
    button.hidden = !record;
    if (!record) return;
    button.dataset.select = String(index);
    button.setAttribute("aria-label", `选择档案 ${record.id} ${record.title}`);
    button.title = `${record.id} · ${record.title}`;
    button.classList.toggle("selected", index === selected);
    button.setAttribute("aria-pressed", String(index === selected));
  });
  $("#saved-count").textContent = String(saved.size).padStart(2, "0");
}
function replayBoot(forcePreview = false) {
  if (!ready) return;
  closeModal(() => replayBootAfterModal(forcePreview));
}
function replayBootAfterModal(forcePreview: boolean) {
  resetArray();
  bootStart = performance.now() / 1000 - 1.76;
  frozenTime = null;
  lastStep = "";
  setMode(!motionActive("boot") && !forcePreview ? "archive" : "boot");
  audio.restartBoot();
  scene?.select(0);
  selected = 0;
  updateSelection();
  if (!forcePreview) audio.play("ui-tick");
}
function openFile() {
  if (!ready) return;
  closeModal(() => {
    setMode("detail");
    audio.play("open");
  });
}
function toggleSaved() {
  const id = records[selected].uid;
  if (saved.has(id)) saved.delete(id);
  else saved.add(id);
  try {
    localStorage.setItem("sakura-saved-v2", JSON.stringify([...saved]));
  } catch {}
  $("#saved-count").textContent = String(saved.size).padStart(2, "0");
  const button = $<HTMLButtonElement>('[data-action="bookmark"]');
  const added = saved.has(id);
  button.firstChild!.textContent = added
    ? "− REMOVE FROM SAVED"
    : "＋ SAVE ARCHIVE";
  button.querySelector("span")!.textContent = added ? "已收藏" : "收藏档案";
  button.setAttribute("aria-pressed", String(added));
  bookmarkFeedback?.cancel();
  if (motionActive("surfaceTransitions"))
    bookmarkFeedback = button.animate(
      [{ backgroundColor: "#67634c" }, { backgroundColor: "#252820" }],
      { duration: 220, easing: "ease-out" },
    );
  audio.play("confirm");
  notify(saved.has(id) ? "档案已加入收藏" : "已取消收藏");
}
let coverMotion: Animation | undefined;
function unfoldCover(opening:boolean) {
  const cover = document.querySelector<HTMLElement>('.sheet-cover');
  if (!cover || !motionActive('surfaceTransitions') || $("#detail-content").scrollTop > 30) return;
  if (!scene || $("#stage").dataset.layout !== 'desktop') {
    coverMotion?.cancel();
    coverMotion = cover.animate([{clipPath:'inset(0 16%)',opacity:.6},{clipPath:'inset(0)',opacity:1}],
      {duration: opening && $("#detail-content").dataset.reveal !== 'short' ? 420 : 160,
       direction:opening ? 'normal' : 'reverse', easing:'ease-out'});
    return;
  }
  const stage = $("#stage");
  const bounds = stage.getBoundingClientRect();
  const ratio = bounds.width/stage.clientWidth;
  const rect = cover.getBoundingClientRect();
  if (!rect.width || !rect.height || ratio <= 0) return;
  const [x,y] = scene.projectCard(0,1.85);
  const [left] = scene.projectCard(-2.27,1.85);
  const [right] = scene.projectCard(2.27,1.85);
  const dx = Math.max(-rect.width/ratio*.35,Math.min(rect.width/ratio*.35,x - (rect.x + rect.width/2 - bounds.x)/ratio));
  const dy = y - (rect.y + rect.height/2 - bounds.y)/ratio;
  const scale = Math.max(.16,Math.min(.72,Math.abs(right-left)*ratio/rect.width));
  if (![dx,dy,scale].every(Number.isFinite)) return;
  const folded = {transform:`translate(${dx}px,${dy}px) scale(${scale}) perspective(650px) rotateX(25deg)`,opacity:.3};
  const unfolded = {transform:'none',opacity:1};
  const interrupted = !opening && coverMotion?.playState === 'running' ? getComputedStyle(cover).transform : '';
  coverMotion?.cancel();
  coverMotion = cover.animate(opening ? [folded,unfolded] : [{...unfolded,transform:interrupted||'none'},folded],
    {duration:opening ? ($("#detail-content").dataset.reveal==='short'?180:620) : 180,easing:opening?'cubic-bezier(.18,.8,.2,1)':'ease-in'});
}
let lastDetailOpen = -Infinity;
function renderDetail() {
  cancelViewerRequest();
  wakeScene();
  if (pendingRestore) { pendingRestore = false; resumeCheckpoint = null; }
  tabScroll.clear();
  tabTransition.cancel();
  clearedByFallback = false;
  const r = records[selected];
  if (r.id !== detailRecordId) {
    detailRecordId = r.id;
    activeTab = "overview";
  }
  const root = $("#detail-content");
  document.querySelectorAll<HTMLAnchorElement>('.mobile-dock a').forEach(a=>{
    if (r.route.startsWith(a.pathname)) a.setAttribute("aria-current","page");
    else a.removeAttribute("aria-current");
  });
  root.dataset.index = String(selected);
  root.dataset.kind = r.kind;
  root.style.setProperty('--read', '0');
  const status = resumeEnabled() ? readStatus(r) : '';
  const fast = performance.now()-lastDetailOpen < 700;
  lastDetailOpen = performance.now();
  root.dataset.reveal = !motionActive("surfaceTransitions") ? "off" :
    fast || saved.has(r.uid) || (status && status !== 'UPDATED' && status !== 'NEW') ? "short" : "full";
  if (root.dataset.reveal === 'short') scene?.finishDecryption();

  $("#object-id").textContent = r.id;
  root.innerHTML = heading(r) + `
  <div class="detail-tabs" role="tablist"><button id="tab-overview" class="active" role="tab" aria-controls="tab-panel" aria-selected="true" data-tab="overview">01 <span>正文</span></button><button id="tab-notes" role="tab" aria-controls="tab-panel" aria-selected="false" data-tab="notes">02 <span>目录</span></button><button id="tab-history" role="tab" aria-controls="tab-panel" aria-selected="false" data-tab="history">03 <span>留言</span></button><i class="tab-indicator" aria-hidden="true"></i></div>
  <div id="tab-panel" class="tab-panel" role="tabpanel"></div>
  <div class="detail-actions"><button class="solid-button" data-action="bookmark">${saved.has(r.uid) ? "− REMOVE FROM SAVED" : "＋ SAVE ARCHIVE"}<span>${saved.has(r.uid) ? "已收藏" : "收藏档案"}</span></button><a class="export-button" href="${assetUrl(`archives/RHINE-LAB-${r.id}.txt`)}" download="RHINE-LAB-${r.id}.txt" aria-label="导出 ${r.id} 档案">EXPORT <span>↓</span></a></div>
  <div class="detail-pager"><button type="button" data-action="prev-file">← 上一份</button><button type="button" data-action="directory">内容目录</button><button type="button" data-action="next-file">下一份 →</button></div>
  <div class="detail-footnote"><a href="${escapeHtml(r.source)}" target="_blank" rel="noopener">永久链接 ↗</a><span>${r.id} / ${String(records.length).padStart(3, "0")}</span></div>`;
  $("#detail-content").setAttribute("tabindex", "-1");
  $("#detail-content").scrollTop = 0;
  $('[data-action="bookmark"]').setAttribute(
    "aria-pressed",
    String(saved.has(r.uid)),
  );
  documentDecryption.reset(
    $(".sheet-heading"),
    !motionActive("documentReveal") ||
      !scene ||
      scene.decryptionFrame.phase === "clear",
  );
  setTab(activeTab, false);
  unfoldCover(true);
  readingHudOpen(r);

}
function overview() {
  return blogBody(records[selected]);
}
function setTab(tab: string, sound = true) {
  if (sound && tab === activeTab) return;
  const previous = $("#tab-panel").dataset.activeTab;
  if (previous) tabScroll.set(previous, $("#detail-content").scrollTop);
  activeTab = tab;
  document.querySelectorAll("[data-tab]").forEach((b) => {
    const active = (b as HTMLElement).dataset.tab === tab;
    b.classList.toggle("active", active);
    b.setAttribute("aria-selected", String(active));
    b.setAttribute("tabindex", active ? "0" : "-1");
  });
  const r = records[selected];
  const tabButton = $<HTMLButtonElement>(`[data-tab="${tab}"]`);
  const indicator = $(".tab-indicator");
  indicator.style.transition =
    sound && motionActive("surfaceTransitions") ? "" : "none";
  indicator.style.transform = `translateX(${tabButton.offsetLeft}px) scaleX(${tabButton.offsetWidth})`;
  $("#tab-panel").setAttribute("aria-labelledby", tabButton.id);
  const host = $("#tab-panel");
  let panel = host.querySelector<HTMLElement>(`[data-reading-panel="${tab}"]`);
  if (!panel) {
    panel = document.createElement("div");
    panel.dataset.readingPanel = tab;
    panel.innerHTML = tab === "overview" ? overview() : tab === "notes" ? blogNotes(r) : blogDiscussion(r);
    host.append(panel);
  }
  host.querySelectorAll<HTMLElement>('[data-reading-panel]').forEach(node => { node.hidden = node !== panel; });
  host.dataset.activeTab = tab;
  $("#detail-content").scrollTop = tabScroll.get(tab) ?? 0;
  documentDecryption.refresh();
  if (sound) {
    tabTransition.reveal($("#tab-panel"), !motionActive("surfaceTransitions"));
    audio.play("ui-tick");
  }
}
function notify(message: string) {
  clearTimeout(toastTimer);
  $("#toast").textContent = message;
  $("#toast").classList.add("visible");
  toastTimer = setTimeout(() => $("#toast").classList.remove("visible"), 2600);
}

let directoryScroll = 0;
let matches: number[] = [];
let beforeFilter: {index:number; memory:number[]} | undefined;
function resetArray() {
  if (!beforeFilter) return;
  arrange();
  columnMemory.splice(0,columnMemory.length,...beforeFilter.memory);
  beforeFilter = undefined;
  $(".clear-array").hidden = true;
}
function applyArray(indices:number[]) {
  if (!indices.length) return;
  beforeFilter ??= {index:selected,memory:[...columnMemory]};
  arrange(indices);
  columnMemory.splice(0,columnMemory.length,...archiveColumns.map((_,lane)=>columnFiles(lane)[0]));
  const button = $(".clear-array");
  button.textContent = `${indices.length} 份匹配　× 退出筛选`;
  button.hidden = false;
  select(indices[0]);
}

let directoryView = preference('sakura-directory-view','list');
let directoryPanelScroll = 0;
// The collection and the full catalog share a renderer, not a search session.
function currentDirectory() {
  return {searchQuery,filter,sortOrder,directoryScroll,directoryPanelScroll};
}
let catalogState: ReturnType<typeof currentDirectory> | undefined;
let savedState: ReturnType<typeof currentDirectory> = {
  searchQuery:'',filter:'全部档案',sortOrder:'asc',directoryScroll:0,directoryPanelScroll:0
};
function exitSaved() {
  if (!catalogState) return;
  savedState = currentDirectory();
  ({searchQuery,filter,sortOrder,directoryScroll,directoryPanelScroll} = catalogState);
  catalogState = undefined;
}
function changeDirectoryView(view:string) {
  directoryView = view;
  storePreference('sakura-directory-view',view);
  const list = $("#search-results");
  list.classList.toggle("cover-grid",view==="covers");
  document.querySelectorAll<HTMLElement>('[data-view-mode]').forEach(button=>{
    button.setAttribute('aria-pressed',String(button.dataset.viewMode===view));
  });
}
let searchIndexReady = false;
let searchIndexLoading: Promise<void> | undefined;
function loadSearchIndex() {
  if (searchIndexReady) return;
  searchIndexLoading ??= import('../.generated/search.json').then(({ default: index }) => {
    for (const r of records) r.searchText = (index as Record<string, string>)[r.uid] ?? '';
    searchIndexReady = true;
    if (modal === 'search' || modal === 'saved') renderResults();
  }).catch(() => { searchIndexLoading = undefined; notify('全文索引暂不可用，可按标题检索；重新打开目录可重试。'); });
}
function openModal(kind: NonNullable<typeof modal>) {
  if (!ready) return;
  if (!modal) {
    cancelViewerRequest();
    pushLayer('modal', () => closeModal());
    previousFocus = document.activeElement as HTMLElement;
    modalSiblings = [...$("#stage").children]
      .filter(
        (node): node is HTMLElement =>
          node instanceof HTMLElement && node.id !== "modal-root",
      )
      .map((node) => ({ node, inert: node.inert }));
    modalSiblings.forEach(({ node }) => (node.inert = true));
  }
  if (kind === 'saved' && !catalogState) {
    catalogState = currentDirectory();
    ({searchQuery,filter,sortOrder,directoryScroll,directoryPanelScroll} = savedState);
  } else if (kind !== 'saved') exitSaved();
  modalClosing = false;
  modal = kind;
  if (kind !== 'settings') loadSearchIndex();
  audio.play("page-open");
  renderModal();
}
function closeModal(afterClose?: () => void) {
  if (!modal) {
    afterClose?.();
    return;
  }
  if (modalClosing) return;
  const popped = releaseLayer('modal');
  if (modal === 'search' && resumeEnabled()) storePreference("sakura-directory",{query:searchQuery,category:filter,order:sortOrder});
  if (modal !== "settings") directoryPanelScroll = $(".terminal-modal").scrollTop;
  directoryScroll = document.querySelector("#search-results")?.scrollTop ?? directoryScroll;
  if (scene) scene.matches = undefined;
  modalClosing = true;
  audio.play("page-close");
  modalTransition!.hide(!motionActive("surfaceTransitions"), async () => {
    await popped;
    if (mode === 'archive' && history.state?.directory) history.replaceState({}, '');
    exitSaved();
    modal = null;
    modalClosing = false;
    $("#modal-root").replaceChildren();
    modalTransition = undefined;
    modalSiblings.forEach(({ node, inert }) => (node.inert = inert));
    modalSiblings = [];
    $("#archive-ui").inert = mode !== "archive" || Boolean(workbench?.enabled);
    $("#detail-ui").inert = mode !== "detail";
    previousFocus?.focus({ preventScroll: true });
    afterClose?.();
  });
}
function recordCount(category: string) {
  return category === "全部档案"
    ? records.length
    : records.filter((record) => record.category === category).length;
}
function renderModal() {
  if (!modal) return;
  modalTransition?.dispose();
  const latestPost = records.filter((record) => record.kind === "post").at(-1);
  $("#modal-root").innerHTML =
    `<div class="modal-backdrop"><section class="terminal-modal ${modal === "settings" ? "settings-modal" : ""}" role="dialog" aria-modal="true" aria-label="${modal === "settings" ? "系统设置" : modal === "saved" ? "收藏档案" : "内容目录与档案检索"}"><div class="modal-top"><span>RHINE LAB / ${modal === "settings" ? "SYSTEM PREFERENCES" : "ARCHIVE DIRECTORY"}</span><button data-action="close-modal" aria-label="关闭窗口">CLOSE <span>×</span></button></div>${modal === "settings" ? settingsMarkup() : `<h2>${modal === "saved" ? "SAVED ARCHIVES" : "ARCHIVE INDEX"}<small>${modal === "saved" ? "收藏档案" : "内容目录与检索"}</small></h2>${modal === "search" ? `<div class="directory-meta"><span>${records.length} RECORDS / ${categories.length-1} COLLECTIONS</span>${lastRead() && resumeEnabled() ? `<button data-action="continue">继续阅读 · ${escapeHtml(lastRead().title)}</button>` : '<span>按栏目浏览，或直接检索标题、标签与正文</span>'}<button type="button" class="random-entry" data-action="random-file">随机调阅 ↻</button>${latestPost ? `<a class="latest-entry" href="${escapeHtml(latestPost.route)}">LATEST ENTRY · ${latestPost.id} ↗</a>` : ""}<a class="latest-entry" href="/resources/?reader=1">资源目录 ↗</a></div>` : ""}<div class="search-field"><span>⌕</span><input id="archive-search" type="search" autocomplete="off" placeholder="搜索标题、标签或正文" aria-label="检索档案"/><span class="key">ESC</span></div><div class="category-filters">${categories.map((c, i) => `<button data-filter="${escapeHtml(c)}" class="${c === filter ? "active" : ""}">${escapeHtml(c)}<small>${String(recordCount(c)).padStart(2, "0")}</small></button>`).join("")}<button class="sort-toggle" data-sort aria-label="切换档案排序">SORT ${sortOrder === "asc" ? `001→${String(records.length).padStart(3, "0")} ↑` : `${String(records.length).padStart(3, "0")}→001 ↓`}</button></div><div class="view-switch">${mode==='archive'?'<button data-action="apply-array">在阵列中查看</button>':''}<button data-view-mode="list">列表</button><button data-view-mode="covers">封面</button></div><div class="result-header"><span>FILE / 档案</span><span>DEPARTMENT / 科室</span><span>ACCESS</span></div><div id="search-results" class="search-results"></div><div class="modal-bottom"><span id="result-count"></span><span>INTERNAL DATABASE <i>●</i> CONNECTED</span></div>`}</section></div>`;
  const backdrop = $(".modal-backdrop");
  backdrop.hidden = true;
  modalTransition = new SurfaceTransition(backdrop, $(".terminal-modal"));
  modalTransition.show(!motionActive("surfaceTransitions"));
  if (modal === "settings") updateQualitySummary();
  if (modal !== "settings") {
    $<HTMLInputElement>("#archive-search").value = searchQuery;
    renderResults();
    changeDirectoryView(directoryView);
    $("#search-results").scrollTop = directoryScroll;
    $(".terminal-modal").scrollTop = directoryPanelScroll;
    requestAnimationFrame(() => {
      if (backdrop.isConnected && !modalClosing) $("#archive-search").focus({preventScroll:true});
    });
  } else
    requestAnimationFrame(() => {
      if (backdrop.isConnected && !modalClosing)
        $('[data-action="close-modal"]').focus();
    });
  $("#modal-root")
    .querySelector(".modal-backdrop")
    ?.addEventListener("click", (e) => {
      if (e.target === e.currentTarget) closeModal();
    });
}
function renderResults() {
  const results = records
    .map((r, i) => ({ r, i }))
    .filter(
      ({ r }) =>
        (modal !== "saved" || saved.has(r.uid)) &&
        (filter === "全部档案" || r.category === filter) &&
        `${r.id} ${r.title} ${r.en} ${r.department} ${r.lead} ${r.tags.join(' ')} ${r.searchText}`
          .toLowerCase()
          .includes(searchQuery.toLowerCase()),
    );
  const sorted = [...results].sort((a, b) => {
    const left = Number(a.r.id.slice(2));
    const right = Number(b.r.id.slice(2));
    return sortOrder === "asc" ? left - right : right - left;
  });
  matches = sorted.map(({i})=>i);
  const apply = document.querySelector<HTMLButtonElement>('[data-action="apply-array"]');
  if (apply) apply.disabled = !matches.length;
  if (scene) scene.matches = searchQuery || filter!=='全部档案' || modal==='saved' ? new Set(matches) : undefined;
  const highlight = (title:string) => {
    const offset = title.toLowerCase().indexOf(searchQuery.toLowerCase());
    if (!searchQuery || offset < 0) return escapeHtml(title);
    return escapeHtml(title.slice(0,offset)) + '<mark>' + escapeHtml(title.slice(offset,offset+searchQuery.length)) +
      '</mark>' + escapeHtml(title.slice(offset+searchQuery.length));
  };
  const rowMarkup = ({ r, i }: { r: (typeof records)[number]; i: number }) =>
    `<button class="result-row" data-result="${i}">${directoryView==='covers' ? (r.cover ? `<img loading="lazy" src="${escapeHtml(r.cover)}" alt="">` : `<span class="grid-placeholder">${escapeHtml(r.category)} / ${r.id}</span>`) : ''}<span class="result-name"><b>${r.id}</b><span>${highlight(r.title)}<small>${escapeHtml(r.en)}　${readStatus(r)}</small><em class="result-summary">${escapeHtml(r.abstract)}</em></span>${saved.has(r.uid) ? "<i>＋</i>" : ""}</span><span>${escapeHtml(r.department)}</span><span>${r.clearance === "RESTRICTED" ? "CATALOG ONLY" : "AUTHORIZED"} <i>↗</i></span></button>`;
  $("#search-results").innerHTML = sorted.length
    ? sorted.map(rowMarkup).join("")
    : `<div class="empty-results"><span>∅</span><strong>${modal === "saved" && !saved.size ? "尚无收藏档案" : "没有匹配的档案"}</strong><p>${modal === "saved" && !saved.size ? "读取档案时，选择 SAVE ARCHIVE 将其保存在此处。" : "尝试其他名称、档案编号，或切换科室分类。"}</p><button data-action="reset-search">${modal === "saved" && !saved.size ? "查看全部档案 →" : "重置检索 →"}</button></div>`;
  $("#result-count").textContent =
    `${String(results.length).padStart(2, "0")} RECORDS FOUND`;
  const sortButton = document.querySelector<HTMLElement>("[data-sort]");
  if (sortButton) {
    sortButton.textContent =
      sortOrder === "asc"
        ? `SORT 001→${String(records.length).padStart(3, "0")} ↑`
        : `SORT ${String(records.length).padStart(3, "0")}→001 ↓`;
  }
}
function updateQualitySummary() {
  const summary = document.querySelector("#quality-summary");
  if (!summary) return;
  if (!scene) {
    summary.textContent = isWallpaper ? "3D 已关闭 · 三维模型与渲染资源已释放" :
      threeState === "loading" ? "正在载入三维场景…" : "三维场景在进入阵列或查看模型时载入";
    return;
  }
  const canvas = scene.renderer.domElement;
  const metrics = JSON.parse(
    canvas.parentElement?.dataset.renderQuality ?? "{}",
  );
  summary.textContent = `${superPerformanceEnabled() ? "超级性能模式已启用 · 画质设置暂被覆盖，关闭后恢复 · " : ""}实际渲染 ${canvas.width} × ${canvas.height} · ${effectiveRenderQuality().antialias === "smaa" ? "SMAA" : "原始抗锯齿"} · 纹理 ${metrics.anisotropy ?? 1}×${metrics.limited ? " · 已达到缓冲上限" : ""}`;
}
function motionPreferenceNoteMarkup() {
  const preset = prefs.motionPreset;
  const allEnabled = Object.values(prefs.motion).every(Boolean);
  return `<div id="motion-preference-note" class="motion-preference-note"><p>${motionSummary(prefs.motion)}</p><span>预设：${preset === "full" ? "完整动画" : preset === "reduced" ? "减少动画" : "自定义"} · 选择会保存在本站</span>${allEnabled ? "" : '<button data-action="enable-motion">启用完整动画并重播 ↻</button>'}</div>`;
}
function settingsMarkup() {
  return `<h2>SYSTEM SETTINGS<small>终端偏好设置</small></h2><p class="settings-intro">JOYCE MOORE <span>·</span> SESSION AUTHORIZED</p>${isWallpaper ? '<p class="wallpaper-settings-note">每次启动都会读取 Wallpaper Engine 中的设置。在此修改仅对当前运行生效，无法持久保存；如需保留，请在 Wallpaper Engine 的壁纸属性中调整。</p>' : ""}<div class="settings-list"><label><div><strong>自动恢复阅读</strong><span>在本机记住阅读位置和解密状态</span></div><input type="checkbox" data-resume ${resumeEnabled() ? 'checked' : ''}></label><div class="theme-settings"><div class="theme-choices"><button data-action="clear-search">清除检索</button><button data-action="clear-reading">清除阅读记录</button>${mode === 'detail' ? `<a href="${escapeHtml(records[selected].route)}?reader=1">轻量阅读 ↗</a>` : ''}</div></div>${themeSettingsMarkup(prefs.colorTheme === "dark")}${!isWallpaper ? `<label><div><strong>SUPER PERFORMANCE</strong><span>降低三维画质和渲染分辨率，保留完整动效；关闭后恢复原画质</span></div><input type="checkbox" data-pref="superPerformance" ${prefs.superPerformance ? "checked" : ""}/><i class="toggle"></i></label>` : ""}${workbench?.settingsMarkup() ?? ""}${audioSettingsMarkup(prefs)}</div>${motionPreferenceNoteMarkup()}${motionSettingsMarkup(prefs.motion, prefs.motionPreset)}${qualityMarkup(prefs.rendering)}${pwaSettingsMarkup()}<div class="settings-shortcuts">${isWallpaper ? "<span>DESKTOP CONTROLS</span><p>拖动阵列或点击界面按钮浏览档案。桌面模式下，方向键与滚轮可能无法传入壁纸。</p>" : "<span>KEYBOARD CONTROLS</span><p><kbd>←</kbd><kbd>→</kbd> 切列 <kbd>↑</kbd><kbd>↓</kbd> 选档 <kbd>ENTER</kbd> 读取 <kbd>/</kbd> 检索 <kbd>ESC</kbd> 返回</p>"}</div><div class="settings-bottom">${!isWallpaper && document.fullscreenEnabled ? '<button data-action="fullscreen">FULLSCREEN <span>↗</span></button>' : ""}<button data-action="restart">REINITIALIZE SYSTEM <span>↻</span></button></div><div class="modal-bottom"><span>ANALYSIS OS / 1.0 · 使用 MiSans 字体（小米） <a href="${assetUrl("fonts/MiSans-license.pdf")}" target="_blank" rel="noopener">字体许可</a></span><span>POWERED BY RHINE LAB</span></div>`;
}

document.addEventListener("input", (e) => {
  const slider = e.target as HTMLInputElement;
  if (slider.hasAttribute('data-resume')) storePreference('sakura-resume',slider.checked);
  if (slider.dataset.quality) {
    const output = document.querySelector<HTMLOutputElement>(
      `[data-quality-output="${slider.dataset.quality}"]`,
    );
    if (output) output.value = `${slider.value}%`;
  }
  const volume = e.target as HTMLInputElement;
  if (
    volume.dataset.volume === "musicVolume" ||
    volume.dataset.volume === "soundVolume"
  ) {
    prefs[volume.dataset.volume] = Number(volume.value) / 100;
    volume
      .closest("label")
      ?.querySelector("output")
      ?.replaceChildren(`${volume.value}%`);
    saveAudioPrefs();
  }
  if ((e.target as HTMLElement).id === "archive-search") {
    searchQuery = (e.target as HTMLInputElement).value;
    renderResults();
  }
});
document.addEventListener("change", (e) => {
  const el = e.target as HTMLInputElement;
  if (el.id === "quality-preset" && Object.hasOwn(qualityPresets, el.value)) {
    prefs.rendering = { ...qualityPresets[el.value as QualityPreset] };
    savePrefs();
  } else if (el.dataset.quality) {
    const key = el.dataset.quality as keyof RenderQuality;
    prefs.rendering = normalizeQuality({
      ...prefs.rendering,
      [key]: key === "antialias" ? el.value : Number(el.value),
    });
    savePrefs();
  }
  if (el.dataset.pref) {
    const key = el.dataset.pref;
    if (
      key === "sound" ||
      key === "music" ||
      key === "quality" ||
      key === "superPerformance"
    )
      prefs[key] = el.checked;
    if (key === "sound" || key === "music") saveAudioPrefs();
    else savePrefs();
    audio.play("confirm");
  }
  if (el.dataset.motion) {
    const key = el.dataset.motion as MotionKey;
    prefs.motion[key] = el.checked;
    prefs.motionPreset = motionPresetFor(prefs.motion);
    savePrefs();
    const motionRoot = $("#motion-settings");
    const advancedOpen =
      motionRoot.querySelector<HTMLDetailsElement>(".motion-advanced")?.open ??
      false;
    const settingsPanel = motionRoot.closest<HTMLElement>(".settings-modal");
    const scrollTop = settingsPanel?.scrollTop ?? 0;
    motionRoot.outerHTML = motionSettingsMarkup(
      prefs.motion,
      prefs.motionPreset,
    );
    $("#motion-preference-note").outerHTML = motionPreferenceNoteMarkup();
    $("#motion-settings").querySelector<HTMLDetailsElement>(
      ".motion-advanced",
    )!.open = advancedOpen;
    requestAnimationFrame(() => {
      if (settingsPanel) settingsPanel.scrollTop = scrollTop;
      document
        .querySelector<HTMLInputElement>(`[data-motion="${key}"]`)
        ?.focus({ preventScroll: true });
    });
    notify(
      key === "boot"
        ? "开场设置将在下次重播时生效"
        : el.checked
          ? "已启用此动画"
          : "已关闭此动画",
    );
    audio.play("confirm");
  }
});
document.addEventListener("click", (e) => {
  const themeButton = (e.target as Element).closest<HTMLElement>(
    "[data-color-theme]",
  );
  if (themeButton) {
    prefs.colorTheme =
      themeButton.dataset.colorTheme === "dark" ? "dark" : "light";
    savePrefs();
    return;
  }
  if (!started) return;
  if (modalClosing) return;
  const el = (e.target as Element).closest<HTMLElement>("button");
  if (!el) return;
  if (el.dataset.action === "motion-preset") {
    const preset = el.dataset.preset;
    if (preset !== "full" && preset !== "reduced") return;
    prefs.motionPreset = preset;
    prefs.motion = preset === "full" ? fullMotion() : reducedMotion();
    savePrefs();
    renderModal();
    requestAnimationFrame(() =>
      document
        .querySelector<HTMLButtonElement>(
          `[data-action="motion-preset"][data-preset="${prefs.motionPreset}"]`,
        )
        ?.focus({ preventScroll: true }),
    );
    audio.play("confirm");
    return;
  }
  if (el.dataset.select) {
    select(Number(el.dataset.select));
    return;
  }
  if (el.dataset.viewMode) {
    changeDirectoryView(el.dataset.viewMode);
    renderResults();
    return;
  }
  if (el.dataset.result) {
    const returnTo = mode === 'archive' ? modal : null;
    const index = Number(el.dataset.result);
    closeModal(() => {
      if (returnTo) history.replaceState({directory:returnTo}, '');
      navigateRecord(index);
    });
    return;
  }
  if (el.dataset.sort !== undefined) {
    sortOrder = sortOrder === "asc" ? "desc" : "asc";
    renderResults();
    return;
  }
  if (el.dataset.filter) {
    filter = el.dataset.filter;
    document
      .querySelectorAll("[data-filter]")
      .forEach((b) =>
        b.classList.toggle(
          "active",
          (b as HTMLElement).dataset.filter === filter,
        ),
      );
    renderResults();
    return;
  }
  if (el.dataset.tab) {
    setTab(el.dataset.tab);
    return;
  }
  const action = el.dataset.action;
  if (action === "toggle-three") {
    void toggleThree();
    return;
  }
  if (action === "sound-preview") audio.play("confirm");
  if (action === "skip") {
    setMode("archive");
    audio.play("confirm");
  }
  if (action === "clear-array" && beforeFilter) {
    const {index} = beforeFilter;
    resetArray();
    select(index);
    return;
  }
  if (action === "apply-array") {
    const indices = matches.slice();
    closeModal(()=>applyArray(indices));
    return;
  }
  if (action === "home" || action === "start-page") {
    restoreSelection = undefined;
    resetArray();
    searchQuery = "";
    filter = "全部档案";
    directoryScroll = 0;
    setMode("archive");
    history.replaceState({}, "", "/");
    select(0);
  }
  if (action === "prev") stepFile(-1);
  if (action === "next") stepFile(1);
  if (action === "column-prev") stepColumn(-1);
  if (action === "column-next") stepColumn(1);
  if (action === "open") openFile();
  if (action === "model-viewer" && mode === "detail") {
    if (el.hasAttribute('aria-busy')) cancelViewerRequest();
    else void openModel(el);
    return;
  }
  if (action === "continue") {
    const r = lastRead();
    if (r) closeModal(() => navigateRecord(records.indexOf(r)));
  }
  if (action === "random-file") {
    const pick = pickRandomRecord();
    closeModal(() => navigateRecord(pick));
    return;
  }
  if (action === "prev-file") stepFileInDetail(-1);
  if (action === "next-file") stepFileInDetail(1);
  if (action === "directory" || action === "library") {
    openModal("search");
    return;
  }
  if (action === "clear-search") {
    searchQuery = "";
    filter = "全部档案";
    directoryScroll = directoryPanelScroll = 0;
    savedState = {...savedState,searchQuery:"",filter:"全部档案",directoryScroll:0,directoryPanelScroll:0};
    storePreference("sakura-directory", null);
    notify("已清除上次检索");
  }
  if (action === "clear-reading") {
    clearReading();
    notify("已清除阅读进度与解密记录");
  }
  if (action === "back" || action === "dismiss") {
    if (action === "back" && activeTab !== "overview") setTab("overview");
    else if (action === 'dismiss' && history.state?.internal) {
      setMode('archive');
    } else if (history.state?.fromArchive || history.state?.internal) {
      skipDirectory = action === "dismiss";
      history.back();
    } else setMode("archive");
    audio.play("back");
  }
  if (action === "search" || action === "saved" || action === "settings") {
    el.focus({ preventScroll: true });
    openModal(action);
  }
  if (action === "close-modal") closeModal();
  if (action === "bookmark") toggleSaved();
  if (action === "reset-search") {
    if (modal === 'saved' && saved.size > 0) {
      searchQuery = "";
      filter = "全部档案";
      directoryPanelScroll = directoryScroll = 0;
      renderModal();
      return;
    }
    exitSaved();
    modal = "search";
    searchQuery = "";
    filter = "全部档案";
    renderModal();
  }
  if (action === "replay" || action === "restart") {
    replayBoot();
  }
  if (action === "enable-motion") {
    prefs.motion = fullMotion();
    prefs.motionPreset = "full";
    savePrefs();
    replayBoot();
  }
  if (action === "fullscreen" && document.fullscreenEnabled) {
    if (document.fullscreenElement) void document.exitFullscreen();
    else
      void document.documentElement
        .requestFullscreen()
        .catch(() => notify("请使用浏览器的全屏快捷键 F11"));
  }
});
document.addEventListener("keydown", (e) => {
  if (!started) return;
  if (e.key !== 'Escape' && (e.target as HTMLElement).closest('.blog-prose, .blog-player')) return;
  if (viewer?.isOpen) return;
  if (playground?.active && !modal) {
    if (e.key === "Escape") {
      e.preventDefault();
      playground.stop();
    } else if (
      [
        "ArrowLeft",
        "ArrowRight",
        "ArrowUp",
        "ArrowDown",
        "Enter",
        "/",
      ].includes(e.key) &&
      !(e.target instanceof HTMLButtonElement)
    )
      e.preventDefault();
    return;
  }
  if (modalClosing) {
    e.preventDefault();
    return;
  }
  const typing = e.target instanceof HTMLInputElement;
  if (e.key === "Escape") {
    if (modal) closeModal();
    else if ($('[data-action="model-viewer"]').hasAttribute("aria-busy")) cancelViewerRequest();
    else if (mode === "detail" || (mode === "boot" && ready)) {
      const sound = mode === "detail" ? "back" : "ui-tick";
      if (mode === 'detail') $('[data-action="back"]').click();
      else setMode("archive");
      if (sound !== "back") audio.play(sound);
    }
    return;
  }
  if (modal && e.key === "Tab") {
    const focusables = [
      ...$("#modal-root").querySelectorAll<HTMLElement>(
        'a[href],button:not(:disabled),input:not(:disabled),select:not(:disabled),summary,[tabindex="0"]',
      ),
    ];
    const visible = focusables.filter(
      (el) =>
        el.tabIndex >= 0 &&
        !el.matches(":disabled") &&
        el.getClientRects().length > 0,
    );
    const first = visible[0],
      last = visible.at(-1);
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last?.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first?.focus();
    }
    return;
  }
  if (typing && modal && e.key === "Enter" && !e.isComposing && (e.target as HTMLElement).id === "archive-search") {
    e.preventDefault();
    document.querySelector<HTMLButtonElement>(".result-row")?.focus();
  }
  if (typing || modal || !ready) return;
  if (
    (e.target as HTMLElement).dataset.tab &&
    ["ArrowLeft", "ArrowRight"].includes(e.key)
  ) {
    e.preventDefault();
    const tabs = ["overview", "notes", "history"];
    setTab(
      tabs[(tabs.indexOf(activeTab) + (e.key === "ArrowRight" ? 1 : 2)) % 3],
    );
    $<HTMLButtonElement>(`[data-tab="${activeTab}"]`).focus();
    return;
  }
  if (e.key === "/") {
    e.preventDefault();
    if (mode === "boot") setMode("archive");
    openModal("search");
  }
  if ((e.key === "r" || e.key === "R") && !e.ctrlKey && !e.metaKey && !e.altKey && mode === "archive") {
    e.preventDefault();
    const pick = pickRandomRecord();
    select(pick, { axis: "lane", direction: pick >= selected ? 1 : -1 });
    notify(`随机定位 · ${records[pick].id} ${records[pick].title}`);
    return;
  }
  if (mode === "detail") {
    if (
      ["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End"].includes(
        e.key,
      )
    ) {
      const content = $("#detail-content");
      const inside =
        e.target instanceof Node && content.contains(e.target);
      if (!inside) {
        e.preventDefault();
        const page = e.key === "PageUp" || e.key === "PageDown";
        const down =
          e.key === "ArrowDown" || e.key === "PageDown" || e.key === "End";
        if (e.key === "Home" || e.key === "End") {
          content.scrollTo({
            top: e.key === "Home" ? 0 : content.scrollHeight,
            behavior: "smooth",
          });
        } else {
          content.scrollBy({
            top: (down ? 1 : -1) * content.clientHeight * (page ? 0.9 : 0.15),
            behavior: "smooth",
          });
        }
      }
      return;
    }
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      stepFileInDetail(e.key === "ArrowRight" ? 1 : -1);
      return;
    }
  }
  if (e.key === "Home" && isGamepadEvent(e) && mode === "archive" && !modal) {
    e.preventDefault();
    openModal("saved");
  }
  if (e.key === "ArrowLeft" && mode !== "boot") {
    e.preventDefault();
    stepColumn(-1);
  }
  if (e.key === "ArrowRight" && mode !== "boot") {
    e.preventDefault();
    stepColumn(1);
  }
  if (["ArrowUp", "ArrowDown"].includes(e.key) && mode !== "boot") {
    e.preventDefault();
    stepFile(e.key === "ArrowUp" ? -1 : 1);
  }
  if (
    e.key === "Enter" &&
    (document.activeElement === document.body ||
      document.activeElement?.id === "detail-content" ||
      ["prev", "next", "column-prev", "column-next"].includes(
        (document.activeElement as HTMLElement)?.dataset.action ?? "",
      ) ||
      (document.activeElement as HTMLElement)?.dataset.select)
  ) {
    e.preventDefault();
    if (mode === "boot") setMode("archive");
    else if (mode === "archive") openFile();
  }
});

const ease = (t: number) => {
  t = Math.max(0, Math.min(1, t));
  return t * t * (3 - 2 * t);
};
function bootFrame(t: number) {
  if (isWallpaper && !scene && frozenTime === null && t >= 21.9) {
    setMode("archive");
    return undefined;
  }
  if (
    isWallpaper &&
    frozenTime === null &&
    t >= ARRAY_OPENING_END &&
    !openingShowsDetail(
      wallpaperHost()?.properties.openingdetail?.value,
      !!workbench?.enabled,
    )
  ) {
    setMode("archive");
    return undefined;
  }
  audio.updateBoot(t, frozenTime !== null);
  const motion = bootSequence.update(t);
  if (workbench?.enabled && frozenTime === null) {
    const end = openingShowsDetail(
      wallpaperHost()?.properties.openingdetail?.value,
      true,
    )
      ? 35
      : ARRAY_OPENING_END;
    if (t > end - 0.35)
      $(".powered").style.opacity = String(1 - ease((t - end + 0.35) / 0.35));
  }
  let step: string = motion.step;
  if (t >= 22) {
    step = "array";
  }
  if (t >= 25.68) {
    step = "select";
  }
  if (t >= 28.3) {
    step = "inspect";
  }
  if (step !== lastStep) {
    $("#stage").dataset.boot = step;
    lastStep = step;
  }
  $("#file-prefix").textContent =
    step === "array"
      ? "SELECTING FILES...".slice(0, Math.max(0, Math.floor((t - 21.94) * 18)))
      : "";
  $("#stage").style.setProperty(
    "--entry-opacity",
    String(ease((t - 21.9) / 0.13)),
  );
  $(".callout-rule").style.transform = `scaleX(${ease((t - 22.08) / 0.9)})`;
  const reveal = ease((t - 22) / 0.4),
    lift = ease((t - 26) / 1.8),
    zoom = 0.55 * ease((t - 27.3) / 1.65) + 0.45 * ease((t - 29.0) / 5.0);
  if (t >= 35) {
    setMode("detail");
    return undefined;
  }
  return { reveal, lift, zoom, time: t };
}

const inspectionOverlay = new InspectionOverlay();
const documentDecryption = new DocumentDecryption();
// A newly opened archive can introduce another font shard. Re-measure its
// redaction lines after font swap while retaining the current reveal progress.
document.fonts.addEventListener("loadingdone", () =>
  documentDecryption.refresh(),
);

let lastTime = 0,
  frameCount = 0,
  frameStart = performance.now(),
  fps = 0;
function frame(ms: number) {
  requestAnimationFrame(frame);
  if (!wallpaperFrame(ms)) return;
  if (document.hidden || (!isWallpaper && mode === 'detail' && ms > sceneActiveUntil &&
      !viewer?.isOpen && !pendingDetailFocus && !pendingRestore && Math.floor(ms/1000) === lastTime)) {
    presentationFrameTime = ms;
    return;
  }
  workbench?.tick();
  const time = ms / 1000;
  const theme = scene?.themeAmount ?? (prefs.colorTheme === "dark" ? 1 : 0);
  paintTheme(theme);
  viewer?.setTheme(theme);
  playground?.tick(time);
  const cinema =
    mode === "boot" && ready
      ? bootFrame(frozenTime ?? time - bootStart)
      : undefined;
  wallpaperEffects?.update(
    time,
    motionIsReduced(),
    motionActive("pointerParallax"),
  );
  // The calibrated 2D opening fully covers the scene until array entry.
  // The sheet covers the interactive model. Park the GPU once the opening
  // settles, waking on a page, viewport or appearance change.
  const liveScene = mode !== 'detail' || isWallpaper || ms < sceneActiveUntil;
  if (liveScene && !viewer?.isOpen && (!cinema || cinema.time >= 21.9))
    scene?.update(time, cinema);
  viewer?.update(time);
  if (threeState === "closing" && scene?.presentationHidden) releaseThree();
  playground?.position();
  const presentation = detailPresentation.update(ms - presentationFrameTime, scene?.detailVisibility ?? 1);
  presentationFrameTime = ms;
  if (mode === "detail") {
    if (presentation.fallback && !clearedByFallback) {
      documentDecryption.reset($(".sheet-heading"), true);
      clearedByFallback = true;
    }
    if (scene) documentDecryption.update(
      time,
      scene.decryptionFrame,
      !motionActive("documentReveal"),
    );
    $("#detail-content").style.opacity = String(presentation.visibility);
    $("#detail-content").style.translate =
      `0 ${(1 - presentation.visibility) * 18}px`;
    $("#detail-content").inert = !presentation.interactive;
    if (
      pendingDetailFocus &&
      presentation.interactive &&
      !modal &&
      !viewer?.isOpen
    ) {
      $("#detail-content").focus({ preventScroll: true });
      pendingDetailFocus = false;
    }
    if (pendingRestore && resumeCheckpoint && presentation.interactive) {
      const root = $("#detail-content");
      const panel = root.querySelector<HTMLElement>(`[data-reading-panel="${activeTab}"]`);
      // Do not wait for offscreen lazy images: they may only load after restoring scroll.
      if (panel && !panel.querySelector('[aria-busy="true"]')) {
        root.scrollTop = resumeCheckpoint.scroll;
        pendingRestore = false;
        resumeCheckpoint = null;
      }
    }
  }
  $("#stage").style.setProperty(
    "--detail-shade",
    String(mode === "boot" ? 0 : mode === "detail" ? presentation.visibility : (scene?.detailVisibility ?? 0)),
  );
  const currentScene = scene;
  if (currentScene && liveScene)
    inspectionOverlay.render(
      currentScene.decryptionFrame,
      (x, y) => currentScene.projectCard(x, y),
      Boolean(cinema),
      motionActive("modelDecryption"),
    );
  if (Math.floor(time) !== lastTime) {
    lastTime = Math.floor(time);
    updateFooterClock(new Date(), motionActive("rollingNumbers"));
  }
  frameCount++;
  if (ms - frameStart > 1000) {
    fps = (frameCount * 1000) / (ms - frameStart);
    frameStart = ms;
    frameCount = 0;
    $("#three-scene").dataset.fps = String(Math.round(fps));
    $("#three-scene").dataset.renderStats = JSON.stringify(
      scene?.getStats() ?? { loaded: false, drawCalls: 0, triangles: 0 },
    );
  }
}
function bindScene(scene: ArchiveScene, cell?: { lane: number; row: number }) {
  scene.select(selected, cell ? { cell } : undefined);
  scene.onSelect = (i, cell) => {
    if (mode !== "archive" || modal || viewer?.isOpen) return;
    select(i, cell ? { cell } : undefined);
  };
  scene.onActivate = openFile;
  scene.onNavigate = (axis, direction) => {
    if (mode !== "archive" || modal || viewer?.isOpen) return;
    if (axis === "lane") stepColumn(direction);
    else stepFile(direction);
  };
  scene.onHover = (i) => {
    const label = $("#hover-label");
    if (i === null) {
      label.hidden = true;
      hoverCode.finish();
      hoverTitle.finish();
      return;
    }
    const animated = motionActive("rollingText") && mode === "archive";
    const numbersAnimated =
      motionActive("rollingNumbers") && mode === "archive";
    hoverCode.update({
      value: Number(records[i].id.slice(2)),
      animated: !label.hidden && numbersAnimated,
    });
    hoverTitle.update({
      text: records[i].title,
      animated: !label.hidden && animated,
    });
    label.hidden = false;
    // Prepare the first visible value so the next hover can animate immediately.
    hoverCode.update({ animated: numbersAnimated });
    hoverTitle.update({ animated });
  };
}
function syncThreeButton() {
  // The wallpaper hides viewer controls while 3D is off. On the web the
  // same button is how a visitor requests the deferred scene.
  if (!isWallpaper) return;
  $("#stage").dataset.threeState = threeState;
  syncWallpaperBackground();
  const button = document.querySelector<HTMLButtonElement>(
    '[data-action="toggle-three"]',
  );
  if (!button) return;
  button.textContent =
    threeState === "loading"
      ? "3D 载入中…"
      : threeState === "closing"
        ? "3D 关闭中…"
        : threeState === "off"
          ? "3D 关闭"
          : "3D 开启";
  button.disabled = threeState === "loading";
  button.setAttribute("aria-pressed", String(threeState === "on"));
  button.title =
    threeState === "off"
      ? "重新载入三维模型"
      : threeState === "closing"
        ? "取消关闭，恢复三维画面"
        : "卸载三维模型，保留 2D 界面";
}
async function openModel(el: HTMLElement) {
  wakeScene();
  const request = ++viewerRequest;
  el.setAttribute('aria-busy','true');
  el.textContent = "取消加载";
  try {
    const [{ ModelViewer }] = await Promise.all([import('./model-viewer'),ensureScene()]);
    if (request !== viewerRequest || mode !== 'detail' || modal || !scene) return;
    const activeScene = scene;
    // Safari does not always focus a button when it is tapped. Capture the
    // actual opener so closing the modal reliably restores the right control.
    el.focus({ preventScroll: true });
    viewer ??= new ModelViewer(
      $("#stage"),
      () => {
        wakeScene();
        releaseLayer("model");
        audio.setScene(mode);
        audio.play("page-close");
      },
      (sound) => audio.play(sound === "tick" ? "ui-tick" : sound),
    );
    pushLayer("model", () => viewer?.close());
    audio.setScene("viewer");
    viewer.setSuperPerformance(superPerformanceEnabled());
    viewer.setQuality(effectiveRenderQuality());
    viewer.setMotion(prefs.motion);
    activeScene.finishDecryption();
    viewer.open(
      records[selected].id,
      records[selected].title,
      () => activeScene.createAssemblyModel(),
      !motionActive("viewerNavigation"),
    );
    audio.play("page-open");

  } catch (error) {
    if (request === viewerRequest) notify("模型查看器暂不可用，请重试。");
    console.error(error);
  } finally {
    if (request === viewerRequest) cancelViewerRequest();
  }
}
function releaseThree() {
  if (!scene) return;
  resumeCell = { ...scene.getStats().selectedCell };
  resumeSelection = selected;
  viewer?.dispose();
  viewer = undefined;
  scene.dispose();
  scene = undefined;
  if (mode === "detail") {
    $("#detail-content").style.opacity = "1";
    $("#detail-content").style.translate = "0 0";
    $("#detail-content").inert = false;
    documentDecryption.reset($(".sheet-heading"), true);
  }
  threeState = "off";
  syncThreeButton();
  $("#hover-label").hidden = true;
  delete $("#three-scene").dataset.renderQuality;
  updateQualitySummary();
}
async function toggleThree() {
  if (!isWallpaper || !ready || threeState === "loading") return;
  if (threeState === "closing") {
    scene?.setPresentationVisible(true, !motionActive("surfaceTransitions"));
    threeState = "on";
    syncThreeButton();
    return;
  }
  if (scene) {
    playground?.stop();
    threeState = "closing";
    syncThreeButton();
    scene.setPresentationVisible(false, !motionActive("surfaceTransitions"));
    if (!motionActive("surfaceTransitions")) releaseThree();
    return;
  }
  await ensureScene();
}
function ensureScene() {
  if (scene) return Promise.resolve();
  return loadingScene ??= loadScene().finally(() => { loadingScene = undefined; });
}
async function loadScene() {
  threeState = "loading";
  syncThreeButton();
  let next: ArchiveScene | undefined;
  try {
    const {ArchiveScene} = await import("./scene");
    next = new ArchiveScene($("#three-scene"));
    next.renderer.domElement.style.opacity = "0";
    next.setPresentationVisible(false, true);
    await next.load();
    next.setMode(mode === "boot" ? "hidden" : mode);
    bindScene(next, resumeSelection === selected ? resumeCell : undefined);
    next.revealImmediately();
    scene = next;
    scene.setTheme(prefs.colorTheme === "dark", true);
    scene.setArchiveCoverage(
      wallpaperHost()?.properties.archivecoverage?.value === "extra",
    );
    savePrefs();
    scene.setPresentationVisible(true, !motionActive("surfaceTransitions"));
    threeState = "on";
    syncThreeButton();
  } catch (error) {
    next?.dispose();
    scene = undefined;
    threeState = "off";
    syncThreeButton();
    notify(isWallpaper ? "三维模型载入失败，请点击 3D 关闭重试。" : "三维模型暂不可用，仍可通过目录浏览。");
    console.error(error);
  }
}

async function start() {
  try {
    // Shared links can read, search, play and browse without WebGL.
    if (!isWallpaper && (location.pathname !== '/' || reviewParams.has('track'))) {
      threeState = 'off';
      syncThreeButton();
      savePrefs();
      ready = true;
      completeStartup(false);
      if (mode !== 'detail') void ensureScene();
      return;
    }
    if (isWallpaper) await window.rhineWallpaperPropertiesReady;
    if (
      !isWallpaper ||
      wallpaperHost()?.properties.load3donstartup?.value !== false
    ) {
      const {ArchiveScene} = await import("./scene");
      scene = new ArchiveScene($("#three-scene"));
      scene.setTheme(prefs.colorTheme === "dark", true);
      scene.setArchiveCoverage(
        wallpaperHost()?.properties.archivecoverage?.value === "extra",
      );
    } else {
      threeState = "off";
      syncThreeButton();
    }
    await Promise.all([
      scene?.load(),
      loadBootWebfonts(),
      // With unicode-range faces, preload the opening's actual characters,
      // not every font shard. Other archive text loads on demand.
      document.fonts.load(
        "300 20px MiSans",
        "ACCESS WELCOME TO INTERNAL DATABASE",
      ),
      document.fonts.load(
        "400 20px MiSans",
        "身份信息确认请求已接收开始处理权限验证通过欢迎访问莱茵生命内部资料档案编号保密级别商业区选择档案：0123456789 JOYCE MOORE",
      ),
      document.fonts.load(
        "600 20px MiSans",
        "SYNTHESIZE INFORMATION ANALYSIS OS",
      ),
      document.fonts.load(
        "700 20px MiSans",
        "RHINE LAB WELCOME TO INTERNAL DATABASE",
      ),
    ]);
    if (scene) bindScene(scene);
    savePrefs();
    ready = true;
    select(0);
    if (resumeCheckpoint || location.pathname !== '/' || reviewParams.has('track')) completeStartup(false);
    else if (entry) entry.ready();
    else {
      if (isWallpaper) {
        // CEF allows automatic audio; never block the visual on audio policy or decoding.
        await Promise.race([
          audio.unlock(),
          new Promise((resolve) => setTimeout(resolve, 3000)),
        ]);
      }
      completeStartup(false);
    }
  } catch (error) {
    console.error(error);
    $("#loading").innerHTML =
      '<div class="error-state"><strong>CONNECTION INTERRUPTED</strong><p>三维档案资源未能载入。</p><button onclick="location.reload()">RECONNECT →</button><a class="entry-reader" href="?reader=1">直接阅读博客 →</a></div>';
  }
}
function completeStartup(silent: boolean) {
  if (started || !ready) return;
  started = true;
  if (silent) {
    prefs.sound = false;
    prefs.music = false;
    saveAudioPrefs();
  }
  audio.releaseEntry();
  audio.restartBoot();
  const fade = motionActive("boot") ? 600 : 0;
  bootStart =
    performance.now() / 1000 -
    (reviewParams.has("time") ? Number(reviewParams.get("time")) : 1.76);
  if (!reviewParams.has("time")) bootStart += fade / 1000;
  setMode("boot");
  if (
    reviewParams.get("scene") === "archive" ||
    (!motionActive("boot") && !reviewParams.has("time"))
  )
    setMode("archive");
  if (reviewParams.get("scene") === "detail") setMode("detail");
  if (resumeCheckpoint) setMode('archive');
  const direct = startBlog();
  const recent = resumeEnabled() && preference<{at:number;uid:string}|null>('sakura-recent', null);
  if (!direct && !resumeCheckpoint && !reviewParams.size && location.pathname === '/' && recent && Date.now()-recent.at < 600000) {
    const index = records.findIndex(r => r.uid === recent.uid);
    if (index >= 0) navigateRecord(index);
  }
  if (resumeCheckpoint) {
    const index = records.findIndex(r => r.uid === resumeCheckpoint!.uid);
    if (index >= 0) {
      if (resumeCheckpoint.mode === 'archive') select(index);
      else {
        if (selected !== index || mode !== 'detail') navigateRecord(index);
        scene?.finishDecryption();
        detailPresentation.open(true);
        setTab(resumeCheckpoint.tab, false);
        pendingRestore = true;
      }
    }
    try { sessionStorage.removeItem(CHECKPOINT_KEY); } catch {}
    if (!pendingRestore) resumeCheckpoint = null;
  }
  if (isWallpaper && wallpaperHost()?.properties.boot?.value === false)
    setMode("archive");
  $("#stage").inert = false;
  $(".mobile-entry").inert = false;
  loading.classList.add("loaded");
  loading.inert = true;
  setTimeout(() => {
    const restoreFocus =
      loading.contains(document.activeElement) ||
      document.activeElement === document.body;
    loading.remove();
    if (entry && restoreFocus) {
      const skip = $("#skip");
      const target =
        mode === "boot"
          ? skip.getClientRects().length
            ? skip
            : $(".mobile-entry")
          : $(".read-file");
      target.focus({ preventScroll: true });
    }
  }, fade);
  requestAnimationFrame(frame);
  // Do not compete with entry audio/font downloads. Full offline installation
  // begins after startup is complete and remains atomic.
  setTimeout(() => void initPwa(notify), 1500);
}
updateSelection();
const customBackground = isWallpaper
  ? new WallpaperBackground($("#stage"), notify)
  : undefined;
function syncWallpaperBackground(retry = false) {
  customBackground?.update(
    wallpaperHost()?.properties ?? {},
    mode !== "boot" && (threeState === "off" || threeState === "loading"),
    !motionActive("surfaceTransitions"),
    retry,
  );
}
if (isWallpaper) {
  const apply = (properties: WallpaperProperties) => {
    const theme = properties.colortheme?.value;
    if (theme === "light" || theme === "dark") prefs.colorTheme = theme;
    scene?.setArchiveCoverage(
      properties.archivecoverage?.value === "extra" ||
        wallpaperHost()?.properties.archivecoverage?.value === "extra",
    );
    for (const key of ["sound", "music"] as const)
      if (typeof properties[key]?.value === "boolean")
        prefs[key] = properties[key].value as boolean;
    if (typeof properties.reduced?.value === "boolean") {
      prefs.motion = properties.reduced.value ? reducedMotion() : fullMotion();
      prefs.motionPreset = motionPresetFor(prefs.motion);
    }
    for (const key of ["soundVolume", "musicVolume"] as const) {
      const value = properties[key.toLowerCase()]?.value;
      if (typeof value === "number" && Number.isFinite(value))
        prefs[key] = Math.max(0, Math.min(1, value / 100));
    }
    const qualityProperties = { ...wallpaperHost()?.properties, ...properties };
    if (
      Object.keys(properties).some(
        (key) => key === "renderquality" || key.startsWith("quality"),
      )
    )
      prefs.rendering = wallpaperQuality(qualityProperties, prefs.rendering);
    savePrefs();
    if (
      properties.customwallpaperfile ||
      properties.customwallpaper?.value === true
    )
      syncWallpaperBackground(true);
    if (properties.boot?.value === false && started && mode === "boot")
      setMode("archive");
    // Keep an already-open settings surface in sync without replacing focused controls.
    document
      .querySelectorAll<HTMLInputElement>("[data-pref]")
      .forEach((input) => {
        const key = input.dataset.pref as
          "sound" | "music" | "quality" | "superPerformance";
        if (key in prefs) input.checked = prefs[key];
      });
    document
      .querySelectorAll<HTMLInputElement>("[data-motion]")
      .forEach((input) => {
        input.checked = prefs.motion[input.dataset.motion as MotionKey];
      });
    document
      .querySelectorAll<HTMLElement>('[data-action="motion-preset"]')
      .forEach((button) => {
        button.setAttribute(
          "aria-pressed",
          String(button.dataset.preset === prefs.motionPreset),
        );
      });
    const note = document.querySelector("#motion-preference-note");
    if (note) note.outerHTML = motionPreferenceNoteMarkup();
    for (const key of ["soundVolume", "musicVolume"] as const) {
      const input = document.querySelector<HTMLInputElement>(
        `[data-volume="${key}"]`,
      );
      if (input) {
        input.value = String(Math.round(prefs[key] * 100));
        input
          .closest("label")
          ?.querySelector("output")
          ?.replaceChildren(`${input.value}%`);
      }
    }
  };
  window.addEventListener("rhine-wallpaper-properties", (event) =>
    apply((event as CustomEvent<WallpaperProperties>).detail),
  );
  let pausedAt: number | undefined;
  const pause = () => {
    const paused = wallpaperHost()?.paused ?? false;
    if (paused && pausedAt === undefined) pausedAt = performance.now();
    if (!paused && pausedAt !== undefined) {
      if (started && mode === "boot")
        bootStart += (performance.now() - pausedAt) / 1000;
      pausedAt = undefined;
    }
    audio.setHostPaused(paused);
  };
  window.addEventListener("rhine-wallpaper-pause", pause);
  apply(wallpaperHost()?.properties ?? {});
  pause();
}
if (isWallpaper) {
  workbench = new Workbench(
    $("#stage"),
    () => {
      if (ready && mode !== "boot") setMode("archive");
    },
    (lane) => {
      if (ready && !modal) select(columnMemory[lane]);
    },
  );
  workbench.setMotion(prefs.motion);
  playground = new ArchivePlayground(
    $("#stage"),
    () => scene,
    () => ({
      enabled: !!workbench?.enabled && mode === "archive" && ready,
      paused:
        Boolean(modal) ||
        modalClosing ||
        Boolean(wallpaperHost()?.paused) ||
        document.hidden,
      reduced: motionIsReduced(),
    }),
    (value) => {
      musicSuppressed = value;
      configureAudio();
    },
    () => audio.play("tick"),
  );
  wallpaperEffects = new WallpaperEffects($("#stage"), () => scene);
  document.addEventListener("click", (event) => {
    const button = (event.target as Element).closest<HTMLElement>(
      "[data-workbench-mode]",
    );
    if (button)
      closeModal(() => {
        workbench!.setEnabled(button.dataset.workbenchMode === "workbench");
      });
  });
}
function pickRandomRecord() {
  const poolIndices = beforeFilter ? archiveColumns.flatMap((_, lane) => columnFiles(lane)) : records.map((_, i) => i);
  const eligible = poolIndices.filter(i => i !== selected);
  const rich = eligible.filter(i => ["post", "music", "gallery"].includes(records[i].kind));
  const unread = rich.filter(i => { const s = readStatus(records[i]); return !s || s === "NEW" || s === "UPDATED"; });
  const pool = unread.length ? unread : rich.length ? rich : eligible;
  return pool.length ? pool[Math.floor(Math.random() * pool.length)] : selected;
}
let skipDirectory = false;
installReading($("#detail-content"), stepFileInDetail);
installReadingHud({
  stage: $("#stage"),
  host: $("#detail-ui"),
  root: $("#detail-content"),
  reduced: () => !motionActive("surfaceTransitions"),
});
initBlog({
  open: index => { closeModal(() => navigateRecord(index)); },
  overview: () => closeModal(() => {
    setMode('archive');
    const directory = history.state?.directory;
    if (!skipDirectory && (directory === 'search' || directory === 'saved')) openModal(directory);
    skipDirectory = false;
  }),
  body: () => setTab('overview'),
  music: playing => { musicSuppressed = playing; configureAudio(); },
  notify,
});
void start();
enableGamepad();
const ARCHIVE_HINT: Record<"keyboard" | "gamepad", string> = {
  keyboard: `<kbd>←</kbd> <kbd>→</kbd> 切换列 <span>／</span> <kbd>↑</kbd> <kbd>↓</kbd> 前后档案 <span>／</span> <kbd>ENTER</kbd> 读取 <span>／</span> <kbd>R</kbd> 随机`,
  gamepad: `<kbd>LS</kbd> <kbd>DP</kbd> 切换列 / 前后档案 <span>／</span> <kbd>A</kbd> 读取`,
};
onInputDevice((device) => {
  const hint = document.querySelector(".archive-hint");
  if (hint) hint.innerHTML = ARCHIVE_HINT[device];
});
// Deterministic review controls: the running application, never a video surrogate.
Object.assign(window, {
  rhine: {
    // The review button supplies a real user activation. Preferences stay local to this preview.
    playBootPreview: async (music = false) => {
      if (!ready || !navigator.userActivation.isActive) return false;
      const request = ++audioPreviewRequest;
      audioPreview = true;
      audio.configure({ ...prefs, sound: true, music });
      const unlocked = await audio.unlock();
      if (request !== audioPreviewRequest) return false;
      if (!unlocked) {
        audioPreview = false;
        configureAudio();
        return false;
      }
      replayBoot(true);
      return true;
    },
    seek: (t: number) => {
      setMode("boot");
      bootStart = performance.now() / 1000 - t;
      lastStep = "";
    },
    archive: () => setMode("archive"),
    detail: () => openFile(),
    select: (i: number) => select(i),
    stats: () => ({
      ...scene?.getStats(),
      threeState,
      fps: Math.round(fps),
      mode,
      ready,
      startup: started ? "started" : (entry?.phase ?? "loading"),
      motion: { reduced: motionIsReduced(), preset: prefs.motionPreset },
      bootTime:
        mode === "boot"
          ? started
            ? (frozenTime ?? performance.now() / 1000 - bootStart) + 5
            : 6.76
          : null,
      selected: records[selected].id,
      saved: [...saved],
      audio: audio.stats(),
      wallpaper: isWallpaper ? wallpaperHost() : null,
    }),
  },
});
if (import.meta.hot) import.meta.hot.dispose(() => audio.dispose());
