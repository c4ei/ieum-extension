// 페이지 공간: window.ieum 제공(EIP-1193 모양). 서명·키는 여기 없고, 요청만 확장으로 넘긴다.
(() => {
  if (window.ieum?.isIeum) return;
  const TO_CONTENT = 'ieum-content', FROM_CONTENT = 'ieum-inpage';
  const waits = new Map(), listeners = new Map();
  let seq = 0;
  window.addEventListener('message', ev => {
    if (ev.source !== window || ev.data?.target !== FROM_CONTENT) return;
    const d = ev.data;
    if (d.event) { (listeners.get(d.event) || []).forEach(fn => { try { fn(d.data); } catch (e) { console.error(e); } }); return; }
    const w = waits.get(d.id); if (!w) return;
    waits.delete(d.id);
    if (d.ok) w.resolve(d.result);
    else { const e = new Error(d.error?.message || 'IEUM Wallet error'); e.code = d.error?.code; w.reject(e); }
  });
  const provider = Object.freeze({
    isIeum: true,
    chainId: '0x520c',
    request({ method, params } = {}) {
      if (typeof method !== 'string') return Promise.reject(Object.assign(new Error('method required'), { code: -32602 }));
      const id = `${Date.now()}-${++seq}`;
      return new Promise((resolve, reject) => {
        waits.set(id, { resolve, reject });
        window.postMessage({ target: TO_CONTENT, id, payload: { method, params: params ?? [] } }, window.location.origin);
      });
    },
    on(event, fn) { if (!listeners.has(event)) listeners.set(event, []); listeners.get(event).push(fn); return provider; },
    removeListener(event, fn) { listeners.set(event, (listeners.get(event) || []).filter(f => f !== fn)); return provider; },
  });
  Object.defineProperty(window, 'ieum', { value: provider, configurable: false, writable: false });
  window.dispatchEvent(new Event('ieum#initialized'));
})();
