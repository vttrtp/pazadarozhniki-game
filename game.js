"use strict";

const STORE_LAST = "segaGameIndex";
const STORE_SLOT = "segaSlot";
const SLOTS = 5;
const GAMES = [
  { title: "Rock n' Roll Racing", rom: "rom/rock-n-roll-racing-usa.gen" },
  { title: "Mega-Lo-Mania", rom: "rom/mega-lo-mania-europe.md" },
  { title: "Ultimate Mortal Kombat 3", rom: "rom/ultimate-mortal-kombat-3-usa.md" },
  { title: "Vectorman", rom: "rom/vectorman-usa-europe.gen" },
  { title: "Vectorman 2", rom: "rom/vectorman-2-usa.gen" },
  { title: "Jungle Book, The", rom: "rom/jungle-book-the-usa.gen" },
  { title: "Sonic The Hedgehog", rom: "rom/sonic-the-hedgehog-usa-europe.gen" },
  { title: "Dune: The Battle for Arrakis", rom: "rom/dune-the-battle-for-arrakis-usa.gen" },
  { title: "Worms", rom: "rom/worms-europe.gen" },
  { title: "Pirates of Dark Water, The", rom: "rom/pirates-of-dark-water-the-usa.gen" },
  { title: "Aladdin", rom: "rom/aladdin-usa.gen" },
  { title: "Contra: Hard Corps", rom: "rom/contra-hard-corps-usa-korea-en.gen" },
  { title: "Gunstar Heroes", rom: "rom/gunstar-heroes-usa.md" },
  { title: "Phantasy Star IV", rom: "rom/phantasy-star-iv-europe.md" },
  { title: "Landstalker", rom: "rom/landstalker-usa.md" },
  { title: "Revenge of Shinobi, The", rom: "rom/revenge-of-shinobi-the-usa-europe.md" },
  { title: "Street Fighter II': Special Champion Edition", rom: "rom/street-fighter-ii-special-champion-edition-usa.gen" },
];

const params = new URLSearchParams(location.search);
const el = {
  select: document.getElementById("gameSelect"),
  save: document.getElementById("saveBtn"),
  load: document.getElementById("loadBtn"),
  slot: document.getElementById("slotBtn"),
  fs: document.getElementById("fsBtn"),
  bar: document.getElementById("bar"),
  menuBtn: document.getElementById("menuBtn"),
  menu: document.getElementById("menu"),
  dlSave: document.getElementById("dlSave"),
  ulSave: document.getElementById("ulSave"),
  saveFile: document.getElementById("saveFile"),
  game: document.getElementById("game"),
  status: document.getElementById("status"),
  toast: document.getElementById("toast"),
  resume: document.getElementById("resumeBtn"),
};

let toastTimer = 0;
let idleTimer = 0;
const activePointers = new Set();

function readNumber(key, fallback, min, max) {
  try {
    const value = Number(localStorage.getItem(key));
    return Number.isInteger(value) && value >= min && value <= max ? value : fallback;
  } catch {
    return fallback;
  }
}

function gameIndex() {
  const fromUrl = Number(params.get("game"));
  if (Number.isInteger(fromUrl) && fromUrl >= 0 && fromUrl < GAMES.length) return fromUrl;
  return readNumber(STORE_LAST, 0, 0, GAMES.length - 1);
}

const index = gameIndex();
const game = GAMES[index];
const baseKey = "segaSave:sega/" + game.rom;
const META_KEY = "segaSaveMeta";

function currentSlot() {
  return readNumber(STORE_SLOT, 1, 1, SLOTS);
}

function slotKey(slot) {
  return slot === 1 ? baseKey : `${baseKey}:${slot}`;
}

function saveLastIndex() {
  try { localStorage.setItem(STORE_LAST, String(index)); } catch { /* ignore */ }
}

function toast(text, duration = 2600) {
  if (!el.toast) return;
  el.toast.textContent = text;
  el.toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.toast.hidden = true; }, duration);
}

function bytesToBase64(bytes) {
  let text = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    text += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(text);
}

function base64ToBytes(value) {
  const text = atob(value);
  const bytes = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i += 1) bytes[i] = text.charCodeAt(i);
  return bytes;
}

