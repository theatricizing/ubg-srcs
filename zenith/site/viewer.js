const status = document.querySelector('.status');
const statusMessage = status.querySelector('.status-message');
const site = document.querySelector('#site');
const params = new URLSearchParams(location.search);
const relay = new URL('/resources/live/', location.origin);
relay.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
const channel = 'zenith-viewer';
const parentOrigins = new Set(window.zenithFrame?.appOrigins);
const referrer = document.referrer && new URL(document.referrer).origin;
const parentOrigin = parentOrigins.has(referrer) ? referrer : null;
const relayError = 'No configured Wisp relay is reachable';
if (params.get('motion') === 'off') document.documentElement.dataset.reduceMotion = 'true';

const v1TransportFactory = `
  const { default: LibcurlTransport } = await import('/v1/libby/index.mjs');
  class ReadyTransport extends LibcurlTransport {
    init() {
      return this.initialization ??= this.waitForWasm().finally(() => {
        this.initialization = null;
      });
    }
    async waitForWasm() {
      const deadline = Date.now() + 4000;
      for (;;) {
        try {
          await super.init();
          return;
        } catch (error) {
          if (!error.message?.startsWith('wasm not loaded yet') || Date.now() >= deadline) throw error;
          await new Promise(resolve => setTimeout(resolve, 80));
        }
      }
    }
  }
  return [ReadyTransport, '/v1/libby/index.mjs'];
`;

const adapters = {
  async sj2() {
    const { browse, currentWebsiteUrl, warmBrowser } = await import('/js/page-session/proxy.mjs')
      .catch(error => {
        if (!(error instanceof TypeError)) throw error;
        return import('/js/page-session/proxy.js');
      });
    const settings = { relay: relay.href, autoRelay: false, httpBridge: false, blocker: '', transport: 'wisp' };
    return { openView: (element, url) => browse(url, settings, element), sourceOf: currentWebsiteUrl, warm: () => warmBrowser?.(settings) };
  },
  async uv() {
    const { prepareSecondaryEngine } = await import('/js/page-engine-secondary.mjs');
    return prepareSecondaryEngine(relay.href);
  },
  async sj1() {
    const { prepareFirstEngine } = await import('/js/page-engine-v1.mjs');
    const engine = await prepareFirstEngine(relay.href);
    const connection = new globalThis.__83677.__83677Connection('/v1/mux-worker.js');
    await connection.configureBackendFactory(v1TransportFactory, [{ websocket: relay.href }]);
    return engine;
  },
};

let adapter;
let preparing;
let request = 0;
let navigationObserver;
let titleObserver;
let loadTimer;
let revealTimer;
let previousDocument;
let fragmentDestination;
let lastState;
let position = -1;
let targetPosition = null;
const trail = [];
const engineName = Object.hasOwn(adapters, params.get('engine')) ? params.get('engine') : 'sj2';

function prepare() {
  return preparing ??= adapters[engineName]().catch(error => { preparing = null; throw error; });
}

function publicAddress(value) {
  const destination = new URL(value);
  if (!['http:', 'https:'].includes(destination.protocol) || destination.username || destination.password) {
    throw new Error('Enter a public HTTP or HTTPS URL.');
  }
  const host = destination.hostname;
  if (/^(localhost(?:\.|$)|127\.|0\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2[0-9]|3[01])\.|\[)/i.test(host)) {
    throw new Error('The viewer only opens public websites.');
  }
  return destination.href;
}

function send(state) {
  if (!parentOrigin) return;
  const next = JSON.stringify(state);
  if (next === lastState) return;
  lastState = next;
  window.parent.postMessage({ channel, type: 'state', ...state }, parentOrigin);
}

function currentPage() {
  try {
    const page = site.contentWindow;
    if (page.location.origin !== location.origin) return null;
    const address = adapter?.sourceOf(site);
    if (!address) return null;
    return { address, title: page.document.title };
  } catch { return null; }
}

