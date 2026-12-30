// IEUM 금액 변환(18자리). 부동소수 없이 문자열·BigInt로만 계산.
export const DECIMALS = 18;
export function parseIeum(text) {
  const s = String(text ?? '').trim().replace(/,/g, '');
  if (!/^\d+(\.\d+)?$/.test(s)) throw new Error('amount_invalid');
  const [i, f = ''] = s.split('.');
  if (f.length > DECIMALS) throw new Error('amount_invalid');
  return BigInt(i) * 10n ** 18n + BigInt((f + '0'.repeat(DECIMALS)).slice(0, DECIMALS));
}
export function formatIeum(wei, maxFrac = 6) {
  const v = BigInt(wei), neg = v < 0n, a = neg ? -v : v;
  const i = a / 10n ** 18n, f = (a % 10n ** 18n).toString().padStart(DECIMALS, '0').slice(0, maxFrac).replace(/0+$/, '');
  return `${neg ? '-' : ''}${i.toLocaleString('en-US')}${f ? '.' + f : ''}`;
}