function emulator() {
  return window.EJS_emulator || null;
}

function updateSlotLabel() {
  const slot = currentSlot();
  el.slot.textContent = String(slot);
  el.slot.title = `Ячэйка ${slot} з ${SLOTS}`;
  el.slot.setAttribute("aria-label", `Ячэйка ${slot} з ${SLOTS}`);
}

function slotWhen(timestamp) {
  try {
    return new Date(timestamp).toLocaleString("be-BY", {
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return new Date(timestamp).toLocaleString();
  }
}

function slotInfo(slot) {
  let exists = false;
  try { exists = Boolean(localStorage.getItem(slotKey(slot))); } catch { /* ignore */ }
  if (!exists) return `Ячэйка ${slot} / ${SLOTS} · пуста`;
  const timestamp = saveMeta()[slotKey(slot)];
  return timestamp
    ? `Ячэйка ${slot} / ${SLOTS} · save ${slotWhen(timestamp)}`
    : `Ячэйка ${slot} / ${SLOTS} · save ёсць`;
}

function applySlot(value) {
  const slot = ((value - 1 + SLOTS) % SLOTS) + 1;
  try { localStorage.setItem(STORE_SLOT, String(slot)); } catch { /* ignore */ }
  updateSlotLabel();
  toast(slotInfo(slot), 3400);
}

function cycleSlot(direction = 1) {
  applySlot(currentSlot() + direction);
}

async function compressBytes(bytes) {
  if (typeof CompressionStream === "undefined") return null;
  try {
    const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream("gzip"));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  } catch {
    return null;
  }
}

async function decompressBytes(bytes) {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

function saveMeta() {
  try {
    const parsed = JSON.parse(localStorage.getItem(META_KEY) || "{}");
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function setSaveMeta(meta) {
  try { localStorage.setItem(META_KEY, JSON.stringify(meta)); } catch { /* ignore */ }
}

function markSave(key) {
  const meta = saveMeta();
  meta[key] = Date.now();
  setSaveMeta(meta);
}

function saveKeys() {
  const keys = [];
  for (let i = 0; i < localStorage.length; i += 1) {
    const name = localStorage.key(i);
    if (name && name.startsWith("segaSave:")) keys.push(name);
  }
  return keys.sort((a, b) => (saveMeta()[a] || 0) - (saveMeta()[b] || 0));
}

function isQuotaError(error) {
  return error?.name === "QuotaExceededError" || error?.name === "NS_ERROR_DOM_QUOTA_REACHED";
}

function writeSave(key, value) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch (error) {
    if (!isQuotaError(error)) throw error;
  }

  const meta = saveMeta();
  for (const old of saveKeys()) {
    if (old === key) continue;
    localStorage.removeItem(old);
    delete meta[old];
    setSaveMeta(meta);
    try {
      localStorage.setItem(key, value);
      return true;
    } catch (error) {
      if (!isQuotaError(error)) throw error;
    }
  }

  localStorage.removeItem(key);
  localStorage.setItem(key, value);
  return true;
}

async function saveState() {
  const emu = emulator();
  if (!emu?.gameManager) {
    toast("Гульня яшчэ не гатова");
    return;
  }
  const slot = currentSlot();
  const key = slotKey(slot);
  try {
    const state = emu.gameManager.getState();
    const bytes = state instanceof Uint8Array ? state : new Uint8Array(state);
    const packed = await compressBytes(bytes);
    const payload = packed ? "gz:" + bytesToBase64(packed) : bytesToBase64(bytes);
    writeSave(key, payload);
    markSave(key);
    toast(`Ячэйка ${slot}: save захаваны · ${Math.round(bytes.length / 1024)} → ${Math.round(payload.length / 1024)} КБ`);
  } catch (error) {
    toast(isQuotaError(error) ? "Не хапае месца ў localStorage" : "Не ўдалося захаваць save");
  }
}

async function loadState() {
  const emu = emulator();
  if (!emu?.gameManager) {
    toast("Гульня яшчэ не гатова");
    return;
  }
  const slot = currentSlot();
  let saved = "";
  try { saved = localStorage.getItem(slotKey(slot)) || ""; } catch { /* ignore */ }
  if (!saved) {
    toast(`Ячэйка ${slot} пустая`);
    return;
  }
  try {
    const bytes = saved.startsWith("gz:")
      ? await decompressBytes(base64ToBytes(saved.slice(3)))
      : base64ToBytes(saved);
    emu.gameManager.loadState(bytes);
    toast(`Ячэйка ${slot}: save загружаны`);
  } catch {
    toast("Не ўдалося загрузіць save");
  }
}

function fullscreenElement() {
  return document.fullscreenElement || document.webkitFullscreenElement || null;
}

function updateFullscreenButton() {
  const active = Boolean(fullscreenElement());
  if (!active) unlockOrientation();
  el.fs.classList.toggle("on", active);
  el.fs.title = active ? "Выйсці з поўнага экрана" : "На ўвесь экран";
  el.fs.setAttribute("aria-label", el.fs.title);
}

function lockOrientation() {
  if (!isTouch) return;
  try {
    const lock = screen.orientation?.lock;
    // "any" keeps the device free to rotate but still puts Chrome into
    // orientation-lock mode together with fullscreen.
    if (lock) Promise.resolve(lock.call(screen.orientation, "any")).catch(() => {});
  } catch {
    /* ignore */
  }
}

function unlockOrientation() {
  try { screen.orientation?.unlock?.(); } catch { /* ignore */ }
}

function fullscreenError(error) {
  toast(`Fullscreen: ${error?.name || error?.message || "error"}`);
}

function toggleFullscreen() {
  const root = document.documentElement;
  if (fullscreenElement()) {
    unlockOrientation();
    try {
      const exit = document.exitFullscreen || document.webkitExitFullscreen;
      Promise.resolve(exit?.call(document)).catch(fullscreenError);
    } catch (error) {
      fullscreenError(error);
    }
    return;
  }
  if (document.fullscreenEnabled === false) {
    toast("Браўзер блакуе поўны экран");
    return;
  }
  const request = root.requestFullscreen || root.webkitRequestFullscreen;
  if (!request) {
    toast("Браўзер не падтрымлівае поўны экран");
    return;
  }
  try {
    // Do not await: Chrome for Android can leave this promise pending.
    Promise.resolve(request.call(root)).catch(fullscreenError);
  } catch (error) {
    fullscreenError(error);
    return;
  }
  // EJS also locks orientation; "any" keeps the device free to rotate while
  // Chrome still treats fullscreen as an orientation-locked session.
  lockOrientation();
  scheduleViewportSync();
}

function scheduleIdle() {
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    if (activePointers.size) {
      scheduleIdle();
      return;
    }
    document.body.classList.add("is-idle");
  }, 5000);
}

function wake() {
  document.body.classList.remove("is-idle");
  scheduleIdle();
}

function forceWebgl2() {
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith("ejs-") || !key.endsWith("-settings")) continue;
      const data = JSON.parse(localStorage.getItem(key) || "");
      if (!data?.settings) continue;
      data.settings.webgl2Enabled = "enabled";
      localStorage.setItem(key, JSON.stringify(data));
    }
  } catch {
    /* ignore */
  }
}