function observePage() {
  const document = site.contentDocument;
  if (!document || document.readyState === 'loading') return false;
  const state = currentPage();
  if (!state || (document === previousDocument && state.address !== fragmentDestination)) return false;
  if (targetPosition !== null) {
    position = targetPosition;
    trail[position] = state.address;
    targetPosition = null;
  } else if (trail[position] !== state.address) {
    trail.splice(position + 1, trail.length, state.address);
    position += 1;
  }
  clearTimeout(loadTimer);
  clearTimeout(revealTimer);
  previousDocument = null;
  fragmentDestination = null;
  status.hidden = true;
  site.hidden = false;
  send({ ...state, canGoBack: position > 0, canGoForward: position < trail.length - 1 });
  return true;
}

site.addEventListener('load', () => {
  navigationObserver?.abort();
  titleObserver?.disconnect();
  observePage();
  try {
    const page = site.contentWindow;
    if (page.location.origin !== location.origin) return;
    navigationObserver = new AbortController();
    page.navigation?.addEventListener('currententrychange', observePage, { signal: navigationObserver.signal });
    if (page.document.head) {
      titleObserver = new MutationObserver(observePage);
      titleObserver.observe(page.document.head, { subtree: true, childList: true, characterData: true });
    }
  } catch { /* A provider may prevent access to its frame. */ }
});

async function open(value, travel = null) {
  const current = ++request;
  lastState = undefined;
  navigationObserver?.abort();
  titleObserver?.disconnect();
  targetPosition = travel;
  previousDocument = site.contentDocument;
  fragmentDestination = null;
  statusMessage.textContent = 'Opening page…';
  status.removeAttribute('data-error');
  status.hidden = false;
  site.hidden = true;
  clearTimeout(loadTimer);
  clearTimeout(revealTimer);
  loadTimer = setTimeout(() => {
    clearTimeout(revealTimer);
    statusMessage.textContent = 'Still loading. You can use Reload to try again.';
  }, 16000);
  try {
    const address = publicAddress(value);
    const currentAddress = currentPage()?.address;
    if (currentAddress && address !== currentAddress && address.split('#')[0] === currentAddress.split('#')[0]) {
      fragmentDestination = address;
    }
    adapter = await prepare().catch(error => {
      if (error instanceof TypeError) throw new Error('Zenith could not load the browser engine. Refresh this tab and try again.', { cause: error });
      throw error;
    });
    if (current !== request) return;
    // Navigation promises and load events may wait for slow images or trackers.
    // Reveal the new document as soon as its DOM is ready, throughout the load window.
    const deadline = performance.now() + 16000;
    function reveal() {
      if (current !== request || status.hidden || observePage()) return;
      if (performance.now() < deadline) revealTimer = setTimeout(reveal, 50);
    }
    revealTimer = setTimeout(reveal, 50);
    try {
      await adapter.openView(site, address);
    } catch (error) {
      if (current !== request || !error.message?.startsWith(relayError)) throw error;
      statusMessage.textContent = 'Reconnecting to the relay…';
      await new Promise(resolve => setTimeout(resolve, 400));
      if (current === request) await adapter.openView(site, address);
    }
  } catch (error) {
    if (current !== request) return;
    clearTimeout(loadTimer);
    clearTimeout(revealTimer);
    status.dataset.error = '';
    statusMessage.textContent = error.message?.startsWith(relayError)
      ? 'Zenith could not connect to the relay. Try Reload.'
      : error.message || 'Zenith could not open this page.';
  }
}

window.addEventListener('message', event => {
  if (!parentOrigin || event.origin !== parentOrigin || event.source !== window.parent || event.data?.channel !== channel) return;
  const { type, address } = event.data;
  if (type === 'navigate' && typeof address === 'string') void open(address);
  if (type === 'reload') {
    const destination = currentPage()?.address || address || params.get('url');
    if (destination) void open(destination, position >= 0 ? position : null);
  }
  if (type === 'back' || type === 'forward') {
    const next = position + (type === 'back' ? -1 : 1);
    if (trail[next]) void open(trail[next], next);
  }
});

if (parentOrigin) window.parent.postMessage({ channel, type: 'ready' }, parentOrigin);
const initialUrl = params.get('url');
if (initialUrl) void open(initialUrl);
else if (parentOrigin) void prepare().then(engine => engine.warm?.()).catch(() => {});
