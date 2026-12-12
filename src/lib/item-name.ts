/** 영수증 항목 이름 끝에 "버터카레맛 감자칩:기타"처럼 분류 단어가 붙어 나오는 경우가 있다. 알려진 분류 단어일 때만 그 꼬리를 뗀다("세트:A" 같은 이름은 그대로). */
const CATEGORY_WORDS = ["기타", "식품", "일반식품", "음식", "음료", "음료수", "주류", "술", "생활용품", "잡화"];
const TAIL = new RegExp(`\\s*[:：]\\s*(?:${CATEGORY_WORDS.join("|")})\\s*$`);

export function stripCategoryTail(name: string): string {
  let out = name.trim();
  // ":식품:기타"처럼 겹쳐 붙은 경우까지 모두 뗀다. 떼고 남는 이름이 없으면 원래 이름을 둔다.
  for (;;) {
    const next = out.replace(TAIL, "").trim();
    if (next === out || next === "") return next === "" ? name.trim() : out;
    out = next;
  }
}