el.select.innerHTML = GAMES.map((item, i) =>
  `<option value="${i}"${i === index ? " selected" : ""}>${item.title}</option>`
).join("");
el.select.addEventListener("change", () => {
  const next = Number(el.select.value) || 0;
  try { localStorage.setItem(STORE_LAST, String(next)); } catch { /* ignore */ }
  const query = new URLSearchParams(location.search);
  query.set("game", String(next));
  location.search = query.toString();
});

for (const type of ["gesturestart", "gesturechange", "gestureend"]) {
  document.addEventListener(type, (event) => event.preventDefault(), { passive: false });
}

const isTouch = navigator.maxTouchPoints > 0 ||
  (window.matchMedia && window.matchMedia("(any-pointer: coarse)").matches);

function setupDpadOverlay() {
  const parent = document.querySelector(".ejs_virtualGamepad_left");
  const main = parent?.querySelector(".ejs_dpad_main");
  if (!parent || !main || parent.querySelector(".sega-dpad-overlay")) return;

  const overlay = document.createElement("div");
  overlay.className = "sega-dpad-overlay";
  parent.appendChild(overlay);

  const ids = { up: 4, down: 5, left: 6, right: 7 };
  const state = { up: false, down: false, left: false, right: false };
  let pointerId = null;
  let center = { x: 0, y: 0 };
  let heldDiagonal = null;

  const diagonals = [
    { center: 45, keys: ["right", "down"] },
    { center: 135, keys: ["down", "left"] },
    { center: 225, keys: ["left", "up"] },
    { center: 315, keys: ["up", "right"] },
  ];
  // Diagonal sectors stay intentionally narrow: hitting a straight direction
  // by accident is much easier than hitting a diagonal, and movement in games
  // needs exact up/down/left/right more often.
  const DIAGONAL_ENTER = 8;
  const DIAGONAL_EXIT = 13;

  const angleDistance = (a, b) => Math.abs(((a - b + 540) % 360) - 180);

  const send = (key, pressed) => {
    try { window.EJS_emulator?.gameManager?.simulateInput(0, ids[key], pressed ? 1 : 0); } catch { /* ignore */ }
  };

  const release = () => {
    heldDiagonal = null;
    for (const key of Object.keys(ids)) {
      if (!state[key]) continue;
      state[key] = false;
      main.classList.remove(`ejs_dpad_${key}_pressed`);
      send(key, false);
    }
  };

  const update = (event) => {
    const dx = event.clientX - center.x;
    const dy = event.clientY - center.y;
    const next = { up: false, down: false, left: false, right: false };
    if (Math.hypot(dx, dy) >= 8) {
      const angle = (Math.atan2(dy, dx) * 180 / Math.PI + 360) % 360;
      let diagonal = null;
      for (const item of diagonals) {
        const limit = heldDiagonal === item.center ? DIAGONAL_EXIT : DIAGONAL_ENTER;
        if (angleDistance(angle, item.center) <= limit) {
          diagonal = item;
          break;
        }
      }
      if (diagonal) {
        heldDiagonal = diagonal.center;
        for (const key of diagonal.keys) next[key] = true;
      } else {
        heldDiagonal = null;
        if (Math.abs(dx) > Math.abs(dy)) next[dx > 0 ? "right" : "left"] = true;
        else next[dy > 0 ? "down" : "up"] = true;
      }
    }
    for (const key of Object.keys(ids)) {
      if (next[key] === state[key]) continue;
      state[key] = next[key];
      main.classList.toggle(`ejs_dpad_${key}_pressed`, next[key]);
      send(key, next[key]);
    }
  };

  overlay.addEventListener("pointerdown", (event) => {
    if (pointerId !== null) return;
    pointerId = event.pointerId;
    const rect = overlay.getBoundingClientRect();
    center = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    try { overlay.setPointerCapture(event.pointerId); } catch { /* ignore */ }
    event.preventDefault();
    update(event);
  }, { passive: false });

  overlay.addEventListener("pointermove", (event) => {
    if (pointerId === null || event.pointerId !== pointerId) return;
    event.preventDefault();
    update(event);
  }, { passive: false });

  const end = (event) => {
    if (pointerId === null || event.pointerId !== pointerId) return;
    pointerId = null;
    release();
  };
  overlay.addEventListener("pointerup", end);
  overlay.addEventListener("pointercancel", end);
  window.addEventListener("blur", release);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) release();
  });
}

