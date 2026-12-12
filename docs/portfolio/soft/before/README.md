# 소프트케이스 before: UI 라이브러리 교체 전 main 화면

- 기준: main `35b448e`(2026-12-12), 프로덕션 빌드, 모바일 390×844 @2x, 샘플 데이터(가짜 응답 없이 샘플만 사용, 실제 Gemini 호출 없음).
- 앱 코드는 바꾸지 않았다. 캡처와 측정만 했다(측정 스크립트는 `scripts/measure-ui.mjs`).
- 길이가 긴 화면은 전체 페이지(fullPage)로 찍었다. 이 경우 화면 아래에 고정된 버튼 영역은 실제 위치(첫 화면 높이 안)에 한 번만 보인다. 첫 화면·샘플 선택 창·은행 드롭다운은 화면 크기(844px) 그대로다.
- 접두사 `r-` = 고깃집 회식 샘플, `c-` = 카페 모임 샘플. 접두사 없는 것은 공통.

## 재측정 (after 캡처용)
같은 스크립트로 다시 잰다: 앱을 `GEMINI_API_KEY`·`NEXT_PUBLIC_AMPLITUDE_API_KEY`를 비우고 `next build && next start -p 3300`으로 띄운 뒤 `npm i --no-save playwright-core && node scripts/measure-ui.mjs --base http://localhost:3300 --out docs/portfolio/soft/after`. 캡처 PNG와 `measurements.json`(이 폴더에도 before 값이 있다)이 `--out` 폴더에 저장되고, 파일 이름은 이 폴더와 같다.

## 알려진 문제 (교체 때 같이 고칠 것)
- **은행 드롭다운이 하단 고정 버튼 영역에 가려진다.** 받을 계좌의 은행 선택 목록(`r/c-07-bank-dropdown.png`)이 화면 아래 고정된 "정산 내역 공유하기" 영역과 겹친다. 측정값: 목록 551~791px, 고정 버튼 위끝 672px(`measurements.json`의 `bankOverlap.overlaps: true`). 목록이 버튼보다 위에 그려져 눌러서 고를 수는 있지만 아래 버튼과 겹쳐 보이고, 목록은 5개에서 잘려 스크롤된다. 위치: `src/components/BankField.tsx:163`. 라이브러리 교체 때 같이 고친다. after에서도 `bankOverlap.overlaps`로 확인한다.

## 캡처 목록
| 화면 | 파일 |
|---|---|
| 첫 화면 | `01-home.png` |
| 샘플 선택 창(바텀 시트) | `02-sample-chooser.png` |
| 항목 확인 | `r-03-items.png`, `c-03-items.png` |
| 참석자 · 사람별 | `r-04-people-by-person.png`, `c-04-people-by-person.png`, `c-04b-people-by-person-picker-open.png`(안 먹은 메뉴 펼침) |
| 참석자 · 메뉴별 | `r-05-people-by-menu.png`, `c-05-people-by-menu.png` |
| 결과 | `r-06-result.png`, `c-06-result.png`, `r-06b-…-breakdown-open.png`, `c-06b-…-breakdown-open.png`(10원 단위 선택 + 첫 카드 펼침) |
| 은행 드롭다운 | `r-07a-bank-closed.png`, `c-07a-bank-closed.png`(닫힘), `r-07-bank-dropdown.png`, `c-07-bank-dropdown.png`(열림) |
| 공유 링크 | `r-08-share.png`, `c-08-share.png`, `r-08b-share-name-selected.png`, `c-08b-share-name-selected.png`(이름 선택 후, 계좌 입력 상태) |

`r-07-bank-dropdown.png` 같은 이름이 `r-07`로 시작하는 파일이 둘이라 헷갈리면 `07a`(닫힘)와 `07`(열림)로 구분한다.

## 서로 다른 곳 목록
숫자는 브라우저에서 실제로 잰 값(아이콘 크기·선 굵기, 버튼 높이·모서리·글자, 글자 크기·굵기)이고, 위치는 코드의 파일:줄이다. "기준"은 `src/lib/design.ts`와 `src/components/ui.tsx`가 정한 값이다. 의도된 차이(예: 누르는 영역 44px를 맞추려고 보이는 크기가 다른 것)와 의도 없이 어긋난 것을 구분하지 않고 모두 적었고, 판단은 교체 때 한다.

### 1. 아이콘 크기·굵기
같은 종류의 아이콘이 화면마다 크기가 다르거나, 종류에 따라 선 굵기가 섞여 있다.

