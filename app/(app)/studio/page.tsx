import { PageHead } from "@/components/ui";
import { Studio } from "@/components/Studio";

export default async function StudioPage({ searchParams }: { searchParams: Promise<{ idea?: string }> }) {
  const { idea = "" } = await searchParams;
  return (
    <>
      <PageHead title="Script studio" sub="Drop a rough idea. Mithu writes the hooks, the script, every shot and exactly how to film it on your phone." />
      <Studio initialIdea={idea} />
    </>
  );
}
