/**
 * "피자 먹었어"처럼 말한 메뉴 이름을 영수증 항목 이름에서 일부만 맞아도 찾는다.
 * AI가 항목 id를 못 골랐을 때(itemIds가 비었거나 없는 id)의 보완이다. 공백·괄호·기호·대소문자는 무시한다.
 */
const norm = (s: string) => s.toLowerCase().replace(/[\s()\[\]{}<>·,.:;/\\|+\-_*'"`~!?]/g, "");

/** 말한 메뉴 뒤에 붙어 온 서술어("피자먹었어")를 뗀다 */
const VERB_TAIL = /(먹었어요|먹었어|먹었음|먹었|먹음|마셨어요|마셨어|마셨음|마셨|마심)$/;

export function matchItemsByName(spoken: string, items: { id: string; name: string }[]): string[] {
  const key = norm(spoken).replace(VERB_TAIL, "");
  if (key.length < 2) return []; // 한 글자는 너무 많은 항목과 맞는다
  return items.filter((i) => {
    const n = norm(i.name);
    return n.length >= 2 && (n.includes(key) || key.includes(n));
  }).map((i) => i.id);
}
