# MOK 현재 화면 (before)

포트폴리오용으로 리디자인 전 화면을 그대로 캡처한 기록입니다. 코드는 수정하지 않았고, 캡처한 날은 2026-12-09, 기준 커밋은 `80aa683`입니다.

## 캡처 방법

- 크기: 390×844 (아이폰), 2배 해상도(780×1688). iPhone Safari 17 UA, 터치·모바일 에뮬레이션, 한국어·Asia/Seoul
- 도구: Playwright(`playwright-core`) + 로컬 Google Chrome. 프로젝트 의존성에는 추가하지 않고 프로젝트 밖에서 실행
- 앱: `next build` 후 `next start`(포트 3100). `GEMINI_API_KEY`, `NEXT_PUBLIC_AMPLITUDE_API_KEY`를 비워서 실행
- 가짜 데이터
  - 첫 화면의 "샘플 영수증으로 체험하기"로 만든 샘플 정산(동아리 회식 · 한남동 고깃집 · 수진/서정/예은/소정 · 159,000원)
  - Gemini API는 호출하지 않음. `/api/recognize`, `/api/parse-rules`는 브라우저에서 가짜 응답으로 가로챔
    - 말로 설명하기: "예은이랑 소정이만 술 마셨어" 입력 → 수진·서정에게 "술 안 마심" 규칙을 돌려주는 응답
    - 영수증 인식 실패: 빈 이미지를 올리면 `overloaded`(503) 응답. 화면 문구는 "사용자가 많아요. 잠시 후 다시 시도해 주세요"
  - 외부 요청(Amplitude 등)은 전부 차단. 차단된 호스트는 없었음 (이벤트 전송 없음)
  - 공유 링크 화면은 결과 화면의 "정산 내역 공유하기"가 만든 실제 링크(`/s/...`)를 열어 캡처

## 화면 목록

각 화면은 390×844 한 장이고, 길이가 긴 화면은 `-full`(전체 길이)도 함께 있습니다.

| 파일 | 화면 |
|---|---|
| `01-home.png` | 첫 화면 |
| `02-items.png`, `02-items-full.png` | 영수증 항목 확인 |
| `03-people.png` | 참석자·조건 입력 (처음 상태) |
| `03-people-nl-typed.png` | 말로 설명하기: 문장 입력 |
| `03-people-nl-applied.png`, `03-people-nl-applied-full.png` | 말로 설명하기: 적용 결과 ("이렇게 반영했어요") |
| `04-result.png`, `04-result-full.png` | 결과 화면 |
| `04-result-breakdown-open.png`, `04-result-breakdown-open-full.png` | 결과 화면: 정산 내역 펼침 (수진) |
| `05-share.png`, `05-share-full.png` | 공유 링크 화면 (받는 사람이 보는 화면) |
| `06-receipt-failed.png` | 영수증 인식 실패 화면 |

## 디자인 시스템 정리

### 프레임워크·스타일링

- Next.js 16.5.0 (App Router, `cacheComponents`, Turbopack) · React 19.3.1 · TypeScript
- Tailwind CSS 4.3.3 (`@tailwindcss/turbopack`). `tailwind.config` 없이 `src/app/globals.css`의 `@theme`에서 토큰 정의
- 모바일 우선. 화면은 `max-w-[480px]` 가운데 정렬 컨테이너에 좌우 `px-5`(20px)

### 아이콘 라이브러리

- **없음.** lucide, heroicons, react-icons 등 외부 아이콘 라이브러리를 쓰지 않음
- 아이콘은 `src/components/ui.tsx`에 직접 그린 인라인 SVG 컴포넌트: `ChevronLeft`, `ChevronDown`, `WarnIcon`, `CheckIcon`, `EditIcon`, `PlusIcon`, `XIcon`, `CameraIcon`, `ImageIcon`
- 로고는 `src/lib/logo.ts`의 SVG 문자열을 `Logo` 컴포넌트와 공유 이미지(canvas)가 같이 사용

### UI 컴포넌트 방식

