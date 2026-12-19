"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Clapperboard, Wand2, KanbanSquare, Camera, BarChart3, Briefcase, GraduationCap, Settings, LogOut } from "lucide-react";
import { signOut } from "@/app/actions";

const LINKS = [
  { href: "/", label: "Overview", icon: LayoutDashboard },
  { href: "/studio", label: "Script studio", icon: Clapperboard },
  { href: "/lab", label: "Video Lab", icon: Wand2 },
  { href: "/board", label: "Content board", icon: KanbanSquare },
  { href: "/instagram", label: "Instagram", icon: Camera },
  { href: "/ads", label: "Meta Ads & sales", icon: BarChart3 },
  { href: "/hq", label: "Business HQ", icon: Briefcase },
  { href: "/learn", label: "How to shoot", icon: GraduationCap },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function Nav({ email }: { email: string }) {
  const path = usePathname();
  const active = (h: string) => (h === "/" ? path === "/" : path.startsWith(h));
  return (
    <>
      <aside className="hidden lg:flex fixed inset-y-4 left-4 w-64 flex-col card px-4 py-6 z-20">
        <Link href="/" className="display text-[30px] font-extrabold tracking-tight px-2 text-ink">
          mithu<span className="text-brand">.</span>
        </Link>
        <p className="px-2 mt-2"><span className="pill">@nitisfoundry × Bytedepth</span></p>
        <nav className="mt-8 grid gap-1">
          {LINKS.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} className={`flex items-center gap-3 rounded-full px-4 py-2.5 text-[15px] font-medium transition-all ${active(href) ? "btn-primary !justify-start !min-h-0 !px-4 !py-2.5 !font-semibold" : "text-slate-600 hover:bg-white/[0.07] hover:text-white "}`}>
              <Icon size={18} /> {label}
            </Link>
          ))}
        </nav>
        <div className="mt-auto rounded-[20px] bg-white/[0.05] border border-white/10 p-3">
          <div className="text-xs text-slate-500 truncate" title={email}>{email}</div>
          <form action={signOut}>
            <button className="mt-2 flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-brand min-h-9"><LogOut size={16} /> Sign out</button>
          </form>
        </div>
      </aside>
      <header className="lg:hidden sticky top-0 z-20 glass !rounded-none !border-x-0 !border-t-0">
        <div className="flex items-center justify-between px-4 h-14">
          <Link href="/" className="num text-[26px] font-bold">mithu<span className="text-brand">.</span></Link>
          <form action={signOut}><button className="text-sm font-semibold text-slate-600 min-h-11 px-2">Sign out</button></form>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-2 [scrollbar-width:none]">
          {LINKS.map(({ href, label }) => (
            <Link key={href} href={href} className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold ${active(href) ? "btn-primary !min-h-0 !px-4 !py-2" : "text-slate-600 bg-white/[0.06]"}`}>{label}</Link>
          ))}
        </nav>
      </header>
    </>
  );
}
