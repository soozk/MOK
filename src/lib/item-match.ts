/**
 * "피자 먹었어"·"펩시 마셨어"처럼 말한 메뉴 이름을 영수증 항목 이름에서 일부만 맞아도 찾는다.
 * AI가 항목 id를 못 골랐을 때(itemIds가 비었거나 없는 id)의 보완이다. 공백·괄호 기호·대소문자는 무시한다.
 *
 * 비교 대상은 두 가지다: ① 괄호 밖 이름("펩시제로(라임)" → "펩시제로"), ② 괄호 안 단어("라임", "사나운버섯피자·더블치즈베이컨").
 * 괄호 안 옵션이 이름 비교를 흐리지 않게 따로 보되, 괄호 안 단어로도 찾을 수 있다.
 */
const norm = (s: string) => s.toLowerCase().replace(/[\s()\[\]{}<>·,.:;/\\|+\-_*'"`~!?]/g, "");

/** 말한 메뉴 뒤에 붙어 온 서술어("피자먹었어")를 뗀다 */
const VERB_TAIL = /(먹었어요|먹었어|먹었음|먹었|먹음|마셨어요|마셨어|마셨음|마셨|마심)$/;

/** 괄호 밖 이름과 괄호 안 단어를 나눈다 */
function split(name: string): { base: string; inner: string[] } {
  const inner: string[] = [];
  const base = name.replace(/\(([^)]*)\)|\[([^\]]*)\]/g, (_, a, b) => {
    inner.push(norm(a ?? b ?? ""));
    return " ";
  });
  return { base: norm(base), inner: inner.filter(Boolean) };
}

/**
 * 메뉴 이름 대신 쓰는 일반 음료 이름이 가리킬 수 있는 상표 조각(최소한만). 일반 이름으로는 못 찾을 때만 쓴다.
 * 후보가 하나로 좁혀지면 연결하고, 여러 개면 되묻는다.
 */
const GENERIC_ALIASES: Record<string, string[]> = {
  콜라: ["코카", "펩시", "콜라"],
  사이다: ["칠성", "스프라이트", "사이다"],
};

export interface NameMatch {
  /** 찾은 항목 id 전부(차수만 다른 같은 이름은 함께) */
  ids: string[];
  /** 서로 다른 메뉴가 둘 이상 걸렸을 때 그 메뉴 이름들. 비어 있으면 하나로 좁혀졌거나 못 찾은 것 */
  ambiguous: string[];
}

function find(key: string, items: { id: string; name: string }[]): { id: string; name: string }[] {
  if (key.length < 2) return []; // 한 글자는 너무 많은 항목과 맞는다
  return items.filter((i) => {
    const { base, inner } = split(i.name);
    if (base.length >= 2 && (base.includes(key) || key.includes(base))) return true;
    return inner.some((w) => w.length >= 2 && (w.includes(key) || key.includes(w)));
  });
}

export function matchItems(spoken: string, items: { id: string; name: string }[]): NameMatch {
  const key = norm(spoken).replace(VERB_TAIL, "");
  let found = find(key, items);
  // 일반 음료 이름("콜라")으로 못 찾으면 그 이름이 가리킬 수 있는 상표로 찾는다
  if (found.length === 0 && GENERIC_ALIASES[key]) {
    const seen = new Set<string>();
    found = GENERIC_ALIASES[key].flatMap((a) => find(a, items)).filter((i) => !seen.has(i.id) && !!seen.add(i.id));
  }
  // "펩시콜라"처럼 영수증 이름보다 길게 말했는데 못 찾으면 앞 두 글자(상표)로 한 번 더 찾는다. 하나로 좁혀질 때만 쓴다
  if (found.length === 0 && key.length >= 4) {
    const byBrand = find(key.slice(0, 2), items);
    if (new Set(byBrand.map((i) => split(i.name).base)).size === 1) found = byBrand;
  }
  // 이름이 같은 항목(차수만 다름)은 한 메뉴로 본다
  const menus = new Map<string, string>();
  for (const i of found) if (!menus.has(split(i.name).base)) menus.set(split(i.name).base, i.name.replace(/\s*[(\[].*$/, "").trim() || i.name);
  return { ids: found.map((i) => i.id), ambiguous: menus.size > 1 ? [...menus.values()] : [] };
}

/** 항목 id만 필요할 때 */
export function matchItemsByName(spoken: string, items: { id: string; name: string }[]): string[] {
  return matchItems(spoken, items).ids;
}
