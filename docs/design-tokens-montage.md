# 원티드 몽타주 디자인 값 (참고용)

> **원칙:** 몬타주의 체계(투명도 단계, 크기 단계, 포커스 링 패턴)는 참고하고, 색·라운드 값은 MOK에 맞게 정한다.

> **출처: 원티드 몽타주 디자인 시스템 참고** — Figma Community 파일 "Wanted Design System (Community)"에서 읽은 값이다(파일 키 `ljSrT2eiyqroNDoLiCusaF`, 2026-12-12). MOK 코드와 Figma 파일은 수정하지 않았다. 라이브러리 교체 전 비교용 자료이며, 몽타주 값을 그대로 쓴다는 결정이 아니다.

## 무엇을 어디까지 읽었나
**1차(링크 4개):** `create_session` 1번 + 링크당 읽기 1번, 총 5번. 링크 1·2는 섹션 노드라 스타일 없는 구조 응답(크기·이름만)이었다. 링크 3·4는 변수 값을 모두 읽었다.

**2차(보완, 교육용 팀 이동 후):** 1·2차 구조 파일에서 컴포넌트 세트 노드 ID를 찾아 6번만 읽었다(한도 6번을 모두 사용했고 재시도는 없다).

| 순서 | 노드 | 결과 |
|---|---|---|
| 1 | Button/Button 세트 `16215:37602` | 구조만 옴(세트가 너무 큼): 변형 이름·크기만 |
| 2 | Chip/Chip 세트 `16215:42078` | **전체 코드 옴**: 크기·변형(Solid/Outlined)·선택(Active)·비활성별 라운드, 여백, 글자, 색 |
| 3 | Textinput/Textfield 세트 `16215:31385` | 구조만 옴 |
| 4 | Select/Select 세트 `16215:33116` | 구조만 옴 |
| 5 | Button 변형 Large·Solid·Primary `16215:37603` | 성공: 라운드, 좌우 여백, 글자 |
| 6 | Textfield 변형 Large·Negative·Focus `16215:31562` | 성공: 라운드, 에러 테두리, 포커스 링, 안쪽 여백, 글자. 자동완성 목록 스타일도 함께 옴 |

**3차(남은 '못 읽음' 보완, 교육용 팀이라 한도 없음):** 대표 변형 노드 6번, 재시도 없음.

| 순서 | 노드 | 결과 |
|---|---|---|
| 7 | Button Medium·Outlined·Primary `16215:38028` | 성공 |
| 8 | Button Medium·Outlined·Assistive `16215:38118` | 성공 |
| 9 | Button Medium·Solid·Assistive `16215:37711` | 성공(요청 밖이지만 Assistive 기본형이라 함께 읽음) |
| 10 | Textfield Large·Normal·기본 `16215:31386` | 성공 |
| 11 | Textfield Large·Normal·Focus `16215:31426` | 성공 |
| 12 | Select 변형 Active·Focus·메뉴 열림 `16215:33183` | 성공(응답이 커서 파일로 저장해 필요한 값만 뽑음) |

**4차(세그먼트 컨트롤·토스트·모달·카드):** 3번 링크 구조 파일에서 Segmented Control 노드를 찾고, 4 Content·7 Feedback 섹션은 구조(`get_metadata`)만 읽은 뒤 대표 변형만 읽었다. 4 Content 구조 응답이 커서 파일로 저장해 로컬에서 검색했다. 재시도 없음.

| 순서 | 노드 | 결과 |
|---|---|---|
| 13 | 4 Content 구조 `16215:25192` | 구조만(스타일 없음). 컴포넌트 세트 위치 확인용 |
| 14 | 7 Feedback 구조 `16215:19283` | 구조만. Toast·Snackbar·Dialog 세트 위치 확인용 |
| 15 | Segmented Control Medium `16215:35124` | 성공 |
| 16 | Toast Normal `16215:19486` | 성공 |
| 17 | Snackbar Normal `16215:19588` | 성공(토스트에 액션 버튼이 없어 액션이 있는 스낵바를 읽음) |
| 18 | Dialog Web `16215:20111` | 성공(모달) |
| 19 | Card Mobile `16215:29282` | 성공 |
| 20 | Content Badge 변형 Solid·Small·Accent `16215:25403`(세트 `16215:25365`, 12변형: Solid/Outlined × XSmall 20·Small 24·Medium 28 × Neutral/Accent) | 성공: 좌우 6·상하 4(Small), 라운드 8, 글자 12·500·자간 0.3, 연한 바탕(`accent/surface`) + 같은 계열 글자, 테두리 없음. 설명: "정보를 항목별로 분류, 낮은 시각 위계" |

