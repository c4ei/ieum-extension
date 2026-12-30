import { createRequire } from 'node:module'; const { chromium } = createRequire(import.meta.url)('playwright');
import http from 'node:http';
const EXT = new URL('../dist', import.meta.url).pathname; // npm run build 후 실행: node scripts/e2e.mjs (playwright 필요)
const srv = http.createServer((q, r) => { r.setHeader('content-type', 'text/html'); r.end('<!doctype html><title>dapp</title><h1>dapp</h1>'); }).listen(8765);
const ctx = await chromium.launchPersistentContext(`${process.env.TMPDIR || '/tmp'}/ieum-ext-e2e-${Date.now()}`, { channel: 'chromium', headless: true, args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`] , viewport: { width: 360, height: 600 }, deviceScaleFactor: 2 });
let [sw] = ctx.serviceWorkers(); if (!sw) sw = await ctx.waitForEvent('serviceworker');
const id = sw.url().split('/')[2];
console.log('ext id', id);
const errors = [];
const popup = await ctx.newPage(); popup.on('pageerror', e => errors.push('popup ' + e.message)); popup.on('console', m => m.type() === 'error' && errors.push('popup console ' + m.text()));
await popup.goto(`chrome-extension://${id}/popup.html`);
await popup.getByRole('button', { name: /새 지갑|Create/ }).click();
await popup.waitForSelector('ol.words li');
const words = await popup.$$eval('ol.words li', l => l.length);
console.log('words', words);
await popup.screenshot({ path: 'dist-e2e-shot-2-create.png' });
await popup.check('#saved');
const pws = popup.locator('input[type=password]');
await pws.nth(0).fill('password123'); await pws.nth(1).fill('password123');
await popup.getByRole('button', { name: /완료|Done/ }).click();
await popup.waitForSelector('.bal');
await popup.waitForFunction(() => document.querySelector('.bal')?.textContent !== '…', null, { timeout: 15000 }).catch(() => {});
const addr = await popup.$eval('.addr code', e => e.textContent);
console.log('home addr', addr, 'bal', await popup.$eval('.bal', e => e.textContent), 'err', await popup.$eval('.err', e => e.textContent));
await popup.screenshot({ path: 'dist-e2e-shot-3-home.png' });

const dapp = await ctx.newPage(); dapp.on('pageerror', e => errors.push('dapp ' + e.message));
await dapp.goto('http://localhost:8765/');
console.log('isIeum', await dapp.evaluate(() => window.ieum?.isIeum), 'chain', await dapp.evaluate(() => window.ieum.request({ method: 'ieum_chainId' })));
console.log('accounts before', await dapp.evaluate(() => window.ieum.request({ method: 'ieum_accounts' })));
const reqP = dapp.evaluate(() => window.ieum.request({ method: 'ieum_requestAccounts' }));
const appr = await ctx.waitForEvent('page', { timeout: 10000 });
appr.on('pageerror', e => errors.push('approve ' + e.message));
await appr.waitForSelector('button.primary');
await appr.screenshot({ path: 'dist-e2e-shot-4-connect.png' });
await appr.click('button.primary');
console.log('requestAccounts', await reqP);
console.log('evm', await dapp.evaluate(() => window.ieum.request({ method: 'ieum_evmAddress' })));
console.log('blockNumber', await dapp.evaluate(() => window.ieum.request({ method: 'eth_blockNumber' }).catch(e => 'ERR ' + e.message)));
// 송금 요청 → 승인 창 표시만 확인 후 거절(잔액 0)
const sendP = dapp.evaluate(() => window.ieum.request({ method: 'ieum_sendTransaction', params: [{ to: '0x' + '11'.repeat(20), value: '0x38d7ea4c68000' }] }).catch(e => ({ code: e.code, msg: e.message })));
const a2 = await ctx.waitForEvent('page', { timeout: 10000 });
await a2.waitForSelector('dl.tx'); await a2.waitForTimeout(2500);
await a2.screenshot({ path: 'dist-e2e-shot-5-send.png' });
console.log('approve text', (await a2.textContent('main')).replace(/\s+/g, ' ').slice(0, 200));
await a2.getByRole('button', { name: /거절|Reject/ }).click();
console.log('send result', await sendP);
// 페이지가 가짜 origin/메시지를 보내도 팝업용 메시지는 막힘
console.log('forge', await dapp.evaluate(() => new Promise(r => { window.addEventListener('message', e => { if (e.data?.target === 'ieum-inpage' && e.data.id === 'x') r(e.data); }); window.postMessage({ target: 'ieum-content', id: 'x', payload: { method: 'reveal' } }, location.origin); })));
// 잠금 → accounts 비고 이벤트
await dapp.evaluate(() => { window.__ev = []; window.ieum.on('accountsChanged', a => window.__ev.push(a)); });
await popup.reload(); await popup.getByRole('button', { name: /잠그기|Lock/ }).click();
await dapp.waitForTimeout(800);
console.log('after lock', await dapp.evaluate(() => window.ieum.request({ method: 'ieum_accounts' })), 'events', await dapp.evaluate(() => JSON.stringify(window.__ev)));
console.log('errors', errors);
await ctx.close(); srv.close();
