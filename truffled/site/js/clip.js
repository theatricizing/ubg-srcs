(() => {
  const btn = document.getElementById("view-clip");
  const frame = document.getElementById("vf");
  const box = frame?.closest(".view-wrap");
  if (!btn || !box) return;
  const SECONDS = 30;
  const FPS = 60;
  const MAX_CLIPS = 20;
  const MAX_TOASTS = 3;
  const KEY_GAP = 500000;
  const US = 1000000;
  const FRAME_US = Math.round(US / FPS);
  const canRecord = "VideoEncoder" in window && "VideoFrame" in window && "Mp4Muxer" in window;
  const prefs = { key: readPrefs().key || "F8" };
  const rec = {
    on: false,
    stream: null,
    canvas: null,
    video: null,
    out: null,
    ctx: null,
    encoder: null,
    configuring: false,
    codec: "",
    meta: null,
    w: 0,
    h: 0,
    next: 0,
    lastKey: -Infinity,
    raf: 0,
    timer: 0,
    frames: [],
    sound: [],
    thumbs: [],
    audio: null,
  };
  let clips = [];
  let capturing = false;
  let closeEditor = null;
  const svg = (body) =>
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
  const speaker =
    '<path d="M11 4.7a.7.7 0 0 0-1.2-.5L6.4 7.6A1.4 1.4 0 0 1 5.4 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.4a1.4 1.4 0 0 1 1 .4l3.4 3.4a.7.7 0 0 0 1.2-.5z"/>';
  const icons = {
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.52.85l10.4-6.5a1 1 0 0 0 0-1.7L9.52 4.65A1 1 0 0 0 8 5.5z"/></svg>',
    pause:
      '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>',
    close: svg('<path d="M18 6 6 18M6 6l12 12"/>'),
    edit: svg(
      '<path d="M21.17 6.81a2.83 2.83 0 0 0-4-4L3.84 16.17a2 2 0 0 0-.5.83l-1.32 4.35a.5.5 0 0 0 .62.62l4.35-1.32a2 2 0 0 0 .83-.5z"/>',
    ),
    split: svg(
      '<circle cx="6" cy="6" r="3"/><path d="M8.12 8.12 12 12"/><path d="M20 4 8.12 15.88"/><circle cx="6" cy="18" r="3"/><path d="M14.8 14.8 20 20"/>',
    ),
    trash: svg(
      '<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
    ),
    sound: svg(speaker + '<path d="M16 9a5 5 0 0 1 0 6"/><path d="M19.4 18.4a9 9 0 0 0 0-12.8"/>'),
    muted: svg(speaker + '<path d="m22 9-6 6"/><path d="m16 9 6 6"/>'),
    image: svg(
      '<rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>',
    ),
  };
  const WORKLET = `class Tap extends AudioWorkletProcessor {
  constructor() {
    super();
    this.size = 4096;
    this.left = new Float32Array(this.size);
    this.right = new Float32Array(this.size);
    this.n = 0;
  }
  flush() {
    if (!this.n) return;
    this.port.postMessage([this.left.slice(0, this.n), this.right.slice(0, this.n)]);
    this.n = 0;
  }
  process(inputs) {
    const input = inputs[0];
    if (input && input.length) {
      const l = input[0];
      const r = input[1] || input[0];
      if (this.n + l.length > this.size) this.flush();
      this.left.set(l, this.n);
      this.right.set(r, this.n);
      this.n += l.length;
      if (this.n >= this.size) this.flush();
    }
    return true;
  }
}
registerProcessor("site-clip", Tap);`;
  function readPrefs() {
    try {
      let saved = localStorage.getItem("siteClips");
      if (saved === null) {
        saved = localStorage.getItem("truffledClips");
        if (saved !== null) {
          localStorage.setItem("siteClips", saved);
          localStorage.removeItem("truffledClips");
        }
      }
      return JSON.parse(saved) || {};
    } catch {
      return {};
    }
  }
  function savePrefs() {
    try {
      localStorage.setItem("siteClips", JSON.stringify(prefs));
    } catch {}
  }
  function fmt(seconds) {
    const s = Math.max(0, Math.floor(seconds));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  }
  function gameName() {
    try {
      const parts = new URL(window.__frameTarget || frame.src, location.href).pathname
        .split("/")
        .filter((p) => p && !/^index\.html?$/i.test(p));
      return decodeURIComponent((parts.pop() || "game").replace(/\.[a-z0-9]+$/i, ""));
    } catch {
      return "game";
    }
  }
  function eachWindow(win, fn) {
    try {
      if (!win?.document) return;
      fn(win);
      for (const child of win.document.querySelectorAll("iframe"))
        eachWindow(child.contentWindow, fn);
    } catch {}
  }
  function hookAudio(win) {
    if (win.__clipAudio || !win.AudioNode) return;
    win.__clipAudio = true;
    win.__clipTaps = win.__clipTaps || [];
    const proto = win.AudioNode.prototype;
    const connect = proto.connect;
    const disconnect = proto.disconnect;
    const tapFor = (ctx) => {
      if (!ctx?.createMediaStreamDestination) return null;
      if (!ctx.__clipTap) {
        ctx.__clipTap = ctx.createMediaStreamDestination();
        win.__clipTaps.push(ctx.__clipTap.stream);
      }
      return ctx.__clipTap;
    };
    proto.connect = function (target) {
      const result = connect.apply(this, arguments);
      if (target && target === this.context?.destination) {
        try {
          const tap = tapFor(this.context);
          if (tap) connect.call(this, tap);
        } catch {}
      }
      return result;
    };
    proto.disconnect = function (target) {
      const result = disconnect.apply(this, arguments);
      if (target && target === this.context?.destination && this.context.__clipTap) {
        try {
          disconnect.call(this, this.context.__clipTap);
        } catch {}
      }
      return result;
    };
  }
  function hookInput(win) {
    if (win.__clipInput) return;
    win.__clipInput = true;
    win.addEventListener("keydown", onKey, true);
    win.addEventListener(
      "pointerdown",
      () => {
        wake();
        closePanel();
      },
      true,
    );
  }
  function hookFrames() {
    eachWindow(frame.contentWindow, (win) => {
      hookAudio(win);
      hookInput(win);
    });
  }
  function wake() {
    if (rec.audio?.ctx.state === "suspended") rec.audio.ctx.resume().catch(() => {});
  }
  function comboOf(e) {
    if (typeof e.key !== "string") return "";
    if (["Control", "Alt", "Shift", "Meta"].includes(e.key)) return "";
    const key = e.key === " " ? "Space" : e.key.length === 1 ? e.key.toUpperCase() : e.key;
    return [e.ctrlKey && "Ctrl", e.altKey && "Alt", e.shiftKey && "Shift", key]
      .filter(Boolean)
      .join("+");
  }
  function onKey(e) {
    if (capturing || e.repeat || comboOf(e) !== prefs.key) return;
    e.preventDefault();
    e.stopPropagation();
    saveClip();
  }
  function canvasesIn(root, found = []) {
    found.push(...root.querySelectorAll("canvas"));
    for (const el of root.querySelectorAll("*"))
      if (el.shadowRoot) canvasesIn(el.shadowRoot, found);
    return found;
  }
  function biggestCanvas() {
    let best = null;
    let area = 0;
    eachWindow(frame.contentWindow, (win) => {
      for (const c of canvasesIn(win.document)) {
        const a = c.clientWidth * c.clientHeight;
        if (a > area && c.clientWidth > 80 && c.clientHeight > 60) {
          best = c;
          area = a;
        }
      }
    });
    return best;
  }
  function dropSource() {
    rec.stream?.getTracks().forEach((t) => t.stop());
    rec.stream = null;
    rec.canvas = null;
  }
  function watch(stream) {
    dropSource();
    rec.stream = stream;
    rec.video.srcObject = stream;
    rec.video.play().catch(() => {});
  }
  function useCanvas(canvas) {
    try {
      watch(canvas.captureStream(FPS));
      rec.canvas = canvas;
    } catch {}
  }
  function noClips() {
    try {
      const p = new URL(window.__frameTarget || frame.src, location.href).pathname;
      return /^\/tools\//.test(p) && !/^\/tools\/(dolphin|n64|vita3k|ruffle)/.test(p);
    } catch {
      return false;
    }
  }
  function scan() {
    if (!rec.on) return;
    if (noClips()) {
      stop();
      rec.skipped = true;
      render();
      return;
    }
    const found = biggestCanvas();
    const cur = rec.canvas;
    const stale =
      !cur ||
      !cur.isConnected ||
      (found &&
        found !== cur &&
        found.clientWidth * found.clientHeight > cur.clientWidth * cur.clientHeight * 2);
    if (found && stale) useCanvas(found);
    else if (!found && cur && !cur.isConnected) dropSource();
    linkTaps();
    render();
  }
  function sizeFor(w, h) {
    let oh = Math.min(1080, Math.max(720, h));
    let ow = Math.round((oh * w) / h);
    if (ow > 1920) {
      ow = 1920;
      oh = Math.round((1920 * h) / w);
    }
    return [ow - (ow % 2), oh - (oh % 2)];
  }
  async function setupEncoder(srcW, srcH) {
    rec.configuring = true;
    const [w, h] = sizeFor(srcW, srcH);
    const codecs = [
      ["avc1.64002A", "avc"],
      ["avc1.4D002A", "avc"],
      ["avc1.42002A", "avc"],
      ["vp09.00.40.08", "vp9"],
    ];
    for (const [codec, muxCodec] of codecs) {
      const config = {
        codec,
        width: w,
        height: h,
        bitrate: h >= 1000 ? 8e6 : 5e6,
        framerate: FPS,
        latencyMode: "realtime",
      };
      if (muxCodec === "avc") config.avc = { format: "avc" };
      const ok = await VideoEncoder.isConfigSupported(config).then(
        (r) => r.supported,
        () => false,
      );
      if (!ok) continue;
      if (!rec.on) break;
      rec.out = Object.assign(document.createElement("canvas"), { width: w, height: h });
      rec.ctx = rec.out.getContext("2d", { alpha: false });
      rec.w = w;
      rec.h = h;
      rec.codec = muxCodec;
      rec.encoder = new VideoEncoder({ output: onChunk, error: restart });
      rec.encoder.configure(config);
      rec.configuring = false;
      return;
    }
    rec.configuring = false;
    if (rec.on) {
      stop();
      toast("This browser can't record video");
    }
  }
  function draw(v, [sx, sy, sw, sh]) {
    const { ctx, w, h } = rec;
    const scale = Math.min(w / sw, h / sh);
    const dw = sw * scale;
    const dh = sh * scale;
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = scale < 1.5;
    ctx.drawImage(v, sx, sy, sw, sh, (w - dw) / 2, (h - dh) / 2, dw, dh);
    const size = Math.max(11, Math.round(h * 0.018));
    ctx.font = `500 ${size}px Poppins, Arial, sans-serif`;
    ctx.textAlign = "right";
    ctx.textBaseline = "bottom";
    ctx.shadowColor = "rgba(0, 0, 0, 0.3)";
    ctx.shadowBlur = size * 0.2;
    ctx.fillStyle = "rgba(255, 255, 255, 0.4)";
    ctx.fillText("Education", w - size, h - size * 0.8);
    ctx.shadowColor = "transparent";
    ctx.shadowBlur = 0;
  }
  function tick(now) {
    rec.raf = requestAnimationFrame(tick);
    const v = rec.video;
    if (now < rec.next || !rec.stream || !v || v.readyState < 2 || !v.videoWidth) return;
    const crop = [0, 0, v.videoWidth, v.videoHeight];
    if (!rec.encoder) {
      if (!rec.configuring) setupEncoder(crop[2], crop[3]);
      return;
    }
    if (rec.encoder.state !== "configured" || rec.encoder.encodeQueueSize > 3) return;
    rec.next = Math.max(rec.next, now - 1000 / FPS) + 1000 / FPS;
    draw(v, crop);
    const timestamp = Math.round(now * 1000);
    const keyFrame = timestamp - rec.lastKey >= KEY_GAP;
    const vf = new VideoFrame(rec.out, { timestamp, duration: FRAME_US });
    try {
      rec.encoder.encode(vf, { keyFrame });
      if (keyFrame) {
        rec.lastKey = timestamp;
        grabThumb(timestamp);
      }
    } catch {}
    vf.close();
  }
  function grabThumb(timestamp) {
    createImageBitmap(rec.out, {
      resizeWidth: 160,
      resizeHeight: Math.round((160 * rec.h) / rec.w),
    })
      .then((bitmap) => rec.on && rec.thumbs.push({ timestamp, bitmap }))
      .catch(() => {});
  }
  function onChunk(chunk, meta) {
    if (meta?.decoderConfig) rec.meta = { decoderConfig: meta.decoderConfig };
    const data = new Uint8Array(chunk.byteLength);
    chunk.copyTo(data);
    const list = rec.frames;
    list.push({ type: chunk.type, timestamp: chunk.timestamp, data });
    const cutoff = chunk.timestamp - (SECONDS + 2) * US;
    let drop = 0;
    for (let i = 1; i < list.length && list[i].timestamp <= cutoff; i++)
      if (list[i].type === "key") drop = i;
    if (drop) list.splice(0, drop);
    const oldest = list[0].timestamp - US;
    while (rec.thumbs.length && rec.thumbs[0].timestamp < oldest) rec.thumbs.shift();
    if (list.length === 1) render();
  }
  function restart() {
    stop();
    setTimeout(start, 1000);
  }
  async function startAudio() {
    if (!("AudioEncoder" in window) || !("AudioWorkletNode" in window)) return;
    const ctx = new AudioContext({ sampleRate: 48000 });
    const url = URL.createObjectURL(new Blob([WORKLET], { type: "text/javascript" }));
    const loaded = await ctx.audioWorklet.addModule(url).then(
      () => true,
      () => false,
    );
    URL.revokeObjectURL(url);
    let config = null;
    let codec = "";
    for (const [name, muxCodec] of [
      ["mp4a.40.2", "aac"],
      ["opus", "opus"],
    ]) {
      const test = {
        codec: name,
        sampleRate: ctx.sampleRate,
        numberOfChannels: 2,
        bitrate: 160000,
      };
      if (
        loaded &&
        (await AudioEncoder.isConfigSupported(test).then(
          (r) => r.supported,
          () => false,
        ))
      ) {
        config = test;
        codec = muxCodec;
        break;
      }
    }
    if (!config || !rec.on || rec.audio) return ctx.close();
    const bus = ctx.createGain();
    const silence = ctx.createConstantSource();
    silence.offset.value = 0;
    silence.connect(bus);
    silence.start();
    const node = new AudioWorkletNode(ctx, "site-clip", {
      numberOfInputs: 1,
      numberOfOutputs: 1,
      channelCount: 2,
      channelCountMode: "explicit",
      outputChannelCount: [2],
    });
    const quiet = ctx.createGain();
    quiet.gain.value = 0;
    bus.connect(node).connect(quiet).connect(ctx.destination);
    const audio = {
      ctx,
      bus,
      codec,
      rate: ctx.sampleRate,
      meta: null,
      base: null,
      count: 0,
      linked: new Set(),
    };
    audio.encoder = new AudioEncoder({
      output: (chunk, meta) => onAudioChunk(audio, chunk, meta),
      error: () => {},
    });
    audio.encoder.configure(config);
    node.port.onmessage = (e) => pushAudio(audio, e.data[0], e.data[1]);
    rec.audio = audio;
    linkTaps();
  }
  function pushAudio(audio, left, right) {
    if (rec.audio !== audio || audio.encoder.state !== "configured") return;
    const n = left.length;
    const now = performance.now() * 1000 - (n / audio.rate) * US;
    let at = audio.base === null ? now : audio.base + (audio.count / audio.rate) * US;
    if (audio.base === null || now - at > 250000) {
      audio.base = now;
      audio.count = 0;
      at = now;
    }
    audio.count += n;
    const data = new Float32Array(n * 2);
    data.set(left);
    data.set(right, n);
    const ad = new AudioData({
      format: "f32-planar",
      sampleRate: audio.rate,
      numberOfFrames: n,
      numberOfChannels: 2,
      timestamp: Math.round(at),
      data,
    });
    try {
      audio.encoder.encode(ad);
    } catch {}
    ad.close();
  }
  function onAudioChunk(audio, chunk, meta) {
    if (rec.audio !== audio) return;
    if (meta?.decoderConfig) audio.meta = { decoderConfig: meta.decoderConfig };
    const data = new Uint8Array(chunk.byteLength);
    chunk.copyTo(data);
    const fallback = Math.round(((audio.codec === "aac" ? 1024 : 960) / audio.rate) * US);
    rec.sound.push({
      type: chunk.type,
      timestamp: chunk.timestamp,
      duration: chunk.duration || fallback,
      data,
    });
    const limit = Math.max(rec.frames[0]?.timestamp || 0, chunk.timestamp - (SECONDS + 4) * US);
    while (rec.sound.length && rec.sound[0].timestamp < limit) rec.sound.shift();
  }
  function linkTaps() {
    const audio = rec.audio;
    if (!audio) return;
    eachWindow(frame.contentWindow, (win) => {
      for (const stream of win.__clipTaps || []) {
        if (audio.linked.has(stream)) continue;
        audio.linked.add(stream);
        try {
          audio.ctx.createMediaStreamSource(stream).connect(audio.bus);
        } catch {}
      }
    });
  }
  function stopAudio() {
    const audio = rec.audio;
    rec.audio = null;
    if (!audio) return;
    try {
      audio.encoder.close();
    } catch {}
    audio.ctx.close().catch(() => {});
  }
  async function start() {
    if (rec.on || !canRecord) return;
    rec.on = true;
    rec.video = Object.assign(document.createElement("video"), { muted: true, playsInline: true });
    rec.raf = requestAnimationFrame(tick);
    rec.timer = setInterval(scan, 1000);
    scan();
    if (!rec.on) return;
    await startAudio().catch(() => {});
    render();
  }
  function stop() {
    rec.on = false;
    cancelAnimationFrame(rec.raf);
    clearInterval(rec.timer);
    dropSource();
    if (rec.video) rec.video.srcObject = null;
    try {
      rec.encoder?.close();
    } catch {}
    stopAudio();
    Object.assign(rec, {
      video: null,
      out: null,
      ctx: null,
      encoder: null,
      configuring: false,
      meta: null,
      next: 0,
      lastKey: -Infinity,
      frames: [],
      sound: [],
      thumbs: [],
    });
    render();
  }
  function snapshot(source, width) {
    const c = Object.assign(document.createElement("canvas"), {
      width,
      height: Math.round((width * rec.h) / rec.w),
    });
    c.getContext("2d").drawImage(source, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.72);
  }
  let dbReady = null;
  function openDb() {
    dbReady ||= new Promise((resolve) => {
      try {
        const req = indexedDB.open("truffled-clips", 1);
        req.onupgradeneeded = () => {
          req.result.createObjectStore("meta", { keyPath: "id" });
          req.result.createObjectStore("data", { keyPath: "id" });
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = req.onblocked = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
    return dbReady;
  }
  async function db(storeName, mode, action) {
    const conn = await openDb();
    if (!conn) return null;
    return new Promise((resolve) => {
      try {
        const tx = conn.transaction(storeName, mode);
        const req = action(tx.objectStore(storeName));
        tx.oncomplete = () => resolve(req ? req.result : true);
        tx.onerror = tx.onabort = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }
  const metaOf = ({ id, name, created, duration, thumb, segments, muted }) => ({
    id,
    name,
    created,
    duration,
    thumb,
    segments,
    muted,
  });
  const pendingSaves = new Map();
  function saveMeta(clip) {
    clearTimeout(pendingSaves.get(clip.id));
    pendingSaves.set(
      clip.id,
      setTimeout(() => {
        pendingSaves.delete(clip.id);
        db("meta", "readwrite", (s) => s.put(metaOf(clip)));
      }, 300),
    );
  }
  async function storeClip(clip) {
    const a = await db("meta", "readwrite", (s) => s.put(metaOf(clip)));
    const b = await db("data", "readwrite", (s) => s.put({ id: clip.id, ...clip.data }));
    clip.stored = Boolean(a && b);
    release(clip);
  }
  async function forget(clip) {
    clearTimeout(pendingSaves.get(clip.id));
    if (clip.preview) URL.revokeObjectURL(clip.preview);
    clip.preview = "";
    await db("meta", "readwrite", (s) => s.delete(clip.id));
    await db("data", "readwrite", (s) => s.delete(clip.id));
  }
  async function dataFor(clip) {
    clip.data ||= await db("data", "readonly", (s) => s.get(clip.id));
    return clip.data;
  }
  function release(clip) {
    if (clip.stored && !clip.open) clip.data = null;
  }
  async function loadClips() {
    const metas = await db("meta", "readonly", (s) => s.getAll());
    if (!metas?.length) return;
    const have = new Set(clips.map((c) => c.id));
    for (const m of metas)
      if (!have.has(m.id)) clips.push({ ...m, data: null, stored: true, preview: "" });
    clips.sort((a, b) => b.created - a.created);
    renderClips();
  }
  function saveClip() {
    if (noClips()) return toast("clips are off for tools");
    if (!rec.on) {
      start();
      return toast("Clipping is starting, try again in a second");
    }
    const all = rec.frames;
    if (!all.length || !rec.meta) return toast(window.lang?.t("clips.empty", {}, "Nothing recorded yet") || "Nothing recorded yet");
    const end = all[all.length - 1].timestamp;
    let first = 0;
    for (let i = 0; i < all.length && all[i].timestamp <= end - SECONDS * US; i++)
      if (all[i].type === "key") first = i;
    const frames = all.slice(first);
    const begin = frames[0].timestamp;
    const finish = end + FRAME_US;
    const audio = rec.audio?.meta ? rec.audio : null;
    const duration = (finish - begin) / US;
    const clip = {
      id: `clip-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`,
      name: `${gameName()} ${new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`,
      created: Date.now(),
      duration,
      thumb: snapshot(rec.out, 320),
      segments: [{ from: 0, to: duration, keep: true }],
      muted: false,
      stored: false,
      preview: "",
      data: {
        video: frames,
        audio: audio ? rec.sound.filter((c) => c.timestamp >= begin) : [],
        videoMeta: rec.meta,
        audioMeta: audio?.meta || null,
        codec: rec.codec,
        audioCodec: audio?.codec || "",
        sampleRate: audio?.rate || 0,
        width: rec.w,
        height: rec.h,
        start: begin,
        end: finish,
        frames: rec.thumbs
          .filter((t) => t.timestamp >= begin - KEY_GAP)
          .map((t) => ({ timestamp: t.timestamp, src: snapshot(t.bitmap, 160) })),
      },
    };
    clips.unshift(clip);
    clips.splice(MAX_CLIPS).forEach(forget);
    storeClip(clip);
    btn.classList.add("is-saved");
    setTimeout(() => btn.classList.remove("is-saved"), 1200);
    toast("Clip saved", "Edit", () => openEditor(clip));
    renderClips();
  }
  function keptRanges(clip) {
    const out = [];
    for (const seg of clip.segments) {
      if (!seg.keep) continue;
      const last = out[out.length - 1];
      if (last && Math.abs(last[1] - seg.from) < 0.001) last[1] = seg.to;
      else out.push([seg.from, seg.to]);
    }
    return out;
  }
  const keptLength = (clip) => keptRanges(clip).reduce((sum, [a, b]) => sum + b - a, 0);
  function mux(data, ranges, withAudio = true) {
    const pieces = [];
    let offset = 0;
    for (const [from, to] of ranges) {
      const a = data.start + from * US;
      const b = data.start + to * US;
      let first = 0;
      for (let i = 0; i < data.video.length && data.video[i].timestamp <= a; i++)
        if (data.video[i].type === "key") first = i;
      let last = data.video.length;
      for (let i = first + 1; i < data.video.length; i++) {
        if (data.video[i].timestamp >= b) {
          last = i;
          break;
        }
      }
      const frames = data.video.slice(first, last);
      if (!frames.length) continue;
      const base = frames[0].timestamp;
      const finish = frames[frames.length - 1].timestamp + FRAME_US;
      const sounds =
        withAudio && data.audioCodec
          ? data.audio.filter((c) => c.timestamp >= base && c.timestamp < finish)
          : [];
      pieces.push({ frames, sounds, base, offset });
      offset += finish - base;
    }
    if (!pieces.length) throw new Error("nothing to export");
    const target = new Mp4Muxer.ArrayBufferTarget();
    const options = {
      target,
      fastStart: "in-memory",
      firstTimestampBehavior: "cross-track-offset",
      video: { codec: data.codec, width: data.width, height: data.height },
    };
    if (pieces.some((p) => p.sounds.length)) {
      options.audio = { codec: data.audioCodec, numberOfChannels: 2, sampleRate: data.sampleRate };
    }
    const muxer = new Mp4Muxer.Muxer(options);
    let firstVideo = true;
    for (const { frames, base, offset: at } of pieces) {
      frames.forEach((c, i) => {
        const next = frames[i + 1];
        muxer.addVideoChunkRaw(
          c.data,
          c.type,
          c.timestamp - base + at,
          next ? next.timestamp - c.timestamp : FRAME_US,
          firstVideo ? data.videoMeta : undefined,
        );
        firstVideo = false;
      });
    }
    let firstAudio = true;
    let lastTime = -1;
    for (const { sounds, base, offset: at } of pieces) {
      for (const c of sounds) {
        const time = c.timestamp - base + at;
        if (time <= lastTime) continue;
        lastTime = time;
        muxer.addAudioChunkRaw(
          c.data,
          c.type,
          time,
          c.duration,
          firstAudio ? data.audioMeta : undefined,
        );
        firstAudio = false;
      }
    }
    muxer.finalize();
    return new Blob([target.buffer], { type: "video/mp4" });
  }
  const fileName = (clip, ext) =>
    `${(clip.name || `${gameName()} clip`).replace(/[\\/:*?"<>|]+/g, "").trim()}.${ext}`;
  function download(blob, name) {
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement("a"), { href: url, download: name });
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
  async function previewOf(clip) {
    if (clip.preview) return clip.preview;
    const data = await dataFor(clip);
    if (!data) return "";
    try {
      clip.preview = URL.createObjectURL(mux(data, [[0, clip.duration]], false));
    } catch {}
    release(clip);
    return clip.preview;
  }
  function mount() {
    const host = document.createElement("div");
    host.className = "clip-host";
    host.attachShadow({ mode: "open" }).innerHTML = '<link rel="stylesheet" href="/css/clip.css">';
    return host;
  }
  async function openEditor(clip) {
    closePanel();
    clearToasts();
    closeEditor?.();
    clip.open = true;
    const data = await dataFor(clip);
    let url = "";
    try {
      url = data && URL.createObjectURL(mux(data, [[0, clip.duration]]));
    } catch {}
    if (!url) {
      clip.open = false;
      release(clip);
      return toast("Couldn't open that clip");
    }
    const length = clip.duration;
    let picked = 0;
    let scrubbing = false;
    let raf = 0;
    const host = mount();
    const root = document.createElement("div");
    root.className = "clip-editor";
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-label", "Edit clip");
    root.innerHTML = `
      <div class="clip-editor-head">
        <label class="clip-name-field">${icons.edit}<input class="clip-name" spellcheck="false" maxlength="80" placeholder="Name this clip" aria-label="Clip name"></label>
        <button type="button" class="clip-text clip-delete" data-act="delete">Delete</button>
        <button type="button" class="clip-button" data-act="save">Download</button>
        <button type="button" class="clip-icon" data-act="close" aria-label="Close">${icons.close}</button>
      </div>
      <div class="clip-stage"><video playsinline preload="auto"></video></div>
      <div class="clip-scrub">
        <button type="button" class="clip-icon clip-play" data-act="play" aria-label="Play">${icons.play}</button>
        <div class="clip-timeline"><canvas></canvas><div class="clip-segments"></div><div class="clip-playhead"></div></div>
        <span class="clip-time"></span>
      </div>
      <div class="clip-tools">
        <button type="button" class="clip-tool" data-act="split">${icons.split}<span>Split</span></button>
        <button type="button" class="clip-tool" data-act="remove">${icons.trash}<span>Remove part</span></button>
        <button type="button" class="clip-tool" data-act="sound"></button>
        <button type="button" class="clip-tool" data-act="frame" title="Save the current frame as an image">${icons.image}<span>Save frame</span></button>
      </div>`;
    host.shadowRoot.appendChild(root);
    const $ = (sel) => root.querySelector(sel);
    const video = $("video");
    const nameInput = $(".clip-name");
    const playBtn = $(".clip-play");
    const timeText = $(".clip-time");
    const timeline = $(".clip-timeline");
    const strip = $(".clip-timeline canvas");
    const parts = $(".clip-segments");
    const playhead = $(".clip-playhead");
    const saveBtn = $('[data-act="save"]');
    const removeBtn = $('[data-act="remove"]');
    const soundBtn = $('[data-act="sound"]');
    const thumbs = (data.frames || []).map((f) => {
      const img = new Image();
      img.onload = drawStrip;
      img.src = f.src;
      return { timestamp: f.timestamp, img };
    });
    nameInput.value = clip.name;
    video.src = url;
    video.muted = clip.muted;
    const pct = (t) => `${(t / length) * 100}%`;
    const segAt = (t) => {
      const i = clip.segments.findIndex((s) => t >= s.from && t < s.to);
      return i === -1 ? clip.segments.length - 1 : i;
    };
    const nextKept = (t) => clip.segments.find((s) => s.keep && s.to > t + 0.01) || null;
    function keptBefore(t) {
      let sum = 0;
      for (const s of clip.segments) {
        if (!s.keep) continue;
        if (t >= s.to) sum += s.to - s.from;
        else if (t > s.from) sum += t - s.from;
      }
      return sum;
    }
    function changed() {
      saveMeta(clip);
      renderClips();
    }
    function layout() {
      parts.innerHTML = clip.segments
        .map(
          (s, i) =>
            `<div class="clip-seg${s.keep ? "" : " is-removed"}${i === picked ? " is-selected" : ""}" style="left:${pct(s.from)};width:${pct(s.to - s.from)}"></div>`,
        )
        .join("");
      const cur = clip.segments[picked];
      removeBtn.lastChild.textContent = cur.keep ? "Remove part" : "Keep part";
      removeBtn.classList.toggle("is-on", !cur.keep);
      removeBtn.disabled = clip.segments.length < 2 && cur.keep;
      soundBtn.innerHTML = clip.muted
        ? `${icons.muted}<span>Sound off</span>`
        : `${icons.sound}<span>Sound on</span>`;
      soundBtn.classList.toggle("is-on", clip.muted);
      soundBtn.hidden = !data.audio?.length;
      saveBtn.disabled = keptLength(clip) <= 0;
    }
    function drawStrip() {
      const ratio = devicePixelRatio || 1;
      const w = Math.round(strip.clientWidth * ratio);
      const h = Math.round(strip.clientHeight * ratio);
      if (!w || !h) return;
      strip.width = w;
      strip.height = h;
      const ctx = strip.getContext("2d");
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, w, h);
      const tile = (h * data.width) / data.height;
      for (let x = 0; x < w; x += tile) {
        const at = data.start + ((x + tile / 2) / w) * (data.end - data.start);
        let best = null;
        for (const t of thumbs)
          if (!best || Math.abs(t.timestamp - at) < Math.abs(best.timestamp - at)) best = t;
        if (best?.img.naturalWidth) ctx.drawImage(best.img, x, 0, tile, h);
      }
    }
    function loop() {
      raf = requestAnimationFrame(loop);
      const t = video.currentTime || 0;
      if (!video.paused && (!clip.segments[segAt(t)].keep || t >= length - 0.02)) {
        const next = nextKept(t);
        if (next && t < length - 0.02) video.currentTime = Math.max(next.from, t);
        else video.pause();
      }
      playhead.style.left = pct(Math.min(t, length));
      timeText.textContent = `${fmt(keptBefore(t))} / ${fmt(keptLength(clip))}`;
    }
    function toggle() {
      if (!video.paused) return video.pause();
      const t = video.currentTime || 0;
      const here = clip.segments[segAt(t)];
      if (t >= length - 0.05 || !here.keep) {
        const to = (!here.keep && nextKept(t)) || clip.segments.find((s) => s.keep);
        if (!to) return;
        video.currentTime = to.from;
      }
      video.play().catch(() => {});
    }
    function split() {
      const t = video.currentTime || 0;
      const i = segAt(t);
      const s = clip.segments[i];
      if (t - s.from < 0.5 || s.to - t < 0.5)
        return toast("Move a bit further from the edge to split");
      clip.segments.splice(
        i,
        1,
        { from: s.from, to: t, keep: s.keep },
        { from: t, to: s.to, keep: s.keep },
      );
      picked = i + 1;
      layout();
      changed();
    }
    function toggleRemove() {
      const s = clip.segments[picked];
      if (s.keep && keptLength(clip) - (s.to - s.from) <= 0) return;
      s.keep = !s.keep;
      const merged = [];
      for (const part of clip.segments) {
        const last = merged[merged.length - 1];
        if (last && !last.keep && !part.keep) last.to = part.to;
        else merged.push({ ...part });
      }
      clip.segments = merged;
      picked = segAt(s.from + 0.001);
      layout();
      changed();
    }
    function scrub(e) {
      const r = timeline.getBoundingClientRect();
      const t = Math.min(length, Math.max(0, ((e.clientX - r.left) / r.width) * length));
      video.currentTime = t;
      if (segAt(t) !== picked) {
        picked = segAt(t);
        layout();
      }
    }
    function saveFrame() {
      if (!video.videoWidth) return;
      const c = Object.assign(document.createElement("canvas"), {
        width: video.videoWidth,
        height: video.videoHeight,
      });
      c.getContext("2d").drawImage(video, 0, 0);
      c.toBlob((blob) => blob && download(blob, fileName(clip, "png")), "image/png");
    }
    function exportVideo() {
      saveBtn.disabled = true;
      saveBtn.textContent = "Preparing";
      setTimeout(() => {
        try {
          download(mux(data, keptRanges(clip), !clip.muted), fileName(clip, "mp4"));
          saveBtn.textContent = "Downloaded";
        } catch {
          saveBtn.textContent = "Try again";
        }
        setTimeout(() => {
          saveBtn.textContent = "Download";
          layout();
        }, 1400);
      }, 30);
    }
    function close() {
      cancelAnimationFrame(raf);
      video.pause();
      video.removeAttribute("src");
      video.load();
      URL.revokeObjectURL(url);
      removeEventListener("resize", drawStrip);
      document.removeEventListener("keydown", onEditorKey, true);
      host.remove();
      closeEditor = null;
      clip.open = false;
      release(clip);
      renderClips();
    }
    function onEditorKey(e) {
      const typing = e.composedPath()[0] === nameInput;
      if (e.key === "Escape") {
        e.preventDefault();
        return typing ? nameInput.blur() : close();
      }
      if (typing) return;
      const actions = {
        " ": toggle,
        s: split,
        S: split,
        Delete: toggleRemove,
        Backspace: toggleRemove,
      };
      if (actions[e.key]) {
        e.preventDefault();
        actions[e.key]();
      }
    }
    video.addEventListener("play", () => {
      playBtn.innerHTML = icons.pause;
      playBtn.setAttribute("aria-label", "Pause");
    });
    video.addEventListener("pause", () => {
      playBtn.innerHTML = icons.play;
      playBtn.setAttribute("aria-label", "Play");
    });
    video.addEventListener("click", toggle);
    nameInput.addEventListener("input", () => {
      clip.name = nameInput.value;
      changed();
    });
    nameInput.addEventListener("blur", () => {
      if (nameInput.value.trim()) return;
      clip.name = nameInput.value = `${gameName()} clip`;
      changed();
    });
    nameInput.addEventListener("keydown", (e) => e.key === "Enter" && nameInput.blur());
    timeline.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      timeline.setPointerCapture(e.pointerId);
      scrubbing = true;
      scrub(e);
    });
    timeline.addEventListener("pointermove", (e) => scrubbing && scrub(e));
    timeline.addEventListener("pointerup", () => (scrubbing = false));
    timeline.addEventListener("pointercancel", () => (scrubbing = false));
    root.addEventListener("click", (e) => {
      const el = e.target.closest("[data-act]");
      if (!el || el.disabled) return;
      const act = el.dataset.act;
      if (act === "close") close();
      else if (act === "play") toggle();
      else if (act === "save") exportVideo();
      else if (act === "split") split();
      else if (act === "remove") toggleRemove();
      else if (act === "frame") saveFrame();
      else if (act === "sound") {
        clip.muted = video.muted = !clip.muted;
        layout();
        changed();
      } else if (act === "delete") {
        clips = clips.filter((c) => c !== clip);
        close();
        forget(clip);
        toast("Clip deleted");
      }
    });
    document.addEventListener("keydown", onEditorKey, true);
    addEventListener("resize", drawStrip);
    box.appendChild(host);
    closeEditor = close;
    layout();
    drawStrip();
    loop();
    playBtn.focus();
  }
  const panelHost = mount();
  const toastHost = mount();
  const panel = document.createElement("div");
  panel.className = "clip-panel";
  panel.inert = true;
  panel.innerHTML = `
    <div class="clip-panel-body">
      <div class="clip-panel-top">
        <strong>Clips</strong>
        <button type="button" class="clip-key" data-act="key" title="Change the save shortcut"></button>
        <button type="button" class="clip-button" data-act="save"></button>
      </div>
      <div class="clip-list"></div>
    </div>`;
  const toasts = document.createElement("div");
  toasts.className = "clip-toasts";
  toasts.setAttribute("role", "status");
  panelHost.shadowRoot.append(panel);
  toastHost.shadowRoot.append(toasts);
  box.append(panelHost, toastHost);
  const panelBody = panel.querySelector(".clip-panel-body");
  const keyBtn = panel.querySelector('[data-act="key"]');
  const saveBtn = panel.querySelector('[data-act="save"]');
  const list = panel.querySelector(".clip-list");
  function render() {
    const live = rec.on && rec.frames.length > 0;
    keyBtn.innerHTML = capturing ? "Press a key" : "Shortcut <kbd></kbd>";
    keyBtn.querySelector("kbd")?.append(prefs.key);
    keyBtn.classList.toggle("is-waiting", capturing);
    saveBtn.textContent = !canRecord
      ? "Not supported here"
      : rec.skipped
        ? "clips are off for tools"
        : live
        ? "Save last 30s"
        : "Waiting for game";
    saveBtn.disabled = !live;
  }
  function renderClips() {
    list.textContent = "";
    list.hidden = !clips.length;
    for (const clip of clips) {
      const item = document.createElement("button");
      item.type = "button";
      item.className = "clip-item";
      item.innerHTML = `
        <span class="clip-item-media"><img alt=""><video muted playsinline loop></video><em></em></span>
        <span class="clip-item-text"><b></b></span>`;
      const img = item.querySelector("img");
      const preview = item.querySelector("video");
      img.src = clip.thumb;
      item.querySelector("em").textContent = fmt(keptLength(clip) || clip.duration);
      item.querySelector("b").textContent = clip.name;
      preview.muted = true;
      let hovering = false;
      item.addEventListener("pointerenter", async () => {
        hovering = true;
        const src = await previewOf(clip);
        if (!hovering || !src) return;
        if (preview.src !== src) preview.src = src;
        preview.playbackRate = 2.5;
        preview.play().then(
          () => hovering && item.classList.add("is-previewing"),
          () => {},
        );
      });
      item.addEventListener("pointerleave", () => {
        hovering = false;
        item.classList.remove("is-previewing");
        preview.pause();
        if (preview.readyState) preview.currentTime = 0;
      });
      item.addEventListener("click", () => openEditor(clip));
      list.appendChild(item);
    }
    if (isOpen()) fitPanel();
  }
  function positions() {
    return new Map([...toasts.children].map((el) => [el, el.getBoundingClientRect().top]));
  }
  function slideFrom(before) {
    for (const [el, top] of before) {
      if (!el.isConnected || el.leaving) continue;
      const dy = top - el.getBoundingClientRect().top;
      if (dy)
        el.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], {
          duration: 220,
          easing: "cubic-bezier(.2, .8, .2, 1)",
        });
    }
  }
  function dismiss(el, dy = 0) {
    if (el.leaving) return;
    el.leaving = true;
    clearTimeout(el.timer);
    el.style.pointerEvents = "none";
    const out = el.animate(
      [
        { opacity: 1, transform: `translateY(${dy}px)` },
        { opacity: 0, transform: "translateX(24px)" },
      ],
      { duration: 220, easing: "cubic-bezier(.4, 0, 1, 1)", fill: "forwards" },
    );
    out.onfinish = () => {
      const before = positions();
      el.remove();
      slideFrom(before);
    };
  }
  function toast(text, action, onAction) {
    const el = document.createElement("div");
    el.className = "clip-toast";
    el.innerHTML = "<span></span>";
    el.firstChild.textContent = text;
    if (action) {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = action;
      b.addEventListener("click", () => {
        dismiss(el);
        onAction();
      });
      el.appendChild(b);
    }
    const before = positions();
    toasts.prepend(el);
    el.animate(
      [
        { opacity: 0, transform: "translateX(24px)" },
        { opacity: 1, transform: "none" },
      ],
      { duration: 240, easing: "cubic-bezier(.2, .8, .2, 1)" },
    );
    const live = [...toasts.children].filter((t) => !t.leaving);
    for (const extra of live.slice(MAX_TOASTS)) {
      dismiss(extra, before.get(extra) - extra.getBoundingClientRect().top);
      before.delete(extra);
    }
    slideFrom(before);
    el.timer = setTimeout(() => dismiss(el), 4000);
  }
  function clearToasts() {
    for (const el of toasts.children) dismiss(el);
  }
  function captureKey() {
    capturing = true;
    render();
    const done = () => {
      capturing = false;
      document.removeEventListener("keydown", grab, true);
      render();
    };
    function grab(e) {
      e.preventDefault();
      e.stopPropagation();
      if (e.key === "Escape") return done();
      const combo = comboOf(e);
      if (!combo || combo === "Tab" || combo === "Enter") return;
      prefs.key = combo;
      savePrefs();
      done();
      toast(window.lang?.t("clips.shortcutSet", { key: combo }, "Shortcut set to {key}") || `Shortcut set to ${combo}`);
    }
    document.addEventListener("keydown", grab, true);
  }
  const isOpen = () => panel.classList.contains("is-open");
  const fitPanel = () => box.style.setProperty("--clips-h", `${panelBody.offsetHeight}px`);
  function openPanel() {
    render();
    renderClips();
    const bar = box.querySelector(".bottom-bar");
    if (bar) box.style.setProperty("--clips-bar", getComputedStyle(bar).backgroundColor);
    panel.classList.add("is-open");
    box.classList.add("clips-open");
    fitPanel();
    panel.inert = false;
    btn.setAttribute("aria-expanded", "true");
  }
  function closePanel() {
    if (!isOpen()) return;
    panel.classList.remove("is-open");
    box.classList.remove("clips-open");
    box.style.setProperty("--clips-h", "0px");
    panel.inert = true;
    btn.setAttribute("aria-expanded", "false");
  }
  btn.setAttribute("aria-haspopup", "dialog");
  btn.setAttribute("aria-expanded", "false");
  btn.addEventListener("click", () => (isOpen() ? closePanel() : openPanel()));
  addEventListener("resize", () => isOpen() && fitPanel());
  document.addEventListener("fullscreenchange", closePanel);
  panel.addEventListener("click", (e) => {
    const el = e.target.closest("[data-act]");
    if (!el || el.disabled) return;
    if (el.dataset.act === "save") saveClip();
    else if (el.dataset.act === "key") captureKey();
    render();
  });
  document.addEventListener("pointerdown", (e) => {
    wake();
    const path = e.composedPath();
    if (isOpen() && !capturing && !path.includes(panel) && !path.includes(btn)) closePanel();
  });
  document.addEventListener("keydown", (e) => {
    wake();
    if (e.key === "Escape" && isOpen() && !capturing) closePanel();
    else onKey(e);
  });
  setInterval(hookFrames, 50);
  setInterval(render, 1000);
  hookFrames();
  render();
  loadClips();
  if (canRecord) start();
})();
