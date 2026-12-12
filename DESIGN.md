# DESIGN.md — 새 화면 만들 때 지킬 것

화면 규칙의 기준은 이 파일이다. 규칙을 어기는 코드는 `src/lib/design-rules.test.ts`와 `colors.test.ts`가 막는다(`npm test`).
몬타주의 체계(투명도 단계, 크기 단계, 포커스 링 패턴)는 참고하고, 색·라운드 값은 MOK에 맞게 정한다. 출처: 원티드 몽타주 디자인 시스템 참고(`docs/design-tokens-montage.md`). 원티드 로고·이름은 화면에 쓰지 않는다.

## 1. 색: 변수만 쓴다
- 색은 `src/app/globals.css`의 `@theme` 변수로만 정의하고, 화면은 Tailwind 이름(`bg-brand`, `text-label`, `border-line` …)으로만 쓴다. **hex·rgb 직접 쓰기와 `gray-500`·`indigo-600` 같은 Tailwind 기본 색 이름은 금지**(테스트가 막는다).
- 서버에서 그리는 이미지(첫 화면 미리보기·로고·공유 미리보기)는 `src/lib/colors.ts`를 쓴다. 두 곳이 같은 값인지 `colors.test.ts`가 확인한다. 색을 바꿀 때는 두 곳과 `scripts/make-og-share.mjs`(공유 링크 미리보기 PNG 재생성)를 같이 고친다.