function syncViewportInsets() {
  const vv = window.visualViewport;
  const vw = vv ? vv.width : window.innerWidth;
  const vh = vv ? vv.height : window.innerHeight;
  const ox = vv ? vv.offsetLeft : 0;
  const oy = vv ? vv.offsetTop : 0;
  const root = document.documentElement;
  root.style.setProperty("--vv-left", `${Math.max(0, ox)}px`);
  root.style.setProperty("--vv-top", `${Math.max(0, oy)}px`);
  root.style.setProperty("--vv-right", `${Math.max(0, window.innerWidth - ox - vw)}px`);
  root.style.setProperty("--vv-bottom", `${Math.max(0, window.innerHeight - oy - vh)}px`);
  if (!el.resume.hidden) centerResumeButton();
  try { window.EJS_emulator?.handleResize?.(); } catch { /* ignore */ }
  setupDpadOverlay();
}

function scheduleViewportSync() {
  requestAnimationFrame(() => requestAnimationFrame(syncViewportInsets));
}

document.addEventListener("fullscreenchange", scheduleViewportSync);
document.addEventListener("webkitfullscreenchange", scheduleViewportSync);
window.addEventListener("resize", scheduleViewportSync);
window.addEventListener("orientationchange", scheduleViewportSync);
window.visualViewport?.addEventListener("resize", scheduleViewportSync);
window.visualViewport?.addEventListener("scroll", scheduleViewportSync);
scheduleViewportSync();