**바텀시트:** 3·4·7번 섹션 구조에서 이름에 sheet/bottom/modal이 들어간 컴포넌트 세트를 찾지 못했다(`Bottom Content`는 카드·입력칸의 하위 슬롯 이름). 그래서 대신 모달(Dialog)을 읽었고, 바텀시트는 **못 찾음**이다. 다른 섹션(예: Overlay류)에 있을 수 있어 확인하지 못했다.


세트가 큰 컴포넌트는 변형 하나만 읽을 수 있어서, 읽은 변형 이외의 크기·상태(Button Medium/Small/XSmall·Outlined, Textfield 기본/일반 포커스, Select 전체)는 **못 읽음**이다. 아래 표에서 값 옆에 어느 변형인지 적었다.

## 1. 색
알파가 있는 값은 `#RRGGBB · 투명도%`로 적었다(원본은 `#RRGGBBAA`). 투명도는 원본 값 그대로이며 불투명 색으로 바꾸지 않았다.

### Primary (블루)
| 토큰 | 값(투명도) | 쓰임 |
|---|---|---|
| `surface-brand-primary (Blue/50)` | `#0066FF` | 버튼 채움·강조 |
| `foreground-brand-primary` | `#0066FF` | 글자·아이콘 |
| `surface-brand-strong (Blue/45)` | `#005EEB` | 한 단계 진하게 |
| `surface-brand-heavy (Blue/40)` | `#0054D1` | 가장 진하게 |
| `surface-brand-subtle` | `#0066FF` · 5% | 연한 배경 |
| `foreground-brand-inverse (Blue/60)` | `#3385FF` | 어두운 배경 위 글자 |

### Label (글자 단계별)
| 토큰 | 값(투명도) | 쓰임 |
|---|---|---|
| `foreground-neutral-strong` | `#000000` | 가장 진함 |
| `foreground-neutral-primary (Cool Neutral/10)` | `#171719` | 기본 글자 |
| `foreground-neutral-secondary` | `#2E2F33` · 88% | 보조 |
| `foreground-neutral-tertiary` | `#37383C` · 61% | 설명·라벨 |
| `foreground-neutral-quaternary` | `#37383C` · 28% | 약한 글자 |
| `foreground-disable-primary` | `#37383C` · 16% | 비활성 |
| `foreground-inactive-primary` | `#989BA2` | 비선택(불투명) |
| `foreground-neutral-inverse` | `#F7F7F8` | 어두운 배경 위 글자 |

### Line (테두리)
| 토큰 | 값(투명도) | 쓰임 |
|---|---|---|
| `line-neutral-primary` | `#70737C` · 22% | 기본 테두리 |
| `line-neutral-secondary` | `#70737C` · 16% | 보조 테두리 |
| `line-neutral-tertiary` | `#70737C` · 8% | 옅은 구분선 |
| `line-neutral-primaryOpaque` | `#E1E2E4` | 기본 테두리(불투명) |
| `line-neutral-secondaryOpaque` | `#EAEBEC` | 보조(불투명) |
| `line-neutral-tertiaryOpaque` | `#F4F4F5` | 옅은(불투명) |
| `line-normal-strong` | `#70737C` · 52% | 진한 테두리 |
| `line-solid-strong` | `#AEB0B6` | 진한 선(불투명) |
| `line-brand-primary` | `#0066FF` · 28% | 블루 테두리 |
| `line-brand-strong` | `#0066FF` · 43% | 블루 진한 테두리 |
| `line-brand-focus` | `#0066FF` · 12% | 포커스 링 |
| `line-negative-primary` | `#FF4242` · 43% | 오류 테두리 |
| `line-negative-strong` | `#FF4242` · 52% | 오류 진한 테두리 |
| `line-negative-focus` | `#FF4242` · 12% | 오류 포커스 링 |
| `line-positive-primary` | `#00BF40` · 43% | 성공 테두리 |

