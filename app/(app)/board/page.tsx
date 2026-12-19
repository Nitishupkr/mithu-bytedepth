import { requireUser } from "@/lib/auth";
import { PageHead } from "@/components/ui";
import { Board, type Idea } from "@/components/Board";

export default async function BoardPage() {
  const { sb } = await requireUser();
  const { data } = await sb.from("ideas").select("*").order("created_at", { ascending: false });
  return (
    <>
      <PageHead title="Content board" sub="Every video from idea to posted. Drag cards between columns, or tap one to open its script and shot list." />
      <Board ideas={(data ?? []) as Idea[]} />
    </>
  );
}