function markTouch() {
  const emu = window.EJS_emulator;
  if (!emu || !isTouch) return;
  emu.touch = true;
  try { emu.toggleVirtualGamepad?.(true); } catch { /* ignore */ }
}

function audioContext() {
  return window.EJS_emulator?.Module?.AL?.currentCtx?.audioCtx || null;
}

function audioSuspended() {
  return audioContext()?.state === "suspended";
}

function centerResumeButton() {
  const vv = window.visualViewport;
  const cx = vv ? vv.offsetLeft + vv.width / 2 : window.innerWidth / 2;
  const cy = vv ? vv.offsetTop + vv.height / 2 : window.innerHeight / 2;
  el.resume.style.left = `${cx}px`;
  el.resume.style.top = `${cy}px`;
}

function updateResumeButton() {
  const emu = window.EJS_emulator;
  const needed = Boolean(emu?.started && (emu.paused || audioSuspended()));
  el.resume.hidden = !needed;
  if (needed) centerResumeButton();
}

function resumeEmulator() {
  const emu = window.EJS_emulator;
  if (!emu) return;
  markTouch();
  if (!emu.started) return;
  try {
    if (emu.paused) emu.play?.();
    emu.Module?.resumeMainLoop?.();
    emu.gameManager?.toggleMainLoop?.(1);
    const ctx = audioContext();
    if (ctx && ctx.state === "suspended") {
      Promise.resolve(ctx.resume?.()).then(updateResumeButton, updateResumeButton);
      return;
    }
  } catch {
    /* ignore */
  }
  updateResumeButton();
}

function pauseEmulator() {
  const emu = window.EJS_emulator;
  if (!emu?.started) return;
  try {
    if (!emu.paused) emu.pause?.();
  } catch {
    /* ignore */
  }
}

function centerPopup(popup) {
  const vv = window.visualViewport;
  const cx = vv ? vv.offsetLeft + vv.width / 2 : window.innerWidth / 2;
  const cy = vv ? vv.offsetTop + vv.height / 2 : window.innerHeight / 2;
  popup.style.setProperty("left", `${cx}px`, "important");
  popup.style.setProperty("top", `${cy}px`, "important");
  popup.style.setProperty("transform", "translate(-50%, -50%)", "important");
}

const resumeObserver = new MutationObserver(() => {
  for (const popup of document.querySelectorAll(".ejs_popup_container")) {
    if (!(popup.innerText || "").includes("Click to resume Emulator")) continue;
    popup.remove();
    updateResumeButton();
  }
});
resumeObserver.observe(el.game, { childList: true, subtree: true });

function restoreEmulator() {
  resumeEmulator();
}

document.addEventListener("visibilitychange", () => {
  if (document.hidden) pauseEmulator();
  else restoreEmulator();
});
window.addEventListener("pageshow", restoreEmulator);
window.addEventListener("focus", resumeEmulator);
document.addEventListener("freeze", pauseEmulator, { passive: true });
document.addEventListener("resume", restoreEmulator, { passive: true });

el.resume.addEventListener("click", resumeEmulator);
el.game.addEventListener("pointerdown", resumeEmulator, { passive: true });

const padState = { saveArmed: true, loadArmed: true, slotPrev: false, slotNext: false, fast: false, slow: false, frame: 0 };

