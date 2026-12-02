"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Alert, BottomCTA, Button, StepHeader, XIcon, inputClass } from "@/components/ui";
import { DraftSkeleton } from "@/components/DraftSkeleton";
import { useDraft } from "@/lib/draft-store";
import { newId } from "@/lib/format";

export default function PeoplePage() {
  const router = useRouter();
  const [draft, update] = useDraft();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  if (!draft) return <DraftSkeleton />;

  const names = draft.participants.map((p) => p.name.trim());
  const duplicates = new Set(names.filter((n, i) => n && names.indexOf(n) !== i));
  const hasEmpty = names.some((n) => !n);

  function add() {
    // "민지, 지훈 서연" 처럼 여러 명을 한 번에 넣을 수 있다.
    const incoming = name
      .split(/[,\s]+/)
      .map((n) => n.trim())
      .filter(Boolean);
    if (incoming.length === 0) return;
    const existing = new Set(names);
    const dup = incoming.find((n) => existing.has(n));
    if (dup) {
      setError(`'${dup}'은(는) 이미 있어요. 이름 뒤에 구분자를 붙여 주세요 (예: ${dup}A)`);
      return;
    }
    update((d) => ({
      ...d,
      participants: [...d.participants, ...incoming.slice(0, 50).map((n) => ({ id: newId(), name: n.slice(0, 20) }))],
    }));
    setName("");
    setError(null);
    inputRef.current?.focus();
  }

  function remove(id: string) {
    update((d) => ({
      ...d,
      participants: d.participants.filter((p) => p.id !== id),
      rules: d.rules.filter((r) => r.participantId !== id),
    }));
  }

  function rename(id: string, value: string) {
    update((d) => ({
      ...d,
      participants: d.participants.map((p) => (p.id === id ? { ...p, name: value.slice(0, 20) } : p)),
    }));
  }

  const canNext = draft.participants.length >= 2 && duplicates.size === 0 && !hasEmpty;

  return (
    <main>
      <StepHeader
        step={2}
        backHref="/new/items"
        title="누가 함께했나요?"
        description="맨 위에 내(총무) 이름을 넣고, 함께한 사람을 추가해 주세요"
      />

      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <label htmlFor="name" className="sr-only">
          참석자 이름
        </label>
        <input
          id="name"
          ref={inputRef}
          className={inputClass}
          placeholder="이름 입력 후 추가 (쉼표로 여러 명)"
          value={name}
          enterKeyHint="done"
          autoComplete="off"
          onChange={(e) => {
            setName(e.target.value);
            setError(null);
          }}
        />
        <button
          type="submit"
          disabled={!name.trim()}
          className="h-12 shrink-0 rounded-xl bg-brand px-4 text-[15px] font-semibold text-white disabled:bg-gray-200 disabled:text-gray-500"
        >
          추가
        </button>
      </form>
      {error && (
        <div className="mt-3">
          <Alert>{error}</Alert>
        </div>
      )}

      <p className="mt-6 mb-2 text-[13px] font-medium text-label">
        참석자 <span className="tnum text-brand">{draft.participants.length}</span>명
      </p>
      <ul className="flex flex-col gap-2">
        {draft.participants.map((p, i) => {
          const dup = duplicates.has(p.name.trim());
          return (
            <li
              key={p.id}
              className={`flex min-h-14 items-center gap-2 rounded-2xl border px-3 ${dup ? "border-pink-300 bg-warn-soft" : "border-line"}`}
            >
              <span
                aria-hidden="true"
                className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-soft text-[13px] font-bold text-brand"
              >
                {p.name.trim().slice(0, 1) || "?"}
              </span>
              <input
                aria-label={i === 0 ? "내 이름 (총무)" : `${i + 1}번째 참석자 이름`}
                placeholder={i === 0 ? "내 이름을 입력해 주세요" : "이름"}
                className="h-11 min-w-0 flex-1 bg-transparent text-[16px] text-ink placeholder:text-gray-400 focus:outline-none"
                value={p.name}
                onChange={(e) => rename(p.id, e.target.value)}
              />
              {i === 0 ? (
                <span className="shrink-0 rounded-md bg-brand-soft px-2 py-1 text-[12px] font-semibold text-brand-strong">
                  총무
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => remove(p.id)}
                  className="flex size-11 shrink-0 items-center justify-center rounded-full text-label active:bg-gray-100"
                  aria-label={`${p.name} 빼기`}
                >
                  <XIcon />
                </button>
              )}
            </li>
          );
        })}
      </ul>

      {duplicates.size > 0 && (
        <div className="mt-3">
          <Alert>같은 이름이 있어요. 이름 뒤에 구분자를 붙여 주세요 (예: 민지A, 민지B)</Alert>
        </div>
      )}

      <BottomCTA>
        {hasEmpty ? (
          <p className="text-center text-[13px] text-label">
            {names[0] ? "이름이 빈 참석자가 있어요" : "친구들이 알아볼 수 있게 내 이름을 넣어 주세요"}
          </p>
        ) : (
          draft.participants.length < 2 && (
            <p className="text-center text-[13px] text-label">함께한 사람을 한 명 이상 추가해 주세요</p>
          )
        )}
        <Button disabled={!canNext} onClick={() => router.push("/new/rules")}>
          다음: 예외 조건 넣기
        </Button>
      </BottomCTA>
    </main>
  );
}
