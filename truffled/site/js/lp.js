(function () {
  function favicon(url) {
    try {
      return "https://www.google.com/s2/favicons?sz=64&domain_url=" + encodeURIComponent(new URL(url).origin);
    } catch (e) {
      return "";
    }
  }
  function picker(select, iconFor) {
    if (!select || select.dataset.picker) return;
    select.dataset.picker = "1";
    var box = document.createElement("div");
    box.className = "pick";
    box.innerHTML =
      '<div class="pick-btn" role="combobox" tabindex="0" aria-haspopup="listbox" aria-expanded="false"></div><div class="pick-list" role="listbox"></div>';
    select.hidden = true;
    select.style.display = "none";
    select.after(box);
    var btn = box.querySelector(".pick-btn");
    var drop = box.querySelector(".pick-list");
    var label = select.getAttribute("aria-label") || (select.labels && select.labels[0] && select.labels[0].textContent);
    if (label) btn.setAttribute("aria-label", label);
    var hover = -1;
    function icon(opt) {
      var src = iconFor(opt);
      if (!src) {
        var blank = document.createElement("i");
        blank.className = "pick-blank";
        return blank;
      }
      var img = document.createElement("img");
      img.alt = "";
      img.draggable = false;
      img.referrerPolicy = "no-referrer";
      img.onerror = function () {
        var next = opt.dataset.fallback || "";
        img.onerror = null;
        if (next && img.src !== next) {
          img.onerror = function () {
            img.style.visibility = "hidden";
          };
          img.src = next;
        } else img.style.visibility = "hidden";
      };
      img.src = src;
      return img;
    }
    function row(target, opt, blankless) {
      var name = document.createElement("span");
      name.textContent = opt ? opt.textContent : "";
      target.textContent = "";
      if (opt) {
        var ico = icon(opt);
        if (!(blankless && ico.tagName === "I")) target.appendChild(ico);
      }
      target.appendChild(name);
    }
    function items() {
      return drop.querySelectorAll(".pick-opt");
    }
    function setHover(i) {
      var all = items();
      hover = i;
      for (var n = 0; n < all.length; n++) all[n].classList.toggle("is-hover", n === i);
    }
    function mark(i) {
      var all = items();
      if (!all.length) return;
      setHover(Math.max(0, Math.min(all.length - 1, i)));
      var el = all[hover];
      if (el.offsetTop < drop.scrollTop) drop.scrollTop = el.offsetTop;
      else if (el.offsetTop + el.offsetHeight > drop.scrollTop + drop.clientHeight)
        drop.scrollTop = el.offsetTop + el.offsetHeight - drop.clientHeight;
    }
    function draw() {
      var cur = select.value;
      row(btn, select.options[select.selectedIndex] || select.options[0], true);
      drop.textContent = "";
      Array.prototype.forEach.call(select.options, function (o) {
        var el = document.createElement("div");
        el.className = "pick-opt" + (o.value === cur ? " is-on" : "");
        el.setAttribute("role", "option");
        el.setAttribute("aria-selected", String(o.value === cur));
        el.dataset.value = o.value;
        row(el, o);
        drop.appendChild(el);
      });
    }
    function open() {
      draw();
      var r = btn.getBoundingClientRect();
      var below = innerHeight - r.bottom;
      box.classList.toggle("opens-up", below < 300 && r.top > below);
      box.classList.add("is-open");
      btn.setAttribute("aria-expanded", "true");
      var all = items();
      var i = Math.max(0, select.selectedIndex);
      drop.scrollTop = 0;
      mark(i);
      if (all[i]) drop.scrollTop = Math.max(0, all[i].offsetTop - drop.clientHeight / 2 + all[i].offsetHeight / 2);
    }
    function close() {
      box.classList.remove("is-open", "opens-up");
      btn.setAttribute("aria-expanded", "false");
    }
    function pick(value) {
      close();
      if (value === select.value) return;
      select.value = value;
      select.dispatchEvent(new Event("change", { bubbles: true }));
      draw();
    }
    btn.addEventListener("click", function () {
      if (box.classList.contains("is-open")) close();
      else open();
    });
    btn.addEventListener("keydown", function (e) {
      var isOpen = box.classList.contains("is-open");
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        if (!isOpen) return open();
        mark(hover + (e.key === "ArrowDown" ? 1 : -1));
      } else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        if (!isOpen) return open();
        var el = items()[hover];
        if (el) pick(el.dataset.value);
      } else if (e.key === "Escape" || e.key === "Tab") {
        close();
      }
    });
    drop.addEventListener("pointermove", function (e) {
      var el = e.target.closest(".pick-opt");
      if (!el) return;
      var i = Array.prototype.indexOf.call(items(), el);
      if (i !== hover) setHover(i);
    });
    drop.addEventListener("click", function (e) {
      var el = e.target.closest(".pick-opt");
      if (!el) return;
      pick(el.dataset.value);
      btn.focus();
    });
    document.addEventListener("pointerdown", function (e) {
      if (!box.contains(e.target)) close();
    });
    select.addEventListener("change", draw);
    new MutationObserver(draw).observe(select, { childList: true, subtree: true, characterData: true });
    window.addEventListener("load", draw);
    window.addEventListener("site:languagechange", draw);
    draw();
  }
  var lang = document.getElementById("languageSelect");
  if (lang && window.lang) {
    lang.textContent = "";
    window.lang.languages.forEach(function (l) {
      var o = document.createElement("option");
      o.value = l.id;
      o.textContent = l.name;
      lang.appendChild(o);
    });
    lang.value = window.lang.getLanguage();
    window.addEventListener("site:languagechange", function () {
      lang.value = window.lang.getLanguage();
    });
    lang.addEventListener("change", function () {
      window.lang.setLanguage(lang.value);
    });
    picker(lang, function (o) {
      var l = window.lang.languages.find(function (x) {
        return x.id === o.value;
      });
      return l ? l.flag : "";
    });
  }
  picker(document.getElementById("searchEngineSelect"), function (o) {
    return window.searchEngines ? favicon(window.searchEngines.get(o.value).template) : "";
  });
  var cloak = document.getElementById("titleSelect");
  if (cloak) {
    var fill = function () {
      Array.prototype.forEach.call(cloak.options, function (o) {
        if (o.dataset.icon && !o.dataset.fallback) o.dataset.fallback = favicon(o.dataset.icon);
      });
    };
    new MutationObserver(fill).observe(cloak, { childList: true });
    picker(cloak, function (o) {
      return o.dataset.icon || "";
    });
  }
})();
