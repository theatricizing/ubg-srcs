(function () {
  var frames = new WeakMap();
  var KEY = "siteMuted";
  var OLD_KEY = "truffledMuted";
  function savedMuted() {
    try {
      var v = localStorage.getItem(KEY);
      if (v === null) {
        v = localStorage.getItem(OLD_KEY);
        if (v !== null) {
          localStorage.setItem(KEY, v);
          localStorage.removeItem(OLD_KEY);
        }
      }
      return v === "true";
    } catch {
      return false;
    }
  }
  function saveMuted(muted) {
    try {
      localStorage.setItem(KEY, String(muted));
    } catch {}
  }
  function stateFor(frame) {
    var state = frames.get(frame);
    if (!state) {
      state = { muted: false, timer: 0, loadBound: false };
      frames.set(frame, state);
    }
    return state;
  }
  function eachFrame(frame, fn) {
    try {
      var win = frame.contentWindow;
      var doc = frame.contentDocument || win.document;
      if (!win || !doc) return false;
      fn(win, doc);
      return true;
    } catch {
      return false;
    }
  }
  function markMedia(el, muted) {
    if (muted) {
      if (!el.muted) el.dataset.siteMuted = "true";
      el.muted = true;
      return;
    }
    if (el.dataset.siteMuted === "true") {
      el.muted = false;
      delete el.dataset.siteMuted;
    }
  }
  function muteNodes(doc, muted) {
    var els = doc.querySelectorAll("audio, video");
    for (var i = 0; i < els.length; i++) markMedia(els[i], muted);
  }
  function patchPlay(win) {
    if (win.__siteMediaPatched) return;
    win.__siteMediaPatched = true;
    try {
      var proto = win.HTMLMediaElement && win.HTMLMediaElement.prototype;
      var play = proto && proto.play;
      if (typeof play === "function" && !play.__siteWrapped) {
        proto.play = function () {
          if (win.__siteMuted) markMedia(this, true);
          return play.apply(this, arguments);
        };
        proto.play.__siteWrapped = true;
      }
    } catch {}
    try {
      var Maker = win.Audio;
      if (typeof Maker === "function" && !Maker.__siteWrapped) {
        var Wrapped = function () {
          var el = new Maker(...[].slice.call(arguments));
          if (win.__siteMuted) markMedia(el, true);
          return el;
        };
        Wrapped.prototype = Maker.prototype;
        Object.setPrototypeOf(Wrapped, Maker);
        Wrapped.__siteWrapped = true;
        win.Audio = Wrapped;
      }
    } catch {}
  }
  function remember(win, context) {
    win.__siteAudioContexts = win.__siteAudioContexts || [];
    if (!context || win.__siteAudioContexts.indexOf(context) !== -1) return;
    win.__siteAudioContexts.push(context);
    if (win.__siteMuted) quietContext(context, true);
  }
  function patchContexts(win) {
    if (win.__siteAudioPatched) return;
    win.__siteAudioPatched = true;
    win.__siteAudioContexts = win.__siteAudioContexts || [];
    wrapMaker(win, "AudioContext");
    wrapMaker(win, "webkitAudioContext");
    var Base = win.BaseAudioContext || win.AudioContext;
    if (!Base || !Base.prototype) return;
    try {
      var Top = win.AudioContext || win.webkitAudioContext;
      var resume = Top && Top.prototype && Top.prototype.resume;
      if (typeof resume === "function") {
        Top.prototype.resume = function () {
          remember(win, this);
          if (win.__siteMuted) {
            this.__siteSuspended = true;
            return Promise.resolve();
          }
          return resume.apply(this, arguments);
        };
      }
      var methods = ["createBufferSource", "createOscillator", "createMediaElementSource"];
      for (var i = 0; i < methods.length; i++) {
        hookMethod(win, Base, methods[i]);
      }
      var Source = win.AudioScheduledSourceNode;
      if (Source && Source.prototype && Source.prototype.start) {
        var start = Source.prototype.start;
        Source.prototype.start = function () {
          remember(win, this.context);
          if (this.context) this.context.__sitePlayed = true;
          return start.apply(this, arguments);
        };
      }
    } catch {}
  }
  function hookMethod(win, Base, name) {
    var original = Base.prototype[name];
    if (typeof original !== "function") return;
    Base.prototype[name] = function () {
      remember(win, this);
      return original.apply(this, arguments);
    };
  }
  function wrapMaker(win, name) {
    var Original = win[name];
    if (typeof Original !== "function" || Original.__siteWrapped) return;
    try {
      var Wrapped = function () {
        var context = new Original(...[].slice.call(arguments));
        remember(win, context);
        return context;
      };
      Wrapped.prototype = Original.prototype;
      Object.setPrototypeOf(Wrapped, Original);
      Wrapped.__siteWrapped = true;
      win[name] = Wrapped;
    } catch {}
  }
  function quietContext(context, muted) {
    if (!context || typeof context.suspend !== "function" || typeof context.resume !== "function")
      return;
    try {
      if (muted && context.state !== "closed") {
        context.__siteSuspended = true;
        var p = context.suspend();
        if (p && p.catch) p.catch(function () {});
      } else if (!muted && context.__siteSuspended && context.state !== "closed") {
        context.__siteSuspended = false;
        var q = context.resume();
        if (q && q.catch) q.catch(function () {});
      }
    } catch {}
  }
  function quietKnownGlobals(win, muted) {
    try {
      if (win.Howler && win.Howler.mute) win.Howler.mute(muted);
    } catch {}
    var list = [
      win.audioContext,
      win.Module && win.Module.audioContext,
      win.Module && win.Module.SDL2 && win.Module.SDL2.audioContext,
      win.unityInstance && win.unityInstance.Module && win.unityInstance.Module.audioContext,
      win.unityInstance && win.unityInstance.Module && win.unityInstance.Module.SDL2 && win.unityInstance.Module.SDL2.audioContext,
    ];
    if (win.__siteAudioContexts) list = list.concat(win.__siteAudioContexts);
    for (var i = 0; i < list.length; i++) quietContext(list[i], muted);
  }
  function muteTree(frame, muted) {
    var reached = false;
    eachFrame(frame, function (win, doc) {
      reached = true;
      win.__siteMuted = muted;
      patchContexts(win);
      patchPlay(win);
      muteNodes(doc, muted);
      quietKnownGlobals(win, muted);
      var kids = doc.querySelectorAll("iframe");
      for (var i = 0; i < kids.length; i++) {
        if (muteTree(kids[i], muted)) reached = true;
      }
    });
    return reached;
  }
  function watchTree(frame) {
    eachFrame(frame, function (win, doc) {
      patchContexts(win);
      patchPlay(win);
      var kids = doc.querySelectorAll("iframe");
      for (var i = 0; i < kids.length; i++) watch(kids[i]);
    });
  }
  function watch(frame) {
    if (!frame) return;
    var state = stateFor(frame);
    if (!state.loadBound) {
      state.loadBound = true;
      frame.addEventListener("load", function () {
        setTimeout(function () {
          watchTree(frame);
          var top = null;
          try {
            top = frame.ownerDocument && frame.ownerDocument.defaultView;
          } catch {}
          if (state.muted || (top && top.__siteMuted)) muteTree(frame, true);
        }, 50);
      });
    }
    watchTree(frame);
  }
  function setMuted(frame, muted) {
    if (!frame) return false;
    muted = !!muted;
    var state = stateFor(frame);
    state.muted = muted;
    watch(frame);
    var reached = muteTree(frame, muted);
    if (state.timer) {
      clearInterval(state.timer);
      state.timer = 0;
    }
    if (muted) {
      state.timer = window.setInterval(function () {
        muteTree(frame, true);
      }, 500);
    }
    return reached;
  }
  function hasSound(frame) {
    var audible = false;
    eachFrame(frame, function (win, doc) {
      var els = doc.querySelectorAll("audio, video");
      for (var i = 0; i < els.length && !audible; i++) {
        var el = els[i];
        audible = !el.paused && !el.ended && !el.muted && el.volume > 0;
      }
      if (!audible && win.__siteAudioContexts) {
        var list = win.__siteAudioContexts;
        for (var j = 0; j < list.length && !audible; j++) {
          audible = list[j].__sitePlayed && list[j].state === "running";
        }
      }
      if (!audible) {
        var kids = doc.querySelectorAll("iframe");
        for (var k = 0; k < kids.length && !audible; k++) {
          audible = hasSound(kids[k]);
        }
      }
    });
    return audible;
  }
  function paintButton(button, muted, unavailable) {
    if (!button) return;
    var image = button.querySelector("img");
    var icon = button.querySelector("i");
    button.disabled = !!unavailable;
    if (muted) {
      button.classList.add("is-muted");
    } else {
      button.classList.remove("is-muted");
    }
    button.setAttribute("aria-pressed", muted ? "true" : "false");
    button.title = muted ? "Unmute page" : "Mute page";
    button.setAttribute("aria-label", button.title);
    if (image) {
      image.src = muted ? "/png/nosound.svg" : "/png/sound.svg";
      image.alt = "";
      return;
    }
    if (icon) {
      icon.className = muted ? "fa-solid fa-volume-xmark" : "fa-solid fa-volume-high";
    }
  }
  function hookFrameButton() {
    var button = document.getElementById("view-mute");
    var frame = document.getElementById("vf") || document.getElementById("view-alt");
    if (!button || !frame) return;
    var muted = savedMuted();
    watch(frame);
    if (muted) setMuted(frame, true);
    paintButton(button, muted);
    button.addEventListener("click", function (event) {
      event.preventDefault();
      muted = !muted;
      saveMuted(muted);
      setMuted(frame, muted);
      paintButton(button, muted);
    });
  }
  function forTabs(options) {
    function tab() {
      return (options.getActiveTab && options.getActiveTab()) || null;
    }
    function off(t) {
      t = t || tab();
      return !t || (options.isInternalUrl && options.isInternalUrl(t.url));
    }
    function apply(t) {
      t = t || tab();
      if (!t || !t.frame || off(t)) return;
      setMuted(t.frame, !!t.muted);
    }
    function update() {
      var t = tab();
      paintButton(options.button, !!(t && t.muted), off(t));
    }
    function set(t, muted) {
      if (off(t)) return;
      t.muted = !!muted;
      if (t.muted) t.audible = false;
      apply(t);
      if (options.renderTabs) options.renderTabs();
      update();
    }
    if (options.button) {
      options.button.addEventListener("click", function () {
        var t = tab();
        set(t, !(t && t.muted));
      });
    }
    update();
    return { apply: apply, set: set, update: update, watch: watch, hasSound: hasSound };
  }
  window.siteAudio = {
    hasSound: hasSound,
    proxy: forTabs,
    setButton: paintButton,
    setMuted: setMuted,
    watch: watch,
  };
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", hookFrameButton, { once: true });
  } else {
    hookFrameButton();
  }
})();