- **UI 컴포넌트 라이브러리 없음.** Radix, shadcn, Headless UI, clsx, class-variance-authority, tailwind-merge도 쓰지 않음
- 직접 만든 컴포넌트 + Tailwind 유틸리티 클래스를 템플릿 문자열로 조합
  - `src/components/ui.tsx`: `Button`(primary / secondary / ghost, 크기 md · action), `TextButton`, `OrganizerBadge`, `BottomCTA`, `StepHeader`(진행 바), `Alert`, `Check`, `Chip`, `Label`, `inputClass`
  - 그 외: `PersonCard`, `ReceiptUpload`(촬영/앨범 시트·로딩·오류 오버레이), `Toast`, `TrustQuestion`, `Logo`, `DraftSkeleton`
- 컨트롤 크기는 `src/lib/design.ts`의 `CONTROL`/`CONTROL_CLASS`로 통일. 누르는 영역은 항상 44px 이상 (보이는 높이는 입력창·메인 버튼 48, 보조 버튼 40, 칩 36px. 모자란 만큼은 `::after`로 확장)
- 영수증 카드(`.receipt`): 위아래 톱니 가장자리 + 점선(`.dashed`). 화면(CSS)과 정산 이미지(canvas)가 같은 값을 읽도록 `design.ts`의 `readDesignTokens`가 CSS 변수를 읽음
- 상태: 작성 중 정산은 `localStorage`(`mok:draft:v1`)에 보관. 공유 링크는 DB 없이 정산 데이터를 압축해 URL에 담음
- 애니메이션: `toast-in`, `sheet-in`, `fade-in`, 스켈레톤 `shimmer`. `prefers-reduced-motion`에서는 끔

### 폰트

- 지정: `--font-sans: "Pretendard Variable", Pretendard, -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", system-ui, sans-serif` (`globals.css`)
- `body`에 `word-break: keep-all` (어절 단위 줄바꿈)
- 금액: `.amount` / `.tnum`은 `font-variant-numeric: tabular-nums`, 굵게(700), 자간 -0.02em
- **주의: 웹폰트를 불러오지 않음.** 화면 CSS에는 `@font-face`나 `next/font`가 없어서, 기기에 Pretendard가 설치된 경우에만 Pretendard로 보이고 아니면 시스템 폰트(iOS는 Apple SD Gothic Neo)로 대체됨
  - `src/assets/fonts/`의 Pretendard Regular·Bold·ExtraBold OTF는 미리보기 이미지(`opengraph-image`, `twitter-image`)를 코드로 그릴 때만 쓰임
  - 이 캡처는 캡처한 컴퓨터에 설치된 Pretendard로 렌더링된 것이라, 실제 아이폰에서는 글꼴이 다르게 보일 수 있음
- 글자 크기는 Tailwind 임의값(`text-[16px]` 등)으로 직접 지정. 영수증 카드용은 CSS 변수

| 변수 | 값 |
|---|---|
| `--text-title` | 24px |
| `--text-total` | 30px |
| `--text-name` | 16px |
| `--text-amount` | 22px |
| `--text-caption` | 13px |
| `--text-tag` | 12px |

첫 화면 제목은 30px ExtraBold, 본문 16px, 라벨·캡션 13~15px.

### 색상 토큰

`globals.css`의 `@theme`. 모두 Tailwind 기본 팔레트를 가리키는 별칭입니다. (실제 값은 빌드된 CSS에서 확인)

| 토큰 | 가리키는 값 | 색상 | 용도 |
|---|---|---|---|
| `brand` | indigo-600 | `#4f39f6` | 포인트(버튼, 진행 바, 강조 글자) |
| `brand-strong` | indigo-700 | `#432dd7` | 눌렀을 때, 총무 칩 글자 |
| `brand-soft` | indigo-50 | `#eef2ff` | 보조 버튼·칩·안내 배경 |
| `warn` | pink-600 | `#e30076` | 경고·오류 글자 |
| `warn-icon` | pink-500 | `#f6339a` | 경고 아이콘 |
| `warn-soft` | pink-50 | `#fdf2f8` | 경고 배경 |
| `ink` | gray-900 | `#101828` | 제목·금액 |
| `body` | gray-700 | `#364153` | 본문 (`body` 기본 글자색) |
| `label` | gray-500 | `#6a7282` | 라벨·보조 글자 |
| `line` | gray-200 | `#e5e7eb` | 테두리·점선 |
| `surface` | gray-50 | `#f9fafb` | 영수증 카드 배경 |

