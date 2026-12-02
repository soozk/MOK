# MOK (몫) · AI 영수증 항목별 정산 도우미

영수증을 찍고 참석자별 예외 조건(술 안 마심, 1차만/2차만, 빼고 나누기, 항목별 체크)을 넣으면
사람마다 낼 금액을 **계산 근거와 함께** 보여 주고, 링크 하나로 단톡방에 공유합니다. 자세한 요구사항은 `../PRD.md`.

## 시작하기

```bash
cp .env.example .env.local   # ANTHROPIC_API_KEY 입력
npm install
npm run dev                  # http://localhost:3000
npm test                     # 계산 로직 단위 테스트 (Vitest)
```

- AI 모델은 Claude Sonnet 5.5(`claude-sonnet-5-5`)가 기본이며 `ANTHROPIC_MODEL`로 바꿀 수 있습니다.
- `ANTHROPIC_API_KEY`가 없어도 **샘플 영수증으로 체험하기**는 AI 호출 없이 끝까지 동작합니다.
- Redis 환경변수가 없으면 공유 링크는 메모리에 저장됩니다 (서버 재시작 시 사라짐).

## 폴더 구조

```
src/
├─ app/
│  ├─ page.tsx                  /            시작 화면 (영수증 등록 · 샘플 체험)
│  ├─ new/items/page.tsx        /new/items   항목 확인·수정, 합계 불일치 경고, 2차 추가
│  ├─ new/people/page.tsx       /new/people  참석자 추가 (총무 기본 포함, 중복 이름 경고)
│  ├─ new/rules/page.tsx        /new/rules   자연어 → "이렇게 이해했어요", 칩, 항목별 체크
│  ├─ new/result/page.tsx       /new/result  사람별 카드·근거, 원 단위 설정, 계좌, 공유
│  ├─ s/[id]/                   /s/[id]      공유 링크 열람 (로그인 없음, 30일 만료) + OG 이미지
│  ├─ api/recognize             영수증 이미지 → 항목 JSON (Claude Vision)
│  ├─ api/parse-rules           자연어 → 규칙 JSON (AI 출력은 서버에서 다시 검증)
│  ├─ api/settlements           공유용 저장 (금액은 서버에서 재계산 후 저장)
│  ├─ api/events                지표 이벤트 (샘플 세션은 sample=true로 분리)
│  ├─ opengraph-image.tsx, icon.svg
│  └─ globals.css               디자인 토큰 (인디고/핑크), 영수증 톱니·점선, 스켈레톤
├─ components/                  Logo(코인 O), ui(버튼·칩·알림), PersonCard, ReceiptUpload, Toast
└─ lib/
   ├─ calc.ts / calc.test.ts    ★ 결정적 정산 계산 (순수 함수) + 테스트
   ├─ ai.ts                     Claude 호출 (서버 전용, 구조화 출력)
   ├─ db.ts                     Upstash Redis(TTL 30일) / 메모리 저장소
   ├─ draft-store.ts            작성 중 상태 (localStorage)
   ├─ image.ts                  클라이언트 리사이즈 · HEIC→JPG
   └─ format.ts, clipboard.ts, share-image.ts, og.tsx, sample.ts, analytics.ts
```

## 계산 규칙 (`src/lib/calc.ts`)

| 조건 | 규칙 | 계산 |
| --- | --- | --- |
| 술 안 마심 | `exclude_category: alcohol` | 술 항목 제외 |
| 1차만 / 2차만 | `only_round: 1 \| 2` | 다른 차수 항목 제외 (그 차수 부가세·봉사료 포함) |
| 빼고 나누기 | `exempt` | 0원 |
| 항목별 체크 해제 | `exclude_item: 항목 id` | 해당 항목 제외 |

- 부가세·봉사료(이름으로 판별)는 그 차수 참석자끼리 균등 분배, 0원 이하(할인·서비스)는 전체 인원이 분배
- 총무 외 참석자는 1원 단위 내림(또는 10/100원 올림·내림), 남는 차액은 총무 몫에서 조정 → 합계 = 영수증 총액 보장
- 모든 사람이 빠진 항목이 있으면 경고하고 결과로 넘어가지 않음

## 배포 (Vercel)

1. Vercel에 import → Marketplace에서 **Upstash Redis** 연결 (`KV_REST_API_URL/TOKEN` 자동 주입)
2. `ANTHROPIC_API_KEY`, `NEXT_PUBLIC_SITE_URL` 설정

## 출시 전 확인

- [ ] 카카오톡 인앱 브라우저(iOS/Android)에서 사진 찍기·앨범 선택·링크 복사·이미지 저장
- [ ] 실제 영수증 20장 이상으로 인식 정확도·평균 응답 시간(목표 10초) 측정
