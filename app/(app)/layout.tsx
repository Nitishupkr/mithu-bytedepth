import { requireUser } from "@/lib/auth";
import { Nav } from "@/components/Nav";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { user } = await requireUser();
  return (
    <div className="min-h-dvh">
      <Nav email={user.email ?? ""} />
      <main className="lg:pl-[288px]">
        <div className="mx-auto max-w-[1240px] px-4 md:px-8 py-6 md:py-8">{children}</div>
      </main>
    </div>
  );
}
