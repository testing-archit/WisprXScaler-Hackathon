import { mergeReferral } from './referrals.mjs';
import { loadHouseholds } from './register.mjs';
import { configureReadback } from './audio.mjs';
import { space, state, idkey, toast, ui, speechPath } from './state.mjs';
import { get, items, put, remove } from './storage.mjs';
import { render } from './screens/frame.mjs';

async function api(path, options = {}) {
  const res = await fetch('/api/' + path, {
    ...options,
    headers: { 'X-Register': space, ...options.headers },
    signal: AbortSignal.timeout(
      path.startsWith('speech') ? 350000 : path === 'suggest' ? 14000 : 7500,
    ),
  });
  if (!res.ok) {
    const err = new Error((await res.json()).error);
    err.status = res.status;
    throw err;
  }
  return res.json();
}
async function loadRegister() {
  [state.cached, state.confirmed, state.recordings] = await Promise.all([
    get(idkey('cache')),
    items(idkey('outbox')),
    items(idkey('audio')),
  ]);
  const saved = (await get(idkey('households'))) || [],
    queued = await items(idkey('registration'));
  loadHouseholds([...new Map([...saved, ...queued].map((h) => [h.id, h])).values()]);
  state.pendingRegistrations = queued.length;
  state.cached = state.cached || [];
  const map = new Map(state.cached.map((v) => [v.id, v]));
  for (const v of state.confirmed) if (!map.has(v.id)) map.set(v.id, { ...v, pending: true });
  const referralQueue = await items(idkey('referral'));
  state.pendingReferrals = referralQueue.length;
  for (const event of referralQueue)
    if (map.has(event.visitId))
      map.set(event.visitId, mergeReferral(map.get(event.visitId), event));
  const reviews = await items(idkey('review'));
  for (const id of reviews) if (map.has(id)) map.set(id, { ...map.get(id), reviewed: true });
  // Growth: children and weighings from the server plus weighings on the device.
  const growthQueue = await items(idkey('growth'));
  const growthSeen = new Set(growthQueue.map((e) => e.id));
  state.growth = [
    ...((await get(idkey('growthCache'))) || []).filter((e) => !growthSeen.has(e.id)),
    ...growthQueue.map((e) => ({ ...e, pending: true })),
  ];
  // Family planning: the server's register plus entries still on the device.
  const fpQueue = await items(idkey('fp'));
  const fpSeen = new Set(fpQueue.map((e) => e.id));
  state.fp = [
    ...((await get(idkey('fpCache'))) || []).filter((e) => !fpSeen.has(e.id)),
    ...fpQueue.map((e) => ({ ...e, pending: true })),
  ];
  // CBAC checklists: the server's register plus entries still on the device.
  const cbacQueue = await items(idkey('cbac'));
  const cbacSeen = new Set(cbacQueue.map((e) => e.id));
  state.cbac = [
    ...((await get(idkey('cbacCache'))) || []).filter((e) => !cbacSeen.has(e.id)),
    ...cbacQueue.map((e) => ({ ...e, pending: true })),
  ];
  // Stock: the server's ledger plus entries still on the device.
  const stockQueue = await items(idkey('stock'));
  const stockSeen = new Set(stockQueue.map((e) => e.id));
  state.stock = [
    ...((await get(idkey('stockCache'))) || []).filter((e) => !stockSeen.has(e.id)),
    ...stockQueue.map((e) => ({ ...e, pending: true })),
  ];
  const closed = await items(idkey('taskDone'));
  for (const { id, at } of closed) {
    const v = map.get(id);
    if (v?.followUp && !v.followUp.completedAt)
      map.set(id, { ...v, followUp: { ...v.followUp, completedAt: at }, taskPending: true });
  }
  state.pendingCount =
    state.confirmed.length +
    queued.length +
    referralQueue.length +
    reviews.length +
    closed.length +
    stockQueue.length +
    fpQueue.length +
    growthQueue.length +
    state.recordings.filter((r) => !r.text).length;
  state.visits = [...map.values()].sort((a, b) => b.at.localeCompare(a.at));
}
let pendingSync = Promise.resolve();
function sync(force = false) {
  pendingSync = pendingSync.catch(() => {}).then(() => syncRegister(force));
  return pendingSync;
}
async function syncRegister(force) {
  state.syncing = true;
  try {
    await loadRegister();
    if (navigator.onLine) {
      if (!state.connected) {
        state.providers = await api('providers');
        configureReadback(state.providers.sarvam);
      }
      const registrations = await items(idkey('registration'));
      for (const entry of registrations)
        await api('households', { method: 'POST', body: JSON.stringify(entry) });
      await put(idkey('households'), await api('households'));
      for (const entry of registrations) await remove(idkey('registration', entry.id));
      for (const { originalAudio, ...visit } of state.confirmed) {
        await api('visits', { method: 'POST', body: JSON.stringify(visit) });
        if (originalAudio?.size >= 3244) {
          await api('audio?id=' + encodeURIComponent(visit.id), {
            method: 'POST',
            body: originalAudio,
          });
          await put(idkey('original', visit.id), originalAudio);
        }
      }
      for (const e of await items(idkey('referral'))) {
        await api('referrals', { method: 'POST', body: JSON.stringify(e) });
        await remove(idkey('referral', e.id));
      }
      const reviews = await items(idkey('review'));
      for (const id of reviews)
        await api('review?id=' + encodeURIComponent(id), { method: 'POST' });
      const closed = await items(idkey('taskDone'));
      for (const { id, at } of closed)
        await api('follow-up/complete?id=' + encodeURIComponent(id), {
          method: 'POST',
          body: JSON.stringify({ at }),
        });
      for (const e of await items(idkey('stock'))) {
        await api('stock', { method: 'POST', body: JSON.stringify(e) });
        await remove(idkey('stock', e.id));
      }
      await put(idkey('stockCache'), await api('stock'));
      for (const e of await items(idkey('fp'))) {
        await api('fp', { method: 'POST', body: JSON.stringify(e) });
        await remove(idkey('fp', e.id));
      }
      await put(idkey('fpCache'), await api('fp'));
      for (const e of await items(idkey('cbac'))) {
        await api('cbac', { method: 'POST', body: JSON.stringify(e) });
        await remove(idkey('cbac', e.id));
      }
      await put(idkey('cbacCache'), await api('cbac'));
      for (const e of await items(idkey('growth'))) {
        await api('growth', { method: 'POST', body: JSON.stringify(e) });
        await remove(idkey('growth', e.id));
      }
      await put(idkey('growthCache'), await api('growth'));
      const remote = await api('visits');
      await put(idkey('cache'), remote);
      for (const { id } of closed)
        if (remote.some((v) => v.id === id && v.followUp?.completedAt))
          await remove(idkey('taskDone', id));
      for (const id of reviews)
        if (remote.some((v) => v.id === id && v.reviewed)) await remove(idkey('review', id));
      for (const v of state.confirmed)
        if (remote.some((r) => r.id === v.id)) await remove(idkey('outbox', v.id));
      state.connected = true;
    } else state.connected = false;
  } catch {
    state.connected = false;
  } finally {
    await loadRegister();
    state.syncing = false;
    render();
    if (force && state.connected) toast(ui('registerIsUpToDate'));
  }
  if (state.connected) void retryAudio();
}
async function retryAudio() {
  if (state.retrying || state.activeRequest || !(state.providers.sarvam || state.providers.offline))
    return;
  state.retrying = true;
  try {
    for (const clip of state.recordings) {
      if (clip.text || clip.needsRetry || clip.id === state.originAudio) continue;
      try {
        const { text, engine } = await api(speechPath(clip.lang, clip.local), {
          method: 'POST',
          body: clip.blob,
        });
        await put(idkey('audio', clip.id), { ...clip, text, engine });
      } catch (err) {
        if (err.status === 422) await put(idkey('audio', clip.id), { ...clip, needsRetry: true });
      }
    }
  } finally {
    state.retrying = false;
    await loadRegister();
    render();
  }
}

export { loadRegister, sync, api };