| 아이콘 | 크기 / 굵기 | 쓰이는 곳(위치) | 어긋나는 점 |
|---|---|---|---|
| × (XIcon) | 기본 18 / 2 | 항목 삭제 `new/items/page.tsx:346`, 참석자 제거 `new/people/page.tsx:711`, 반영 박스 `:526` | 같은 ×가 아래처럼 4가지 크기로 쓰인다 |
| × | 14 | 조건 태그 `new/people/page.tsx:791` | 태그 안이라 작음 |
| × | 22 | 영수증 읽기 실패 닫기 `components/ReceiptUpload.tsx:243` | |
| × | 24 | 저장 이미지 미리보기 닫기 `new/result/page.tsx:276` | |
| 아래 화살표 | 20 / 2 | `components/ui.tsx:295`(ChevronDown): 참석자 카드·메뉴 카드·항목 샘플 보기 | |
| 아래 화살표 | **16** / 2 | 은행 선택칸 `components/BankField.tsx:141`(직접 그린 svg) | 같은 모양인데 20과 16 |
| 뒤로 화살표 | 24 / 2 | `components/ui.tsx:247`(ChevronLeft) | 아래 화살표(20)와 크기 기준이 다름 |
| 연필 (EditIcon) | 18 / **1.8** | 항목 줄 `new/items/page.tsx:337` | 다른 아이콘은 2인데 이것만 1.8 |
| 연필 | 14 / 1.8 | 안내 한 줄 `new/items/page.tsx:246` | 같은 아이콘이 14와 18 |
| 카메라·이미지 | 22 / 1.8 | `components/ui.tsx:353,362`(영수증 올리기 시트) | |
| 더하기 (PlusIcon) | 20 / 2 | `new/items/page.tsx:189,270` | 항목 줄의 × 18, 연필 18과 20이 섞임 |
| 경고 (WarnIcon) | 18 / 2.2(느낌표) | `components/ui.tsx:310`: 안내 상자·합계 불일치 | 채운 원 모양이라 다른 선 아이콘과 결이 다름 |
| 체크 (CheckIcon) | 16 / **2.5** | `components/ui.tsx:320`: "모두 더하면 …, 영수증 합계와 같아요" | 다른 선 아이콘(2, 1.8)보다 굵음 |

측정된 선 굵기 조합: 1.8(연필·카메라·이미지), 2(×·화살표·더하기), 2.2(경고), 2.5(체크) 네 가지. 크기는 14·16·18·20·22·24 여섯 가지.

### 2. 버튼 모양
측정 기준: 높이 / 모서리 / 글자.

| 종류 | 측정값 | 위치 | 어긋나는 점 |
|---|---|---|---|
| 메인 버튼(다음·결과 보기·공유하기) | 48 / 16px / 16px·600 | `components/ui.tsx` Button `md` | 기준 |
| 계좌번호 복사하기(연한 메인) | 48 / 16px / 16px·600 | `s/[id]/ShareView.tsx:106` | 카드 안 버튼인데 메인 버튼 크기 |
| 흰 테두리(처음으로·샘플 체험·내 영수증으로) | 48 / 16px / 16px·600 | `ui.tsx` ghost | 기준 |
| 보조 버튼(적용하기, 신뢰 질문 네·잘 모르겠어요) | **40** / **12px** / 14px·600 | `design.ts` CONTROL_CLASS.action, `components/TrustQuestion.tsx:66` | 메인과 높이 8px, 모서리 4px 차이 |
| 입력칸 옆 "추가" | **48** / 12px / **15px**·600 | `new/people/page.tsx:438` | 보조 버튼(14px·600, 40)과 글자 크기·높이가 다름 |
| 원 단위 처리 선택 | 44 / 12px / 14px·600 | `components/ui.tsx:283` SegmentedControl | 44px 높이가 별도로 있음 |
| 공유 화면 이름 선택 | 48 / 12px / **15px·500** | `s/[id]/ShareView.tsx:58` | 선택용인데 칩(36, 전체 둥근 모서리, 14px)·세그먼트(44, 14px·600)와 다른 세 번째 형태 |
| 조건 칩·1차/2차 탭 | 36 / 전체 둥근 / 14px·500~600 | `design.ts` CONTROL_CLASS.chip | |
| 둥근 아이콘 버튼 | 40(터치 44) / 전체 둥근 | `design.ts` CONTROL_CLASS.icon | |
| 샘플 선택 카드 | 73 / 16px / 16px | `components/SampleSheet.tsx:76` | 버튼인데 카드 모양(테두리 카드) |

모서리가 4가지(전체 둥근·16·12·카드 6/4px 등)로 쓰이고, 같은 "버튼"이 40·44·48 세 가지 높이로 쓰인다.

### 3. 글자만 있는 버튼(텍스트 버튼)
| 이름 | 측정값 | 위치 |
|---|---|---|
| 항목 추가 | 48 / **15px·500** / 메인 색 | `new/items/page.tsx:265` |
| 샘플 영수증 보기 | 44 / **14px·500** / 메인 색 | `new/items/page.tsx:223` |
| 이미지로 저장하기 | 44 / **14px·400** / 회색·밑줄 | `components/ui.tsx:45` TextButton |
| 닫기·이전 단계 | 44 / 16px·400 / 아이콘 | `ui.tsx:247` 근처 |

