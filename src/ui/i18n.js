// 화면 문구(한국어·영어). 브라우저 언어가 ko면 한국어.
const ko = {
  title: '이음 지갑', welcome: '양자내성(ML-DSA) 서명으로 IEUM 체인을 쓰는 지갑이에요.',
  create: '새 지갑 만들기', import: '복구 문구로 가져오기', back: '뒤로',
  phraseNote: '아래 12단어가 지갑의 전부예요. 종이에 순서대로 적어 안전한 곳에 두세요. 누구에게도 보여 주지 마세요.',
  phraseSaved: '12단어를 적어 두었어요', phraseInput: '복구 문구(12 또는 24단어, 띄어쓰기로 구분)',
  password: '비밀번호(8자 이상)', password2: '비밀번호 다시', passwordHint: '이 컴퓨터에서 지갑을 여는 비밀번호예요. 잊으면 복구 문구로 다시 가져오면 돼요.',
  done: '완료', unlock: '열기', locked: '지갑이 잠겨 있어요', lock: '잠그기',
  balance: '잔액', send: '보내기', explorer: '탐색기', sites: '연결된 사이트', settings: '설정',
  copy: '복사', copied: '복사했어요', alias: '계약에서 보이는 주소',
  to: '받는 주소(ieum1… 또는 0x…)', amount: '금액(IEUM)', sent: '보냈어요', viewTx: '거래 보기',
  noSites: '연결된 사이트가 없어요.', disconnect: '연결 끊기',
  reveal: '복구 문구 보기', reset: '이 브라우저에서 지갑 지우기',
  resetWarn: '지우면 복구 문구로만 다시 가져올 수 있어요. 복구 문구를 적어 두었는지 먼저 확인하세요.',
  confirmPassword: '비밀번호를 입력하세요', ok: '확인', cancel: '취소',
  connectTitle: '사이트 연결 요청', connectBody: '이 사이트가 내 지갑 주소를 보고 거래 승인을 요청할 수 있게 돼요. 송금은 매번 따로 승인해요.',
  connect: '연결', sendTitle: '거래 승인 요청', contractCall: '계약 실행', deploy: '계약 배포', transfer: '송금',
  value: '보내는 금액', data: '데이터', fee: '예상 수수료', feeCalc: '계산 중…', reject: '거절', approve: '승인',
  willRevert: '실행하면 되돌려질 거래예요. 승인하지 않는 것이 좋아요.',
  err_password_short: '비밀번호는 8자 이상이어야 해요.', err_password_wrong: '비밀번호가 맞지 않아요.',
  err_password_mismatch: '비밀번호 두 개가 달라요.', err_phrase_invalid: '복구 문구가 올바르지 않아요.',
  err_amount_invalid: '금액을 확인하세요.', err_vault_exists: '이미 지갑이 있어요.',
  privacy: '개인정보처리방침',
};
const en = {
  title: 'IEUM Wallet', welcome: 'A post-quantum (ML-DSA) wallet for IEUM Chain.',
  create: 'Create a new wallet', import: 'Import with recovery phrase', back: 'Back',
  phraseNote: 'These 12 words are your wallet. Write them down in order and keep them safe. Never share them.',
  phraseSaved: 'I wrote down the 12 words', phraseInput: 'Recovery phrase (12 or 24 words)',
  password: 'Password (8+ characters)', password2: 'Repeat password', passwordHint: 'Unlocks the wallet on this computer. If you forget it, import the recovery phrase again.',
  done: 'Done', unlock: 'Unlock', locked: 'Wallet is locked', lock: 'Lock',
  balance: 'Balance', send: 'Send', explorer: 'Explorer', sites: 'Connected sites', settings: 'Settings',
  copy: 'Copy', copied: 'Copied', alias: 'Address seen by contracts',
  to: 'To (ieum1… or 0x…)', amount: 'Amount (IEUM)', sent: 'Sent', viewTx: 'View transaction',
  noSites: 'No connected sites.', disconnect: 'Disconnect',
  reveal: 'Show recovery phrase', reset: 'Remove wallet from this browser',
  resetWarn: 'After removal you can only restore it with the recovery phrase. Make sure you have it written down.',
  confirmPassword: 'Enter your password', ok: 'OK', cancel: 'Cancel',
  connectTitle: 'Connection request', connectBody: 'This site will see your wallet address and can ask you to approve transactions. Every transaction needs separate approval.',
  connect: 'Connect', sendTitle: 'Transaction request', contractCall: 'Contract call', deploy: 'Contract deployment', transfer: 'Transfer',
  value: 'Amount', data: 'Data', fee: 'Estimated fee', feeCalc: 'Calculating…', reject: 'Reject', approve: 'Approve',
  willRevert: 'This transaction is expected to revert. Rejecting is recommended.',
  err_password_short: 'Password must be at least 8 characters.', err_password_wrong: 'Wrong password.',
  err_password_mismatch: 'Passwords do not match.', err_phrase_invalid: 'Invalid recovery phrase.',
  err_amount_invalid: 'Check the amount.', err_vault_exists: 'A wallet already exists.',
  privacy: 'Privacy policy',
};
const lang = (globalThis.chrome?.i18n?.getUILanguage?.() || navigator.language || 'en').toLowerCase().startsWith('ko') ? ko : en;
export const t = k => lang[k] ?? en[k] ?? k;
export const tErr = e => { const m = String(e?.message || e); return lang[`err_${m}`] || m; };
export const EXPLORER = 'https://iem.aah.name';
export const PRIVACY_URL = 'https://iem.aah.name/privacy';