### Background · Surface
| 토큰 | 값(투명도) | 쓰임 |
|---|---|---|
| `background-neutral-primary` | `#FFFFFF` | 화면 배경 |
| `background-neutral-secondary (Cool Neutral/99)` | `#F7F7F8` | 보조 배경 |
| `surface-neutral-secondary` | `#70737C` · 8% | 회색 면 |
| `surface-neutral-tertiary` | `#70737C` · 5% | 옅은 회색 면 |
| `surface-neutral-strong` | `#70737C` · 16% | 진한 회색 면 |
| `surface-neutral-inverse (Cool Neutral/15)` | `#1B1C1E` | 어두운 면 |
| `surface-disable-primary (Cool Neutral/98)` | `#F4F4F5` | 비활성 면 |
| `surface-negative-primary` | `#FF4242` · 8% | 오류 연한 면 |
| `surface-positive-primary` | `#00BF40` · 8% | 성공 연한 면 |
| `effect-dimmer-primary` | `#171719` · 52% | 모달 뒤 어둡게 |

그 밖에 읽은 값: 성공(Green/50 `#00BF40`), 주의(Orange/50 `#FF9200`), 오류(Red/50 `#FF4242`, Red/40 `#E52222`), 악센트(Lime·Cyan·Light Blue·Violet·Purple·Pink 50번대). 그림자는 `Shadow/Normal/Xsmall~Xlarge`, `Shadow/Spread/Small·Medium`(예: Xsmall = `#1717171A` y1 블러2 스프레드-1).

## 2. 버튼 (Button/Button)
| 항목 | 몽타주 | 비고 |
|---|---|---|
| 크기별 높이 | Large **48** · Medium **40** · Small **32** · XSmall **28** | 변형 이름·크기 |
| 아이콘 전용 | 48 · 40 · 32 · 28 (정사각형) | |
| 변형 | Solid / Outlined × Primary / Assistive / Negative(Solid만), 비활성, 로딩 | |
| **Large · Solid · Primary** 라운드 | **14px** (`radius-14`) | 읽음(노드 `16215:37603`) |
| 〃 좌우 여백 | **20px** (`spacing-20`), 위아래 13px | 읽음 |
| 〃 글자 | **15px · 600** (Body 2/Normal Bold), 줄높이 1.467, 흰색 | 읽음 |
| 〃 색 | 채움 `surface-brand-primary` `#0066FF`, 글자 흰색. 눌림은 `foreground-neutral-primary` 오버레이(투명도로 처리) | 읽음 |
| **Medium · Outlined · Primary** 라운드 | **12px** (`radius-12`) | 읽음(`16215:38028`) |
| 〃 좌우·위아래 여백 | **16px** (`spacing-16`) · 10px, 최소 높이 40, 아이콘 18, 아이콘 간격 4 | 읽음 |
| 〃 글자 | **14px · 600** (Label 1 Bold), 줄높이 1.429, 자간 1.45% | 읽음 |
| 〃 테두리·글자 색 | 테두리 1px `line-neutral-secondary` `#70737C` · 16%, 글자 `surface-brand-primary` `#0066FF`, 배경 없음 | 읽음 |
| **Medium · Outlined · Assistive** | 위와 같고 글자만 `foreground-neutral-primary` `#171719` | 읽음(`16215:38118`) |
| **Medium · Solid · Assistive** | 라운드 12, 여백 16/10, 글자 14·600, 배경 `surface-neutral-secondary` `#70737C` · 8%, 글자 `foreground-neutral-secondary` `#2E2F33` · 88% | 읽음(`16215:37711`) |
| Small · XSmall, Large Outlined, Negative, 비활성, 로딩 | **못 읽음** | |

텍스트 버튼(Text Button) 높이는 32(Medium)·28(Small)로 **추정**한다.

