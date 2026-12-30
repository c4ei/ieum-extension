# Chrome 웹스토어 등록 메모

## 기본
- 이름: IEUM Wallet / 이음 지갑 (IEUM Wallet)
- 카테고리: 도구(Tools) → 또는 개발자 도구
- 언어: 영어(기본), 한국어
- 개인정보처리방침 URL: https://iem.aah.name/privacy
- 홈페이지: https://github.com/c4ei/ieum-extension · 지원: https://github.com/c4ei/ieum-extension/issues

## 단일 목적(Single purpose)
IEUM 체인용 암호화폐 지갑: ieum1 계정 관리, IEUM 송금, 사용자가 허락한 웹사이트의 거래 요청 서명.
(A cryptocurrency wallet for IEUM Chain: manage ieum1 accounts, send IEUM, and sign transaction requests from websites the user approves.)

## 권한 사유(Permission justification)
- `storage`: 암호화된 지갑(복구 문구 암호문)과 연결된 사이트 목록을 브라우저에 저장하고, 열린 동안의 상태를 세션 저장소에 둡니다.
- 호스트 `https://irpc.aah.name/*`: IEUM 체인 RPC로 잔액 조회·거래 전송.
- 콘텐츠 스크립트 `https://iem.aah.name/*`, `https://aah.name/*`, `https://*.aah.name/*`, `http://localhost/*`, `http://127.0.0.1/*`: 이음 서비스 사이트(안전거래·공증 등)가 `window.ieum`으로 연결·거래 승인을 요청할 수 있게 합니다. 페이지 내용을 읽거나 바꾸지 않으며, 사용자가 승인 창에서 허락한 요청만 처리합니다. localhost는 개발자가 자기 dApp을 시험할 때 씁니다.

## 원격 코드
사용하지 않음(No). 모든 코드는 패키지 안에 번들되어 있습니다.

## 데이터 사용 공개(Data usage)
- 수집하는 사용자 데이터: 없음. (지갑 주소·서명된 거래는 사용자가 요청한 체인 RPC 전송 목적에만 사용)
- 인증 정보(Authentication information): 비밀번호·복구 문구는 기기 안에서만 암호화 보관, 외부 전송 없음 → "수집 안 함"
- 체크: 판매 안 함 / 핵심 기능과 무관한 용도로 사용·전송 안 함 / 신용도 판단·대출 목적 사용 안 함

## 설명(짧게, 132자 이내)
Post-quantum (ML-DSA-44) wallet for IEUM Chain: create ieum1 accounts, send IEUM and approve site transactions.

## 이전 반려를 피하려고 확인할 것
- 개인정보처리방침 URL이 실제로 열리는지(등록 전에 매니저 배포 확인)
- 스크린샷 1280×800 최소 1장, 작은 프로모션 타일 440×280
- 설명에 다른 브랜드(MetaMask 등) 이름을 상표처럼 쓰지 않기, 과장 문구("가장 안전한") 쓰지 않기
- 쓰지 않는 권한을 요청하지 않기(현재 storage 하나)
