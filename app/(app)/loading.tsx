export default function Loading() {
  const block = "card animate-pulse";
  return (
    <div aria-busy="true" aria-label="Loading">
      <div className="h-12 w-72 rounded-full bg-white/[0.05] animate-pulse mb-3" />
      <div className="h-5 w-96 max-w-full rounded-full bg-white/10 animate-pulse mb-8" />
      <div className="h-40 rounded-[32px] glass-deep opacity-60 animate-pulse mb-6" />
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        {[0, 1, 2, 3].map((i) => <div key={i} className={`${block} h-28`} />)}
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <div className={`${block} h-80 lg:col-span-2`} />
        <div className={`${block} h-80`} />
      </div>
    </div>
  );
}
