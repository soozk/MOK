/**
 * 버튼 안 로딩 표시의 타이밍: 짧은 작업은 표시하지 않고(깜빡임 방지), 한 번 표시하면 최소 시간은 유지한다(번쩍 사라지지 않게).
 * - 시작 후 delay(1초) 안에 끝나면 표시를 켜지 않는다.
 * - 1초가 넘어서 켰다면 켠 뒤 minShow(0.5초)는 보여 준다.
 * 표시를 켜기 전에도 버튼은 누른 순간부터 "눌림 상태"(TextButton의 pressed)로 바꿔 눌렸다는 것을 바로 보여 준다.
 * 표시와 별개로 작업(중복 클릭 방지 등)은 호출한 쪽이 누른 순간부터 직접 지킨다.
 */
export const BUSY_DELAY_MS = 1000;
export const BUSY_MIN_SHOW_MS = 500;

export function startBusyIndicator(
  setVisible: (visible: boolean) => void,
  delayMs: number = BUSY_DELAY_MS,
  minShowMs: number = BUSY_MIN_SHOW_MS,
) {
  let shownAt: number | null = null;
  let done: Promise<void> | null = null;
  const timer = setTimeout(() => {
    shownAt = Date.now();
    setVisible(true);
  }, delayMs);
  return {
    /** 작업이 끝났음을 알린다. 표시가 꺼지면(처음부터 안 켰으면 바로) 풀리는 Promise를 돌려준다. 여러 번 불러도 같다. */
    finish(): Promise<void> {
      if (done) return done;
      clearTimeout(timer);
      if (shownAt === null) return (done = Promise.resolve());
      const left = minShowMs - (Date.now() - shownAt);
      if (left <= 0) {
        setVisible(false);
        return (done = Promise.resolve());
      }
      return (done = new Promise<void>((resolve) =>
        setTimeout(() => {
          setVisible(false);
          resolve();
        }, left),
      ));
    },
  };
}
