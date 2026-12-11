import type { Item, Participant, Rule } from "./types";

/**
 * 말로 설명하기에서 "서정이만 콜라 마셨어", "수진이랑 예은이만 술 마셨어"처럼 사람들을 꼽아서 말한 단위.
 * 서버가 이 말을 나머지 사람 전원의 규칙으로 풀어 주는데, 화면은 이 묶음으로 "말한 그대로" 보여 준다.
 */
export interface RuleGroup {
  kind: "only_eaters" | "only_drinkers";
  /** only_eaters: 메뉴(항목) id들. only_drinkers는 빈 배열 */
  itemIds: string[];
  /** 먹은(마신) 사람 id들 */
  memberIds: string[];
}

const MAX_NAMES = 3;

function list(names: string[]): string {
  if (names.length <= MAX_NAMES) return names.join("·");
  return `${names.slice(0, MAX_NAMES).join("·")} 외 ${names.length - MAX_NAMES}명`;
}

/**
 * 먹은 사람과 안 먹은 사람 중 적은 쪽을 기준으로 말한다. (반영 박스와 메뉴별 모드 카드 요약이 같이 쓴다)
 * - 예외가 없으면 "전원"
 * - 먹은 사람이 같거나 적으면 "서정만 먹음", 안 먹은 사람이 적으면 "수진 빼고 먹음"
 */
export function eatingSummary(eaterNames: string[], otherNames: string[], verb: "먹음" | "마심"): string {
  if (otherNames.length === 0) return "전원";
  if (eaterNames.length === 0) return verb === "먹음" ? "아무도 안 먹음" : "아무도 안 마심";
  return eaterNames.length <= otherNames.length ? `${list(eaterNames)}만 ${verb}` : `${list(otherNames)} 빼고 ${verb}`;
}

export interface GroupLine {
  key: string;
  /** 예) "콜라: 서정만 먹음" */
  text: string;
  /** 이 줄이 풀려 있는 규칙 전부. ×를 누르면 한꺼번에 뺀다. */
  rules: Rule[];
}

/**
 * 반영한 규칙을 말한 단위(묶음)로 모아 보여 줄 줄과, 묶음에 속하지 않아 하나씩 보여 줄 나머지 규칙으로 나눈다.
 * 묶음의 규칙이 하나라도 빠졌으면(사용자가 칩으로 고쳤으면) 그 묶음은 줄로 만들지 않고 남은 규칙을 하나씩 보여 준다.
 */
export function groupLines(
  groups: RuleGroup[],
  rules: Rule[],
  participants: Participant[],
  items: Item[],
): { lines: GroupLine[]; rest: Rule[] } {
  const has = (r: Rule) => rules.some((x) => x.participantId === r.participantId && x.type === r.type && x.value === r.value);
  const nameOf = (id: string) => participants.find((p) => p.id === id)?.name.trim() || "?";
  const lines: GroupLine[] = [];
  const covered: Rule[] = [];

  const add = (key: string, label: string, verb: "먹음" | "마심", memberIds: string[], make: (pid: string) => Rule[]) => {
    const members = memberIds.filter((id) => participants.some((p) => p.id === id));
    const others = participants.filter((p) => !members.includes(p.id));
    const rs = others.flatMap((p) => make(p.id));
    if (members.length === 0 || rs.length === 0 || !rs.every(has)) return;
    if (lines.some((l) => l.key === key)) return;
    covered.push(...rs);
    lines.push({
      key,
      text: `${label}: ${eatingSummary(members.map(nameOf), others.map((p) => p.name.trim() || "?"), verb)}`,
      rules: rs,
    });
  };

  groups.forEach((g, gi) => {
    if (g.kind === "only_drinkers") {
      add(`drink:${gi}`, "술", "마심", g.memberIds, (pid) => [{ participantId: pid, type: "exclude_category", value: "alcohol" }]);
      return;
    }
    // 같은 이름의 항목(차수만 다름)은 한 줄로 묶는다.
    const byName = new Map<string, string[]>();
    for (const id of g.itemIds) {
      const name = items.find((i) => i.id === id)?.name;
      if (name) byName.set(name, [...(byName.get(name) ?? []), id]);
    }
    for (const [name, ids] of byName) {
      add(`eat:${gi}:${name}`, name, "먹음", g.memberIds, (pid) =>
        ids.map((id): Rule => ({ participantId: pid, type: "exclude_item", value: id })),
      );
    }
  });

  const rest = rules.filter((r) => !covered.some((c) => c.participantId === r.participantId && c.type === r.type && c.value === r.value));
  return { lines, rest };
}