## 3. 칩 (Chip/Chip) — 전체 읽음
| 크기 | 높이 | 라운드 | 좌우 여백 | 위아래 | 글자 |
|---|---|---|---|---|---|
| Large | 40 | **12px** (`radius-12`) | **12px** | 10px | 14px · 500, 줄높이 1.429 |
| Medium | 36 | **10px** (`radius-10`) | **10px** | 9px | 13px · 500, 1.385 (**추정**) |
| Small | 32 | **10px** | **8px** | 8px | 12px · 500, 1.334 (**추정**) |
| XSmall | 24 | **8px** (`radius-8`) | **6px** | 5px | 11px · 500, 1.273 (**추정**) |

Large의 글자 크기는 코드에서 확인했고, Medium 이하는 코드에 나온 13·12·11px 글자를 크기 순서대로 짝지은 **추정**이다. 굵기는 모두 Medium(500)이다.

| 상태 | 배경 | 테두리 | 글자 |
|---|---|---|---|
| Solid · 미선택 | `surface-neutral-tertiary` `#70737C` · 5% | 없음 | `foreground-neutral-primary` `#171719` |
| Solid · 선택(Active) | `surface-brand-subtle` `#0066FF` · 5% | 없음 | `surface-brand-primary` `#0066FF` |
| Outlined · 미선택 | 없음(투명) | 1px `line-neutral-secondary` `#70737C` · 16% | `#171719` |
| Outlined · 선택(Active) | `surface-brand-subtle` `#0066FF` · 5% | 1px `line-brand-primary` `#0066FF` · 28% | `#0066FF` |
| 비활성 | Solid: `surface-disable-primary` `#F4F4F5` | Outlined: 미선택과 같은 테두리 | `foreground-disable-primary` `#37383C` · 16% |

## 4. 입력칸·드롭다운 (Textinput / Select)
| 항목 | 몽타주 | 비고 |
|---|---|---|
| 입력칸 높이 | Large **48** · Medium **40** | 크기 변형 |
| 텍스트 영역 높이 | **116** | `Type=TextArea` |
| 드롭다운(Select) 높이 | Large **48** · Medium **40** | 화살표 `Icon/Normal/Chevron Down` |
| 상태 변형 | Normal / Positive / Negative × Active / Focus / Disable | |
| **Textfield Large** 라운드 | **14px** (`radius-14`) | 읽음(Negative·Focus 변형 `16215:31562`) |
| 〃 안쪽 여백 | 바깥 8px + 내용 4px + 글자 4px ≈ **좌우 16px**, 최소 높이 48 | 읽음 |
| 〃 배경 | `effect-transparent-primary` `#FFFFFF` · 8%에 배경 블러 32 | 읽음 |
| 〃 글자 | **15px · 400** (Body 2/Normal Regular), 입력 전 글자색 `foreground-neutral-tertiary` `#37383C` · 61% | 읽음 |
| 〃 **에러** 테두리 | 1px `line-negative-strong` `#FF4242` · 52% | 읽음 |
| 〃 **에러 + 포커스** | 위 테두리 + 바깥 4px 링 `line-negative-focus` `#FF4242` · 12% (`Shadow/Ring/Negative`) | 읽음 |
| 〃 **기본** 테두리 | 1px `status/border` `#70737C` · 16% (라운드 14, 포커스 링 없음) | 읽음(`16215:31386`) |
| 〃 **일반 포커스** 테두리·링 | 1px `status/border-focus` `#0066FF` · 43% + 바깥 4px 링 `#0066FF` · 12% | 읽음(`16215:31426`) |
| Medium 크기, Positive, 비활성의 값 | **못 읽음** | |
| **Select** (Active·Focus·메뉴 열림 변형) 라운드 | **14px** (`radius-14`) | 읽음(`16215:33183`) |
| 〃 안쪽 여백 | 8px 전체(내용 좌우 4px 추가), 최소 높이 24 내용 | 읽음 |
| 〃 포커스 테두리 | Textfield와 같음: 1px `#0066FF` 43% + 4px 링 12% | 읽음 |
| 〃 기본(포커스 아님) 테두리 | **못 읽음** (Textfield 기본과 같을 것으로 **추정**) | 이 변형은 포커스 상태 |
| 〃 글자 | 15px, 값 Regular(400), 선택 항목 Medium(500) `#171719`, 자간 0.144px | 읽음 |
| 〃 **열린 목록** | 흰 배경 `surface-elevated-primary`, 테두리 1px `#EAEBEC`, 라운드 **16px**, 그림자 `0 1px 2px #0000000A`, 최대 높이 400, 좌우 여백 20 · 위아래 8 | 읽음 |
| 〃 목록 항목 | 위아래 8px, 항목 사이 간격 4, 글자 15·500, 눌림 오버레이 라운드 16 | 읽음 |
| 〃 다중선택 체크박스 | 18px, 라운드 5, 테두리 1.5px `line-neutral-primary` `#70737C` · 22% | 읽음 |

