import { getSettings } from "@/lib/data";
import { brandContext } from "@/lib/claude";
import { LabApp } from "@/components/lab/LabApp";

export const metadata = { title: "Video Lab · Mithu" };

export default async function LabPage() {
  const settings = await getSettings();
  return <LabApp brand={brandContext(settings)} />;
}
