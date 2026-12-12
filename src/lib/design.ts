/**
 * 화면 디자인 값 읽기 (브라우저 전용).
 *
 * 영수증 카드의 색상·글꼴·글자 크기·가장자리 물결·점선 굵기는 globals.css 에 한 번만 정의되어 있고,
 * 화면 컴포넌트는 CSS로, 정산 이미지(canvas)는 이 함수로 같은 값을 읽어 쓴다.
 * 그래서 화면 디자인을 고치면 이미지도 같이 바뀐다.
 */

/**
 * 버튼·칩·입력창 높이 기준 (CSS px). 모든 화면이 이 값을 쓴다.
 *
 * 보이는 크기는 종류별로 정하고, 누르는 영역은 어떤 경우에도 HIT(44px) 이상으로 맞춘다.
 * 보이는 높이가 44보다 작은 컨트롤은 투명한 확장 영역(::after)으로 위아래를 넓혀 44px를 채운다.
 * (칩 사이 세로 간격은 8px 이상이라 확장 영역끼리 겹치지 않는다.)
 */
export const CONTROL = {
  /** 누르는 영역 최소 높이 */
  hit: 44,
  /** 입력창, 그리고 입력창 바로 옆에 붙는 버튼("추가") */
  input: 48,
  /** 메인 버튼("다음", "결과 보기", "정산 내역 공유하기") */
  main: 48,
  /** 독립된 보조 버튼("적용하기", 항목 편집의 "삭제·완료") */
  action: 40,
  /** 선택용 칩·탭(조건 칩, 1차/2차 탭, 항목 종류). 글자는 14px */
  chip: 36,
  chipText: 14,
} as const;

/**
 * 위 기준의 Tailwind 클래스. Tailwind가 소스에서 클래스 이름을 그대로 찾기 때문에 값을 조합하지 않고 전부 적는다.
 * CONTROL 값을 바꾸면 여기도 같이 바꾼다. (h-9 = 36px, h-10 = 40px, h-12 = 48px, -inset-y-1 = 위아래 4px)
 */
export const CONTROL_CLASS = {
  input: "h-12",
  inputButton: "h-12",
  /** 칩·탭: 36px + 위아래 4px 확장 = 44px. 가로 패딩은 쓰는 곳에서 정한다. */
  chip:
    "relative inline-flex h-9 items-center justify-center gap-1 rounded-chip text-[14px] after:absolute after:inset-x-0 after:-inset-y-1 after:content-['']",
  /** 보조 버튼(참고용. 실제 모양은 components/ui/button.tsx): 40px + 위아래 2px 확장 = 44px */
  action:
    "relative inline-flex h-10 items-center justify-center gap-1 rounded-control px-4 text-[14px] font-semibold after:absolute after:inset-x-0 after:-inset-y-0.5 after:content-['']",
  /** 아이콘 버튼(40px, 라운드 12): 사방 2px 확장 = 44px */
  icon: "relative flex size-10 shrink-0 items-center justify-center rounded-control after:absolute after:-inset-0.5 after:content-['']",
} as const;

export interface DesignTokens {
  color: {
    brand: string;
    brandStrong: string;
    brandSoft: string;
    paper: string;
    ink: string;
    body: string;
    label: string;
    line: string;
    surface: string;
  };
  fontFamily: string;
  /** 가장자리 물결 한 칸의 너비 (CSS px) */
  tooth: number;
  /** 점선 굵기 (CSS px) */
  dashWidth: number;
  /** 모서리 둥글기 (CSS px): 조건 태그는 chip, 총무 배지는 inset */
  radius: { chip: number; inset: number };
  /** 글자 크기 (CSS px) */
  text: { title: number; total: number; name: number; amount: number; caption: number; tag: number };
}

export function readDesignTokens(): DesignTokens {
  // 화면에 보이지 않는 요소에 CSS 변수를 적용해서 브라우저가 계산한 최종 값을 읽는다.
  const probe = document.createElement("span");
  probe.style.cssText = "position:absolute;visibility:hidden;pointer-events:none;";
  document.body.appendChild(probe);
  const color = (name: string) => {
    probe.style.color = `var(--color-${name})`;
    return getComputedStyle(probe).color;
  };
  const px = (name: string) => {
    probe.style.width = `var(${name})`;
    return parseFloat(getComputedStyle(probe).width);
  };
  const tokens: DesignTokens = {
    color: {
      brand: color("brand"),
      brandStrong: color("brand-strong"),
      brandSoft: color("brand-soft"),
      paper: color("paper"),
      ink: color("ink"),
      body: color("body"),
      label: color("label"),
      line: color("line"),
      surface: color("surface"),
    },
    radius: { chip: px("--radius-chip"), inset: px("--radius-inset") },
    fontFamily: getComputedStyle(document.body).fontFamily,
    tooth: px("--receipt-tooth"),
    dashWidth: px("--dash-width"),
    text: {
      title: px("--text-title"),
      total: px("--text-total"),
      name: px("--text-name"),
      amount: px("--text-amount"),
      caption: px("--text-caption"),
      tag: px("--text-tag"),
    },
  };
  probe.remove();
  return tokens;
}