참고(이전 읽기): Textfield 코드에 함께 들어온 **자동완성 목록**(입력칸 아래 뜨는 목록)의 값은 읽었다. Select 자체의 목록이 아니라 같은 계열 목록의 참고값이다: 컨테이너 배경 `surface-elevated-primary` 흰색, 테두리 1px `line-neutral-secondaryOpaque` `#EAEBEC`, 라운드 **16px**, 그림자 `0 1px 2px #0000000A`, 좌우 여백 20px, 항목 위아래 8px, 항목 글자 16px(작성 부분 600 / 자동완성 부분 400), 제목 12px·600 `#37383C` · 61%.

## 라운드 변수 10 / 12 / 14 / 16 이 쓰이는 곳
| 변수 | 값 | 쓰인 곳(읽은 범위) |
|---|---|---|
| `radius-8` | 8 | Chip XSmall |
| `radius-10` | 10 | Chip Small · Medium |
| `radius-12` | 12 | Chip Large, Button Medium(Outlined·Solid 모두), 자동완성 액션 항목 눌림 오버레이 |
| `radius-14` | 14 | Button Large·Solid·Primary, Textfield Large, Select (배경·테두리·포커스 링) |
| `radius-16` | 16 | 자동완성·Select 열린 목록 컨테이너(값 `16px` 직접), 목록 항목 눌림 오버레이(`radius-16`) |

버튼 Small·XSmall의 라운드는 못 읽어서 이 표에 없다. 요약: 칩 8·10·12, 버튼 12(Medium)·14(Large), 입력칸·Select 14, 열린 목록 16.

## 5. 글자 (Pretendard JP)
글꼴은 **Pretendard JP**다. 굵기 열: Bold 스타일은 Display·Title이 700, Heading 이하는 SemiBold 600이다. 자간은 원값 그대로이며 **%** 단위다(칩 코드에서 확인: 14px 글자 자간 1.45 → 실제 0.203px). `*` Label 2의 Medium은 3번 링크에서 읽은 값이다.

| 스타일 | 크기 | 줄높이(배수 → px) | 굵기(Bold/Medium/Regular) | 자간(원값) | MOK 현재(가까운 값) |
|---|---|---|---|---|---|
| Display 1 | 56px | 1.286 → 72.0px | 700/500/400 | -3.19 | — |
| Display 2 | 40px | 1.3 → 52.0px | 700/500/400 | -2.82 | — |
| Display 3 | 36px | 1.334 → 48.0px | 700/500/400 | -2.7 | (근접) 공유 금액 40px·700 / 총 금액 30px·700 |
| Title 1 | 32px | 1.375 → 44.0px | 700/500/400 | -2.53 | — |
| Title 2 | 28px | 1.358 → 38.0px | 700/500/400 | -2.36 | — |
| Title 3 | 24px | 1.334 → 32.0px | 700/500/400 | -2.3 | 단계 화면 제목 24px·700 |
| Heading 1 | 22px | 1.364 → 30.0px | 600/500/400 | -1.94 | 22px·700 (영수증 실패 문구, 사람별 금액) |
| Heading 2 | 20px | 1.4 → 28.0px | 600/500/400 | -1.2 | — |
| Headline 1 | 18px | 1.445 → 26.0px | 600/500/400 | -0.02 | — |
| Headline 2 | 17px | 1.412 → 24.0px | 600/500/400 | 0 | 17px·700 (시트 제목), 17px·600(계좌번호) |
| Body 1 · Normal | 16px | 1.5 → 24.0px | 600/500/400 | 0.57 | 버튼·입력·본문 16px·400/600 |
| Body 1 · Reading | 16px | 1.625 → 26.0px | 600/500/400 | 0.57 | — |
| Body 2 · Normal | 15px | 1.467 → 22.0px | 600/500/400 | 0.96 | 15px·500~700 (추가 버튼, 섹션 제목, 이름 선택) |
| Body 2 · Reading | 15px | 1.6 → 24.0px | 600/500/400 | 0.96 | — |
| Label 1 · Normal | 14px | 1.429 → 20.0px | 600/500/400 | 1.45 | 14px·500~600 (칩·보조 버튼·세그먼트) |
| Label 1 · Reading | 14px | 1.571 → 22.0px | 600/500/400 | 1.45 | — |
| Label 2 | 13px | 1.385 → 18.0px | 600/500*/400 | 1.94 | 13px·400~500 (안내·라벨) |
| Caption 1 | 12px | 1.334 → 16.0px | 600/500/400 | 2.52 | 12px·400/600 (태그·보조 금액) |
| Caption 2 | 11px | 1.273 → 14.0px | 600/500/400 | 3.11 | — |

