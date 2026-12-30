import test from 'node:test';
import assert from 'node:assert/strict';
import { WalletService, CHAIN_ID_HEX, LOCK_AFTER_MS } from '../src/core/service.js';
import { verifyTransaction, evmAlias } from '../src/core/pq.js';
import { parseIeum, formatIeum } from '../src/core/units.js';
import { isValidMnemonic } from '../src/core/vault.js';

const PHRASE = 'test test test test test test test test test test test junk';
const ADDR = 'ieum1q9mywptqhw8p4mwg2u3sxq22upc6ftrw9nxxwlp0rgzw3e78ve6v55eawy6';
const CONTRACT = '0xa35541387d179420ae1abbf1ffacf058649fe3dc';
const ORIGIN = 'https://iem.aah.name';

const mem = () => {
  const m = {};
  return {
    m,
    async get(k) { const ks = Array.isArray(k) ? k : [k]; return Object.fromEntries(ks.filter(x => x in m).map(x => [x, m[x]])); },
    async set(o) { Object.assign(m, structuredClone(o)); },
    async remove(k) { for (const x of [].concat(k)) delete m[x]; },
  };
};

function setup({ approve = true } = {}) {
  const sent = [], calls = [];
  let clock = 1_000_000;
  const fetch = async (_url, init) => {
    const { method, params } = JSON.parse(init.body);
    calls.push(method);
    const result = {
      eth_getTransactionCount: '0x3', ieum_feeQuote: { baseFeePerByte: '1000000000', minFee: '0' },
      eth_estimateGas: '0x5208', eth_getBalance: '0xde0b6b3a7640000', eth_blockNumber: '0x96',
      eth_getCode: params?.[0] === CONTRACT ? '0x6080' : '0x',
      ieum_sendSignedTransaction: '0xabc',
    }[method];
    if (method === 'ieum_sendSignedTransaction') sent.push(params[0]);
    return { ok: true, json: async () => ({ jsonrpc: '2.0', id: 1, result }) };
  };
  const svc = new WalletService({
    local: mem(), session: mem(), fetch, rpcUrl: 'http://rpc.test', now: () => clock,
    openApproval: async id => { queueMicrotask(() => svc.answer(id, approve)); },
  });
  return { svc, sent, calls, tick: ms => { clock += ms; } };
}

test('만들기: ieum-script와 같은 주소, 저장소에 평문 문구 없음', async () => {
  const { svc } = setup();
  const st = await svc.create({ phrase: PHRASE, password: 'password1' });
  assert.equal(st.address, ADDR);
  assert.equal(st.evmAddress, evmAlias(ADDR));
  assert.equal(st.unlocked, true);
  assert.doesNotMatch(JSON.stringify(svc.local.m), /test test/);
  await assert.rejects(svc.create({ phrase: PHRASE, password: 'password1' }), /vault_exists/);
});

test('비밀번호: 짧음·틀림 거절, 잠금 후 다시 열기', async () => {
  const { svc } = setup();
  await assert.rejects(svc.create({ phrase: PHRASE, password: 'short' }), /password_short/);
  await assert.rejects(svc.create({ phrase: 'not a phrase', password: 'password1' }), /phrase_invalid/);
  await svc.create({ phrase: PHRASE, password: 'password1' });
  await svc.lock();
  assert.equal((await svc.state()).unlocked, false);
  await assert.rejects(svc.unlock('wrongpass'), /password_wrong/);
  assert.equal((await svc.unlock('password1')).unlocked, true);
  assert.equal(await svc.reveal('password1'), PHRASE);
});

test('15분 쓰지 않으면 자동 잠금', async () => {
  const { svc, tick } = setup();
  await svc.create({ phrase: PHRASE, password: 'password1' });
  tick(LOCK_AFTER_MS - 1000);
  assert.equal((await svc.state()).unlocked, true); // 사용하면 연장
  tick(LOCK_AFTER_MS - 1000);
  assert.equal((await svc.state()).unlocked, true);
  tick(LOCK_AFTER_MS + 1);
  assert.equal((await svc.state()).unlocked, false);
});

test('사이트 연결: 승인 전에는 주소 없음, 승인하면 주소, 거절은 4001', async () => {
  const { svc } = setup();
  await svc.create({ phrase: PHRASE, password: 'password1' });
  assert.equal(await svc.request(ORIGIN, { method: 'ieum_chainId' }), CHAIN_ID_HEX);
  assert.equal(CHAIN_ID_HEX, '0x520c');
  assert.deepEqual(await svc.request(ORIGIN, { method: 'ieum_accounts' }), []);
  await assert.rejects(svc.request(ORIGIN, { method: 'ieum_evmAddress' }), e => e.code === 4100);
  assert.deepEqual(await svc.request(ORIGIN, { method: 'ieum_requestAccounts' }), [ADDR]);
  assert.deepEqual(await svc.request(ORIGIN, { method: 'ieum_accounts' }), [ADDR]);
  await svc.disconnect(ORIGIN);
  assert.deepEqual(await svc.request(ORIGIN, { method: 'ieum_accounts' }), []);

  const { svc: s2 } = setup({ approve: false });
  await s2.create({ phrase: PHRASE, password: 'password1' });
  await assert.rejects(s2.request(ORIGIN, { method: 'ieum_requestAccounts' }), e => e.code === 4001);
});

