(function () {
  var libs = {
    games: {
      source: "/js/json/g.json",
      label: "games",
      popular: [
        "Geometry Dash, Webport",
        "60 Seconds, Webport",
        "Retro Bowl",
        "Brotato Paws And Claws, Webport",
        "Balatro, Webport",
      ],
    },
    apps: {
      source: "/js/json/a.json",
      label: "apps",
      popular: ["Youtube", "Discord", "Tiktok", "AO3", "ChatGPT"],
    },
    tools: {
      source: "/js/json/t.json",
      label: "tools",
      popular: ["Play.js", "Aerogel", "Exthang3r", "Sh1mmer", "Ruffle"],
    },
  };
  function gameCodeFor(path) {
    var key = "truffled";
    var out = "";
    for (var i = 0; i < path.length; i++)
      out += String.fromCharCode(path.charCodeAt(i) ^ key.charCodeAt(i % key.length));
    var b64 = btoa(out).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    return b64.split("").reverse().join("");
  }
  class Library {
    constructor(kind) {
      this.kind = kind;
      this.config = libs[kind];
      this.items = [];
      this.suggestions = [];
      this.activeIndex = -1;
      this.searchFrame = 0;
      this.closeTimer = 0;
      this.category = "all";
      this.query = "";
      this.gallery = document.getElementById("gameGallery");
      this.input = document.getElementById("searchInput");
      this.list = document.getElementById("autocomplete");
      this.count = document.getElementById("searchCount");
      this.categorySelect = document.getElementById("libraryCategory");
      this.favorites = this.loadFavorites();
      this.lite = window.matchMedia("(max-width: 900px), (pointer: coarse)").matches;
    }
    thumb(src) {
      return src;
    }
    loadFavorites() {
      try {
        return new Set(JSON.parse(localStorage.getItem("favorites")) || []);
      } catch (e) {
        return new Set();
      }
    }
    toggleFavorite(item, button) {
      if (this.favorites.has(item.name)) this.favorites.delete(item.name);
      else this.favorites.add(item.name);
      try {
        localStorage.setItem("favorites", JSON.stringify([...this.favorites]));
      } catch (e) {}
      button.classList.toggle("is-on", this.favorites.has(item.name));
      if (this.category === "favorites") {
        this.render();
        this.updateCount();
      }
    }
    async init() {
      if (!this.config || !this.gallery || !this.input || !this.list || !this.count) return;
      this.showPlaceholders();
      try {
        const response = await fetch(this.config.source, { cache: "no-store" });
        if (!response.ok) throw new Error(this.config.source + " returned " + response.status);
        const data = await response.json();
        const jspi = typeof WebAssembly == "object" && typeof WebAssembly.Suspending == "function";
        this.items = (data.games || data.apps || []).filter((item) => jspi || !item.jspi);
        this.bindCategories();
        this.render();
        this.bindSearch();
        this.updateCount();
      } catch (error) {
        console.error("library load failed", error);
        this.showError(this.translate("error.refresh", {}, "refresh to fix"));
      }
    }
    showPlaceholders() {
      if (this.gallery.children.length) return;
      this.gallery.setAttribute("aria-busy", "true");
      this.fillPlaceholders();
      this.placeholderResize = () => this.fillPlaceholders();
      window.addEventListener("resize", this.placeholderResize);
    }
    fillPlaceholders() {
      const make = () => {
        const card = document.createElement("div");
        card.className = "game is-loading is-placeholder";
        card.setAttribute("aria-hidden", "true");
        const link = document.createElement("div");
        link.className = "game-link";
        card.appendChild(link);
        return card;
      };
      const first = make();
      this.gallery.replaceChildren(first);
      const gap = parseFloat(getComputedStyle(this.gallery).rowGap) || 0;
      const width = first.offsetWidth + gap;
      const height = first.offsetHeight + gap;
      let count = 24;
      if (width > gap && height > gap) {
        const cols = Math.max(1, Math.floor((this.gallery.clientWidth + gap) / width));
        const rows = Math.max(1, Math.ceil((window.innerHeight - first.getBoundingClientRect().top + gap) / height));
        count = cols * rows;
      }
      const frag = document.createDocumentFragment();
      for (let i = 1; i < count; i++) frag.appendChild(make());
      this.gallery.appendChild(frag);
    }
    render() {
      window.removeEventListener("resize", this.placeholderResize);
      const frag = document.createDocumentFragment();
      this.gallery.replaceChildren();
      this.gallery.setAttribute("aria-busy", "true");
      if (this.kind === "games") {
        if (this.category === "all" || this.category === "games") {
          frag.append(this.createSuggestionCard(), this.createRandomCard());
        }
      }
      this.getVisibleItems().forEach((item, index) => {
        frag.appendChild(this.createCard(item, index));
      });
      this.gallery.appendChild(frag);
      this.filterOldCards();
      this.gallery.setAttribute("aria-busy", "false");
      if (this.category === "favorites" && !this.favorites.size) {
        this.showError("no favorites yet, click the star on a game to add it");
      }
    }
    getDisplayName(item) {
      if (item.translationKey) return this.translate(item.translationKey, {}, item.name);
      const name = String((item && item.name) || "").trim();
      return this.kind === "games" ? name.replace(/,\s*webport$/i, "") : name;
    }
    createSuggestionCard() {
      return this.createCard(
        {
          name: "Game Suggestions",
          url: "https://discord.com/channels/1400743472205398088/1412911144913604618",
          thumbnail: "/png/games/forms.webp",
          direct: true,
          special: true,
          translationKey: "library.gameSuggestions",
        },
        0,
      );
    }
    createRandomCard() {
      const item = {
        name: "Random game",
        url: "#",
        thumbnail: "/png/gif/random.gif",
        direct: true,
        special: true,
        translationKey: "library.randomGame",
      };
      const card = this.createCard(item, 1);
      card.querySelector("a").addEventListener("click", (event) => {
        event.preventDefault();
        const items = this.getVisibleItems();
        const game = items[Math.floor(Math.random() * items.length)];
        if (game) this.open(game);
      });
      return card;
    }
    createCard(item, index) {
      const card = document.createElement("div");
      card.className = "game is-loading";
      card.dataset.name = item.name || "";
      card.dataset.searchNames = this.getNames(item).join("\n");
      card.setAttribute("aria-busy", "true");
      const link = document.createElement("a");
      link.className = "game-link";
      link.href = this.getDestination(item);
      link.dataset.name = item.name || "";
      if (!item.special) {
        link.addEventListener("click", (event) => {
          event.preventDefault();
          this.open(item);
        });
      }
      const media = this.createMedia(item, index, () => {
        card.classList.remove("is-loading");
        card.setAttribute("aria-busy", "false");
      });
      link.appendChild(media);
      const title = document.createElement("h3");
      title.className = "old-theme-card-title";
      title.textContent = this.getDisplayName(item);
      link.appendChild(title);
      card.appendChild(link);
      if (this.kind === "games" && !item.special) {
        const star = document.createElement("button");
        star.type = "button";
        star.className = "fav";
        star.innerHTML =
          '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z"/></svg>';
        star.title = "favorite";
        star.setAttribute("aria-label", "favorite");
        star.classList.toggle("is-on", this.favorites.has(item.name));
        star.addEventListener("click", (event) => {
          event.preventDefault();
          event.stopPropagation();
          this.toggleFavorite(item, star);
        });
        card.appendChild(star);
      }
      return card;
    }
    createMedia(item, index, ready) {
      const video = item.mediaType === "video";
      const media = video ? document.createElement("video") : document.createElement("img");
      media.className = "game-thumbnail";
      if (video) {
        media.autoplay = true;
        media.muted = true;
        media.loop = true;
        media.playsInline = true;
        media.preload = index < 12 ? "auto" : "metadata";
        media.addEventListener("loadeddata", ready, { once: true });
      } else {
        media.alt = item.name || "";
        media.loading = index < 12 ? "eager" : "lazy";
        media.decoding = "async";
        media.addEventListener("load", ready, { once: true });
        media.addEventListener("error", () => {
          const full = item.thumbnail || "/png/logo.png";
          if (media.getAttribute("src") !== full && !media.dataset.fullTried) {
            media.dataset.fullTried = "true";
            media.src = full;
            return;
          }
          if (media.dataset.fallbackApplied === "true") {
            ready();
            return;
          }
          media.dataset.fallbackApplied = "true";
          media.src = "/png/logo.png";
        });
      }
      media.src = (video ? item.thumbnail : this.thumb(item.thumbnail)) || "/png/logo.png";
      if (!video && media.complete && media.naturalWidth) queueMicrotask(ready);
      return media;
    }
    getNames(item) {
      return [item.name].concat(item.altNames || []).filter(Boolean).map((n) => this.normalize(n));
    }
    getVisibleItems() {
      if (this.kind !== "games") return this.items;
      if (this.category === "all") {
        return this.items
          .filter((item) => this.favorites.has(item.name))
          .concat(this.items.filter((item) => !this.favorites.has(item.name)));
      }
      if (this.category === "favorites") {
        return this.items.filter((item) => this.favorites.has(item.name));
      }
      if (this.category === "proxied") {
        return this.items.filter((item) => item.category === "proxied");
      }
      if (this.category === "games") {
        return this.items.filter((item) => !Object.prototype.hasOwnProperty.call(item, "category"));
      }
      if (this.category === "webports") {
        return this.items.filter((item) => item.tags && item.tags.includes("webport"));
      }
      return [];
    }
    bindCategories() {
      if (this.kind !== "games" || !this.categorySelect) return;
      this.categorySelect.addEventListener("change", () => {
        this.category = this.categorySelect.value;
        this.input.value = "";
        this.query = "";
        this.hideSuggestions();
        this.render();
        this.updateCount();
      });
    }
    normalize(value) {
      return String(value || "")
        .normalize("NFKD")
        .replace(/[̀-ͯ]/g, "")
        .replace(/[^a-z0-9]+/gi, " ")
        .trim()
        .toLowerCase();
    }
    search(query) {
      const norm = this.normalize(query);
      const terms = norm.split(" ").filter(Boolean);
      if (!terms.length) return [];
      return this.getVisibleItems()
        .map((item, sourceIndex) => {
          const names = this.getNames(item);
          const combined = names.join(" ");
          if (!terms.every((term) => combined.includes(term))) return null;
          let score = 80 + sourceIndex / 10000;
          names.forEach((name, nameIndex) => {
            let rank = 60;
            if (name === norm) rank = 0;
            else if (name.startsWith(norm)) rank = 10;
            else if (name.split(" ").some((word) => word.startsWith(norm))) rank = 20;
            else if (name.includes(norm)) rank = 30;
            else if (terms.every((term) => name.includes(term))) rank = 40;
            score = Math.min(score, rank + nameIndex * 2 + sourceIndex / 10000);
          });
          return { item, score };
        })
        .filter(Boolean)
        .sort((left, right) => left.score - right.score)
        .map((result) => result.item);
    }
    bindSearch() {
      this.input.addEventListener("input", () => {
        cancelAnimationFrame(this.searchFrame);
        this.searchFrame = requestAnimationFrame(() => this.applyQuery(this.input.value));
      });
      this.input.addEventListener("focus", () => {
        if (this.input.value.trim()) this.applyQuery(this.input.value);
        else this.showSuggestions(this.getPopular());
      });
      this.input.addEventListener("keydown", (event) => this.handleKeydown(event));
      this.list.addEventListener("pointerdown", (event) => {
        event.stopPropagation();
      });
      document.addEventListener("pointerdown", (event) => {
        if (!event.target.closest(".library-search")) this.hideSuggestions();
      });
    }
    applyQuery(value) {
      const query = value.trim();
      if (!query) {
        this.query = "";
        this.filterOldCards();
        this.updateCount();
        this.hideSuggestions();
        return;
      }
      this.query = query;
      const matches = this.search(query);
      this.filterOldCards(matches);
      this.updateCount(matches.length);
      this.showSuggestions(matches.slice(0, 8));
      this.bringSearchIntoView();
    }
    filterOldCards(matches) {
      const filtering = document.documentElement.dataset.theme === "old" && !!this.query;
      const names = filtering ? new Set((matches || this.search(this.query)).map((item) => item.name)) : null;
      Array.from(this.gallery.children).forEach((card) => {
        card.hidden = !!names && !names.has(card.dataset.name);
      });
    }
    bringSearchIntoView() {
      const top = this.count.getBoundingClientRect().bottom + window.scrollY + 24;
      if (window.scrollY <= top) return;
      window.scrollTo({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
        top: Math.max(top - 12, 0),
      });
    }
    getPopular() {
      const order = new Map(this.config.popular.map((name, index) => [name, index]));
      return this.getVisibleItems()
        .filter((item) => order.has(item.name))
        .sort((left, right) => order.get(left.name) - order.get(right.name));
    }
    showSuggestions(matches) {
      clearTimeout(this.closeTimer);
      this.list.replaceChildren();
      this.suggestions = matches;
      this.activeIndex = -1;
      this.suggestions.forEach((item, index) => {
        const row = document.createElement("button");
        row.type = "button";
        row.className = "autocomplete-item";
        row.id = "library-suggestion-" + index;
        row.setAttribute("role", "option");
        const image = document.createElement("img");
        image.src = this.thumb(item.thumbnail) || "/png/logo.png";
        image.alt = "";
        image.loading = "lazy";
        image.decoding = "async";
        image.addEventListener("error", () => {
          const full = item.thumbnail || "/png/logo.png";
          image.src = image.getAttribute("src") === full ? "/png/logo.png" : full;
        });
        const title = document.createElement("span");
        title.className = "autocomplete-item__title";
        title.textContent = this.getDisplayName(item);
        row.append(image, title);
        row.addEventListener("click", (event) => {
          event.stopPropagation();
          this.select(item);
        });
        this.list.appendChild(row);
      });
      const open = this.suggestions.length > 0;
      this.list.classList.toggle("is-open", open);
      this.input.setAttribute("aria-expanded", String(open));
    }
    hideSuggestions() {
      this.list.classList.remove("is-open");
      this.input.setAttribute("aria-expanded", "false");
      this.input.removeAttribute("aria-activedescendant");
      this.suggestions = [];
      this.activeIndex = -1;
      clearTimeout(this.closeTimer);
      this.closeTimer = setTimeout(() => {
        if (!this.list.classList.contains("is-open")) this.list.replaceChildren();
      }, 160);
    }
    handleKeydown(event) {
      if (event.key === "Escape") {
        this.hideSuggestions();
        return;
      }
      if (!this.list.classList.contains("is-open") || !this.suggestions.length) return;
      if (event.key === "ArrowDown") {
        event.preventDefault();
        this.setActive((this.activeIndex + 1) % this.suggestions.length);
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        this.setActive(this.activeIndex <= 0 ? this.suggestions.length - 1 : this.activeIndex - 1);
      } else if (event.key === "Enter") {
        event.preventDefault();
        this.select(this.suggestions[this.activeIndex] || this.suggestions[0]);
      }
    }
    setActive(index) {
      this.activeIndex = index;
      this.list.querySelectorAll(".autocomplete-item").forEach((row, rowIndex) => {
        const active = rowIndex === index;
        row.classList.toggle("is-active", active);
        row.setAttribute("aria-selected", String(active));
        if (active) {
          this.input.setAttribute("aria-activedescendant", row.id);
          row.scrollIntoView({ block: "nearest" });
        }
      });
    }
    updateCount(matches) {
      const items = this.getVisibleItems();
      if (matches == null) {
        const proxied = this.kind === "games" && this.category === "proxied";
        const key = proxied ? "library.showing.proxiedGames" : "library.showing." + this.kind;
        const label = proxied ? "proxied games" : this.config.label;
        this.count.textContent = this.translate(
          key,
          { count: items.length },
          "Showing " + items.length + " " + label,
        );
        return;
      }
      this.count.textContent = this.translate(
        matches === 1 ? "library.found.one" : "library.found.many",
        { count: matches },
        "Found " + matches + " " + (matches === 1 ? "match" : "matches") + " in " + items.length + " " + this.config.label,
      );
    }
    translate(key, values, fallback) {
      return (window.lang && window.lang.t(key, values, fallback)) || fallback;
    }
    getItemUrl(item) {
      let url = this.kind === "apps" ? item.readingsUrl : item.url;
      if (item.requiresPrefix) url = url.replace("{prefix}", sessionStorage.getItem("prefix") || "");
      if (
        this.kind !== "apps" &&
        item.mobileWrapper !== false &&
        typeof window.transformGameUrl === "function"
      ) {
        url = window.transformGameUrl(url);
      }
      if (this.kind === "apps" && !/^https?:\/\//i.test(url)) url = "https://" + url;
      return url;
    }
    getDestination(item) {
      if (item.direct) return item.url;
      const url = this.getItemUrl(item);
      if (this.kind === "apps") return "/search.html?url=" + encodeURIComponent(url);
      if (this.kind === "games" && url.includes("/games/amaze/index.html")) return url;
      const page = (item.frameType || "iframe") === "unity" ? "/unityframe.html" : "/iframe.html";
      var raw = url;
      if (this.kind === "games" && item.frameType === "proxy" &&
          new URL(url, location.href).origin !== location.origin) raw = "proxy::" + url;
      return page + "?g=" + gameCodeFor(raw);
    }
    open(item) {
      const destination = this.getDestination(item);
      if (this.kind === "apps") {
        sessionStorage.setItem("pendingProxyUrl", this.getItemUrl(item));
        sessionStorage.setItem("activeProxyBackend", "studying");
        sessionStorage.removeItem("encodedUrl");
      }
      location.assign(destination);
    }
    select(item) {
      if (!item) return;
      this.input.value = item.name || "";
      this.hideSuggestions();
      this.updateCount(1);
      this.open(item);
    }
    showError(message) {
      window.removeEventListener("resize", this.placeholderResize);
      this.gallery.replaceChildren();
      this.gallery.setAttribute("aria-busy", "false");
      const error = document.createElement("p");
      error.className = "library-error";
      error.textContent = message;
      this.gallery.appendChild(error);
    }
  }
  document.addEventListener("DOMContentLoaded", () => {
    const kind = document.body.dataset.library;
    if (!kind) return;
    const library = new Library(kind);
    library.init();
    window.addEventListener("site:themechange", () => library.filterOldCards());
    window.addEventListener("site:languagechange", () => {
      const matches = library.query ? library.search(library.query).length : undefined;
      library.updateCount(matches);
      library.render();
    });
  });
})();
