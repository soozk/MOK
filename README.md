# MOK (몫) · AI 영수증 항목별 정산 도우미

영수증을 찍고 참석자별 예외 조건(술 안 마심, 1차만/2차만, 빼고 나누기, 항목별 체크)을 넣으면
사람마다 낼 금액을 **계산 근거와 함께** 보여 주고, 링크 하나로 단톡방에 공유합니다. 자세한 요구사항은 `../PRD.md`.

## 시작하기

```bash
cp .env.example .env.local   # GEMINI_API_KEY 입력
npm install
npm run dev                  # http://localhost:3000
npm test                     # 계산 로직 단위 테스트 (Vitest)
```

- AI 모델은 Google Gemini 무료 등급의 `gemini-3.1-flash-lite`가 기본이며 `GEMINI_MODEL`로 바꿀 수 있습니다. 서버가 혼잡하면 같은 모델로 재시도한 뒤 대체 모델로 넘어가며(`GEMINI_FALLBACK_MODELS`로 목록 지정), 영수증 인식은 화면에서 한 번 더 자동으로 시도합니다.
- `GEMINI_API_KEY`가 없어도 **샘플 영수증으로 체험하기**는 AI 호출 없이 끝까지 동작합니다.
- 공유 링크는 DB 없이 정산 데이터를 압축해 URL에 담습니다. 서버에 저장하지 않아요.

## 분석 (Amplitude)

- 이벤트 이름·속성은 `src/lib/analytics.ts` 한 파일에서만 정의합니다. 개인정보(이름, 계좌, 항목명, 말로 설명한 원문)는 보내지 않아요.
- 운영(production)에서만 전송하고, 로컬에서는 콘솔(`[analytics] ...`)에만 찍어요. 로컬에서도 보내 보려면 `NEXT_PUBLIC_AMPLITUDE_DEV=true`.
- 키는 `NEXT_PUBLIC_AMPLITUDE_API_KEY`. Vercel 환경변수에도 넣고 **재배포**해야 적용돼요 (`NEXT_PUBLIC_*`는 빌드 때 들어가요).

## 폴더 구조

```
src/
├─ app/
│  ├─ page.tsx                  /            시작 화면 (영수증 등록 · 샘플 체험)
│  ├─ new/items/page.tsx        /new/items   ① 항목 확인·수정 (1차/2차 탭, 합계 불일치 경고)
│  ├─ new/people/page.tsx       /new/people  ② 참석자 + 예외 조건 (말로 설명하기, 사람별 칩)
│  ├─ new/result/page.tsx       /new/result  ③ 사람별 카드·근거, 원 단위, 계좌, 공유
│  ├─ s/[id]/                   /s/[데이터]  공유 링크 열람 (로그인 없음, 30일 만료) + OG 이미지
│  ├─ api/recognize             영수증 이미지 → 항목 JSON (Gemini Vision)
│  ├─ api/parse-rules           자연어 → 규칙 JSON (AI 출력은 서버에서 다시 검증)
│  ├─ opengraph-image.tsx, icon.svg
│  └─ globals.css               디자인 토큰 (인디고/핑크), 영수증 톱니·점선, 스켈레톤
├─ components/                  Logo(코인 O), ui(버튼·칩·알림), PersonCard, ReceiptUpload, Toast
└─ lib/
   ├─ calc.ts / calc.test.ts    ★ 결정적 정산 계산 (순수 함수) + 테스트
   ├─ ai.ts                     Gemini 호출 (서버 전용, 구조화 출력)
   ├─ share.ts                  정산 데이터 ↔ URL 문자열 (fflate 압축, 30일 만료)
   ├─ draft-store.ts            작성 중 상태 (localStorage)
   ├─ image.ts                  클라이언트 전처리 (HEIC→JPEG, EXIF 회전, 1600px·1MB 이하)
   └─ analytics.ts (Amplitude 이벤트), format.ts, clipboard.ts, share-image.ts, sample.ts, site.ts
```

## 계산 규칙 (`src/lib/calc.ts`)

| 조건 | 규칙 | 계산 |
| --- | --- | --- |
| 술 안 마심 | `exclude_category: alcohol` | 술 항목 제외 |
| 1차만 / 2차만 | `only_round: 1 \| 2` | 다른 차수 항목 제외 (그 차수 부가세·봉사료 포함) |
| 빼고 나누기 | `exempt` | 0원 |
| 항목별 체크 해제 | `exclude_item: 항목 id` | 해당 항목 제외 |

- 부가세·봉사료(이름으로 판별)는 그 차수 참석자끼리 균등 분배, 0원 이하(할인·서비스)는 전체 인원이 분배
- 총무 외 참석자는 항상 올림(그대로/10원/100원 단위), 남는 차액은 총무 몫에서 조정 → 합계 = 영수증 총액 보장
- 모든 사람이 빠진 항목이 있으면 경고하고 결과로 넘어가지 않음

## 배포 (Vercel)

1. Vercel에 import
2. **Environment Variables에 `GEMINI_API_KEY`를 반드시 추가** (없으면 영수증 인식·말로 설명하기가 동작하지 않아요) 후 재배포

## 출시 전 확인

- [ ] 카카오톡 인앱 브라우저(iOS/Android)에서 사진 찍기·앨범 선택·링크 복사·이미지 저장
- [ ] 실제 영수증 20장 이상으로 인식 정확도·평균 응답 시간(목표 10초) 측정
