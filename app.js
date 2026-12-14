/* Interactive wallpaper runtime.
   Draws the Spine illustration, keeps its gesture rules
   (tap / drag / hold / tools) and layers it over a blurred film backdrop. */
(() => {
  'use strict';

  const SP = window.spine;
  const K = window.SpineKit;
  const $ = id => document.getElementById(id);

  const el = {
    art: $('art'),
    backdrop: $('backdrop'),
    scrim: $('scrim'),
    snow: $('snow'),
    hintStatus: $('hint-status'),
    hints: $('hints'),
    toast: $('toast'),
    tools: $('tools'),
    panelTools: $('panelTools'),
    toolField: $('toolField'),
    stageButtons: $('stageButtons'),
    stagePrev: $('stagePrev'),
    stageNext: $('stageNext'),
    controls: $('controls'),
    panel: $('panel'),
    btnSettings: $('btnSettings'),
    btnReset: $('btnReset'),
    panelClose: $('panelClose'),
    loader: $('loader'),
    bar: $('bar'),
    msg: $('msg'),
  };

  // Wallpaper Engine overrides these through project.json properties.
  // 默认值（2026-12-05 按当前画面调好的设置固化）：
  const OPTIONS = {
    zoom: 130,    offsetY: 9,    offsetX: 0,
    crop: 'fit',
    snow: true,
    snowAmount: 100,
    guide: 'full',
    mute: false,
    voice: 80,
    sfx: 70,
    ambience: 45,
    bgm: 60,
    interaction: true,
    toolbar: true,
    variant: 'full',
    lang: 'zh',
    panel: true,
  };

  // 面板里的分段控件 -> OPTIONS 键
  const SEG_KEYS = { segGuide: 'guide', segCrop: 'crop', segVariant: 'variant', segLang: 'lang' };

  const view = {
    ready: false,
    gl: null,
    mgl: null,
    renderer: null,
    model: null,
    profile: null,
    rules: null,
    sets: new Map(),
    scene: null,
    sound: null,
    scale: 1,
    shiftY: 0,
    shiftX: 0,
    canPan: false,
    pan: null,
    momentum: null,
    pinchActive: false,
    artWidth: 0,
    artHeight: 0,
    pointer: null,
    swipe: null,
    dragStart: null,
    swipeConsumed: false,
    lastFrame: 0,
    toolsLast: 0,
    baked: false,
    guideMarkers: new Map(),
    guideLast: -Infinity,
  };

  // Development override: index.html?blur=80&dim=40&zoom=110
  {
    const params = new URLSearchParams(location.search);
    for (const key of Object.keys(OPTIONS)) {
      const raw = params.get(key);
      if (raw === null) continue;
      if (typeof OPTIONS[key] === 'number') OPTIONS[key] = Number(raw);
      else if (typeof OPTIONS[key] === 'boolean') OPTIONS[key] = raw === '1' || raw === 'true';
      else OPTIONS[key] = raw;
    }
  }

  // ---------- snow ----------
  const snow = {
    flakes: [],
    sprite: null,
    ctx: null,
    w: 0,
    h: 0,
    dpr: 1,
    makeSprite() {
      const size = 64;
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = size;
      const ctx = canvas.getContext('2d');
      const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
      gradient.addColorStop(0, 'rgba(255,255,255,1)');
      gradient.addColorStop(0.35, 'rgba(240,246,255,0.72)');
      gradient.addColorStop(1, 'rgba(226,238,255,0)');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, size, size);
      this.sprite = canvas;
    },
    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = el.snow.clientWidth, h = el.snow.clientHeight;
      this.dpr = dpr;
      this.w = w;
      this.h = h;
      el.snow.width = Math.max(1, Math.round(w * dpr));
      el.snow.height = Math.max(1, Math.round(h * dpr));
      this.ctx = el.snow.getContext('2d');
      this.populate();
    },
    target() {
      const area = this.w * this.h;
      return Math.round(Math.min(210, Math.max(20, area / 13000)) * (OPTIONS.snowAmount / 100));
    },
    populate() {
      const target = OPTIONS.snow ? this.target() : 0;
      while (this.flakes.length > target) this.flakes.pop();
      while (this.flakes.length < target) this.flakes.push(this.spawn(true));
    },
    spawn(anywhere) {
      const depth = 0.25 + Math.random() * 0.75;
      const unit = this.w / 1600 * 0.5 + 0.75;
      return {
        x: Math.random() * this.w,
        y: anywhere ? Math.random() * this.h : -8 - Math.random() * 30,
        r: (0.5 + depth * 1.25) * unit,
        depth,
        vy: 8 + depth * 22,
        drift: (Math.random() - 0.5) * 14,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.2 + depth * 0.4,
      };
    },
    update(dt) {
      if (!this.ctx) return;
      if (!OPTIONS.snow) {
        this.ctx.clearRect(0, 0, el.snow.width, el.snow.height);
        return;
      }
      if (this.flakes.length !== this.target()) this.populate();
      const ctx = this.ctx;
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.clearRect(0, 0, this.w, this.h);
      ctx.globalCompositeOperation = 'lighter';
      for (const flake of this.flakes) {
        flake.y += flake.vy * dt;
        flake.phase += dt * 0.8;
        flake.x += (flake.drift + Math.sin(flake.phase) * 10) * dt;
        if (flake.y > this.h + 20) Object.assign(flake, this.spawn(false));
        if (flake.x < -30) flake.x = this.w + 20;
        if (flake.x > this.w + 30) flake.x = -20;
        const size = flake.r * 3.6;
        ctx.globalAlpha = flake.alpha;
        ctx.drawImage(this.sprite, flake.x - size / 2, flake.y - size / 2, size, size);
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    },
    setOptions() {
      this.populate();
      if (!OPTIONS.snow && this.ctx) this.ctx.clearRect(0, 0, el.snow.width, el.snow.height);
    },
  };

  // ---------- view transform ----------
  function frameBox() {
    const frame = view.model.frame;
    return {
      width: frame.maxX - frame.minX,
      height: frame.maxY - frame.minY,
      cx: (frame.minX + frame.maxX) / 2,
      cy: (frame.minY + frame.maxY) / 2,
    };
  }

  function layout() {
    if (!view.model) return;
    const box = frameBox();
    const W = el.art.width, H = el.art.height;
    const zoom = Math.max(1, OPTIONS.zoom / 100);
    const scale = OPTIONS.crop === 'cover'
      ? Math.max(W / box.width, H / box.height) * zoom
      : (H / box.height) * zoom;
    const artHeight = box.height * scale;
    const artWidth = box.width * scale;
    // 任何时候都允许拖动画面：保留至少 20% 画面在屏幕内，其余自由移动。
    const maxShift = (artHeight + H) / 2 * 0.8;
    const maxShiftX = (artWidth + W) / 2 * 0.8;
    const wanted = (OPTIONS.offsetY / 100) * H * 0.5;
    const wantedX = (OPTIONS.offsetX / 100) * W * 0.5;
    view.scale = scale;
    view.artWidth = artWidth;
    view.artHeight = artHeight;
    view.shiftY = Math.max(-maxShift, Math.min(maxShift, wanted));
    view.shiftX = Math.max(-maxShiftX, Math.min(maxShiftX, wantedX));
    view.canPan = true;
  }

  function applyTransform() {
    if (!view.scene) return;
    const box = frameBox();
    const skeleton = view.scene.skeleton;
    skeleton.scaleX = skeleton.scaleY = view.scale;
    skeleton.x = -box.cx * view.scale + view.shiftX;
    skeleton.y = -box.cy * view.scale + view.shiftY;
  }

  function applyMask() {
    const dpr = window.__wpRenderDprCap || Math.min(window.devicePixelRatio || 1, 2);
    const width = el.art.clientWidth;
    const height = el.art.clientHeight;
    const half = (view.artWidth / dpr) / 2;
    const shift = view.shiftX / dpr;
    const left = width / 2 - half + shift;
    const right = width / 2 + half + shift;
    const feather = Math.max(60, Math.min(190, height * 0.105));
    const gradient = 'linear-gradient(90deg, rgba(0,0,0,0) ' + (left - feather) + 'px, #000 ' +
      (left + feather) + 'px, #000 ' + (right - feather) + 'px, rgba(0,0,0,0) ' + (right + feather) + 'px)';
    el.art.style.maskImage = gradient;
    el.art.style.webkitMaskImage = gradient;
  }

  // ---------- rendering ----------
  function draw() {
    if (!view.scene) return;
    const raw = view.mgl.gl;
    raw.clearColor(0, 0, 0, 0);
    raw.clear(raw.COLOR_BUFFER_BIT);
    const { renderer } = view;
    const { skeleton, pma } = view.scene;
    renderer.begin();
    try {
      renderer.drawSkeleton(skeleton, pma);
    } finally {
      renderer.end();
    }
  }

  // The backdrop continues the illustration's own edges: the visible frame is
  // mirrored into the empty side columns, so the blurred copy never shows a seam.
  function bakeBackdrop() {
    if (!view.scene) return;
    draw();
    try {
      const raw = view.mgl.gl;
      const w = raw.drawingBufferWidth, h = raw.drawingBufferHeight;
      const pixels = new Uint8Array(w * h * 4);
      raw.readPixels(0, 0, w, h, raw.RGBA, raw.UNSIGNED_BYTE, pixels);
      // readPixels is bottom-up; flip while copying into a 2D canvas.
      const flip = new Uint8ClampedArray(pixels.length);
      const row = w * 4;
      for (let y = 0; y < h; y++) flip.set(pixels.subarray((h - 1 - y) * row, (h - y) * row), y * row);
      const frame = document.createElement('canvas');
      frame.width = w;
      frame.height = h;
      frame.getContext('2d').putImageData(new ImageData(flip, w, h), 0, 0);

      const scale = 0.5;
      const pw = Math.max(2, Math.round(w * scale)), ph = Math.max(2, Math.round(h * scale));
      const pano = document.createElement('canvas');
      pano.width = pw;
      pano.height = ph;
      const ctx = pano.getContext('2d');

      const artLeft = (w - view.artWidth) / 2 + view.shiftX;
      const artRight = artLeft + view.artWidth;
      const artTop = (h - view.artHeight) / 2 + view.shiftY;
      const gapLeft = Math.max(0, artLeft);
      const gapRight = Math.max(0, w - artRight);

      // 1. A cover-scaled copy keeps the side walls colourful instead of black.
      ctx.fillStyle = '#05060a';
      ctx.fillRect(0, 0, pw, ph);
      const coverScale = Math.max(pw / (view.artWidth * scale), ph / (view.artHeight * scale));
      const coverW = view.artWidth * scale * coverScale;
      const coverH = view.artHeight * scale * coverScale;
      ctx.globalAlpha = 0.92;
      ctx.drawImage(frame, artLeft, artTop, view.artWidth, view.artHeight,
        (pw - coverW) / 2, (ph - coverH) / 2, coverW, coverH);
      ctx.globalAlpha = 1;

      // 2. Mirrored edge strips, faded outwards, hide the seam with the art.
      const mirror = (left) => {
        const gap = left ? gapLeft : gapRight;
        if (gap < 2) return;
        const stripW = Math.round(gap * scale);
        const strip = document.createElement('canvas');
        strip.width = Math.max(1, stripW);
        strip.height = ph;
        const sctx = strip.getContext('2d');
        sctx.save();
        sctx.translate(left ? stripW : 0, 0);
        sctx.scale(-1, 1);
        sctx.drawImage(frame, left ? artLeft : artRight - gap, 0, gap, h, 0, 0, stripW, ph);
        sctx.restore();
        const gradient = sctx.createLinearGradient(0, 0, stripW, 0);
        const solid = left ? 1 : 0, clear = left ? 0 : 1;
        gradient.addColorStop(solid, 'rgba(0,0,0,1)');
        gradient.addColorStop(solid + (clear - solid) * 0.55, 'rgba(0,0,0,0.55)');
        gradient.addColorStop(clear, 'rgba(0,0,0,0)');
        sctx.globalCompositeOperation = 'destination-in';
        sctx.fillStyle = gradient;
        sctx.fillRect(0, 0, stripW, ph);
        sctx.globalCompositeOperation = 'source-over';
        ctx.drawImage(strip, left ? 0 : pw - stripW, 0);
      };
      mirror(true);
      mirror(false);
      el.backdrop.style.backgroundImage = 'url(' + pano.toDataURL('image/jpeg', 0.88) + ')';
      view.baked = true;
    } catch (error) {
      console.warn('backdrop failed', error);
    }
  }

  // ---------- layout events ----------
  // 设置面板整体缩放：以 2560×1440 为基准，低于基准保持 1，
  // 更高分辨率按短边比例放大（4K≈1.5，8K 封顶 1.8），
  // 避免 4K 下 402px 面板只占屏宽 10.6%、字号物理变小 1.5 倍。
  function applyUiScale() {
    const w = window.innerWidth || 1920;
    const h = window.innerHeight || 1080;
    const raw = Math.min(w / 2560, h / 1440);
    const ui = Math.max(1, Math.min(2.2, raw));
    const root = document.documentElement;
    if (root.style.getPropertyValue('--ui') !== ui.toFixed(3)) {
      root.style.setProperty('--ui', ui.toFixed(3));
    }
    // 面板最大高度按缩放后的可用高度算，矮屏时改为内部滚动而不是溢出屏幕
    // 面板底边距 = 12.6% 视口高 + 24px（不受 zoom 影响），顶部再留 12px
    if (el.panel) {
      const usableVisual = h - (h * 0.126 + 24) - 12;
      const usable = Math.max(180, Math.round(usableVisual / ui));
      el.panel.style.maxHeight = usable + 'px';
    }
  }

  function resize() {
    applyUiScale();
    if (!view.renderer) return;
    K.resizeCanvas(el.art, view.renderer);
    snow.resize();
    layout();
    applyTransform();
    applyMask();
    draw();
    view.baked = false;
    if (view.scene && !view.pan && !view.pinchActive && !view.momentum) bakeBackdrop();
  }

  // 缩放/平移停下后再重烘背景，避免拖动过程中反复读像素卡顿。
  let bakeTimer = 0;
  function queueBake() {
    view.baked = false;
    clearTimeout(bakeTimer);
    bakeTimer = setTimeout(() => {
      if (view.scene && !view.pan && !view.pinchActive && !view.momentum) bakeBackdrop();
    }, 250);
  }

  // ---------- sound ----------
  // 语音 / 音效 / 环境音 / 背景音乐四条总线，各自独立音量；静音全关。
  const SOUND_BUSES = ['voice', 'sfx', 'ambience', 'bgm'];

  function applySound() {
    if (!view.sound) return;
    view.sound.setMode(OPTIONS.mute ? 'off' : 'all');
    for (const bus of SOUND_BUSES) {
      view.sound.setVolume(bus, Math.max(0, Math.min(1, OPTIONS[bus] / 100)));
    }
    if (!OPTIONS.mute) {
      view.sound.startBgm();
      view.sound.startAmbience();
    }
  }

  function unlockSound() {
    if (!view.sound) return;
    try {
      view.sound.unlock();
      view.sound.ready?.then(() => { applySound(); view.sound.preloadAll(); });
    } catch {}
  }

  // ---------- interaction ----------
  function toWorld(clientX, clientY) {
    const width = el.art.width, height = el.art.height;
    return {
      x: clientX / window.innerWidth * width - width / 2,
      y: height / 2 - clientY / window.innerHeight * height,
    };
  }

  function toClient(position, rect) {
    return {
      x: rect.left + (position.x + el.art.width / 2) * rect.width / el.art.width,
      y: rect.top + (el.art.height / 2 - position.y) * rect.height / el.art.height,
    };
  }

  // ---------- authored hotspot guide (圆圈) ----------
  const GUIDE_LABELS = { tap: '点按', hold: '长按', drag: '拖动', drop: '落点' };

  function clearGuide() {
    view.scene?.gestures.setGuideSpeed();
    view.guideMarkers.clear();
    el.hints.replaceChildren();
    el.hintStatus.classList.remove('show');
    view.guideLast = -Infinity;
  }

  function updateGuide(now) {
    const scene = view.scene;
    if (!scene || !view.ready) return;
    if (OPTIONS.guide === 'off' || !OPTIONS.interaction) {
      if (el.hints.childElementCount) clearGuide();
      return;
    }
    if (now - view.guideLast < 40) return;
    view.guideLast = now;

    const gestures = scene.gestures;
    const rect = el.art.getBoundingClientRect();
    const project = position => toClient(position, rect);
    const usable = position => position.x >= rect.left + 10 && position.x <= rect.right - 10 &&
      position.y >= rect.top + 10 && position.y <= rect.bottom - 10;

    const result = gestures.guide(project, usable, now);
    gestures.setGuideSpeed(result.speed);

    // 除了系统推荐的「高亮」触点，也把当前所有可用触点画成小圆圈。
    const highlighted = new Set(result.markers.map(marker => marker.point));
    const kindOf = point => point.action !== 0 ? 'drag'
      : point.hold.action && point.hold.threshold > 0 && gestures.hasAnimation(point.hold.success) ? 'hold' : 'tap';
    const entries = [];
    if (!gestures.inputLocked) {
      for (const point of gestures.activePoints) {
        if (highlighted.has(point.id)) continue;
        const spot = gestures.spot(point, project, usable);
        if (!spot) continue;
        entries.push({ key: 'plain-' + point.id, x: spot.x, y: spot.y, kind: kindOf(point), plain: true, point: point.id });
      }
    }
    for (const marker of result.markers) entries.push({ ...marker, plain: false });

    const alive = new Set(entries.map(entry => entry.key));
    for (const [key, element] of view.guideMarkers) {
      if (alive.has(key)) continue;
      element.remove();
      view.guideMarkers.delete(key);
    }

    for (const entry of entries) {
      let element = view.guideMarkers.get(entry.key);
      if (!element) {
        element = document.createElement('div');
        element.append(document.createElement('span'));
        view.guideMarkers.set(entry.key, element);
        el.hints.append(element);
      }
      element.className = entry.plain ? 'gesture-marker plain'
        : entry.kind === 'drop' ? 'drop-marker' : 'gesture-marker';
      element.classList.toggle('label-left', rect.right - entry.x < 90);
      element.dataset.kind = entry.kind;
      element.dataset.point = entry.point;
      element.dataset.source = entry.key;
      element.dataset.next = entry.next ?? '';
      element.dataset.clicksLeft = entry.clicksLeft || '';
      element.dataset.priority = entry.priority || '';
      element.dataset.ready = String(Boolean(entry.ready));
      element.style.transform = 'translate(' + (entry.x - rect.left) + 'px, ' + (entry.y - rect.top) + 'px)';
      const label = entry.ready ? (entry.waiting ? '按住' : '松开')
        : entry.kind === 'drop' && entry.priority === 'reveal' ? '继续互动' : GUIDE_LABELS[entry.kind];
      if (element.firstChild.textContent !== label) element.firstChild.textContent = label;
    }

    const dotsOnly = OPTIONS.guide === 'dots';
    el.hints.classList.toggle('dots', dotsOnly);
    // 圆点模式下默认不显示文字；如果这一阶段当前道具有没有可用触点，
    // 就把“该换道具了”的提示露出来，否则玩家会以为卡住了。
    let text = result.message;
    if (!gestures.inputLocked && !result.markers.length && gestures.activePoints.length === 0) {
      const other = gestures.tools.find(tool => tool.id !== gestures.tool.id &&
        gestures.points.some(point => point.group === gestures.group.id && point.tool === tool.id && gestures.pointAvailable(point)));
      if (other) {
        text = '这个道具没有可用触点，点下方切换到「' + (other.id === 0 ? '手势' : '道具 ' + other.id) + '」';
      }
    }
    const message = dotsOnly ? (!result.markers.length && !gestures.inputLocked ? text : '') : text;
    if (el.hintStatus.textContent !== message) el.hintStatus.textContent = message;
    el.hintStatus.classList.toggle('show', Boolean(message));
  }

  function applyGuideMode() {
    el.hints.classList.toggle('dots', OPTIONS.guide === 'dots');
    if (OPTIONS.guide === 'off' || !OPTIONS.interaction) clearGuide();
    else view.guideLast = -Infinity;
  }

  // ---------- 互动道具（手势 / 道具 14） ----------
  let toolKey = '';
  function renderTools() {
    const gestures = view.scene && view.scene.gestures;
    if (!gestures) return;
    // 手势（tool 0）永远排在最前面，其它道具按编号排。
    const tools = [...gestures.tools].sort((a, b) => Number(b.id === 0) - Number(a.id === 0) || a.id - b.id);
    const key = tools.map(tool => tool.id).join(',');
    if (key !== toolKey) {
      toolKey = key;
      for (const host of [el.tools, el.panelTools]) {
        host.replaceChildren();
        for (const tool of tools) {
          const button = document.createElement('button');
          button.type = 'button';
          button.dataset.tool = String(tool.id);
          button.textContent = tool.id === 0 ? '手势' : '道具 ' + tool.id;
          button.addEventListener('click', event => {
            event.stopPropagation();
            chooseTool(tool.id);
          });
          host.append(button);
        }
      }
    }
    const available = tools.length > 1 && OPTIONS.interaction;
    el.tools.hidden = !available || OPTIONS.toolbar === false;
    el.toolField.hidden = !available;
    // 当前道具一个可用触点都没有时，让切换器轻轻闪一下，提示该换了。
    el.tools.classList.toggle('attention', !el.tools.hidden && gestures.activePoints.length === 0 && !gestures.inputLocked);
    const advanceTools = new Set(gestures.points
      .filter(point => point.group === gestures.group.id && point.advance)
      .map(point => point.tool));
    for (const host of [el.tools, el.panelTools]) {
      for (const button of host.children) {
        button.classList.toggle('on', Number(button.dataset.tool) === gestures.tool.id);
        button.classList.toggle('next', advanceTools.has(Number(button.dataset.tool)));
        button.disabled = gestures.toolLocked;
      }
    }
  }

  function renderStageButtons() {
    const host = el.stageButtons;
    if (!host || !view.profile) return;
    const count = view.profile.groups.length;
    if (host.childElementCount !== count) {
      host.replaceChildren();
      for (let index = 0; index < count; index++) {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.stage = String(index);
        button.textContent = String(index + 1);
        button.addEventListener('click', event => {
          event.stopPropagation();
          jumpToStage(index);
          renderStageButtons();
          renderTools();
        });
        host.append(button);
      }
    }
    const current = view.scene ? view.scene.gestures.groupIndex : -1;
    for (const button of host.children) {
      button.classList.toggle('on', Number(button.dataset.stage) === current);
    }
    el.stagePrev.disabled = current <= 0;
    el.stageNext.disabled = current < 0 || current >= count - 1;
  }

  function stepStage(delta) {
    if (!view.scene) return;
    const target = view.scene.gestures.groupIndex + delta;
    if (target < 0 || target >= view.profile.groups.length) return;
    jumpToStage(target);
    renderStageButtons();
    renderTools();
  }

  function goBackStage() {
    if (!view.scene) return;
    if (view.scene.gestures.groupIndex <= 0) {
      toast('已经是第 1 段');
      return;
    }
    stepStage(-1);
    toast('上滑：返回上一段');
  }

  function chooseTool(id) {
    const gestures = view.scene && view.scene.gestures;
    if (!gestures) return;
    if (gestures.toolLocked) {
      toast('动作播放中，稍后再切换');
      return;
    }
    gestures.chooseTool(id);
    renderTools();
    if (gestures.tool.id === id) toast(id === 0 ? '已切换：手势' : '已切换：道具 ' + id);
  }

  let toastTimer = 0;
  function toast(text) {
    el.toast.textContent = text;
    el.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toast.classList.remove('show'), 1600);
  }

  // 屏幕内设置存到 localStorage：WE 重新加载壁纸后仍然保留。
  const STORE_KEY = 'wallpaper.options';
  function loadStoredOptions() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      for (const key of Object.keys(OPTIONS)) {
        if (key === 'panel' || !(key in saved)) continue;
        if (typeof OPTIONS[key] === typeof saved[key]) OPTIONS[key] = saved[key];
      }
    } catch {}
  }

  let saveTimer = 0;
  function saveOptions() {
    clearTimeout(saveTimer);
    try {
      const copy = { ...OPTIONS };
      delete copy.panel;
      localStorage.setItem(STORE_KEY, JSON.stringify(copy));
    } catch {}
  }
  function queueSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveOptions, 120);
  }

  // ---------- 屏幕内设置 ----------
  function setOption(key, value) {
    if (!(key in OPTIONS)) return;
    if (typeof OPTIONS[key] === 'number') value = Number(value);
    else if (typeof OPTIONS[key] === 'boolean') value = Boolean(value);
    OPTIONS[key] = value;
    onOption(key);
    syncPanel();
    if (key !== 'panel') queueSave();
  }

  function syncPanel() {
    if (!el.panel) return;
    for (const button of el.panel.querySelectorAll('[data-key]')) {
      button.setAttribute('aria-checked', String(Boolean(OPTIONS[button.dataset.key])));
    }
    for (const button of el.panel.querySelectorAll('.seg button')) {
      const name = SEG_KEYS[button.parentElement.id];
      if (!name) continue;
      button.classList.toggle('on', OPTIONS[name] === button.dataset.v);
    }
    for (const bus of SOUND_BUSES) {
      const input = $('opt' + bus[0].toUpperCase() + bus.slice(1));
      if (input) input.value = String(OPTIONS[bus]);
    }
    $('optZoom').value = String(OPTIONS.zoom);
    $('optOffset').value = String(OPTIONS.offsetY);
    $('optOffsetX').value = String(OPTIONS.offsetX);
    $('optSnow').value = String(OPTIONS.snowAmount);
  }

  // ---------- 沉浸模式 ----------
  // 全屏隐藏浏览器顶栏/标签页，画面内只留一个半透明退出键。
  function syncImmersive() {
    const on = !!(document.fullscreenElement || document.webkitFullscreenElement);
    document.body.classList.toggle('immersive', on);
  }
  function enterImmersive() {
    const root = $('stage');
    const req = root.requestFullscreen || root.webkitRequestFullscreen;
    if (req) {
      try {
        const result = req.call(root);
        if (result && result.catch) result.catch(() => toast('浏览器拒绝了全屏请求'));
      } catch { toast('浏览器拒绝了全屏请求'); }
    } else if (navigator.standalone) {
      document.body.classList.add('immersive');
    } else {
      toast('此浏览器不支持全屏：请「添加到主屏幕」后从图标进入');
    }
  }
  function exitImmersive() {
    const exit = document.exitFullscreen || document.webkitExitFullscreen;
    if ((document.fullscreenElement || document.webkitFullscreenElement) && exit) {
      try { exit.call(document); } catch {}
    }
    document.body.classList.remove('immersive');
  }
  document.addEventListener('fullscreenchange', syncImmersive);
  document.addEventListener('webkitfullscreenchange', syncImmersive);
  if (navigator.standalone) document.body.classList.add('immersive');

  let controlsTimer = 0;
  function showControls() {
    if (!el.controls || OPTIONS.panel === false) return;
    if (!el.controls.classList.contains('show')) el.controls.classList.add('show');
    clearTimeout(controlsTimer);
    controlsTimer = setTimeout(() => {
      if (el.panel.hidden) el.controls.classList.remove('show');
    }, 4200);
  }

  // WE 属性里只留了这一个开关：关掉后右下角齿轮 / 重置按钮和设置面板都隐藏。
  function applyPanelVisibility() {
    const visible = OPTIONS.panel !== false;
    el.controls.style.display = visible ? '' : 'none';
    if (!visible) openPanel(false);
    else showControls();
  }

  function openPanel(open) {
    el.panel.hidden = !open;
    el.btnSettings.setAttribute('aria-expanded', String(open));
    if (open) {
      syncPanel();
      renderTools();
      showControls();
    }
  }

  function resetInteraction() {
    if (!view.scene) return;
    view.scene.gestures.cancel();
    view.pointer = null;
    view.scene.gestures.restart();
    clearGuide();
    toast('互动已重置');
  }

  function bindPanel() {
    el.btnSettings.addEventListener('click', event => {
      event.stopPropagation();
      openPanel(el.panel.hidden);
    });
    el.btnReset.addEventListener('click', event => { event.stopPropagation(); resetInteraction(); });
    $('btnImmersive').addEventListener('click', event => { event.stopPropagation(); enterImmersive(); });
    $('btnExitImmersive').addEventListener('click', event => { event.stopPropagation(); exitImmersive(); });
    el.stagePrev.addEventListener('click', event => { event.stopPropagation(); stepStage(-1); });
    el.stageNext.addEventListener('click', event => { event.stopPropagation(); stepStage(1); });
    el.panelClose.addEventListener('click', () => openPanel(false));

    el.panel.addEventListener('click', event => {
      const toggle = event.target.closest('[data-key]');
      if (toggle) {
        setOption(toggle.dataset.key, !OPTIONS[toggle.dataset.key]);
        return;
      }
      const segment = event.target.closest('.seg button');
      if (segment) {
        const name = SEG_KEYS[segment.parentElement.id];
        if (name) setOption(name, segment.dataset.v);
      }
    });

    for (const bus of SOUND_BUSES) {
      const input = $('opt' + bus[0].toUpperCase() + bus.slice(1));
      if (input) input.addEventListener('input', event => setOption(bus, event.target.value));
    }
    $('optZoom').addEventListener('input', event => setOption('zoom', event.target.value));
    $('optOffset').addEventListener('input', event => setOption('offsetY', event.target.value));
    $('optOffsetX').addEventListener('input', event => setOption('offsetX', event.target.value));
    $('optSnow').addEventListener('input', event => setOption('snowAmount', event.target.value));

    document.addEventListener('pointerdown', event => {
      if (el.panel.hidden) return;
      if (event.target.closest('#panel, #btnSettings')) return;
      openPanel(false);
    });
    window.addEventListener('keydown', event => {
      if (event.key === 'Escape') openPanel(false);
    });
    window.addEventListener('pointermove', showControls, { passive: true });
    document.addEventListener('pointerdown', showControls, { passive: true });
    setTimeout(showControls, 1200);
    syncPanel();
  }

  function bindInput() {
    let lastPointerType = 'mouse';
    // 滚轮 / 双指捏合缩放画面（100%~300%）。
    const pinchPointers = new Map();
    let pinch = null;
    // 以指针/捏合中心为锚点缩放：指哪放大哪，锚点下的画面保持不动。
    function zoomAt(factor, cx, cy) {
      const old = OPTIONS.zoom;
      const next = Math.round(Math.max(100, Math.min(300, old * factor)));
      if (next === old) return;
      const k = next / old;
      const dpr = window.__wpRenderDprCap || Math.min(window.devicePixelRatio || 1, 2);
      const W = window.innerWidth, H = window.innerHeight;
      const sx = view.shiftX / dpr, syS = -view.shiftY / dpr;
      const px = cx - W / 2, py = cy - H / 2;
      const nx = px - k * (px - sx);
      const nyS = py - k * (py - syS);
      OPTIONS.zoom = next;
      OPTIONS.offsetX = Math.max(-100, Math.min(100, nx / (W * 0.5) * 100));
      OPTIONS.offsetY = Math.max(-100, Math.min(100, -nyS / (H * 0.5) * 100));
      onOption('zoom');
      syncPanel();
      queueSave();
    }
    function applyPan(ox, oy) {
      OPTIONS.offsetX = Math.max(-200, Math.min(200, ox));
      OPTIONS.offsetY = Math.max(-200, Math.min(200, oy));
      onOption('offsetX');
      syncPanel();
      queueSave();
    }
    el.art.addEventListener('pointerdown', event => {
      lastPointerType = event.pointerType || 'mouse';
      if (event.pointerType === 'touch') {
        pinchPointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
        if (pinchPointers.size === 2) {
          const [a, b] = [...pinchPointers.values()];
          pinch = { dist: Math.hypot(a.x - b.x, a.y - b.y) || 1, zoom: OPTIONS.zoom,
            mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, ox: OPTIONS.offsetX, oy: OPTIONS.offsetY };
          view.scene?.gestures.cancel();
          view.pointer = null; view.swipe = null; view.dragStart = null; view.pan = null;
          view.momentum = null;
          view.pinchActive = true;
          delete el.art.dataset.gesture;
        }
      }
      if (!view.ready || !view.scene || event.button !== 0) return;
      unlockSound();
      const gestures = view.scene.gestures;
      const world = toWorld(event.clientX, event.clientY);
      const started = OPTIONS.interaction && !gestures.inputLocked && !pinch &&
        gestures.start(event.pointerId, { x: event.clientX, y: event.clientY }, world, performance.now());
      if (started) {
        view.pointer = event.pointerId;
        view.dragStart = { id: event.pointerId, x: event.clientX, y: event.clientY, time: performance.now() };
        el.art.setPointerCapture(event.pointerId);
        el.art.dataset.gesture = 'active';
      } else if (view.canPan && !pinch) {
        // 空白处拖动 = 平移画面（任何缩放级别都可用），画面跟手。
        view.momentum = null;
        view.pan = { id: event.pointerId, x: event.clientX, y: event.clientY, ox: OPTIONS.offsetX, oy: OPTIONS.offsetY,
          lx: event.clientX, ly: event.clientY, lt: performance.now(), vx: 0, vy: 0 };
        el.art.setPointerCapture(event.pointerId);
      } else {
        // 空白处按下的手指/鼠标先记下来，抬起时判断是不是「上滑返回上一段」。
        view.swipe = { id: event.pointerId, x: event.clientX, y: event.clientY, time: performance.now() };
      }
    });
    el.art.addEventListener('pointermove', event => {
      if (pinchPointers.has(event.pointerId)) {
        pinchPointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
        if (pinch && pinchPointers.size === 2) {
          const [a, b] = [...pinchPointers.values()];
          const dist = Math.hypot(a.x - b.x, a.y - b.y) || 1;
          const midX = (a.x + b.x) / 2, midY = (a.y + b.y) / 2;
          zoomAt((pinch.zoom * dist / pinch.dist) / OPTIONS.zoom, midX, midY);
          applyPan(OPTIONS.offsetX + (midX - pinch.mx) / (window.innerWidth * 0.5) * 100,
            OPTIONS.offsetY - (midY - pinch.my) / (window.innerHeight * 0.5) * 100);
          pinch.mx = midX; pinch.my = midY;
          return;
        }
      }
      if (view.pan && view.pan.id === event.pointerId) {
        const p = view.pan;
        const now = performance.now();
        const dtm = Math.max(1, now - p.lt);
        // 画面跟手：右拖右移、下拖下移（屏幕 Y 向下，选项 Y 向上，故取负）。
        const dox = (event.clientX - p.lx) / (window.innerWidth * 0.5) * 100;
        const doy = -(event.clientY - p.ly) / (window.innerHeight * 0.5) * 100;
        p.vx = p.vx * 0.5 + (dox / dtm * 1000) * 0.5;
        p.vy = p.vy * 0.5 + (doy / dtm * 1000) * 0.5;
        p.lx = event.clientX; p.ly = event.clientY; p.lt = now;
        applyPan(OPTIONS.offsetX + dox, OPTIONS.offsetY + doy);
        return;
      }
      if (!view.scene) return;
      const world = toWorld(event.clientX, event.clientY);
      if (view.pointer === event.pointerId) {
        // 最后一段没有可推进的触点，所以整屏上滑都当作「返回上一段」，
        // 从金圈上开始拖也算——不然用户会觉得上滑没反应。
        const lastStage = view.profile && view.scene.gestures.groupIndex >= view.profile.groups.length - 1;
        if (lastStage && view.dragStart && view.dragStart.id === event.pointerId) {
          const dy = event.clientY - view.dragStart.y;
          const dx = event.clientX - view.dragStart.x;
          if (dy < -90 && Math.abs(dx) < Math.abs(dy) * 0.9) {
            view.scene.gestures.cancel(event.pointerId);
            try { el.art.releasePointerCapture(event.pointerId); } catch {}
            view.pointer = null;
            view.dragStart = null;
            view.swipeConsumed = true;
            delete el.art.dataset.gesture;
            goBackStage();
            return;
          }
        }
        view.scene.gestures.move(event.pointerId, { x: event.clientX, y: event.clientY }, world, performance.now());
        return;
      }
      if (!OPTIONS.interaction || !view.ready) return;
      if (event.pointerType === 'mouse') {
        const hot = !view.scene.gestures.inputLocked && view.scene.gestures.match(world).length > 0;
        el.art.style.cursor = hot ? 'pointer' : 'default';
      }
    });
    const release = event => {
      pinchPointers.delete(event.pointerId);
      if (pinchPointers.size < 2) {
        if (pinch) queueBake();
        pinch = null;
        view.pinchActive = false;
      }
      if (view.pan && view.pan.id === event.pointerId) {
        const p = view.pan;
        view.pan = null;
        try { el.art.releasePointerCapture(event.pointerId); } catch {}
        // 松手后带惯性继续滑；松手前已停住则不甩。
        const idle = performance.now() - p.lt;
        const keep = Math.exp(-Math.max(0, idle - 60) / 90);
        const vx = p.vx * keep, vy = p.vy * keep;
        if (Math.hypot(vx, vy) > 40) {
          view.momentum = { vx, vy };
        } else {
          queueBake();
        }
        return;
      }
      if (!view.scene) return;
      if (view.swipeConsumed) {
        view.swipeConsumed = false;
        view.swipe = null;
        return;
      }
      if (view.pointer === event.pointerId) {
        view.scene.gestures.finish(event.pointerId, toWorld(event.clientX, event.clientY), performance.now());
        view.pointer = null;
        view.dragStart = null;
        delete el.art.dataset.gesture;
      } else if (view.swipe && view.swipe.id === event.pointerId) {
        const dx = event.clientX - view.swipe.x;
        const dy = event.clientY - view.swipe.y;
        const elapsed = performance.now() - view.swipe.time;
        view.swipe = null;
        // 上滑（竖直为主、足够快、至少 80px）返回上一段。
        if (dy < -80 && Math.abs(dx) < Math.abs(dy) * 0.9 && elapsed < 900) goBackStage();
      }
    };
    el.art.addEventListener('pointerup', release);
    el.art.addEventListener('pointercancel', event => {
      pinchPointers.delete(event.pointerId);
      if (pinchPointers.size < 2) { pinch = null; view.pinchActive = false; }
      view.pan = null;
      view.scene?.gestures.cancel(event.pointerId);
      view.pointer = null;
      view.swipe = null;
      view.dragStart = null;
    });
    el.art.addEventListener('pointerleave', () => { el.art.style.cursor = 'default'; view.swipe = null; });
    // Double click anywhere resets the interaction to its first stage.
    // Touch double-taps are normal interaction on mobile, so only mouse triggers reset.
    el.art.addEventListener('dblclick', () => {
      if (!view.scene) return;
      if (lastPointerType !== 'mouse') return;
      view.scene.gestures.restart();
      unlockSound();
    });
    el.art.addEventListener('contextmenu', event => event.preventDefault());
    // Wheel zooms at the cursor position; tool switching stays on the bottom capsule.
    el.art.addEventListener('wheel', event => {
      if (!view.ready) return;
      event.preventDefault();
      view.momentum = null;
      zoomAt(Math.exp(-event.deltaY * 0.0015), event.clientX, event.clientY);
    }, { passive: false });
  }

  // ---------- model ----------
  // 同一动作存在 _v2/_v3 变体时按档位选择：'full' 取 _v3，'basic' 取基础版。
  function promoteVariant(data, name) {
    if (!name || /_v[23]$/i.test(name)) return name;
    if (OPTIONS.variant !== 'full') return name;
    const v3 = name + '_v3';
    return data.findAnimation(v3) ? v3 : name;
  }

  function buildSet(spec, profile, rules, sound, startIndex) {
    const files = spec.files;
    const data = new SP.SkeletonBinary(new SP.AtlasAttachmentLoader(files.atlas)).readSkeletonData(files.bytes);
    // 保留 _v2/_v3 变体动画，实际播放由 promoteVariant() 按档位选择。
    const skeleton = new SP.Skeleton(data);
    const stateData = new SP.AnimationStateData(data);
    stateData.defaultMix = 0.12;
    const state = new SP.AnimationState(stateData);
    // 所有播放入口统一走档位选择。
    const baseSetAnimation = state.setAnimation.bind(state);
    state.setAnimation = function (track, name, loop) {
      return baseSetAnimation(track, promoteVariant(data, name), loop);
    };
    const gestures = new window.SceneGestures(profile, skeleton, state, data, SP.TranslateTimeline,
      view.model.frame, rules, sound, startIndex);
    return {
      skeleton,
      state,
      gestures,
      data,
      atlas: files.atlas,
      pma: Boolean(files.atlas.pages[0] && files.atlas.pages[0].pma),
    };
  }

  function setForGroup(index) {
    const group = view.profile.groups[index];
    if (!group) return null;
    const spec = view.model.groups.find(item => item.id === group.id);
    return spec ? view.sets.get(spec.skel) : null;
  }

  // 切换界面语言：静态文案与动态提示都走 i18n 字典。
  function applyLanguage() {
    if (!window.I18N) return;
    window.I18N.setLang(OPTIONS.lang || 'zh');
  }

  // 切档后立刻用新档位重播当前段，避免要等下一次互动才生效。
  function restartAnimation() {
    const scene = view.scene;
    if (!scene || !scene.gestures) return;
    if (scene.gestures.cancel) scene.gestures.cancel();
    const idle = scene.gestures.group && scene.gestures.group.idle;
    if (idle) scene.state.setAnimation(0, idle, true);
  }

  // 手动跳到某一段：源数据里第 2 段的推进触点落在画面外，需要一个兜底入口。
  function jumpToStage(index) {
    const target = setForGroup(index);
    if (!target || !view.scene) return false;
    const source = view.scene.skeleton;
    target.skeleton.x = source.x;
    target.skeleton.y = source.y;
    target.skeleton.scaleX = source.scaleX;
    target.skeleton.scaleY = source.scaleY;
    target.gestures.enterGroup(index, true);
    if (target !== view.scene) view.scene = target;
    clearGuide();
    return true;
  }

  function wireGroupSwitch(set) {
    set.gestures.onGroupChange = (index, transition) => {
      const target = setForGroup(index);
      if (!target || target === set) return false;
      const source = view.scene.skeleton;
      target.skeleton.x = source.x;
      target.skeleton.y = source.y;
      target.skeleton.scaleX = source.scaleX;
      target.skeleton.scaleY = source.scaleY;
      target.gestures.enterGroup(index, transition);
      view.scene = target;
      return true;
    };
  }

  // 互动配置里的动作名不带变体后缀，实际播放由 promoteVariant() 决定。
  function stripVariantSuffix(value) {
    if (typeof value === 'string') return value.replace(/_v[23]$/i, '');
    if (Array.isArray(value)) return value.map(stripVariantSuffix);
    if (value && typeof value === 'object') {
      return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, stripVariantSuffix(item)]));
    }
    return value;
  }

  function progress(value, text) {
    el.bar.style.width = Math.round(value * 100) + '%';
    if (text) el.msg.textContent = text;
  }

  async function boot() {
    progress(0.06, '正在读取互动配置');
    const [model, profile, rulesDoc, audio] = await Promise.all([
      K.fetchJSON('data/model.json'),
      K.fetchJSON('data/interaction.json'),
      K.fetchJSON('data/rules.json'),
      K.fetchJSON('data/audio.json').catch(() => null),
    ]);
    view.model = model;
    view.profile = stripVariantSuffix(profile);
    view.rules = rulesDoc.models ? rulesDoc.models.scene : rulesDoc;
    if (view.profile.id !== model.id) throw new Error('互动配置与模型不匹配');

    if (!SP || !SP.SkeletonBinary) throw new Error('Spine 运行库未载入');

    const gl = K.createGL(el.art, SP);
    if (!gl) throw new Error('无法创建 WebGL 画布');
    view.gl = gl;
    view.mgl = gl.mgl;
    view.renderer = gl.renderer;

    view.sound = audio ? new window.SceneSound(audio.models.scene, audio, new URL('./', location.href), 'all') : null;
    // 没有配环境音轨时，隐藏环境音滑条，避免出现无效控件。
    const ambienceField = $('fieldAmbience');
    if (ambienceField) ambienceField.hidden = !(audio && audio.ambience);
    applySound();

    // One skeleton per unique file; groups 1-2 share the first, 3-4 the second.
    const order = [];
    for (const group of profile.groups) {
      const spec = model.groups.find(item => item.id === group.id);
      if (spec && !order.some(item => item.skel === spec.skel)) order.push({ ...spec, startIndex: profile.groups.indexOf(group) });
    }

    let loaded = 0;
    for (const spec of order) {
      progress(0.1 + 0.7 * (loaded / order.length), '正在读取 ' + spec.skel);
      const files = await K.loadSpineFiles(SP, view.mgl, {
        atlasURL: 'assets/model/' + spec.atlas,
        skeletonURL: 'assets/model/' + spec.skel,
        onProgress: text => progress(0.1 + 0.7 * (loaded / order.length), text),
      });
      const set = buildSet({ ...spec, files }, view.profile, view.rules, view.sound, spec.startIndex);
      wireGroupSwitch(set);
      view.sets.set(spec.skel, set);
      loaded++;
    }

    view.scene = view.sets.get(order[0].skel);
    wireGroupSwitch(view.sets.get(order[0].skel));

    progress(0.88, '正在准备画面');
    resize();
    view.ready = true;

    // Sound may start on its own inside Wallpaper Engine; browsers wait for a click.
    unlockSound();

    progress(1, '');
    el.loader.classList.add('done');
    setTimeout(() => { el.loader.style.display = 'none'; }, 1000);
    syncPanel();
    applyPanelVisibility();
    applyLanguage();
    requestAnimationFrame(loop);
  }

  // 自适应渲染分辨率：手机像素密度高、GPU 弱，掉帧时自动降分辨率保流畅。
  const DPR_MAX = Math.min(window.devicePixelRatio || 1, 2);
  window.__wpRenderDprCap = DPR_MAX;
  let perfTime = 0, perfFrames = 0, perfLast = 0;

  function loop(now) {
    requestAnimationFrame(loop);
    const dt = view.lastFrame ? Math.min((now - view.lastFrame) / 1000, 0.1) : 0;
    view.lastFrame = now;
    if (document.hidden || !view.ready || !view.scene) return;
    perfTime += dt; perfFrames++;
    if (now - perfLast > 2000 && perfFrames > 20) {
      const avg = perfTime / perfFrames;
      const cap = window.__wpRenderDprCap;
      if (avg > 0.024 && cap > 1) { window.__wpRenderDprCap = Math.max(1, cap - 0.5); resize(); }
      else if (avg < 0.013 && cap < DPR_MAX) { window.__wpRenderDprCap = Math.min(DPR_MAX, cap + 0.5); resize(); }
      perfTime = 0; perfFrames = 0; perfLast = now;
    }
    // 惯性滑动：松手后画面继续滑，摩擦衰减；碰到边界或速度过低停止。
    if (view.momentum && dt > 0) {
      const m = view.momentum;
      const sx0 = view.shiftX, sy0 = view.shiftY;
      applyPan(OPTIONS.offsetX + m.vx * dt, OPTIONS.offsetY + m.vy * dt);
      const decay = Math.exp(-3.5 * dt);
      m.vx *= decay; m.vy *= decay;
      const stuck = view.shiftX === sx0 && view.shiftY === sy0;
      if (stuck || Math.hypot(m.vx, m.vy) < 20) { view.momentum = null; queueBake(); }
    }
    const { gestures, state, skeleton } = view.scene;
    gestures.tick(now, dt);
    state.update(dt);
    state.apply(skeleton);
    const updateWorld = () => K.updateWorldTransform(skeleton, SP.Physics && SP.Physics.update);
    updateWorld();
    gestures.applyOverrides(updateWorld);
    gestures.updateDragDestination(now);
    if (now - view.toolsLast > 200) { view.toolsLast = now; renderTools(); renderStageButtons(); }
    updateGuide(now);
    draw();
    snow.update(dt);
  }

  // ---------- Wallpaper Engine properties ----------
  function onOption(key) {
    if (key === 'panel') {
      applyPanelVisibility();
      return;
    }
    if (!view.ready) return;
    switch (key) {
      case 'zoom':
      case 'offsetY':
      case 'offsetX':
      case 'crop':
        layout();
        applyTransform();
        applyMask();
        if (view.scene) {
          K.updateWorldTransform(view.scene.skeleton, SP.Physics && SP.Physics.update);
          draw();
        }
        queueBake();
        break;
      case 'snow':
      case 'snowAmount':
        snow.setOptions();
        break;
      case 'mute':
      case 'voice':
      case 'sfx':
      case 'ambience':
      case 'bgm':
        applySound();
        break;
      case 'toolbar':
        renderTools();
        break;
      case 'guide':
        applyGuideMode();
        break;
      case 'variant':
        restartAnimation();
        break;
      case 'lang':
        applyLanguage();
        break;
      case 'interaction':
        if (!OPTIONS.interaction) {
          view.scene?.gestures.cancel();
          view.pointer = null;
          el.art.style.cursor = 'default';
        }
        applyGuideMode();
        break;
    }
  }

  // 只有 project.json 里声明过的属性才接收。WE 会记住旧版本的属性键，
  // 如果不拦下来，它们会盖掉屏幕面板里保存的值（表现为「切换壁纸后被重置」）。
  const WE_PROPERTIES = new Set(['panel']);
  window.wallpaperPropertyListener = {
    applyUserProperties(properties) {
      for (const key of Object.keys(properties)) {
        if (!WE_PROPERTIES.has(key)) continue;
        setOption(key, properties[key].value);
      }
    },
  };

  // ---------- start ----------
  // Read-only hook used by the build-time smoke test.
  window.__wp = {
    view,
    OPTIONS,
    state() {
      const scene = view.scene;
      if (!scene) return null;
      const current = scene.state.getCurrent(0);
      return {
        ready: view.ready,
        group: scene.gestures.group.id,
        index: scene.gestures.groupIndex,
        animation: current ? current.animation.name : null,
        last: scene.gestures.last,
        sound: view.sound && view.sound.context ? view.sound.context.state : 'none',
        sets: [...view.sets.keys()],
        spots: scene.gestures.activePoints.length,
        guides: view.guideMarkers.size,
        guideMessage: el.hintStatus.textContent,
      };
    },
    hit(clientX, clientY) {
      if (!view.scene) return [];
      return view.scene.gestures.match(toWorld(clientX, clientY)).map(point => ({
        id: point.id, name: point.name, group: point.group, tool: point.tool, action: point.action,
      }));
    },
    points() {
      if (!view.scene) return null;
      const rect = el.art.getBoundingClientRect();
      const toClient = position => ({
        x: rect.left + (position.x + el.art.width / 2) * rect.width / el.art.width,
        y: rect.top + (el.art.height / 2 - position.y) * rect.height / el.art.height,
      });
      return view.scene.gestures.snapshot(toClient);
    },
    jump(index) {
      return jumpToStage(index);
    },
  };

  loadStoredOptions();
  snow.makeSprite();
  snow.resize();
  bindInput();
  bindPanel();
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      view.scene?.gestures.cancel();
      view.pointer = null;
      saveOptions();
    }
  });
  // 切壁纸时 WE 会直接销毁页面，pagehide 之前把最后改动落盘。
  window.addEventListener('pagehide', saveOptions);
  window.addEventListener('beforeunload', saveOptions);

  boot().catch(error => {
    console.error(error);
    progress(0, '载入失败：' + (error && error.message ? error.message : error));
    el.msg.style.color = '#e8a0a0';
  });
})();
