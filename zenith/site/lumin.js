const trusted = new Set(window.zenithFrame?.appOrigins);
let connecting;
let list;

function initialize() {
  if (!window.Lumin) throw new Error('The LuminSDK script did not load.');
  connecting ||= window.Lumin.init({ headless: true }).catch(error => {
    connecting = undefined;
    throw error;
  });
  return connecting;
}

async function catalog() {
  await initialize();
  const first = await window.Lumin.getGames({ page: 1, limit: 100 });
  const pageCount = Math.min(100, Math.max(1, Number(first.pages) || 1));
  const games = [...(first.games ?? [])];
  for (let page = 2; page <= pageCount; page += 4) {
    const batch = Array.from({ length: Math.min(4, pageCount - page + 1) }, (_, index) =>
      window.Lumin.getGames({ page: page + index, limit: 100 }));
    const results = await Promise.all(batch);
    for (const result of results) games.push(...(result.games ?? []));
  }
  return games.map(item => ({
    id: String(item.id ?? ''),
    title: String(item.name ?? ''),
    category: String(item.category ?? ''),
    imageToken: typeof item.image_token === 'string' ? item.image_token : '',
  }));
}

window.addEventListener('message', async event => {
  if (!trusted.has(event.origin) || event.source !== parent) return;
  const { request, action, value } = event.data ?? {};
  if (typeof request !== 'number' || !['catalog', 'play', 'cover'].includes(action)) return;
  try {
    let result;
    if (action === 'catalog') {
      list ||= catalog().catch(error => { list = undefined; throw error; });
      result = await list;
    } else {
      if (typeof value !== 'string' || value.length > 4096) throw new Error('Invalid Lumin game request.');
      await initialize();
      if (action === 'play') result = (await window.Lumin.getGameUrl(value)).url;
      else {
        const image = await window.Lumin.getImageUrl(value);
        try { result = await (await fetch(image)).blob(); }
        finally { if (image.startsWith('blob:')) URL.revokeObjectURL(image); }
      }
    }
    parent.postMessage({ request, result, zenithLumin: true }, event.origin);
  } catch {
    parent.postMessage({ request, error: 'LuminSDK is unavailable. Try again shortly.', zenithLumin: true }, event.origin);
  }
});