function toggleFast() {
  const emu = window.EJS_emulator;
  if (!emu?.gameManager) return;
  const next = !emu.isFastForward;
  try {
    if (emu.isSlowMotion) emu.menuOptionChanged?.("slowMotion", "disabled");
    emu.menuOptionChanged?.("fastForward", next ? "enabled" : "disabled");
    toast(next ? "▶▶ Fast" : "Normal speed");
  } catch {
    /* ignore */
  }
}

function toggleSlow() {
  const emu = window.EJS_emulator;
  if (!emu?.gameManager) return;
  const next = !emu.isSlowMotion;
  try {
    if (emu.isFastForward) emu.menuOptionChanged?.("fastForward", "disabled");
    emu.menuOptionChanged?.("slowMotion", next ? "enabled" : "disabled");
    toast(next ? "▶ Slow" : "Normal speed");
  } catch {
    /* ignore */
  }
}

function padTick() {
  padState.frame = 0;
  if (!navigator.getGamepads) return;
  let pad = null;
  for (const item of navigator.getGamepads()) {
    if (item && item.connected) {
      pad = item;
      break;
    }
  }
  if (!pad) return;

  const leftX = pad.axes[0] || 0;
  const rightX = pad.axes[2] || 0;

  if (leftX < -0.7) {
    if (padState.saveArmed) {
      padState.saveArmed = false;
      saveState();
    }
  } else if (leftX > -0.35) {
    padState.saveArmed = true;
  }

  if (rightX > 0.7) {
    if (padState.loadArmed) {
      padState.loadArmed = false;
      loadState();
    }
  } else if (rightX < 0.35) {
    padState.loadArmed = true;
  }

  const pressed = (index) => Boolean(pad.buttons[index]?.pressed);
  const slotPrev = pressed(6);
  const slotNext = pressed(7);
  const slow = pressed(4);
  const fast = pressed(5);

  if (slotPrev && !padState.slotPrev) {
    padState.slotPrev = true;
    cycleSlot(-1);
  } else if (!slotPrev) {
    padState.slotPrev = false;
  }

  if (slotNext && !padState.slotNext) {
    padState.slotNext = true;
    cycleSlot(1);
  } else if (!slotNext) {
    padState.slotNext = false;
  }

  if (slow && !padState.slow) {
    padState.slow = true;
    toggleSlow();
  } else if (!slow) {
    padState.slow = false;
  }

  if (fast && !padState.fast) {
    padState.fast = true;
    toggleFast();
  } else if (!fast) {
    padState.fast = false;
  }

  schedulePad();
}

function schedulePad() {
  if (!padState.frame) padState.frame = requestAnimationFrame(padTick);
}

window.addEventListener("gamepadconnected", schedulePad);
window.addEventListener("gamepaddisconnected", schedulePad);
schedulePad();

el.save.addEventListener("click", saveState);
el.load.addEventListener("click", loadState);
el.slot.addEventListener("click", () => cycleSlot(1));

