import Link from "next/link";
import { getInstagram, getSettings, postStats, groupAvg, weekdayAvg } from "@/lib/data";
import { compact, pct, daysAgo } from "@/lib/format";
import { PageHead, Card, Kpi, Empty, SourceTag } from "@/components/ui";
import { HBars, Columns, ReachFollowers } from "@/components/charts";
import { PillarSelect, PostEditor } from "@/components/IgClient";

export default async function InstagramPage() {
  const [ig, settings] = await Promise.all([getInstagram(), getSettings()]);
  const cut = daysAgo(29);
  const last30 = ig.posts.filter((p) => p.date >= cut);
  const s30 = postStats(last30);
  const all = postStats(ig.posts);
  const top = [...ig.posts].sort((a, b) => b.views - a.views).slice(0, 6);
  const newFollowers = ig.daily.reduce((s, d) => s + d.followers, 0);
  const totalReach = ig.daily.reduce((s, d) => s + d.reach, 0);
  const pillars = groupAvg(ig.posts.filter((p) => p.pillar !== "Untagged"), "pillar");
  const formats = groupAvg(ig.posts, "format");
  const weekdays = weekdayAvg(ig.posts);
  const best = [...weekdays].sort((a, b) => b.avgViews - a.avgViews)[0];

  return (
    <>
      <PageHead title={`Instagram · @${ig.account?.username || settings.handle || "nitisfoundry"}`} sub="What's working on your page, by pillar, format and day.">
        <SourceTag live={ig.live} label={ig.live ? "Live from Instagram" : "Manual log"} />
        {!ig.live && <PostEditor />}
      </PageHead>
      {ig.error && <div className="card border-amber-200 bg-amber-50 p-4 mb-6 text-sm text-amber-800">Instagram connection error: {ig.error}. Showing your manual log. Check the Meta keys in <Link href="/settings" className="underline">Settings</Link>.</div>}

      {!ig.posts.length ? (
        <Empty title="No posts yet">{ig.live ? "Your account has no posts with insights yet." : <>Add META_ACCESS_TOKEN and META_IG_USER_ID in Vercel for live data, or log posts by hand with <b>Log a post</b>.</>}</Empty>
      ) : (
        <>
          <div className="grid gap-4 grid-cols-2 md:grid-cols-3 xl:grid-cols-6 mb-6">
            <Kpi tone="blue" label="Followers" value={ig.account ? compact(ig.account.followers_count) : "—"} hint={ig.live ? `+${compact(newFollowers)} in 30 days` : "Live data only"} />
            <Kpi label="Reach, 30 days" value={ig.live ? compact(totalReach) : compact(s30.reach)} hint="Accounts reached" />
            <Kpi label="Posts, 30 days" value={String(s30.count)} hint={`${(s30.count / 4.3).toFixed(1)} a week`} />
            <Kpi label="Avg views per post" value={compact(s30.avgViews || all.avgViews)} hint={s30.count ? "Last 30 days" : "All posts"} />
            <Kpi label="Engagement rate" value={pct(s30.engRate || all.engRate)} hint="Likes, comments, saves, shares ÷ reach" />
            <Kpi label="Save rate" value={pct(s30.saveRate || all.saveRate, 2)} hint="The strongest signal for reach" />
          </div>

          {ig.live && ig.daily.length > 0 && (
            <Card title="Reach and new followers by day" className="mb-6"><ReachFollowers data={ig.daily} /></Card>
          )}

          <div className="grid gap-6 lg:grid-cols-3 mb-6">
            <Card title="Average views by pillar" sub={pillars.length ? undefined : "Tag posts with a pillar below to see this"}>
              {pillars.length ? <HBars data={pillars} k="avgViews" /> : <p className="text-sm text-slate-500">No tagged posts yet.</p>}
            </Card>
            <Card title="Average views by format"><HBars data={formats} k="avgViews" /></Card>
            <Card title="Best day to post" sub={best?.avgViews ? `${best.name} posts average ${compact(best.avgViews)} views` : undefined}><Columns data={weekdays} k="avgViews" /></Card>
          </div>

          <Card title="Top posts" sub="By views" className="mb-6">
            <div className="grid gap-4 grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
              {top.map((p, i) => (
                <a key={p.id} href={p.permalink?.startsWith("https://") ? p.permalink : undefined} target="_blank" rel="noreferrer" className="group block">
                  <div className="relative aspect-[4/5] rounded-xl overflow-hidden bg-gradient-to-br from-navy to-brand">
                    {p.thumb?.startsWith("https://") && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={p.thumb} alt="" className="size-full object-cover group-hover:scale-105 transition-transform" />
                    )}
                    <span className="absolute top-2 left-2 display rounded-lg bg-white/90 px-2 text-sm font-extrabold text-brand">#{i + 1}</span>
                    <span className="absolute bottom-2 left-2 rounded-lg bg-navy/80 px-2 py-0.5 text-xs font-semibold text-white">{compact(p.views)} views</span>
                  </div>
                  <div className="text-sm font-semibold mt-2 line-clamp-2">{p.title}</div>
                  <div className="text-xs text-slate-500">{p.saves} saves · {p.shares} shares</div>
                </a>
              ))}
            </div>
          </Card>

          <Card title="All posts">
            <div className="overflow-x-auto">
              <table className="tbl">
                <thead><tr><th>Date</th><th>Post</th><th>Pillar</th><th className="n">Views</th><th className="n">Reach</th><th className="n">Likes</th><th className="n">Comments</th><th className="n">Saves</th><th className="n">Shares</th>{!ig.live && <th />}</tr></thead>
                <tbody>
                  {ig.posts.map((p) => (
                    <tr key={p.id}>
                      <td className="whitespace-nowrap text-slate-500">{p.date}</td>
                      <td className="min-w-[14rem]"><div className="font-medium line-clamp-2">{p.title}</div><div className="text-xs text-slate-400">{p.format}</div></td>
                      <td className="min-w-[11rem]">{ig.live ? <PillarSelect id={p.id} value={p.pillar} /> : p.pillar}</td>
                      {[p.views, p.reach, p.likes, p.comments, p.saves, p.shares].map((v, i) => <td key={i} className="n">{compact(v)}</td>)}
                      {!ig.live && <td><PostEditor post={p} label="Edit" /></td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </>
  );
}
