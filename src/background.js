// 서비스 워커: 지갑 본체와 메시지 라우터. 사이트(콘텐츠 스크립트)와 확장 화면(팝업·승인 창)을 sender로 구분한다.
import { WalletService, ProviderError, estimateFee } from './core/service.js';
import { formatIeum } from './core/units.js';

const store = area => ({
  get: k => chrome.storage[area].get(k),
  set: o => chrome.storage[area].set(o),
  remove: k => chrome.storage[area].remove(k),
});
const windows = new Map(); // 승인 창 windowId → 요청 id

const wallet = new WalletService({
  local: store('local'),
  session: store('session'),
  async openApproval(id) {
    const w = await chrome.windows.create({ url: chrome.runtime.getURL(`approve.html?id=${encodeURIComponent(id)}`), type: 'popup', width: 380, height: 620, focused: true });
    windows.set(w.id, id);
  },
  emit(origin, event, data) {
    chrome.tabs.query({}).then(tabs => tabs.forEach(t => chrome.tabs.sendMessage(t.id, { type: 'ieum:event', origin, event, data }).catch(() => {})));
  },
});

chrome.windows.onRemoved.addListener(wid => {
  const id = windows.get(wid);
  if (id) { windows.delete(wid); wallet.answer(id, false); }
});

// 확장 화면(팝업·승인 창)만. 콘텐츠 스크립트는 sender.url이 웹페이지 주소라 여기서 걸러진다.
const isExtensionPage = sender => sender.id === chrome.runtime.id && String(sender.url || '').startsWith(chrome.runtime.getURL(''));
const big = v => (typeof v === 'bigint' ? v.toString() : v);

async function fromPage(msg) {
  const a = msg.args || {};
  switch (msg.type) {
    case 'state': return wallet.state();
    case 'newPhrase': return wallet.newPhrase();
    case 'create': return wallet.create(a);
    case 'unlock': return wallet.unlock(a.password);
    case 'lock': return wallet.lock();
    case 'reveal': return wallet.reveal(a.password);
    case 'reset': return wallet.reset(a.password);
    case 'balance': {
      const b = await wallet.balance();
      return { total: b.total.toString(), text: formatIeum(b.total) };
    }
    case 'transfer': return wallet.transfer(a);
    case 'sites': return wallet.sites();
    case 'disconnect': return wallet.disconnect(a.origin);
    case 'approval:get': return wallet.approval(a.id);
    case 'approval:fee': { const p = wallet.approval(a.id); return p?.tx ? estimateFee(wallet, p.tx) : null; }
    case 'approval:answer': {
      const done = await wallet.answer(a.id, !!a.ok);
      for (const [wid, id] of windows) if (id === a.id) { windows.delete(wid); chrome.windows.remove(wid).catch(() => {}); }
      return done;
    }
    default: throw new Error('unknown');
  }
}

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  const run = async () => {
    if (msg?.type === 'ieum:request') {
      if (!sender.tab || !sender.origin) throw new ProviderError(4100, 'Unsupported sender.');
      return wallet.request(sender.origin, msg.payload || {});
    }
    if (!isExtensionPage(sender)) throw new Error('forbidden');
    return fromPage(msg);
  };
  run().then(
    result => reply({ ok: true, result: JSON.parse(JSON.stringify(result ?? null, (k, v) => big(v))) }),
    e => reply({ ok: false, error: { code: e.code ?? -32603, message: e.message || String(e) } }),
  );
  return true;
});
