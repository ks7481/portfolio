const Shell = (() => {
  const $ = (id) => document.getElementById(id);

  const el = {
    loading: $('loading'),
    overlay: $('overlay'),
    overlayTitle: $('overlay-title'),
    overlayHint: $('overlay-hint'),
    fullscreen: $('btn-fullscreen'),
    mute: $('btn-mute'),
    motion: $('btn-motion'),
    touch: $('touch'),
  };

  const S = {
    paused: false,
    muted: false,
    reduceMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    isTouch: window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window,
    input: { left: false, right: false, up: false, down: false, boost: false },

    ready: false,
    started: false,
    focused: document.hasFocus(),
    selfVisible: true,
    hostVisible: true,
    pausedTotal: 0,
    pauseStartedAt: 0,
    justResumed: false,
    lastDensity: 0,
    lastState: '',
    lastBoost: null,
  };

  S.now = () => (S.paused ? S.pauseStartedAt : performance.now()) - S.pausedTotal;

  S.consumeResume = () => {
    const r = S.justResumed;
    S.justResumed = false;
    return r;
  };

  S.hint = (keyText, touchText) => (S.isTouch ? touchText : keyText);

  S.setState = (state, boostUnlocked) => {
    if (state !== S.lastState) {
      S.lastState = state;
      document.body.dataset.state = state;
    }
    if (boostUnlocked !== S.lastBoost) {
      S.lastBoost = boostUnlocked;
      document.body.dataset.boost = boostUnlocked ? 'on' : 'off';
    }
  };

  function canRun() {
    return S.focused && !document.hidden && S.selfVisible && S.hostVisible;
  }

  function showOverlay() {
    if (!S.ready) return;
    const first = !S.started;
    el.overlayTitle.textContent = first
      ? (S.isTouch ? 'Tap to play' : 'Click to play')
      : (S.isTouch ? 'Paused — tap to continue' : 'Paused — click to continue');
    el.overlayHint.textContent = S.isTouch
      ? 'Steer with the on-screen arrows'
      : 'Arrow keys to steer · Shift to boost · M to mute · F for fullscreen';
    el.overlay.hidden = false;
  }

  function pause() {
    if (S.paused) return;
    S.paused = true;
    S.pauseStartedAt = performance.now();
    if (S.ready) {
      noLoop();
      onPauseChange(true);
      showOverlay();
    }
  }

  function resume() {
    if (!S.paused) return;
    S.pausedTotal += performance.now() - S.pauseStartedAt;
    S.paused = false;
    S.started = true;
    S.justResumed = true;
    el.overlay.hidden = true;
    if (S.ready) {
      onPauseChange(false);
      loop();
    }
  }

  function sync() {
    if (canRun()) resume();
    else pause();
  }
  S.sync = sync;

  window.addEventListener('focus', () => { S.focused = true; sync(); });
  window.addEventListener('blur', () => { S.focused = false; sync(); });
  document.addEventListener('visibilitychange', sync);

  function claimFocus() {
    S.focused = true;
    try { window.focus(); } catch (e) {}
    sync();
  }
  el.overlay.addEventListener('click', claimFocus);
  window.addEventListener('keydown', () => { if (S.paused && !S.focused) claimFocus(); });

  if ('IntersectionObserver' in window) {
    new IntersectionObserver((entries) => {
      const e = entries[entries.length - 1];
      S.selfVisible = e.isIntersecting && e.intersectionRatio > 0.05;
      sync();
    }, { threshold: [0, 0.05, 0.25] }).observe(document.querySelector('main'));
  }

  const inFrame = window.parent !== window;

  window.addEventListener('message', (e) => {
    if (e.origin !== window.location.origin) return;
    const d = e.data;
    if (!d || d.source !== 'portfolio-host') return;
    if (d.type === 'visibility') {
      S.hostVisible = !!d.visible;
      sync();
    }
  });

  function tellHost(type) {
    if (!inFrame) return;
    try {
      window.parent.postMessage({ source: 'the-race', type }, window.location.origin);
    } catch (e) {}
  }

  const BLOCKED = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ']);
  const onButton = () => document.activeElement && document.activeElement.tagName === 'BUTTON';

  window.addEventListener('keydown', (e) => {
    if (BLOCKED.has(e.key) && !(e.key === ' ' && onButton())) e.preventDefault();
    if (e.repeat) return;
    if (e.key === 'm' || e.key === 'M') toggleMute();
    else if (e.key === 'f' || e.key === 'F') toggleFullscreen();
  }, { passive: false });

  window.addEventListener('keyup', (e) => {
    if (e.key === ' ' && !onButton()) e.preventDefault();
  }, { passive: false });

  function toggleMute() {
    S.muted = !S.muted;
    el.mute.setAttribute('aria-pressed', String(S.muted));
    el.mute.setAttribute('aria-label', S.muted ? 'Unmute music' : 'Mute music');
    el.mute.classList.toggle('is-on', S.muted);
    if (S.ready) applyMusicVolumes();
  }

  function toggleMotion() {
    S.reduceMotion = !S.reduceMotion;
    syncMotionButton();
  }
  function syncMotionButton() {
    el.motion.setAttribute('aria-pressed', String(S.reduceMotion));
    el.motion.classList.toggle('is-on', S.reduceMotion);
    el.motion.title = S.reduceMotion ? 'Camera motion: reduced' : 'Camera motion: on';
  }

  const root = document.documentElement;
  const canFullscreen = !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);

  function isFullscreen() {
    return !!(document.fullscreenElement || document.webkitFullscreenElement);
  }
  function toggleFullscreen() {
    if (!canFullscreen) return;
    try {
      if (isFullscreen()) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      else (root.requestFullscreen || root.webkitRequestFullscreen).call(root);
    } catch (e) {}
  }
  function syncFullscreenButton() {
    const on = isFullscreen();
    el.fullscreen.classList.toggle('is-on', on);
    el.fullscreen.setAttribute('aria-pressed', String(on));
    el.fullscreen.setAttribute('aria-label', on ? 'Exit fullscreen' : 'Enter fullscreen');
  }
  document.addEventListener('fullscreenchange', syncFullscreenButton);
  document.addEventListener('webkitfullscreenchange', syncFullscreenButton);
  if (!canFullscreen) el.fullscreen.hidden = true;

  [[el.fullscreen, toggleFullscreen], [el.mute, toggleMute], [el.motion, toggleMotion]]
    .forEach(([btn, fn]) => btn.addEventListener('click', () => { fn(); btn.blur(); }));
  syncMotionButton();

  function bindHold(btn) {
    const k = btn.dataset.key;
    btn.tabIndex = -1;
    const set = (v) => { S.input[k] = v; btn.classList.toggle('is-down', v); };
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      S.isTouch = true;
      try { btn.setPointerCapture(e.pointerId); } catch (err) {}
      set(true);
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((t) =>
      btn.addEventListener(t, () => set(false)));
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  el.touch.querySelectorAll('[data-key]').forEach(bindHold);

  const releaseAll = () => Object.keys(S.input).forEach((k) => { S.input[k] = false; });
  window.addEventListener('blur', releaseAll);

  window.addEventListener('touchstart', () => {
    if (!S.isTouch) { S.isTouch = true; document.body.classList.add('is-touch'); }
  }, { passive: true, once: true });
  if (S.isTouch) document.body.classList.add('is-touch');

  function bindCanvasTap() {
    const c = document.querySelector('canvas');
    if (!c) return;
    c.addEventListener('click', () => {
      if (!S.paused && typeof handleTap === 'function') handleTap();
    });
  }

  function fit() {
    if (!S.ready) return;
    const c = document.querySelector('canvas');
    if (!c) return;
    const cssW = c.getBoundingClientRect().width || GAME_W;
    const dpr = window.devicePixelRatio || 1;
    const want = Math.min(3, Math.max(1, Math.ceil((cssW / GAME_W) * dpr * 2) / 2));
    if (want === S.lastDensity) return;
    S.lastDensity = want;
    pixelDensity(want);
    if (S.paused) redraw();
  }
  window.addEventListener('resize', fit);
  document.addEventListener('fullscreenchange', fit);

  S.onReady = () => {
    S.ready = true;
    el.loading.hidden = true;
    bindCanvasTap();
    fit();
    tellHost('ready');

    if (S.paused) {
      noLoop();
      onPauseChange(true);
      showOverlay();
    }
    sync();
    if (!S.paused) S.started = true;
  };

  S.toggleMute = toggleMute;
  S.toggleFullscreen = toggleFullscreen;
  return S;
})();