test('조회는 허용 목록만 전달, 그 밖은 4200', async () => {
  const { svc, calls } = setup();
  assert.equal(await svc.request(ORIGIN, { method: 'eth_blockNumber' }), '0x96');
  await assert.rejects(svc.request(ORIGIN, { method: 'eth_sendRawTransaction', params: ['0x00'] }), e => e.code === 4200);
  await assert.rejects(svc.request(ORIGIN, { method: 'personal_sign' }), e => e.code === 4200);
  await assert.rejects(svc.request('chrome-extension://x', { method: 'eth_blockNumber' }), e => e.code === 4100);
  assert.deepEqual(calls, ['eth_blockNumber']);
});

test('송금 승인: ML-DSA 서명이 검증되고 받는 0x는 소문자', async () => {
  const { svc, sent } = setup();
  await svc.create({ phrase: PHRASE, password: 'password1' });
  await svc.request(ORIGIN, { method: 'ieum_requestAccounts' });
  const to = '0x' + 'AB'.repeat(20);
  const hash = await svc.request(ORIGIN, { method: 'ieum_sendTransaction', params: [{ to, value: '0x2386f26fc10000' }] });
  assert.equal(hash, '0xabc');
  const tx = sent[0];
  assert.equal(tx.from, ADDR);
  assert.equal(tx.to, to.toLowerCase());
  assert.equal(tx.amount, '10000000000000000');
  assert.equal(tx.nonce, 3);
  assert.equal(tx.action, undefined);
  assert.ok(verifyTransaction(tx));
});

test('계약 실행·계약으로 송금은 pq_evm, 연결 안 된 사이트는 4100', async () => {
  const { svc, sent } = setup();
  await svc.create({ phrase: PHRASE, password: 'password1' });
  await assert.rejects(svc.request(ORIGIN, { method: 'ieum_sendTransaction', params: [{ to: CONTRACT, data: '0x1234' }] }), e => e.code === 4100);
  await svc.request(ORIGIN, { method: 'ieum_requestAccounts' });
  await svc.request(ORIGIN, { method: 'ieum_sendTransaction', params: [{ to: CONTRACT, data: '0xd0e30db0', value: '0x1' }] });
  await svc.request(ORIGIN, { method: 'ieum_sendTransaction', params: [{ to: CONTRACT, value: '0x1' }] });
  for (const tx of sent) {
    assert.equal(tx.action.type, 'pq_evm');
    assert.equal(tx.to, CONTRACT);
    assert.ok(verifyTransaction(tx));
  }
  assert.equal(sent[0].action.data, 'd0e30db0');
  assert.ok(sent[0].action.gas_limit > 21000 * 1.2);
  await assert.rejects(svc.request(ORIGIN, { method: 'ieum_sendTransaction', params: [{ to: ADDR, data: '0x12' }] }), e => e.code === -32602);
  await assert.rejects(svc.request(ORIGIN, { method: 'ieum_sendTransaction', params: [{ to: 'bad' }] }), e => e.code === -32602);
});

test('잠긴 상태에서 승인해도 서명하지 않음', async () => {
  const { svc, sent } = setup();
  await svc.create({ phrase: PHRASE, password: 'password1' });
  await svc.request(ORIGIN, { method: 'ieum_requestAccounts' });
  await svc.lock();
  await assert.rejects(svc.request(ORIGIN, { method: 'ieum_sendTransaction', params: [{ to: ADDR, value: '0x1' }] }), e => e.code === 4100);
  assert.equal(sent.length, 0);
});

test('금액 변환·문구 검사', () => {
  assert.equal(parseIeum('0.001'), 10n ** 15n);
  assert.equal(parseIeum('1,234.5'), 1234n * 10n ** 18n + 5n * 10n ** 17n);
  assert.throws(() => parseIeum('1e3'), /amount_invalid/);
  assert.throws(() => parseIeum('0.' + '1'.repeat(19)), /amount_invalid/);
  assert.equal(formatIeum(1234567891234567890123n), '1,234.567891');
  assert.equal(formatIeum(10n ** 15n), '0.001');
  assert.ok(isValidMnemonic(PHRASE.toUpperCase()));
});
