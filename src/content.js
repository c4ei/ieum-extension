// 콘텐츠 스크립트(격리 공간): 페이지의 window.ieum ↔ 확장 백그라운드 중계. 페이지가 보낸 origin은 믿지 않고 브라우저가 붙인 sender.origin만 쓴다.
const TO_PAGE = 'ieum-inpage', FROM_PAGE = 'ieum-content';
window.addEventListener('message', ev => {
  if (ev.source !== window || ev.data?.target !== FROM_PAGE) return;
  const { id, payload } = ev.data;
  chrome.runtime.sendMessage({ type: 'ieum:request', payload }).then(
    res => window.postMessage({ target: TO_PAGE, id, ...res }, window.location.origin),
    () => window.postMessage({ target: TO_PAGE, id, ok: false, error: { code: 4900, message: 'IEUM Wallet is not available. Reload the page.' } }, window.location.origin),
  );
});
chrome.runtime.onMessage.addListener(msg => {
  if (msg?.type === 'ieum:event' && msg.origin === window.location.origin) {
    window.postMessage({ target: TO_PAGE, event: msg.event, data: msg.data }, window.location.origin);
  }
});
