// 팝업: 만들기·가져오기·잠금 해제·잔액·보내기·연결된 사이트·설정.
import { call, $, h, short } from './common.js';
import { t, tErr, EXPLORER, PRIVACY_URL } from './i18n.js';
import { parseIeum } from '../core/units.js';

const root = $('#app');
const show = (...kids) => { root.replaceChildren(...kids); root.querySelector('input,textarea')?.focus(); };
const err = h('p', { class: 'err', role: 'alert' });
const fail = e => { err.textContent = tErr(e); };
const btn = (label, onclick, cls = '') => h('button', { class: cls, onclick: async ev => { ev.preventDefault(); err.textContent = ''; const b = ev.currentTarget; b.disabled = true; try { await onclick(); } catch (e) { fail(e); } finally { b.disabled = false; } } }, label);
const header = (title, onBack) => h('header', {}, onBack ? h('button', { class: 'link', onclick: onBack }, `← ${t('back')}`) : null, h('h1', {}, title));
const pwFields = () => {
  const p1 = h('input', { type: 'password', placeholder: t('password'), autocomplete: 'new-password' });
  const p2 = h('input', { type: 'password', placeholder: t('password2'), autocomplete: 'new-password' });
  const get = () => { if (p1.value !== p2.value) throw new Error('password_mismatch'); return p1.value; };
  return { el: [p1, p2, h('p', { class: 'hint' }, t('passwordHint'))], get };
};

async function render() {
  err.textContent = '';
  const st = await call('state');
  if (!st.hasVault) return welcome();
  if (!st.unlocked) return unlock();
  return home(st);
}

function welcome() {
  show(h('header', {}, h('img', { src: 'icons/icon-48.png', alt: '' }), h('h1', {}, t('title'))),
    h('p', {}, t('welcome')),
    btn(t('create'), createFlow, 'primary'), btn(t('import'), importFlow),
    h('a', { class: 'foot', href: PRIVACY_URL, target: '_blank' }, t('privacy')));
}

async function createFlow() {
  const phrase = await call('newPhrase');
  const words = h('ol', { class: 'words' }, phrase.split(' ').map(w => h('li', {}, w)));
  const saved = h('input', { type: 'checkbox', id: 'saved' });
  const pw = pwFields();
  show(header(t('create'), render), h('p', { class: 'warn' }, t('phraseNote')), words,
    h('label', { class: 'check' }, saved, t('phraseSaved')), ...pw.el,
    btn(t('done'), async () => { if (!saved.checked) throw new Error(t('phraseSaved')); await call('create', { phrase, password: pw.get() }); render(); }, 'primary'), err);
}

function importFlow() {
  const ta = h('textarea', { rows: 3, placeholder: t('phraseInput'), autocomplete: 'off', spellcheck: 'false' });
  const pw = pwFields();
  show(header(t('import'), render), ta, ...pw.el,
    btn(t('done'), async () => { await call('create', { phrase: ta.value, password: pw.get() }); ta.value = ''; render(); }, 'primary'), err);
}

function unlock() {
  const pw = h('input', { type: 'password', placeholder: t('password'), autocomplete: 'current-password' });
  const go = btn(t('unlock'), async () => { await call('unlock', { password: pw.value }); render(); }, 'primary');
  pw.addEventListener('keydown', e => { if (e.key === 'Enter') go.click(); });
  show(h('header', {}, h('img', { src: 'icons/icon-48.png', alt: '' }), h('h1', {}, t('locked'))), pw, go, err);
}

function copyable(text, label) {
  const b = h('button', { class: 'copy', title: text, onclick: async () => { await navigator.clipboard.writeText(text); b.textContent = t('copied'); setTimeout(() => { b.textContent = t('copy'); }, 1200); } }, t('copy'));
  return h('div', { class: 'addr' }, h('div', {}, label ? h('small', {}, label) : null, h('code', {}, short(text))), b);
}

async function home(st) {
  const bal = h('div', { class: 'bal' }, '…');
  show(h('header', {}, h('img', { src: 'icons/icon-48.png', alt: '' }), h('h1', {}, t('title')), h('button', { class: 'link right', onclick: async () => { await call('lock'); render(); } }, t('lock'))),
    copyable(st.address), copyable(st.evmAddress, t('alias')),
    h('small', {}, t('balance')), bal,
    h('div', { class: 'row' }, btn(t('send'), () => sendFlow(st), 'primary'), h('a', { class: 'button', href: `${EXPLORER}/address/${st.address}`, target: '_blank' }, t('explorer'))),
    h('div', { class: 'row' }, btn(t('sites'), sitesFlow), btn(t('settings'), settingsFlow)), err);
  try { bal.textContent = `${(await call('balance')).text} IEUM`; } catch (e) { bal.textContent = '-'; fail(e); }
}

function sendFlow() {
  const to = h('input', { placeholder: t('to'), autocomplete: 'off', spellcheck: 'false' });
  const amount = h('input', { placeholder: t('amount'), inputmode: 'decimal', autocomplete: 'off' });
  const out = h('div');
  show(header(t('send'), render), to, amount,
    btn(t('send'), async () => {
      const value = parseIeum(amount.value);
      if (value <= 0n) throw new Error('amount_invalid');
      const r = await call('transfer', { to: to.value.trim(), value: `0x${value.toString(16)}` });
      out.replaceChildren(h('p', { class: 'ok' }, t('sent')), h('a', { href: `${EXPLORER}/tx/${r.hash}`, target: '_blank' }, `${t('viewTx')} ${short(r.hash)}`));
      to.value = ''; amount.value = '';
    }, 'primary'), err, out);
}

async function sitesFlow() {
  const list = h('ul', { class: 'sites' });
  const fill = async () => {
    const sites = Object.keys(await call('sites'));
    list.replaceChildren(...(sites.length ? sites.map(o => h('li', {}, h('span', {}, o), btn(t('disconnect'), async () => { await call('disconnect', { origin: o }); fill(); }, 'small'))) : [h('li', { class: 'hint' }, t('noSites'))]));
  };
  show(header(t('sites'), render), list, err);
  await fill();
}

function askPassword(title, onOk) {
  const pw = h('input', { type: 'password', placeholder: t('confirmPassword'), autocomplete: 'current-password' });
  show(header(title, settingsFlow), pw, btn(t('ok'), () => onOk(pw.value), 'primary'), err);
}

function settingsFlow() {
  show(header(t('settings'), render),
    btn(t('reveal'), () => askPassword(t('reveal'), async password => {
      const phrase = await call('reveal', { password });
      show(header(t('reveal'), settingsFlow), h('p', { class: 'warn' }, t('phraseNote')), h('ol', { class: 'words' }, phrase.split(' ').map(w => h('li', {}, w))));
    })),
    btn(t('reset'), () => {
      show(header(t('reset'), settingsFlow), h('p', { class: 'warn' }, t('resetWarn')), btn(t('reset'), () => askPassword(t('reset'), async password => { await call('reset', { password }); render(); }), 'danger'), err);
    }),
    h('a', { class: 'foot', href: PRIVACY_URL, target: '_blank' }, t('privacy')), err);
}

render().catch(e => { fail(e); root.append(err); });