| 용도 | 변수 | 값 |
|---|---|---|
| 메인(버튼·링크·선택 글자) | `brand` | `#3F51D9` |
| 눌림 | `brand-strong` | `#3342B8` |
| 연한 배경(선택된 칩 등) | `brand-soft` | `#F0F1FC` |
| 선택 테두리 / 포커스 링 | `brand-line` / `brand-ring` | 메인 28% / 14% |
| 에러(선·아이콘·링) | `error` / `error-ring` | `#FF4242` / 14% |
| 에러 글자 | `error-text` | `#C62828` (#FF4242는 글자로 쓰면 흰 배경 위 3.4:1이라 4.5:1이 안 된다) |
| 에러 안내 배경 | `error-soft` | `#FF4242` 6% |
| 주의(오류는 아니지만 확인이 필요한 안내) | `caution`(아이콘) / `caution-soft`(배경) / `caution-text`(글자) | `#FF9200`(몬타주 Orange/50 참고) / 8% / `#995800`. `#FF9200`은 흰 배경 위 2.2:1이라 글자로 쓰지 않는다. `caution-text`는 흰 배경 6:1·주의 배경 위 5.2:1 |
| 글자 기본 / 보조 / 비활성·힌트 / 16% | `ink`·`body` / `label` / `hint` / `faint` | `#171719` 88% / 61% / 28% / 16% |
| 테두리 기본 / 카드·약한 구분선 | `line` / `line-soft` | `#70737C` 16% / 8% |
| 비활성 버튼 | `disabled` 바탕 + `faint` 글자 | 몬타주 disable 토큰 방식 |
| 바탕·딤·스낵바 | `paper`·`surface`·`dim`·`snackbar` | 흰색·`#F7F7F8`·`#171719` 22%·`#171719`(불투명) |

- 글자색은 위 4단계만. 보조(`label`, 61%)는 연한 메인 배경 위에서 4.34:1이라 4.5:1에 못 미치므로 `brand-soft` 위에는 `ink`나 `brand`를 쓴다.
- `hint`(28%)는 흰 배경 위 1.86:1이다. 입력칸 힌트(placeholder)·비활성에만 쓰고, 읽어야 하는 문구에는 쓰지 않는다.

## 2. 라운드: 3단계만
| 이름 | 값 | 어디에 |
|---|---|---|
| `rounded-chip` | 10 | 칩, 조건 태그(정산 이미지 포함) |
| `rounded-control` | 12 | 버튼, 입력칸, 은행 선택칸, 세그먼트 바깥, 스낵바, 아이콘 버튼, 안내(Alert) 상자 |
| `rounded-surface` | 16 | 바텀시트 위쪽(`rounded-t-surface`), 드롭다운 목록, 카드 |

- **다른 요소 안에 들어가는 작은 요소(세그먼트 선택 칸, 총무·나 배지)는 8**(`rounded-inset`). 세그먼트 선택 칸은 바깥 12 − 안쪽 여백 4라서 8이다. 배지를 10으로 올리면 누를 수 있는 칩(10)과 모양이 같아져 구분이 약해지므로 8을 유지한다(칩은 누르는 것, 배지는 표시만 하는 것).
- **완전히 둥근 pill(`rounded-full`)과 기본 `rounded-*`(`rounded-xl` 등)은 쓰지 않는다.** 동그란 버튼이 필요하면 만들지 말고 `rounded-control` 아이콘 버튼(`CONTROL_CLASS.icon`)을 쓴다. 영수증 카드(`.receipt`)의 톱니 가장자리는 모양 자체라 이 규칙과 별개다.

## 3. 아이콘: Lucide 하나
- `src/components/icons.tsx`의 컴포넌트만 쓴다(`lucide-react`). **`<svg>` 직접 그리기 금지**(로고 제외).
- **선 굵기는 2 하나.** 크기는 **16 / 20 / 24 세 단계만**, 그리고 **같은 아이콘은 어디서나 같은 크기**: ×·아래 화살표·더하기·경고 20, 연필·체크 16, 뒤로 가기·카메라·이미지 24. 화면에서 `size`를 넘기지 않는다(아이콘마다 `icons.tsx`에서 한 번만 정한다). 바텀시트는 제목 줄 오른쪽에 같은 × 아이콘(20, 눌리는 영역 44)을 두고, 밑줄 글자 "닫기" 버튼은 쓰지 않는다.
- 새 아이콘이 필요하면 `icons.tsx`에 크기를 정해 추가한다.

## 4. 크기와 모양
| 요소 | 규칙 | 컴포넌트 |
|---|---|---|
| 메인 버튼 | 48, 좌우 20, 15px·600, 라운드 12 | `Button`(기본) |
| 보조 버튼 | 40(누르는 영역 44), 14px·600, 흰 배경 + 테두리 16%. 선택 상태 = 연한 배경 + 메인색 글자(메인처럼 채우지 않는다) | `Button size="action" variant="ghost"/"selected"` |
| 큰 흰 테두리 버튼 | 48, 15px·600 | `Button variant="ghost"` |
| 입력칸·은행 선택 | 48, 라운드 12, 포커스 = 메인색 테두리 + 바깥 4px 링(메인 14%), 에러 = 같은 방식으로 `#FF4242`(`aria-invalid`) | `inputClass`·`Input` |
| 칩 | 36(누르는 영역 44), 라운드 10, 선택 = 연한 배경 + 메인 28% 테두리 + 메인 글자, 미선택 = 테두리 16% | `Chip` |
| 배지(총무·나) | 높이 24(글자 12px·500 + 위아래 4), 좌우 6, 라운드 8, 연한 메인 배경 + 메인 글자, **테두리 없음, 누를 수 없음**. 칩과 달리 눌리지 않는 표시라 작고 테두리가 없다 | `Badge`·`OrganizerBadge`·`MeBadge`(`ui.tsx`), 정산 이미지도 같은 값 |
| 세그먼트 | 바깥 높이 44(터치 영역 기준), 바깥 배경 `#70737C` 8%, 안쪽 여백 4, 선택 칸 흰색·라운드 8·옅은 그림자 | `SegmentedControl` |
| 스낵바 | 어두운 **불투명** 배경(입력 폼 위에 떠도 뒤 글자와 겹치지 않게), 라운드 12, 글자 15px·600, 동작은 흰색 15px·600 텍스트 버튼(밑줄 없음) | `useToast()` → `Snackbar`(sonner) |
| 바텀시트 | 위쪽 라운드 16, 딤 22%, 손잡이 표시, 아래로 끌어 닫기 | `BottomSheet`(Vaul) |

- 보이는 크기가 44보다 작은 컨트롤은 `::after`로 눌리는 영역을 44 이상으로 채운다(`src/lib/design.ts`의 `CONTROL_CLASS`).
- 새 변형이 필요하면 `components/ui/`의 컴포넌트에 추가하고, 화면에서 따로 클래스를 조합하지 않는다.

## 5. 글자
- 글꼴은 Pretendard 가변 폰트(`src/assets/fonts/PretendardVariable.woff2`, `next/font/local`로 직접 서비스, 외부 요청 없음). 글자 단계는 몬타주 단계 중에서만 고른다.
- **32·700 = 화면의 주인공**(첫 화면 문구, 결과 금액. `--text-total`). **24·700 = 페이지 제목**(`--text-title`, 단계 화면·공유 화면 등 모든 페이지 제목 하나). 이 두 가지가 큰 글자의 전부다. **굵기 800 이상 금지.**
- 나머지: 섹션 제목 15·700, 시트 제목 17·700, 본문 15~16, 보조 14, 안내 13, 태그 12. 이 외 크기는 `docs/design-tokens-montage.md`의 글자 표에서 가장 가까운 단계로 맞춘다.

## 6. 바꾸지 말 것
화면 문구, 계산 로직(`calc.ts`), Amplitude 이벤트(이름·금액·계좌 등 보내지 않기), 기능과 화면 흐름. 문구가 바뀌면 측정 스크립트(`scripts/measure-ui.mjs`)가 멈춘다.

## 7. 확인
`npm test`(규칙 테스트 포함) → `npx tsc --noEmit` → `npm run lint` → `next build` 후 `node scripts/measure-ui.mjs --out docs/portfolio/soft/after`로 캡처·측정(`docs/portfolio/soft/after/README.md`).