같은 "글자만 있는 버튼"이 메인 색 15px·500, 메인 색 14px·500, 회색 밑줄 14px·400 세 가지다.

### 4. 입력창
| 이름 | 측정값 | 위치 |
|---|---|---|
| 이름·계좌번호·예금주·은행 | 48 / 12px 모서리 / 테두리 1px / 16px | `ui.tsx` inputClass, `components/BankField.tsx` |
| 말로 설명하기 입력창 | 60(2줄) / **16px 모서리** / 테두리가 바깥 상자에 있음 | `new/people/page.tsx:455~470` |
| 참석자 이름 칸(카드 안) | 40 / 모서리·테두리 없음 | `new/people/page.tsx:685` |

입력창 모서리가 12px와 16px, 테두리가 입력창 자체에 있는 곳과 바깥 상자에 있는 곳이 섞여 있다.

### 5. 글자 크기·굵기
측정된 조합이 크기 11가지(12·13·14·15·16·17·22·24·26·30·40px)에 굵기 5가지(400·500·600·700·800)다. 어긋나 보이는 곳만 적는다.

| 항목 | 값 | 위치 | 어긋나는 점 |
|---|---|---|---|
| 큰 금액 | 항목 확인 총 금액 30px·700, 첫 화면 문구 30px·**800** | `new/items/page.tsx:142`, `app/page.tsx:77` | 30px인데 굵기가 다름 |
| 화면 제목 | 24px·700(단계 화면), **26px**·700(공유 화면), **22px**·700(공유 미리보기 제목·영수증 실패 문구) | `ui.tsx` StepHeader, `s/[id]/ShareView.tsx:42`, `s/[id]/page.tsx:73`, `ReceiptUpload.tsx:209,246` | 제목이 22·24·26 세 가지 |
| 섹션 제목 | 15px·700 | `new/people/page.tsx:453`, `new/result/page.tsx`(원 단위 처리·받을 계좌), `ShareView.tsx`(내 이름을 선택해 주세요) | |
| 시트·모달 제목 | **17px**·700 | `components/SampleSheet.tsx:65`, `ReceiptUpload.tsx:191` | 섹션 제목(15)과 다른 크기 |
| 숫자 강조 | 계좌번호 **17px·600**, 첫 화면 샘플 금액 **17px**·700 | `ShareView.tsx:99`, `app/page.tsx:140` | 16·22 사이 17px가 따로 있음 |
| 항목별 금액 | 내역 줄 금액 14px·**500**, 메뉴별 카드 금액 14px·**400** | `components/PersonCard.tsx:122`, `new/people/page.tsx:~615` | 같은 "금액"인데 굵기가 다름 |
| 작은 글자 | 12px(조건 태그·"4,500원 ÷ 4명"), 13px(안내·"(선택)"·"내 몫") | 여러 곳 | 12px·13px가 보조 글자로 섞여 쓰임 |
| 버튼 글자 | 16·15·14px 모두 사용 | 위 2·3번 참조 | 버튼 종류별로 글자 크기가 다름 |

글꼴 자체(Pretendard Variable)는 모든 화면에서 같다(측정된 글꼴 종류 1가지).

### 6. 간격·배치 (확인한 것만)
- **은행 드롭다운(`r/c-07-bank-dropdown.png`)**: 목록(화면 위치 550~790px)이 아래 고정 버튼 영역(공유하기 버튼 위끝 672px)을 덮는다. 목록은 다른 요소보다 위에 있어 눌러서 고를 수는 있지만 버튼 영역과 겹쳐 보인다. 목록이 5개에서 잘리고 스크롤된다. `components/BankField.tsx:163`.
- **고정 버튼 영역 높이**: 화면마다 버튼 수가 달라 고정 영역이 첫 화면(2개+안내), 결과(3개+텍스트 버튼), 단계 화면(1개)로 높이가 다르다. 본문 아래 여백은 영역 높이+32px로 따로 맞춘다(`ui.tsx` BottomCTA).
- **카드 간격**: 참석자 카드·메뉴 카드는 12px, 항목 줄은 구분선, 결과 카드(영수증 모양)는 12px로 목록 간격 기준이 세 가지 방식이다.

## 측정 방법
`scripts/measure-ui.mjs`가 390×844 모바일 뷰포트에서 화면마다 보이는 요소의 `getBoundingClientRect`·`getComputedStyle`을 읽는다(아이콘 svg 크기와 `stroke-width`, 버튼·입력창의 높이·모서리·글자 크기·굵기, 글자 조합). 은행은 고르지 않은 상태에서 공유 링크를 만든다. 스크린리더와 실제 기기에서의 모양은 보지 않았다.
