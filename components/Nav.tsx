"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Clapperboard, KanbanSquare, Camera, BarChart3, Briefcase, GraduationCap, Settings, LogOut } from "lucide-react";
import { signOut } from "@/app/actions";

const LINKS = [
  { href: "/", label: "Overview", icon: LayoutDashboard },
  { href: "/studio", label: "Script studio", icon: Clapperboard },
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
      <aside className="hidden lg:flex fixed inset-y-0 left-0 w-64 flex-col border-r border-line bg-white px-4 py-6">
        <Link href="/" className="display text-[30px] font-extrabold tracking-tight px-2 text-ink">
          mithu<span className="text-brand">.</span>
        </Link>
        <p className="px-2 text-xs text-slate-500 mt-1">@nitisfoundry × Bytedepth</p>
        <nav className="mt-8 grid gap-1">
          {LINKS.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] font-semibold ${active(href) ? "bg-brand text-white" : "text-slate-600 hover:bg-sky hover:text-brand"}`}>
              <Icon size={18} /> {label}
            </Link>
          ))}
        </nav>
        <div className="mt-auto border-t border-line pt-4 px-2">
          <div className="text-xs text-slate-500 truncate" title={email}>{email}</div>
          <form action={signOut}>
            <button className="mt-2 flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-brand min-h-9"><LogOut size={16} /> Sign out</button>
          </form>
        </div>
      </aside>
      <header className="lg:hidden sticky top-0 z-20 bg-white border-b border-line">
        <div className="flex items-center justify-between px-4 h-14">
          <Link href="/" className="display text-2xl font-extrabold">mithu<span className="text-brand">.</span></Link>
          <form action={signOut}><button className="text-sm font-semibold text-slate-600 min-h-11 px-2">Sign out</button></form>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-2 [scrollbar-width:none]">
          {LINKS.map(({ href, label }) => (
            <Link key={href} href={href} className={`shrink-0 rounded-lg px-3 py-2 text-sm font-semibold ${active(href) ? "bg-brand text-white" : "text-slate-600"}`}>{label}</Link>
          ))}
        </nav>
      </header>
    </>
  );
}
