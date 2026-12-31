(function () {
  if (window.__scGame || /^\/(?:games|gamefile|f)\//i.test(location.pathname)) return;
  if (window.__scenc) return;
  var game = !!window.__scGame;
  var off = false;
  try {
    off = localStorage.getItem("scPlain") === "1";
  } catch (e) {}
  var gameStyle = null;
  var fontRules = '.sc-f{font-family:"ScSans",sans-serif!important;text-transform:none!important;font-variant:normal!important;font-variant-caps:normal!important}.sc-f::before,.sc-f::after{font-family:var(--sc-pf,inherit)!important}';
  if (!off) {
    var faces = "";
    ["400", "500", "600"].forEach(function (w) {
      faces +=
        '@font-face{font-family:"ScSans";font-weight:' +
        w +
        ';font-style:normal;font-display:block;src:url("' +
        location.origin +
        "/fonts/sc-" +
        w +
        '.woff2") format("woff2")}';
    });
    gameStyle = document.createElement("style");
    gameStyle.textContent = faces + fontRules;
    (document.head || document.documentElement).appendChild(gameStyle);
  }
  try {
    var cached = !game && JSON.parse(localStorage.getItem("siteVarsCache") || "null");
    if (cached && cached.css && !document.getElementById("site-vars")) {
      var vars = document.createElement("style");
      vars.id = "site-vars";
      vars.textContent = cached.css;
      document.head.appendChild(vars);
      if (cached.theme) document.documentElement.dataset.theme = cached.theme;
    }
  } catch (e) {}
  var MAP = {"!":"A","#":"!","$":"Q","%":"_","(":"k",")":"~","*":"p","+":"r",",":"U","-":"7",".":"C","/":"1","0":"P","1":"0","2":"|","3":"z","4":"F","5":":","6":"a","7":"J","8":"X","9":"M",":":"m",";":"4","=":"T","?":"6","@":"8","A":"]","B":"/","C":"K","D":"@","E":"-","F":"{","G":"=","H":"i","I":"f","J":"(","K":"e","L":"5","M":"c","N":"b","O":"}","P":"q","Q":")","R":"G","S":"`","T":"V","U":"O","V":"y","W":"D","X":"Y","Y":"3","Z":"9","[":"h","\\":"R","]":"H","^":"2","_":"s","`":"w","a":"L","b":"n","c":"#","d":"S","e":"v","f":"o","g":"\\","h":"j","i":"W","j":"$","k":"E","l":",","m":"%","n":"l","o":"g","p":"*","q":"u","r":"[","s":".","t":";","u":"I","v":"t","w":"+","x":"Z","y":"?","z":"^","{":"N","|":"B","}":"d","~":"x"};
  var DEC = {};
  for (var k in MAP) DEC[MAP[k]] = k;
  function enc(s) {
    var out = "";
    s = String(s == null ? "" : s);
    if (off) return s;
    for (var i = 0; i < s.length; i++) out += MAP[s[i]] || s[i];
    return out;
  }
  function glue(s) {
    return s.replace(/(\S)(?=\S)/g, "$1⁠");
  }
  function dec(s) {
    var out = "";
    s = String(s == null ? "" : s);
    if (off) return s;
    s = s.replace(/⁠/g, "");
    for (var i = 0; i < s.length; i++) out += DEC[s[i]] || s[i];
    return out;
  }
  window.__scenc = enc;
  window.__scdec = dec;
  var SKIP =
    "head,title,script,style,noscript,textarea,input,select,option,optgroup,datalist,#cloakcover,.lite-console,.ext-id-line,[data-noscramble]";
  var dataDesc = Object.getOwnPropertyDescriptor(CharacterData.prototype, "data");
  var getData = dataDesc.get;
  var setData = dataDesc.set;
  var done = new WeakMap();
  function skipped(node) {
    var p = node.parentNode;
    if (p && p.nodeType === 11 && p.host) p = p.host;
    if (!p || p.nodeType !== 1) return true;
    try {
      return !!p.closest(SKIP);
    } catch (e) {
      return true;
    }
  }
  var gameCase = new WeakMap();
  function gameFont(el) {
    if (!el || el.nodeType !== 1 || gameCase.has(el)) return;
    var tt = "";
    try {
      var cs = getComputedStyle(el);
      tt = cs.textTransform;
      var pb = getComputedStyle(el, "::before").content;
      var pa = getComputedStyle(el, "::after").content;
      if ((pb && pb !== "none" && pb !== "normal") || (pa && pa !== "none" && pa !== "normal"))
        el.style.setProperty("--sc-pf", cs.fontFamily);
    } catch (e) {}
    gameCase.set(el, tt);
    el.classList.add("sc-f");
    el.style.setProperty("font-family", off ? "Arial,Helvetica,sans-serif" : '"ScSans",sans-serif', "important");
  }
  function recase(s, el) {
    var tt = "";
    try {
      tt = game ? (off ? "" : gameCase.get(el) || "") : getComputedStyle(el).getPropertyValue("--sc-tt").trim();
    } catch (e) {}
    if (tt === "uppercase") return s.toUpperCase();
    if (tt === "lowercase") return s.toLowerCase();
    if (tt === "capitalize")
      return s.replace(/(^|\s)(\S)/g, function (m, a, b) {
        return a + b.toUpperCase();
      });
    return s;
  }
  function scramble(node) {
    var cur = getData.call(node);
    var prev = done.get(node);
    if (prev === cur || skipped(node)) return;
    var el = node.parentNode;
    if (el && el.nodeType === 11) el = el.host;
    if (!cur.trim()) {
      done.set(node, cur);
      return;
    }
    gameFont(el);
    var out =
      prev && cur.indexOf(prev) === 0
        ? prev + enc(recase(cur.slice(prev.length), el))
        : enc(recase(cur, el));
    if (out !== cur) setData.call(node, out);
    done.set(node, out);
  }
  var ATTRS = game ? ["alt", "aria-label"] : ["data-name", "data-search-names", "data-library", "data-i18n", "data-i18n-placeholder", "data-i18n-aria-label", "data-i18n-title", "data-i18n-alt", "alt", "aria-label"];
  var DATASET = {
    name: "data-name",
    searchNames: "data-search-names",
    library: "data-library",
    i18n: "data-i18n",
    i18nPlaceholder: "data-i18n-placeholder",
    i18nAriaLabel: "data-i18n-aria-label",
    i18nTitle: "data-i18n-title",
    i18nAlt: "data-i18n-alt",
  };
  var getAttr = Element.prototype.getAttribute;
  var setAttr = Element.prototype.setAttribute;
  var attrDone = new WeakMap();
  function scrambleAttr(el, name) {
    if (off || name === "aria-label") return;
    var cur = getAttr.call(el, name);
    if (cur == null) return;
    var seen = attrDone.get(el);
    if (seen && seen[name] === cur) return;
    try {
      if (el.closest("head")) return;
    } catch (e) {}
    var out = name === "data-name" ? glue(enc(cur)) : enc(cur);
    if (!seen) attrDone.set(el, (seen = {}));
    seen[name] = out;
    if (out !== cur) setAttr.call(el, name, out);
  }
  function plainAttr(el, name, v) {
    var seen = el && attrDone.get(el);
    return seen && v != null && seen[name] === v ? dec(v) : v;
  }
  function walk(node) {
    if (node.nodeType === 3) return scramble(node);
    if (node.nodeType === 8) {
      if (game && document.readyState === "loading" && node.parentNode) node.parentNode.removeChild(node);
      return;
    }
    if (node.nodeType !== 1 && node.nodeType !== 11) return;
    if (node.nodeType === 1) {
      if (node.tagName === "SCRIPT") return cleanScript(node);
      for (var a = 0; a < ATTRS.length; a++) scrambleAttr(node, ATTRS[a]);
      if (node.matches(SKIP)) return;
    }
    var kids = Array.prototype.slice.call(node.childNodes);
    for (var i = 0; i < kids.length; i++) walk(kids[i]);
  }
  function plain(node) {
    var v = getData.call(node);
    return done.get(node) === v ? dec(v) : v;
  }
  function hook(proto, prop, getter) {
    var d = Object.getOwnPropertyDescriptor(proto, prop);
    if (!d || !d.get) return;
    Object.defineProperty(proto, prop, {
      get: function () {
        return getter.call(this, d.get);
      },
      set: d.set,
      enumerable: d.enumerable,
      configurable: true,
    });
  }
  hook(CharacterData.prototype, "data", function (orig) {
    return this.nodeType === 3 ? plain(this) : orig.call(this);
  });
  hook(Node.prototype, "nodeValue", function (orig) {
    if (this.nodeType === 3) return plain(this);
    if (this.nodeType === 2) return plainAttr(this.ownerElement, this.name, orig.call(this));
    return orig.call(this);
  });
  hook(Attr.prototype, "value", function (orig) {
    return plainAttr(this.ownerElement, this.name, orig.call(this));
  });
  Element.prototype.getAttribute = function (name) {
    var v = getAttr.call(this, name);
    return plainAttr(this, String(name).toLowerCase(), v);
  };
  hook(HTMLImageElement.prototype, "alt", function (orig) {
    return plainAttr(this, "alt", orig.call(this));
  });
  hook(Element.prototype, "ariaLabel", function (orig) {
    return plainAttr(this, "aria-label", orig.call(this));
  });
  var maps = new WeakMap();
  hook(HTMLElement.prototype, "dataset", function (orig) {
    var p = maps.get(this);
    if (p) return p;
    var el = this;
    p = new Proxy(orig.call(this), {
      get: function (t, k) {
        var v = t[k];
        return typeof k === "string" && DATASET[k] ? plainAttr(el, DATASET[k], v) : v;
      },
      set: function (t, k, v) {
        t[k] = v;
        return true;
      },
    });
    maps.set(this, p);
    return p;
  });
  hook(Text.prototype, "wholeText", function (orig) {
    var v = orig.call(this);
    return done.has(this) ? dec(v) : v;
  });
  hook(Node.prototype, "textContent", function (orig) {
    if (this.nodeType === 3) return plain(this);
    if (this.nodeType !== 1 && this.nodeType !== 11) return orig.call(this);
    var w = document.createTreeWalker(this, NodeFilter.SHOW_TEXT);
    var out = "";
    for (var n = w.nextNode(); n; n = w.nextNode()) out += plain(n);
    return out;
  });
  hook(HTMLElement.prototype, "innerText", function (orig) {
    var v = orig.call(this);
    return this.matches(SKIP) || this.querySelector(SKIP) ? v : dec(v);
  });
  var cloneNode = Node.prototype.cloneNode;
  function adopt(src, copy) {
    var show = NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT;
    var a = document.createTreeWalker(src, show);
    var b = document.createTreeWalker(copy, show);
    for (var n = a.currentNode, m = b.currentNode; n && m; n = a.nextNode(), m = b.nextNode()) {
      if (n.nodeType === 3) {
        if (done.has(n)) done.set(m, done.get(n));
        continue;
      }
      var seen = attrDone.get(n);
      if (!seen) continue;
      var c = {};
      for (var k in seen) c[k] = seen[k];
      attrDone.set(m, c);
    }
  }
  Node.prototype.cloneNode = function (deep) {
    var copy = cloneNode.call(this, deep);
    if (!off && (this.nodeType === 1 || this.nodeType === 3)) adopt(this, copy);
    return copy;
  };
  function unscrambledClone(el) {
    var copy = cloneNode.call(el, true);
    var show = NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT;
    var a = document.createTreeWalker(el, show);
    var b = document.createTreeWalker(copy, show);
    for (var n = a.currentNode, m = b.currentNode; n && m; n = a.nextNode(), m = b.nextNode()) {
      if (n.nodeType === 3) {
        if (done.has(n)) setData.call(m, plain(n));
        continue;
      }
      var seen = attrDone.get(n);
      if (!seen) continue;
      for (var k in seen) {
        var v = getAttr.call(n, k);
        if (v === seen[k]) setAttr.call(m, k, dec(v));
      }
    }
    return copy;
  }
  hook(Element.prototype, "innerHTML", function (orig) {
    return orig.call(this.nodeName === "TEMPLATE" ? this : unscrambledClone(this));
  });
  hook(Element.prototype, "outerHTML", function (orig) {
    return orig.call(unscrambledClone(this));
  });
  function cleanScript(s) {
    if (s.src) {
      var gone = function () {
        s.remove();
      };
      s.addEventListener("load", gone);
      s.addEventListener("error", gone);
    } else if (document.readyState !== "loading") {
      setTimeout(function () {
        s.remove();
      }, 0);
    }
  }
  function sweep(all) {
    var list = document.querySelectorAll(all ? "script" : "script:not([src])");
    for (var i = 0; i < list.length; i++) list[i].remove();
  }
  document.addEventListener("DOMContentLoaded", function () {
    sweep(false);
  });
  window.addEventListener("load", function () {
    sweep(true);
  });
  var obs = new MutationObserver(function (muts) {
    for (var i = 0; i < muts.length; i++) {
      var m = muts[i];
      if (m.type === "characterData") {
        if (m.target.nodeType === 3) scramble(m.target);
      } else if (m.type === "attributes") {
        scrambleAttr(m.target, m.attributeName);
      } else {
        var added = m.addedNodes;
        for (var j = 0; j < added.length; j++) walk(added[j]);
      }
    }
    obs.takeRecords();
  });
  var watch = {
    childList: true,
    characterData: true,
    subtree: true,
    attributes: true,
    attributeFilter: ATTRS,
  };
  var roots = [document];
  var attach = Element.prototype.attachShadow;
  if (attach)
    Element.prototype.attachShadow = function (init) {
      var root = attach.call(this, init);
      roots.push(root);
      var style = document.createElement("style");
      style.textContent = fontRules;
      root.appendChild(style);
      try {
        obs.observe(root, watch);
        walk(root);
      } catch (e) {}
      return root;
    };
  walk(document.body || document.documentElement);
  obs.observe(document, watch);
  function plainFont() {
    roots.forEach(function (root) {
      root.querySelectorAll(".sc-f").forEach(function (el) {
        el.style.setProperty("font-family", "Arial,Helvetica,sans-serif", "important");
      });
    });
    var css = '.sc-f{font-family:Arial,Helvetica,sans-serif!important}.legal-links__divider::before{content:"/"!important}';
    ["400", "500", "600", "700"].forEach(function (w) {
      css +=
        '@font-face{font-family:"Poppins";font-style:normal;font-weight:' +
        w +
        ';src:local("Arial"),local("ArialMT"),local("Helvetica"),local("Arimo"),local("Liberation Sans"),local("Roboto"),local("Segoe UI"),local("DejaVu Sans")}';
    });
    var st = document.createElement("style");
    st.textContent = css;
    document.documentElement.appendChild(st);
  }
  function unscramble(root) {
    var w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    for (var n = w.currentNode; n; n = w.nextNode()) {
      if (n.nodeType === 3) {
        var v = getData.call(n);
        if (done.get(n) === v) {
          var p = dec(v);
          setData.call(n, p);
          done.set(n, p);
        }
        continue;
      }
      var seen = attrDone.get(n);
      if (!seen) continue;
      for (var a in seen) {
        if (getAttr.call(n, a) !== seen[a]) continue;
        seen[a] = dec(seen[a]);
        setAttr.call(n, a, seen[a]);
      }
    }
  }
  function goPlain(remember) {
    if (off) return;
    if (remember)
      try {
        localStorage.setItem("scPlain", "1");
      } catch (e) {}
    for (var i = 0; i < roots.length; i++) unscramble(roots[i]);
    off = true;
    plainFont();
  }
  function rendered() {
    var box = document.createElement("div");
    box.setAttribute("data-noscramble", "");
    box.style.cssText = "position:absolute;left:-9999px;top:0;visibility:hidden;white-space:pre";
    var spans = ["i", "W", "j", "M"].map(function (c) {
      var s = document.createElement("span");
      s.style.cssText = "font:400 40px ScSans,monospace!important";
      s.appendChild(document.createTextNode(new Array(11).join(MAP[c])));
      box.appendChild(s);
      return s;
    });
    (document.body || document.documentElement).appendChild(box);
    var w = spans.map(function (s) {
      return s.getBoundingClientRect().width;
    });
    box.remove();
    if (!w[0] || !w[2]) return null;
    return w[1] / w[0] > 2 && w[3] / w[2] > 2;
  }
  function check() {
    var loads;
    try {
      if (typeof FontFace !== "function" || !document.fonts) {
        goPlain(false);
        return;
      }
      loads = ["400", "500", "600"].map(function (weight) {
        return document.fonts.load(weight + ' 16px "ScSans"');
      });
    } catch (e) {
      goPlain(false);
      return;
    }
    var settled = false;
    function result(ok) {
      if (ok === null) ok = false;
      if (ok)
        try {
          localStorage.removeItem("scPlain");
        } catch (e) {}
      else goPlain(false);
    }
    Promise.all(loads).then(
      function () {
        settled = true;
        result(rendered());
      },
      function () {
        settled = true;
        result(false);
      },
    );
    setTimeout(function () {
      if (!settled) goPlain(false);
    }, 3000);
  }
  if (off) plainFont();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", check);
  else check();
  new MutationObserver(function () {
    if (/\btranslated-(ltr|rtl)\b/.test(document.documentElement.className)) goPlain(false);
  }).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
})();
