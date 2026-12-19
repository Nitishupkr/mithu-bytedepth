"use client";
import { useRouter, useSearchParams, usePathname } from "next/navigation";

export function RangePicker({ value }: { value: number }) {
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  return (
    <div className="inline-flex rounded-xl border border-line bg-white p-1" role="group" aria-label="Date range">
      {[7, 30, 90].map((r) => (
        <button
          key={r}
          onClick={() => {
            const p = new URLSearchParams(params);
            p.set("range", String(r));
            router.push(`${path}?${p}`);
          }}
          className={`rounded-lg px-3 min-h-9 text-sm font-semibold ${value === r ? "bg-brand text-white" : "text-slate-600 hover:text-brand"}`}
        >
          {r} days
        </button>
      ))}
    </div>
  );
}
