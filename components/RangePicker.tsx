"use client";
import { useRouter, useSearchParams, usePathname } from "next/navigation";

export function RangePicker({ value }: { value: number }) {
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  return (
    <div className="inline-flex rounded-full glass p-1" role="group" aria-label="Date range">
      {[7, 30, 90].map((r) => (
        <button
          key={r}
          onClick={() => {
            const p = new URLSearchParams(params);
            p.set("range", String(r));
            router.push(`${path}?${p}`);
          }}
          className={`rounded-full px-4 min-h-9 text-sm font-semibold transition-all ${value === r ? "btn-primary !min-h-9 !px-4" : "text-slate-600 hover:text-brand"}`}
        >
          {r} days
        </button>
      ))}
    </div>
  );
}