### 30px에 가까운 스타일과 페이지 제목 후보 (결정은 사용자)
| 구분 | 스타일 | 값 | 비고 |
|---|---|---|---|
| 30px에 가장 가까운 Title | **Title 2** 28px (차이 2) / **Title 1** 32px (차이 2) | 둘 다 700, 줄높이 38 / 44 | 30px 스타일은 몽타주에 **없다**. Title 두 개가 같은 거리 |
| 30px에 가장 가까운 전체 | Title 2 · Title 1 (같은 거리) | | Heading 1은 22px로 8 떨어짐 |
| 페이지 제목 후보 A | Title 3 24px · 700 · 줄높이 32 | | MOK 현재 단계 제목 24·700과 같음(바꿀 것 없음) |
| 후보 B | Title 2 28px · 700 · 줄높이 38 | | 제목을 키우고 싶을 때. 모바일 폭에서 한 줄 글자수 줄어듦 |
| 후보 C | Heading 1 22px · 600 · 줄높이 30 | | 제목을 줄이고 싶을 때 |
| 총 금액 30px·700 | Title 2(28) 또는 Title 1(32)로 맞출 수 있음 | | 맞추면 ±2px 변화 |

## 7. 세그먼트 컨트롤 (Segmented Control) — Medium 대표 변형
| 항목 | 몽타주 | 비고 |
|---|---|---|
| 높이 | Large **48** · Medium **40** · Small **32** | 변형 크기 |
| 바깥 컨테이너 라운드 | **12px** (`radius-12`) | Medium 읽음(`16215:35124`) |
| 바깥 배경 | `surface-neutral-secondary` `#70737C` · 8% | 읽음 |
| 바깥 안쪽 여백 | **4px** (`spacing-4`) | 읽음 |
| 선택된 칸 배경 | `surface-elevated-primary` 흰색, 라운드 **8px** (`radius-8`) | 읽음 |
| 선택된 칸 그림자 | `0 1px 2px -1px #1717171A` (Shadow/Normal/Xsmall) | 읽음 |
| 칸 안쪽 여백 | 좌우 8px · 위아래 6px, 아이콘 간격 6px | 읽음 |
| 글자(선택) | **14px · 500** (Label 1 Medium), 줄높이 1.429, 색 `foreground-neutral-primary` `#171719` | 읽음 |
| 글자(미선택) | 14px · 500, 색 `foreground-neutral-tertiary` `#37383C` · 61%(배경 없음) | 읽음 |
| Large·Small의 글자·여백 | **못 읽음** | |

참고: 같은 Medium 코드에서 4번째 이후 칸(숨김 상태)은 15px·여백 9px로 적혀 있었다. 3칸 이하 기준(14px)을 값으로 썼고, 이 불일치는 Figma 안의 숨김 레이어 값이라 영향 여부를 확인하지 못했다.

## 8. 토스트·스낵바 (Feedback)
토스트는 **액션 버튼이 없다**. "되돌리기" 같은 액션이 있는 것은 **스낵바**라서 둘 다 읽었다.

