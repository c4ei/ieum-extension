// 확장 화면 공통: 백그라운드 호출, 작은 DOM 도우미.
export async function call(type, args) {
  const res = await chrome.runtime.sendMessage({ type, args });
  if (!res?.ok) throw new Error(res?.error?.message || 'error');
  return res.result;
}
export const $ = (sel, root = document) => root.querySelector(sel);
export function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  return el;
}
export const short = a => (a && a.length > 20 ? `${a.slice(0, 10)}…${a.slice(-6)}` : a || '');
