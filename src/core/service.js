// 지갑 본체(백그라운드). 저장소·fetch·승인 창 열기를 주입받아 크롬 밖(node 테스트)에서도 돈다.
import { accountFromMnemonic, evmAlias, isPqAddress, EVM_ADDRESS, signContractCall, quoteFee, ML_DSA44_SIGNATURE_HEX } from './pq.js';
import { IeumClient, CHAIN_ID, DEFAULT_RPC, rpcCall } from './client.js';
import { sealPhrase, openPhrase, generateMnemonic, isValidMnemonic, normalizePhrase } from './vault.js';

export const CHAIN_ID_HEX = `0x${CHAIN_ID.toString(16)}`;
export const LOCK_AFTER_MS = 15 * 60 * 1000;
// 사이트가 승인 없이 부를 수 있는 조회 메서드(서명·송금 없음)
export const READ_METHODS = new Set([
  'eth_blockNumber', 'eth_call', 'eth_estimateGas', 'eth_getBalance', 'eth_getCode', 'eth_getLogs',
  'eth_getTransactionByHash', 'eth_getTransactionReceipt', 'eth_getTransactionCount', 'eth_getBlockByNumber',
  'ieum_feeQuote', 'net_version',
]);

export class ProviderError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}
const rejected = () => new ProviderError(4001, 'User rejected the request.');
const unauthorized = () => new ProviderError(4100, 'Not connected. Call ieum_requestAccounts first.');

const hexBig = (v, name) => {
  if (v === undefined || v === null || v === '') return 0n;
  try { const b = BigInt(v); if (b < 0n) throw 0; return b; } catch { throw new ProviderError(-32602, `invalid ${name}`); }
};

export class WalletService {
  /**
   * @param {{local, session, fetch?, rpcUrl?, now?, openApproval?: (id)=>Promise<void>, emit?: (origin, event, data)=>void}} deps
   * local/session: { get(keys) => obj, set(obj), remove(keys) } (chrome.storage 형태)
   */
  constructor({ local, session, fetch: f = globalThis.fetch, rpcUrl = DEFAULT_RPC, now = () => Date.now(), openApproval, emit = () => {} }) {
    Object.assign(this, { local, session, fetchImpl: f, rpcUrl, now, openApproval, emit });
    this.pending = new Map();
    this.seq = 0;
    this._acct = null;
  }

  // ---------- 잠금·계정 ----------
  async hasVault() { return !!(await this.local.get('vault')).vault; }
  async _phrase() {
    const { phrase, until } = await this.session.get(['phrase', 'until']);
    if (!phrase) return null;
    if (until && this.now() > until) { await this.lock(); return null; }
    await this.session.set({ until: this.now() + LOCK_AFTER_MS });
    return phrase;
  }
  _account(phrase) {
    if (!this._acct || this._acct.phrase !== phrase) this._acct = { phrase, account: accountFromMnemonic(phrase) };
    return this._acct.account;
  }
  async account() { const p = await this._phrase(); return p ? this._account(p) : null; }
  async client() {
    const account = await this.account();
    if (!account) throw new ProviderError(4100, 'Wallet is locked.');
    return new IeumClient({ account, rpcUrl: this.rpcUrl, fetch: this.fetchImpl });
  }
  rpc(method, params = []) { return rpcCall(this.rpcUrl, method, params, { fetch: this.fetchImpl }); }

  async state() {
    const has = await this.hasVault();
    const { address } = await this.local.get('address');
    const acct = has ? await this.account() : null;
    return { hasVault: has, unlocked: !!acct, address: address || null, evmAddress: address ? evmAlias(address) : null, chainId: CHAIN_ID, rpcUrl: this.rpcUrl };
  }

  newPhrase() { return generateMnemonic(); }
  async create({ phrase, password }) {
    if (await this.hasVault()) throw new Error('vault_exists');
    const p = normalizePhrase(phrase);
    if (!isValidMnemonic(p)) throw new Error('phrase_invalid');
    const vault = await sealPhrase(p, password);
    const address = this._account(p).address;
    await this.local.set({ vault, address, connected: {} });
    await this.session.set({ phrase: p, until: this.now() + LOCK_AFTER_MS });
    return this.state();
  }
  async unlock(password) {
    const { vault } = await this.local.get('vault');
    if (!vault) throw new Error('no_vault');
    const p = await openPhrase(vault, password);
    await this.session.set({ phrase: p, until: this.now() + LOCK_AFTER_MS });
    this._broadcastAccounts();
    return this.state();
  }
  async lock() {
    await this.session.remove(['phrase', 'until']);
    this._acct = null;
    this._broadcastAccounts();
  }
  async reveal(password) {
    const { vault } = await this.local.get('vault');
    return openPhrase(vault, password);
  }
  async reset(password) {
    await this.reveal(password); // 비밀번호 확인
    await this.lock();
    await this.local.remove(['vault', 'address', 'connected']);
  }

  // ---------- 연결된 사이트 ----------
  async sites() { return (await this.local.get('connected')).connected || {}; }
  async isConnected(origin) { return !!(await this.sites())[origin]; }
  async connect(origin) { const c = await this.sites(); c[origin] = this.now(); await this.local.set({ connected: c }); }
  async disconnect(origin) {
    const c = await this.sites(); delete c[origin]; await this.local.set({ connected: c });
    this.emit(origin, 'accountsChanged', []);
  }
  async _broadcastAccounts() {
    const st = await this.state();
    for (const origin of Object.keys(await this.sites())) this.emit(origin, 'accountsChanged', st.unlocked ? [st.address] : []);
  }