async function downloadSave() {
  const slot = currentSlot();
  let payload = "";
  try { payload = localStorage.getItem(slotKey(slot)) || ""; } catch { /* ignore */ }
  if (!payload) {
    toast(`Ячэйка ${slot} пустая`);
    return;
  }
  try {
    const state = payload.startsWith("gz:")
      ? await decompressBytes(base64ToBytes(payload.slice(3)))
      : base64ToBytes(payload);
    const url = URL.createObjectURL(new Blob([state], { type: "application/octet-stream" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `save-slot${slot}.state`;
    link.click();
    URL.revokeObjectURL(url);
    toast(`Ячэйка ${slot}: save спампаваны`);
  } catch {
    toast("Не ўдалося спампаваць save");
  }
}

async function importSave(file) {
  if (!file) return;
  const slot = currentSlot();
  try {
    const raw = new Uint8Array(await file.arrayBuffer());
    const state = raw[0] === 0x1f && raw[1] === 0x8b ? await decompressBytes(raw) : raw;
    const packed = await compressBytes(state);
    const payload = packed ? "gz:" + bytesToBase64(packed) : bytesToBase64(state);
    writeSave(slotKey(slot), payload);
    markSave(slotKey(slot));
    try { window.EJS_emulator?.gameManager?.loadState(state); } catch { /* game not ready yet */ }
    toast(`Ячэйка ${slot}: save загружаны з файла`);
  } catch {
    toast("Не ўдалося загрузіць файл");
  }
}

el.menuBtn.addEventListener("click", (event) => {
  event.stopPropagation();
  el.menu.hidden = !el.menu.hidden;
});
el.dlSave.addEventListener("click", () => {
  el.menu.hidden = true;
  downloadSave();
});
el.ulSave.addEventListener("click", () => {
  el.menu.hidden = true;
  el.saveFile.value = "";
  el.saveFile.click();
});
el.saveFile.addEventListener("change", () => importSave(el.saveFile.files?.[0]));
document.addEventListener("pointerdown", (event) => {
  if (el.menu.hidden) return;
  if (el.menu.contains(event.target) || el.menuBtn.contains(event.target)) return;
  el.menu.hidden = true;
}, true);
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") el.menu.hidden = true;
});
el.fs.addEventListener("click", toggleFullscreen);

document.addEventListener("click", (event) => {
  const target = event.target;
  if (!(target instanceof Element) || !target.closest(".ejs_start_button")) return;
  if (fullscreenElement()) return;
  const root = document.documentElement;
  const request = root.requestFullscreen || root.webkitRequestFullscreen;
  if (!request) return;
  Promise.resolve(request.call(root)).catch(() => {});
}, true);
document.addEventListener("fullscreenchange", updateFullscreenButton);
document.addEventListener("webkitfullscreenchange", updateFullscreenButton);

for (const type of ["pointerdown", "pointermove", "touchstart", "keydown", "wheel"]) {
  document.addEventListener(type, wake, { passive: true });
}
document.addEventListener("pointerdown", (event) => {
  activePointers.add(event.pointerId);
  wake();
}, { passive: true });
document.addEventListener("pointerup", (event) => {
  activePointers.delete(event.pointerId);
  wake();
}, { passive: true });
document.addEventListener("pointercancel", (event) => {
  activePointers.delete(event.pointerId);
  wake();
}, { passive: true });
window.addEventListener("storage", (event) => {
  if (event.key === STORE_SLOT) updateSlotLabel();
});

saveLastIndex();
updateSlotLabel();
updateFullscreenButton();
wake();

const romUrl = new URL(game.rom, location.href).href;
const gameId = index + 1;

window.EJS_player = "#game";
window.EJS_core = "segaMD";
window.EJS_gameUrl = romUrl;
window.EJS_gameName = game.title;
window.EJS_gameID = gameId;
window.EJS_pathtodata = "https://cdn.emulatorjs.org/stable/data/";
window.EJS_startButtonName = "Play";
window.EJS_alignStartButton = "center";
window.EJS_backgroundColor = "#000000";
window.EJS_language = "en-US";
window.EJS_disableAutoLang = true;
window.EJS_ready = () => {
  markTouch();
  try {
    if (window.EJS_emulator) window.EJS_emulator.checkStarted = () => {};
  } catch { /* ignore */ }
  if (el.status) el.status.hidden = true;
};
window.EJS_onGameStart = () => {
  markTouch();
  syncViewportInsets();
  setupDpadOverlay();
  updateResumeButton();
  if (el.status) el.status.hidden = true;
};
window.EJS_defaultOptions = {
  "save-state-location": "browser",
  "save-save-interval": 0,
  "virtual-gamepad": isTouch ? "enabled" : "disabled",
  webgl2Enabled: "enabled",
};
window.EJS_Buttons = {
  saveState: false,
  loadState: false,
  quickSave: false,
  quickLoad: false,
  fullscreen: false,
  enterFullscreen: false,
  exitFullscreen: false,
  exitEmulation: false,
};
forceWebgl2();

const loader = document.createElement("script");
loader.src = window.EJS_pathtodata + "loader.js";
loader.onerror = () => {
  if (!el.status) return;
  el.status.hidden = false;
  el.status.textContent = "Не ўдалося загрузіць EmulatorJS (патрэбны інтэрнэт).";
};
document.body.appendChild(loader);
