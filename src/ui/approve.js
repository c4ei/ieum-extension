// 승인 창: 사이트 연결·거래 승인. 잠겨 있으면 먼저 비밀번호로 연다.
import { call, $, h, short } from './common.js';
import { t, tErr } from './i18n.js';
import { formatIeum } from '../core/units.js';

const id = new URLSearchParams(location.search).get('id');
const root = $('#app');
const err = h('p', { class: 'err', role: 'alert' });
const answer = async ok => { await call('approval:answer', { id, ok }); window.close(); };

async function main() {
  const req = await call('approval:get', { id });
  if (!req) { window.close(); return; }
  const st = await call('state');
  const site = h('div', { class: 'site' }, h('strong', {}, new URL(req.origin).host), h('small', {}, req.origin));
  if (!st.unlocked) {
    const pw = h('input', { type: 'password', placeholder: t('password'), autocomplete: 'current-password' });
    const go = h('button', { class: 'primary', onclick: async () => { err.textContent = ''; try { await call('unlock', { password: pw.value }); await main(); } catch (e) { err.textContent = tErr(e); } } }, t('unlock'));
    pw.addEventListener('keydown', e => { if (e.key === 'Enter') go.click(); });
    root.replaceChildren(h('h1', {}, t('locked')), site, pw, h('div', { class: 'row' }, h('button', { onclick: () => answer(false) }, t('reject')), go), err);
    pw.focus();
    return;
  }
  const body = [];
  if (req.kind === 'connect') {
    body.push(h('h1', {}, t('connectTitle')), site, h('p', {}, t('connectBody')), h('div', { class: 'addr' }, h('code', {}, short(st.address))));
  } else {
    const tx = req.tx, kind = !tx.to ? t('deploy') : tx.data !== '0x' ? t('contractCall') : t('transfer');
    const fee = h('dd', {}, t('feeCalc'));
    body.push(h('h1', {}, t('sendTitle')), site, h('dl', { class: 'tx' },
      h('dt', {}, kind), h('dd', {}, tx.to ? h('code', { title: tx.to }, short(tx.to)) : '—'),
      h('dt', {}, t('value')), h('dd', { class: 'big' }, `${formatIeum(tx.value)} IEUM`),
      tx.data !== '0x' ? [h('dt', {}, t('data')), h('dd', {}, h('code', {}, `${tx.data.slice(0, 10)}… (${(tx.data.length - 2) / 2} bytes)`))] : null,
      h('dt', {}, t('fee')), fee));
    const loadFee = async () => {
      const f = await call('approval:fee', { id }).catch(e => ({ error: e.message }));
      fee.textContent = f?.fee ? `≈ ${formatIeum(f.fee, 8)} IEUM` : '-';
      if (f?.error && /되돌려|revert/i.test(f.error)) body.at(-1).after(h('p', { class: 'warn' }, t('willRevert')));
    };
    loadFee();
  }
  const ok = h('button', { class: 'primary', onclick: async () => {
    err.textContent = '';
    try { await answer(true); } catch (e) { err.textContent = tErr(e); }
  } }, req.kind === 'connect' ? t('connect') : t('approve'));
  root.replaceChildren(...body, h('div', { class: 'row' }, h('button', { onclick: () => answer(false) }, t('reject')), ok), err);
}
main().catch(e => { err.textContent = tErr(e); root.append(err); });