  // ---------- 지갑 화면용 ----------
  async balance(address) {
    const addr = address || (await this.local.get('address')).address;
    const bal = async a => BigInt(await this.rpc('eth_getBalance', [a, 'latest']));
    const [own, alias] = await Promise.all([bal(addr), bal(evmAlias(addr))]);
    return { own, alias, total: own + alias };
  }
  async transfer({ to, value }) {
    const tx = this._checkTx({ to, value });
    if (!tx.to || tx.value <= 0n) throw new Error('amount_invalid');
    return { hash: await this._sendTx(tx) };
  }

  // ---------- 사이트(window.ieum) 요청 ----------
  async request(origin, { method, params = [] } = {}) {
    if (typeof origin !== 'string' || !/^https?:\/\//.test(origin)) throw new ProviderError(4100, 'Unsupported origin.');
    switch (method) {
      case 'eth_chainId': case 'ieum_chainId': return CHAIN_ID_HEX;
      case 'ieum_accounts': case 'eth_accounts': {
        const st = await this.state();
        return st.unlocked && await this.isConnected(origin) ? [st.address] : [];
      }
      case 'ieum_requestAccounts': case 'eth_requestAccounts': {
        const st = await this.state();
        if (!st.hasVault) throw new ProviderError(4100, 'Create a wallet in the IEUM Wallet extension first.');
        if (st.unlocked && await this.isConnected(origin)) return [st.address];
        await this._ask({ kind: 'connect', origin });
        await this.connect(origin);
        return [(await this.state()).address];
      }
      case 'ieum_evmAddress': {
        if (!await this.isConnected(origin)) throw unauthorized();
        return (await this.state()).evmAddress;
      }
      case 'ieum_sendTransaction': {
        if (!await this.isConnected(origin)) throw unauthorized();
        const tx = this._checkTx(params[0]);
        await this._ask({ kind: 'send', origin, tx });
        return this._sendTx(tx);
      }
      default:
        if (READ_METHODS.has(method)) {
          if (!Array.isArray(params)) throw new ProviderError(-32602, 'params must be an array');
          return this.rpc(method, params);
        }
        throw new ProviderError(4200, `Unsupported method: ${method}`);
    }
  }

  _checkTx(raw) {
    if (!raw || typeof raw !== 'object') throw new ProviderError(-32602, 'transaction object required');
    const to = raw.to ? String(raw.to).trim() : '';
    const data = raw.data ? String(raw.data) : '0x';
    if (to && !isPqAddress(to) && !EVM_ADDRESS.test(to)) throw new ProviderError(-32602, 'invalid to');
    if (!/^0x([0-9a-fA-F]{2})*$/.test(data)) throw new ProviderError(-32602, 'invalid data');
    if (!to && data === '0x') throw new ProviderError(-32602, 'to or data required');
    if (isPqAddress(to) && data !== '0x') throw new ProviderError(-32602, 'contract calls need a 0x contract address');
    return { to: EVM_ADDRESS.test(to) ? to.toLowerCase() : to, value: hexBig(raw.value, 'value'), data, gas: raw.gas ? hexBig(raw.gas, 'gas') : undefined };
  }
  async _sendTx(tx) {
    const c = await this.client();
    // 0x 받는 쪽이 계약이면 일반 송금 대신 계약 실행(PqEvm)으로 보내야 receive()가 돈다.
    const toContract = EVM_ADDRESS.test(tx.to) && String(await c.rpc('eth_getCode', [tx.to, 'latest'])).length > 2;
    if (tx.data === '0x' && !toContract) {
      const r = await c.transfer(tx.to, tx.value, { wait: false });
      return r.hash;
    }
    const { nonce, gasLimit, gasPrice } = await c.prepare({ to: tx.to, data: tx.data, value: tx.value, gasLimit: tx.gas });
    const signed = signContractCall(c.account, { to: tx.to, value: tx.value, nonce, data: tx.data, gasLimit, gasPrice });
    return c.sendSigned(signed);
  }

  // ---------- 승인 창 ----------
  _ask(item) {
    const id = `${this.now().toString(36)}-${++this.seq}`;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { ...item, id, resolve, reject });
      Promise.resolve(this.openApproval?.(id)).catch(e => { this.pending.delete(id); reject(e); });
    });
  }
  approval(id) {
    const p = this.pending.get(id);
    if (!p) return null;
    const { kind, origin, tx } = p;
    return { id, kind, origin, tx: tx && { ...tx, value: tx.value.toString(), gas: tx.gas?.toString() } };
  }
  async answer(id, ok) {
    const p = this.pending.get(id);
    if (!p) return false;
    this.pending.delete(id);
    if (!ok) { p.reject(rejected()); return true; }
    if (!(await this.account())) { p.reject(new ProviderError(4100, 'Wallet is locked.')); return true; }
    p.resolve(true);
    return true;
  }
  rejectAll() { for (const id of [...this.pending.keys()]) this.answer(id, false); }
}

/** 승인 창에 보여 줄 예상 수수료(wei). 실패하면 null + 사유. */
export async function estimateFee(service, tx) {
  try {
    const c = await service.client();
    if (tx.data === '0x') return { fee: quoteFee(await c.feeQuote(), ML_DSA44_SIGNATURE_HEX).toString() };
    const { gasLimit, gasPrice } = await c.prepare({ to: tx.to, data: tx.data, value: BigInt(tx.value), gasLimit: tx.gas ? BigInt(tx.gas) : undefined });
    return { fee: (gasLimit * gasPrice).toString(), gasLimit: gasLimit.toString() };
  } catch (e) { return { fee: null, error: e.message }; }
}