- 배경은 흰색(`#fff`), `themeColor`도 `#ffffff`. 다크 모드는 없음
- 비활성 버튼은 `bg-gray-200 text-gray-500`, 입력창 포커스는 `border-brand` + `ring-indigo-100`
- 스켈레톤 그라디언트는 `#f3f4f6` → `#e5e7eb` 직접 지정

### 형태

- 모서리: 메인 버튼·카드 `rounded-2xl`(16px), 보조 버튼·입력 옆 버튼 `rounded-xl`(12px), 칩 `rounded-full`, 총무 칩 `rounded-md`
- 하단 고정 CTA(`BottomCTA`)와 3단계 진행 바(항목 확인 → 참석자·예외 조건 → 결과)

---

# 말로 설명하기가 실패하는 장면 (2026-12-09)

실제 Gemini API(`gemini-3.5-flash-lite`)로 `/api/parse-rules`를 호출해 캡처했습니다. 기준은 커밋 `1c8dd47`(코드 변경 없음)이고, 캡처 조건은 위와 같습니다(390×844, 2배 해상도). 이 호출만 실제 API로 보냈고 영수증 인식(`/api/recognize`)은 가짜 실패 응답입니다. Amplitude는 키를 비우고 외부 요청을 차단했습니다.

JSON은 앱 서버가 브라우저로 돌려준 응답 그대로입니다. 서버가 Gemini의 출력에서 실제 참석자·항목에 맞는 규칙만 걸러낸 뒤의 값이라, Gemini의 원본 출력과는 다를 수 있습니다. `participantId`는 실행 때마다 달라지는 임의 id이고, 아래에는 이름을 괄호로 덧붙였습니다. `ai` 항목은 서버가 붙인 재시도 횟수와 응답 모델입니다.

| 파일 | 내용 |
|---|---|
| `07-nl-fail-full-1-typed.png` | ① 문장 입력 |
| `07-nl-fail-full-2-applied.png` (`-full`) | ① 적용 후 |
| `07-nl-fail-full-3-result.png` (`-full`) | ① 결과 화면 |
| `07-nl-fail-partial-1-typed.png`, `-2-applied.png`, `-3-result.png` | ② 입력 · 적용 후 · 결과 (적용 후와 결과는 `-full`도 있음) |
| `07-nl-fail-cafe-0-items.png` | ③ 직접 입력으로 만든 카페 항목 |
| `07-nl-fail-cafe-1-typed.png`, `-2-applied.png`, `-3-result.png` | ③ 입력 · 적용 후 · 결과 (적용 후와 결과는 `-full`도 있음) |

## ① 완전 실패: "소정이가 본인이 50%를 내기로 했어"

- 상태: 샘플 영수증(159,000원, 수진·서정·예은·소정), 1차만 있음
- Gemini가 돌려준 값:

```json
{"rules":[],"notUnderstood":["소정이가 본인이 50%를 내기로 했어"],"ai":{"retries":0,"model":"gemini-3.5-flash-lite"}}
```

- 화면
  - 실패 문구 1: "이 문장은 이해하지 못했어요. '예은이랑 소정이만 술 마셨어'처럼 써 보거나 아래 버튼으로 선택해 주세요"
  - 실패 문구 2: "이해하지 못한 부분: “소정이가 본인이 50%를 내기로 했어”" + "아래 조건 버튼으로 직접 선택해 주세요"
  - 반영된 칩: 없음. 참석자 카드는 모두 처음 상태("술 안 마심", "빼고 나누기"가 눌리지 않음)
  - 입력창의 문장은 지워지지 않고 그대로 남음
- 결과: 규칙이 없어서 4명이 39,750원씩 똑같이 나눔. "50%" 같은 비율 분담은 규칙 종류(술 제외·1차만/2차만·항목 제외·빼고 나누기)에 없어서 표현할 수 없음

## ② 부분 인식: "1차는 넷이 했고 예은은 술 안 먹음, 2차는 예은이 빼고 먹음"

- 상태: 샘플 영수증. 2차 영수증이 없음
- Gemini가 돌려준 값:

```json
{"rules":[{"participantId":"cf84829a(예은)","type":"exclude_category","value":"alcohol"},{"participantId":"cf84829a(예은)","type":"only_round","value":1}],"notUnderstood":["2차는 예은이 빼고 먹음"],"ai":{"retries":0,"model":"gemini-3.5-flash-lite"}}
```

