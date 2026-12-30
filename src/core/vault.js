// 복구 문구 보관: 비밀번호로 PBKDF2-SHA256(60만 회) → AES-256-GCM 암호화. 평문은 저장하지 않는다.
import { generateMnemonic as gen, validateMnemonic } from '@scure/bip39';
import { wordlist } from '@scure/bip39/wordlists/english';

const ITER = 600_000;
const enc = new TextEncoder(), dec = new TextDecoder();
const b64 = u8 => btoa(String.fromCharCode(...u8));
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

export const normalizePhrase = p => String(p || '').normalize('NFKD').trim().toLowerCase().split(/\s+/).join(' ');
export const generateMnemonic = () => gen(wordlist, 128);
export const isValidMnemonic = p => validateMnemonic(normalizePhrase(p), wordlist);
export const MIN_PASSWORD = 8;

async function keyFrom(password, salt, iterations) {
  const base = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

export async function sealPhrase(phrase, password, iterations = ITER) {
  if (String(password || '').length < MIN_PASSWORD) throw new Error('password_short');
  const p = normalizePhrase(phrase);
  if (!isValidMnemonic(p)) throw new Error('phrase_invalid');
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await keyFrom(password, salt, iterations), enc.encode(p)));
  return { v: 1, kdf: 'pbkdf2-sha256', iterations, salt: b64(salt), iv: b64(iv), ct: b64(ct) };
}

export async function openPhrase(vault, password) {
  try {
    const key = await keyFrom(String(password || ''), unb64(vault.salt), vault.iterations);
    return dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(vault.iv) }, key, unb64(vault.ct)));
  } catch { throw new Error('password_wrong'); }
}
