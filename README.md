# IEUM Wallet (이음 지갑) — Chrome extension

IEUM 체인(chainId 21004)용 양자내성 지갑 확장입니다. ieum1 계정(ML-DSA-44)을 만들고, IEUM을 보내고, 웹사이트의 거래 요청을 승인합니다.

- 키는 이 브라우저 안에만 있습니다. 복구 문구는 비밀번호(PBKDF2-SHA256 60만 회 + AES-256-GCM)로 암호화해 `chrome.storage.local`에 두고, 열린 동안만 `chrome.storage.session`(메모리)에 둡니다. 15분 쓰지 않으면 잠깁니다.
- 서버로 보내는 것은 체인 RPC 요청(https://irpc.aah.name)뿐입니다. 분석·추적 코드가 없습니다. → [PRIVACY.md](PRIVACY.md)
- 서명 규칙은 IEUM Core·[ieum-script](https://github.com/c4ei/ieum-script)·웹 지갑과 같습니다(`src/core/pq.js`, `src/core/client.js`는 ieum-script 0.2.1에서 가져옴).

## 설치(개발판)

```bash
npm ci && npm test && npm run build
```
크롬 `chrome://extensions` → 개발자 모드 → "압축해제된 확장 프로그램 로드" → `dist` 폴더.
웹스토어 업로드용 zip: `npm run zip`.

## 사이트에서 쓰기 (`window.ieum`)

EIP-1193 모양입니다. 0.1.2부터 `aah.name`(하위 도메인 포함)과 `localhost`에서만 제공합니다. 다른 사이트는 다음 버전에서 사이트별 허용으로 추가할 예정입니다. 메타마스크와 겹치지 않도록 `window.ethereum`이 아니라 `window.ieum`을 씁니다.

```js
if (!window.ieum) location.href = 'https://github.com/c4ei/ieum-extension';
const [address] = await ieum.request({ method: 'ieum_requestAccounts' }); // 연결 승인 창
const alias = await ieum.request({ method: 'ieum_evmAddress' });           // 계약에서 보이는 0x 주소(msg.sender)
const hash = await ieum.request({ method: 'ieum_sendTransaction', params: [{
  to: '0x…계약',            // 또는 ieum1…/0x… 받는 주소(송금)
  data: '0x…',              // 계약 호출 calldata. 배포는 to 없이 data=바이트코드
  value: '0x38d7ea4c68000', // wei(hex). 선택
}] });                       // 거래 승인 창 → 거래 해시
ieum.on('accountsChanged', accounts => { /* 잠금·연결 해제 시 [] */ });
```

| 메서드 | 설명 |
|---|---|
| `ieum_chainId` / `eth_chainId` | `0x520c` (21004) |
| `ieum_requestAccounts` | 연결 승인 후 `[ieum1…]` |
| `ieum_accounts` | 연결·열림 상태면 `[ieum1…]`, 아니면 `[]` |
| `ieum_evmAddress` | 내 계약 별칭 주소(0x) |
| `ieum_sendTransaction` | 송금·계약 호출·배포(승인 창). 0x 계약으로 보내면 자동으로 PqEvm 실행 |
| 조회 | `eth_blockNumber`, `eth_call`, `eth_estimateGas`, `eth_getBalance`, `eth_getCode`, `eth_getLogs`, `eth_getTransactionByHash`, `eth_getTransactionReceipt`, `eth_getTransactionCount`, `eth_getBlockByNumber`, `ieum_feeQuote`, `net_version` |

오류 코드: `4001` 사용자 거절, `4100` 연결 안 됨·잠김, `4200` 지원하지 않는 메서드, `-32602` 잘못된 인자.

v12부터 체인은 0x(secp256k1) 서명의 계약 배포·호출을 받지 않으므로, 메타마스크 대신 이 확장이 ieum1 서명을 맡습니다.

## 라이선스
MIT
