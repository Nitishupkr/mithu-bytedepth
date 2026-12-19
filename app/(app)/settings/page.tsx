import { getSettings } from "@/lib/data";
import { metaAdsConfigured, igConfigured } from "@/lib/meta";
import { shopifyConfigured } from "@/lib/shopify";
import { sheetConfigured } from "@/lib/sheet";
import { PageHead, Card, SourceTag } from "@/components/ui";
import { SettingsForm } from "@/components/SettingsForm";

export default async function SettingsPage() {
  const s = await getSettings();
  const rows: [string, boolean, string][] = [
    ["Claude (scripts and insights)", Boolean(process.env.ANTHROPIC_API_KEY), "ANTHROPIC_API_KEY"],
    ["Meta Ads", metaAdsConfigured(), "META_ACCESS_TOKEN, META_AD_ACCOUNT_ID"],
    ["Instagram", igConfigured(), "META_ACCESS_TOKEN, META_IG_USER_ID"],
    ["Bytedepth sales sheet", sheetConfigured(), "GOOGLE_SHEET_ID, GOOGLE_SERVICE_ACCOUNT_JSON"],
    ["Shopify store sales", shopifyConfigured(), "SHOPIFY_STORE_DOMAIN, SHOPIFY_ADMIN_TOKEN"],
  ];
  return (
    <>
      <PageHead title="Settings" sub="Tell Mithu about Bytedepth once, and check which live connections are on." />
      <div className="grid gap-6 lg:grid-cols-2">
        <SettingsForm s={s} />
        <Card title="Connections" sub="Set these as Environment Variables in Vercel › Project › Settings, then redeploy.">
          <ul className="divide-y divide-line">
            {rows.map(([name, on, env]) => (
              <li key={name} className="py-3 flex flex-wrap items-center justify-between gap-2">
                <div><div className="font-semibold">{name}</div><code className="text-xs text-slate-500">{env}</code></div>
                <SourceTag live={on} label={on ? "Connected" : "Not set"} />
              </li>
            ))}
          </ul>
          <p className="text-sm text-slate-500 mt-4">Without Meta or Shopify keys, the ads page takes a CSV export from Ads Manager and daily store numbers by hand, and the Instagram page takes a manual post log. Team logins are managed in Supabase › Authentication › Users, plus the team_members table and ALLOWED_EMAILS.</p>
        </Card>
      </div>
    </>
  );
}
