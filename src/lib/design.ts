/**
 * 화면 디자인 값 읽기 (브라우저 전용).
 *
 * 영수증 카드의 색상·글꼴·글자 크기·가장자리 물결·점선 굵기는 globals.css 에 한 번만 정의되어 있고,
 * 화면 컴포넌트는 CSS로, 정산 이미지(canvas)는 이 함수로 같은 값을 읽어 쓴다.
 * 그래서 화면 디자인을 고치면 이미지도 같이 바뀐다.
 */

export interface DesignTokens {
  color: {
    brand: string;
    brandStrong: string;
    brandSoft: string;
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
      ink: color("ink"),
      body: color("body"),
      label: color("label"),
      line: color("line"),
      surface: color("surface"),
    },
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
