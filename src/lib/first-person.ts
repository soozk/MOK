/**
 * "나/내/저/제"는 말하는 사람, 곧 총무(첫 번째 참석자)다.
 * AI가 일인칭을 목록에 없는 사람으로 보거나 엉뚱한 사람에게 붙이는 일이 없게, 모델에 보내기 전에 총무 이름으로 바꾼다.
 *
 * 한글 글자 바로 뒤에 붙은 경우("우리나라", "아나")는 건드리지 않고, 뒤에 조사나 띄어쓰기·문장 끝이 올 때만 바꾼다.
 * 예: "나랑 소정이만" → "수진랑 소정이만", "내가 낼게" → "수진가 낼게", "나 빼고" → "수진 빼고"
 * (조사가 어색해도 모델은 같은 뜻으로 읽는다. 위 해석 규칙이 조사를 떼고 비교한다.)
 */
const FIRST_PERSON = /(?<![가-힣])(나|내|저|제)(?=랑|이랑|하고|와|과|는|은|가|이|도|만|를|을|의|한테|에게|께|\s|$|[.,!?~])/g;

export function resolveFirstPerson(text: string, organizerName: string | undefined): string {
  const name = organizerName?.trim();
  if (!name) return text;
  return text.replace(FIRST_PERSON, name);
}