| 항목 | 토스트(Normal) `16215:19486` | 스낵바(Normal) `16215:19588` |
|---|---|---|
| 배경 | `surface-neutral-inverse` `#1B1C1E` · 52% + 브랜드 `#0066FF` · 5% 겹침, 배경 블러 32 | 같음 |
| 라운드 | **12px** | 12px |
| 여백 | 좌우 16 · 위아래 11, 최대 너비 420 | 같음 |
| 요소 간격 | 아이콘·글자 8, 아이콘~글자 12 | 글자~액션 간격 12(전체 gap 32) |
| 글자 | **15px · 600**, 줄높이 1.467, 흰색에 투명도 88% | 제목 15·600 / 설명(있을 때) 13·400, 흰색 88% |
| 아이콘 | 24px(앞 아이콘 있을 때) | 22px |
| 액션 버튼 | 없음 | 텍스트 버튼 15·600 **흰색**, 최소 높이 32, 너비 40, 눌림 배경 라운드 10 |
| 닫기 버튼 | 없음 | 24px, 아이콘 20px · 투명도 61% (옵션) |
| 최소 높이 | 54(내용 32 + 위아래) | 54~72 |

Positive·Cautionary·Negative 색은 **못 읽음**(Normal만 읽음). 액션 색이 브랜드색이 아니라 **흰색**인 점에 주의.

## 9. 모달 (Dialog/Alert, Web) — 바텀시트는 못 찾음
| 항목 | 몽타주 | 비고 |
|---|---|---|
| 모달 라운드 | **12px** (네 모서리 동일) | 읽음(`16215:20111`) |
| 위쪽 라운드(바텀시트) | **못 찾음** | 바텀시트 컴포넌트를 읽은 섹션에서 못 찾음 |
| 배경 | `surface-elevated-primary` 흰색 | 읽음 |
| 딤 색 | `effect-dimmer-primary` `#171719` · 52%에 레이어 투명도 43% → 실제 약 **22%** | 읽음 |
| 손잡이(핸들) 크기 | **못 찾음** | 바텀시트가 없어서 |
| 너비 | 최소 320 · 최대 400, 화면 좌우 여백 20 | 읽음 |
| 안쪽 여백 | 제목·설명 영역 20px, 제목~설명 6px, 액션 영역 아래 12px · 좌우 20 | 읽음 |
| 제목 | **18px · 600** (Headline 1), 줄높이 1.445, `#171719` | 읽음 |
| 설명 | 15px · 400, `foreground-neutral-tertiary` | 읽음 |
| 액션 | 텍스트 버튼 15·600, 간격 24, 보조는 회색(`#37383C` 61%), 권장은 브랜드 `#0066FF` | 읽음 |

## 10. 카드 (Card/Card, Mobile)
카드 컴포넌트가 **있다**(채용 카드형: 썸네일 + 제목 + 캡션).

| 항목 | 몽타주 | 비고 |
|---|---|---|
| 라운드 | **12px** (썸네일과 테두리) | 읽음(`16215:29282`) |
| 테두리 | 1px `line-neutral-tertiary` `#70737C` · 8% | 읽음 |
| 그림자 | **없음** | 코드에 shadow 없음 |
| 배경 | 없음(투명, 썸네일 이미지) | 읽음 |
| 안쪽 여백 | 카드 자체는 없음. 썸네일 아래 글자 영역만 좌우 2px, 썸네일~글자 6px, 글자 간격 4px | 읽음 |
| 제목 | 15px · 600, `#171719` | 읽음 |
| 캡션 | 13px · 500(Label 2 Medium), `foreground-neutral-tertiary` | 읽음 |
| 오버레이 캡션 | 11px · 600 흰색, 검은 그라데이션 35% | 읽음 |
| Desktop 변형 | **못 읽음**(Mobile 152px 폭만 읽음) | |

몽타주의 카드는 **내용을 박스로 감싸는 컨테이너가 아니라 썸네일형**이다. MOK의 정보 카드(박스형)와 직접 대응하는 컴포넌트는 읽은 범위에 없다.

## 6. MOK 비교
MOK의 현재 값과 나란히 보는 표는 `docs/portfolio/soft/before/README.md`의 "몽타주 값과 비교" 절에 있다.
