# 원티드 몽타주 디자인 값 (참고용)

> **출처: 원티드 몽타주 디자인 시스템 참고** — Figma Community 파일 "Wanted Design System (Community)"에서 읽은 값이다(파일 키 `ljSrT2eiyqroNDoLiCusaF`, 2026-12-12). MOK 코드와 Figma 파일은 수정하지 않았다. 라이브러리 교체 전 비교용 자료이며, 몽타주 값을 그대로 쓴다는 결정이 아니다.

## 무엇을 어디까지 읽었나
Figma 호출은 `create_session` 1번(도구 규칙상 필요한 준비 호출)과 링크당 읽기 1번씩, 총 4번이다. 재시도·추가 탐색은 하지 않았다.

| 링크 | 호출 | 결과 | 읽은 범위 |
|---|---|---|---|
| 1. 버튼·칩 (2 Action) | `get_design_context` | **구조만 옴(sparse)**: 응답 135,312자, 스타일(색·라운드·여백·글자) 없이 컴포넌트 이름·변형 이름·가로세로 크기만 있음 | 컴포넌트 **높이**와 변형 이름. 라운드·좌우 여백·글자 크기·굵기·색은 못 읽음 |
| 2. 입력칸·선택 (3 Selection and Input) | `get_design_context` | **구조만 옴(sparse)**: 응답 443,254자, 위와 같음 | 입력칸·선택 **높이**와 상태 변형 이름. 라운드·테두리 색·안쪽 여백은 못 읽음 |
| 3. 색 | `get_variable_defs` | 성공 | 색 토큰 전체(투명도 포함), 글자 스타일 일부, 그림자, 라운드·간격·치수 변수 |
| 4. 글자 | `get_variable_defs` | 성공 | 글자 스타일 전체(크기·줄높이·굵기·자간) |

링크 1·2는 구역(section) 노드를 골라서 도구가 "하위 레이어를 하나씩 다시 요청하라"는 구조 응답만 돌려줬다. 그렇게 하려면 호출이 더 필요해서 하지 않았다. 그래서 아래 표에서 **못 읽음**으로 표시한 값은 추가 호출 없이는 얻을 수 없다. 링크 1·2에서는 응답에 담긴 이름·크기만 로컬에서 분석했다.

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
| 크기별 높이 | Large **48** · Medium **40** · Small **32** · XSmall **28** | 변형 이름의 Size와 각 변형의 세로 크기 |
| 아이콘 전용 | 48 · 40 · 32 · 28 (정사각형) | |
| 변형 | Solid / Outlined × Primary / Assistive, 비활성(Disable), 로딩 등 | |
| 라운드 | **못 읽음** | 라운드 변수는 파일에 있으나(아래 표) 버튼에 어떤 값이 쓰이는지는 못 읽음 |
| 좌우 여백 | **못 읽음** | |
| 글자 크기·굵기 | **못 읽음** | 글자 스타일은 4번 표에 있고 버튼의 대응은 미확인 |

텍스트 버튼(Text Button)은 높이 32(Medium)·28(Small)로 **추정**한다(응답에서 색 Primary/Assistive 변형의 세로 크기. 컴포넌트 이름 확인이 불확실).

## 3. 칩 (Chip/Chip)
| 항목 | 몽타주 | 비고 |
|---|---|---|
| 크기별 높이 | Large **40** · Medium **36** · Small **32** · XSmall **24** | |
| 변형 | Solid / Outlined | 선택/미선택과의 대응은 못 읽음 |
| 라운드 | **못 읽음** | |
| 선택/미선택 색 | **못 읽음** | 색 토큰은 1번 표에 있으나 칩에 어떤 값이 쓰이는지 못 읽음 |

## 4. 입력칸·드롭다운 (Textinput / Select)
| 항목 | 몽타주 | 비고 |
|---|---|---|
| 입력칸 높이 | Large **48** · Medium **40** | `Type=TextField` 335×48, Size 변형 |
| 텍스트 영역 높이 | **116** | `Type=TextArea` |
| 드롭다운(Select) 높이 | Large **48** · Medium **40** | 오른쪽 아래 화살표 `Icon/Normal/Chevron Down` |
| 상태 변형 | Normal / Positive / Negative × Active / Focus / Disable | 변형 이름으로만 확인 |
| 라운드 | **못 읽음** | |
| 테두리 색(기본/포커스/에러) | **못 읽음** | 후보 토큰: 기본 `line-neutral-primary`, 포커스 `line-brand-focus`·`line-brand-strong`, 에러 `line-negative-primary`·`line-negative-focus`. **어느 것이 어느 상태인지는 못 읽음** |
| 안쪽 여백 | **못 읽음** | |
| 드롭다운 목록(팝업) | **못 읽음** | 목록 크기·모서리는 이 노드에 없음 |

파일에 있는 라운드·간격 변수(용도 미확인): `radius-10`=10, `Radius`=12, `radius-14`=14, `radius-16`=16, `spacing-0/2/4/8`, `dimension-24/36/48`.

## 5. 글자 (Pretendard JP)
글꼴은 **Pretendard JP**다. 굵기 열: Bold 스타일은 Display·Title이 700, Heading 이하는 SemiBold 600이다. 자간은 원값 그대로(단위가 안 적혀 있어 %일 것으로 **추정**). `*` Label 2의 Medium은 3번 링크에서 읽은 값이다.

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

## 6. MOK 비교
MOK의 현재 값과 나란히 보는 표는 `docs/portfolio/soft/before/README.md`의 "몽타주 값과 비교" 절에 있다.
