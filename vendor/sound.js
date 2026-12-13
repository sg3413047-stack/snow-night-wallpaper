class SceneSound {
  constructor(model, manifest, root, mode, debug = false) {
    this.model = model;
    this.files = manifest.files;
    this.loops = new Set(manifest.loops || []);
    this.bgm = manifest.bgm || null;
    this.ambience = manifest.ambience || null;
    this.bgmSources = [];
    this.bgmStarted = false;
    this.ambienceSource = null;
    this.root = root;
    this.mode = mode;
    // 四条独立总线：语音 / 音效 / 环境音 / 背景音乐
    this.volumes = { voice: 1, sfx: 1, ambience: 1, bgm: 1 };
    this.gains = {};
    this.debug = debug;
    this.controller = new AbortController();
    this.buffers = new Map();
    this.history = [];
    this.sources = [];
    this.serial = 0;
  }

  unlock() {
    if (this.controller.signal.aborted) return;
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    try {
      if (!this.context) {
        this.context = new Audio();
        this.output = this.context.createGain();
        this.output.gain.value = 1;
        this.output.connect(this.context.destination);
        for (const name of ['voice', 'sfx', 'ambience', 'bgm']) {
          const gain = this.context.createGain();
          gain.gain.value = this.volumes[name];
          gain.connect(this.output);
          this.gains[name] = gain;
        }
      }
      this.ready = (this.context.state === 'running' ? Promise.resolve() : this.context.resume())
        .catch(error => this.note({ kind: 'error', message: error.message }));
    } catch (error) {
      this.note({ kind: 'error', message: error.message });
    }
  }

  setMode(mode, unlock = true) {
    if (mode === this.mode) return;
    this.mode = mode;
    this.stopReaction();
    if (mode === 'off') { this.stopBgm(); this.stopAmbience(); }
    else {
      if (unlock) this.unlock();
      this.startBgm();
      this.startAmbience();
    }
  }

  // 背景音乐：先播 Intro，结束后接 Loop（若没有 Intro 直接 Loop）。
  startBgm() {
    const bgm = this.bgm;
    if (!bgm || this.bgmStarted || this.mode === 'off' || !this.context) return;
    this.bgmStarted = true;
    this.bgmSources = this.bgmSources || [];
    const start = (buffer, loop) => {
      if (!buffer || this.mode === 'off') return null;
      const src = this.context.createBufferSource();
      src.buffer = buffer;
      src.loop = loop;
      src.connect(this.gains.bgm || this.output);
      src.start(this.context.currentTime + 0.05);
      this.bgmSources.push(src);
      return src;
    };
    Promise.resolve(this.ready).then(async () => {
      if (!bgm.intro) { start(await this.buffer(bgm.loop), true); return; }
      const intro = await this.buffer(bgm.intro);
      const introSrc = start(intro, false);
      if (!introSrc) return;
      introSrc.onended = () => { if (this.mode !== 'off') this.buffer(bgm.loop).then(buf => start(buf, true)); };
    }).catch(() => {});
  }

  stopBgm() {
    for (const src of this.bgmSources || []) { try { src.stop(); } catch {} }
    this.bgmSources = [];
    this.bgmStarted = false;
  }

  // 环境音：单条循环。
  startAmbience() {
    const amb = this.ambience;
    if (!amb || this.ambienceSource || this.mode === 'off' || !this.context) return;
    Promise.resolve(this.ready).then(async () => {
      if (this.ambienceSource || this.mode === 'off') return;
      const buffer = await this.buffer(amb.loop);
      if (!buffer || this.mode === 'off' || this.ambienceSource) return;
      const src = this.context.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      src.connect(this.gains.ambience || this.output);
      src.start(this.context.currentTime + 0.05);
      this.ambienceSource = src;
    }).catch(() => {});
  }

  stopAmbience() {
    if (this.ambienceSource) { try { this.ambienceSource.stop(); } catch {} }
    this.ambienceSource = null;
  }

  // 按 cue 名分流到对应总线。
  bus(cue) {
    if (!cue) return 'sfx';
    if (cue.startsWith('voice_') || cue.startsWith('cue_')) return 'voice';
    if (cue.startsWith('bgm_')) return 'bgm';
    if (cue.startsWith('amb_')) return 'ambience';
    return 'sfx';
  }

  setVolume(bus, value) {
    if (this.volumes[bus] === undefined) return;
    this.volumes[bus] = value;
    const gain = this.gains[bus];
    if (gain) gain.gain.value = value;
  }

  buffer(event) {
    const file = this.files[event];
    if (!file || !this.context) return Promise.resolve(null);
    if (!this.buffers.has(event)) {
      const path = file.split('/').map(encodeURIComponent).join('/');
      const url = new URL(path, this.root);
      const job = new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('GET', url.href);
        xhr.responseType = 'arraybuffer';
        xhr.onload = () => xhr.status >= 200 && xhr.status < 300
          ? resolve(xhr.response) : reject(new Error('音频请求失败 HTTP ' + xhr.status));
        xhr.onerror = () => reject(new Error('音频请求失败'));
        this.controller.signal.addEventListener('abort', () => xhr.abort(), { once: true });
        xhr.send();
      }).then(bytes => this.context.decodeAudioData(bytes)).catch(error => {
        this.buffers.delete(event);
        if (!this.controller.signal.aborted) this.note({ kind: 'error', event, message: error.message });
        return null;
      });
      this.buffers.set(event, job);
    }
    return this.buffers.get(event);
  }

  // 预加载全部音频（限量并发），避免首次播放时边下边播导致音画不同步。
  preloadAll(concurrency = 6) {
    if (!this.context || this._preloading) return;
    this._preloading = true;
    const events = Object.keys(this.files);
    let cursor = 0;
    const worker = async () => {
      while (cursor < events.length) {
        const event = events[cursor++];
        try { await this.buffer(event); } catch {}
      }
    };
    for (let k = 0; k < concurrency; k++) worker();
  }

  source(buffer, time, loop = false, bus = 'sfx') {
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    source.loop = loop;
    source.connect(this.gains[bus] || this.output);
    source.start(time);
    return source;
  }

  captureAudio() {
    this.unlock();
    const output = this.output;
    const destination = this.context?.createMediaStreamDestination?.();
    const track = destination?.stream.getAudioTracks()[0];
    if (!output || !track) return null;
    output.connect(destination);
    return {
      track,
      release() {
        track.stop();
        try { output.disconnect(destination); } catch {}
      },
    };
  }

  point(point, kind, index) {
    const key = point.group + '/' + point.id;
    this.play(this.model.points[key]?.[kind]?.[index], kind, key, index);
  }

  score(group, effect) {
    const key = group + '/' + effect.score + '/' + effect.animation;
    this.play(this.model.scores[key], 'score', key, 0);
  }

  async play(cue, kind, key, index) {
    if (!cue || this.mode === 'off' || !this.context) return;
    const events = [cue.fx, this.mode === 'all' && cue.voice].filter(event => this.files[event]);
    this.stopReaction();
    if (!events.length) return;
    const serial = this.serial;
    this.held = kind === 'hold-enter' || kind === 'hold-repeat';
    const buffers = await Promise.all(events.map(event => this.buffer(event)));
    await this.ready;
    if (serial !== this.serial || this.context.state !== 'running' || this.controller.signal.aborted) return;
    const start = this.context.currentTime + 0.01;
    const started = [];
    for (const [i, buffer] of buffers.entries()) {
      if (!buffer) continue;
      const source = this.source(buffer, start, this.loops.has(events[i]), this.bus(events[i]));
      this.sources.push(source);
      source.onended = () => {
        source.disconnect();
        this.sources = this.sources.filter(item => item !== source);
      };
      started.push(events[i]);
    }
    if (started.length) this.note({ kind, key, index, events: started, startedAt: start });
  }

  stopReaction() {
    this.serial++;
    this.held = false;
    for (const source of this.sources) source.stop();
    this.sources = [];
  }

  stopHold() {
    if (this.held) this.stopReaction();
  }

  note(item) {
    if (!this.debug) return;
    this.history.push(item);
    if (this.history.length > 40) this.history.shift();
  }

  snapshot() {
    return { state: this.context?.state || 'locked', mode: this.mode, history: this.history.slice() };
  }

  dispose() {
    this.controller.abort();
    this.stopReaction();
    this.buffers.clear();
    this.context?.close().catch(() => {});
  }
}


window.SceneSound = SceneSound;