- 화면
  - 반영된 칩: "이렇게 반영했어요 — 예은: 술 안 마심" (+ "되돌리기" 링크). 예은 카드의 "술 안 마심" 칩이 눌린 상태
  - 무시된 부분 ①: Gemini가 이해하지 못했다고 돌려준 “2차는 예은이 빼고 먹음”
  - 무시된 부분 ②: Gemini가 준 `only_round`(1차만) 규칙은 앱이 버림. 2차 영수증이 없어서 쓸 수 없기 때문이고, 화면에는 “1차·2차 조건 (2차 영수증이 없어요)”로 표시됨
  - 실패 문구: "이해하지 못한 부분: “2차는 예은이 빼고 먹음”, “1차·2차 조건 (2차 영수증이 없어요)” / 아래 조건 버튼으로 직접 선택해 주세요"
  - 성공 안내와 실패 안내가 동시에 뜸
- 결과: 예은 31,000원, 나머지 세 명 42,666~42,667원(총무 +1원 조정 안내). 합계는 영수증과 같음

같은 문장을 반복 실행하면 Gemini 응답이 달라졌습니다. 이 캡처를 찍기 전에 스크립트 오류로 같은 문장을 여러 번 보냈을 때의 기록입니다.

- 예은 술 제외 규칙 1개만 돌려주고 `notUnderstood`는 “2차는 예은이 빼고 먹음”
- 예은 술 제외 규칙 1개만 돌려주고 `notUnderstood`에 문장 전체를 넣음 (이때 사용한 응답 전문은 남기지 않았고 `rules`/`notUnderstood`만 확인)
- `429 overloaded` (`{"error":"overloaded","retries":1}`)로 실패. 앱은 이 경우 "다시 시도" 안내를 보여줌

## ③ 카페 상황: "디저트는 다 같이 먹고 음료는 각자 시킨 사람이 내"

- 상태: 카페 영수증이 없어서 직접 입력으로 만듦. 영수증 인식을 가짜 실패로 막고 "직접 입력하기"로 들어가 항목을 입력
  - 디저트(종류 "음식"): 치즈케이크 6,500원, 쿠키 3,000원
  - 음료(종류 "음료") 4잔: 아메리카노 4,500원, 카페라떼 5,000원, 아이스티 5,500원, 딸기라떼 6,000원
  - 합계 30,500원, 참석자 수진(총무)·서정·예은·소정
  - 직접 입력은 가게 종류(`receipt_type`)가 정해지지 않으므로 카페 영수증일 때만 뜨는 안내 문구는 나오지 않음
- Gemini가 돌려준 값:

```json
{"rules":[],"notUnderstood":["디저트는 다 같이 먹고 음료는 각자 시킨 사람이 내"],"ai":{"retries":0,"model":"gemini-3.5-flash-lite"}}
```

- 화면
  - 실패 문구 1: "이 문장은 이해하지 못했어요. '예은이랑 소정이만 술 마셨어'처럼 써 보거나 아래 버튼으로 선택해 주세요"
  - 실패 문구 2: "이해하지 못한 부분: “디저트는 다 같이 먹고 음료는 각자 시킨 사람이 내”" + "아래 조건 버튼으로 직접 선택해 주세요"
  - 반영된 칩: 없음. 문장 전체가 무시됨
  - 안내 문구가 예시로 든 "술 마셨어"는 카페 상황과 맞지 않음
- 결과: 규칙이 없어서 30,500원을 4명이 7,625원씩 똑같이 나눔. "각자 시킨 음료는 각자 내기"는 지금의 규칙 종류로는 `exclude_item`을 항목마다 사람 수만큼 만들어야 해서 한 문장으로는 표현이 안 됨

## 정리

| 문장 | 규칙 | 반영 | 무시 |
|---|---|---|---|
| ① 소정 50% | 0개 | 없음 | 문장 전체 |
| ② 1·2차 혼합 | 2개(예은 술 제외, 예은 1차만) | 예은 술 제외 1개 | “2차는 예은이 빼고 먹음”, 1차만 규칙(2차 영수증 없음) |
| ③ 카페 디저트·음료 | 0개 | 없음 | 문장 전체 |
