export function DraftSkeleton() {
  return (
    <div className="pt-16" aria-busy="true" aria-label="불러오는 중">
      <div className="skeleton h-8 w-3/4" />
      <div className="skeleton mt-3 h-4 w-1/2" />
      <div className="mt-10 flex flex-col gap-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="flex justify-between">
            <div className="skeleton h-5 w-1/2" />
            <div className="skeleton h-5 w-20" />
          </div>
        ))}
      </div>
    </div>
  );
}
