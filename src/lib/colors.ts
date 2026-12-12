/**
 * 서버에서 그리는 이미지(첫 화면 미리보기·로고)가 쓰는 색. 화면의 색은 globals.css 의 CSS 변수가 정한다.
 * 이 파일의 값이 globals.css 와 같은지 colors.test.ts 가 확인하므로, 색을 바꿀 때 두 곳을 같이 고친다.
 */
export const COLORS = {
  brand: "#3F51D9",
  brandStrong: "#3342B8",
  brandSoft: "#F0F1FC",
  error: "#FF4242",
  errorText: "#C62828",
  caution: "#FF9200",
  cautionText: "#995800",
  /** 글자 #171719 기준 */
  inkBase: "#171719",
  ink: "#333335", // 88% (흰 배경 위 환산)
  label: "#717173", // 61%
  hint: "#BEBEBF", // 28%
  /** 테두리 #70737C 기준 환산 */
  line: "#E8E9EA", // 16%
  lineSoft: "#F4F4F5", // 8%
  paper: "#FFFFFF",
  surface: "#F7F7F8",
} as const;
