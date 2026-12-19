# Mithu

Content studio and growth dashboard for **@nitisfoundry** and **Bytedepth**.

- **Overview:** revenue vs ad spend, ROAS against break-even, blended ROAS (MER), share of sales from Meta, ad funnel, campaign leaderboard, content pipeline, and **Mithu insights** (a health score, what changed, this week's priorities, and video ideas that double as ads, written by Claude from your real numbers).
- **Script studio:** idea → 3 hooks, timed script, numbered shot list with framing sketches and phone positions, lighting, audio, edit steps, caption, and how to cut it into an ad.
- **Video Lab (free, runs on Gemini):** idea → research on what's working in Meta ads and reels → editable script → shots and angles → upload raw footage and reference reels → Gemini watches the clips and plans the cut → live preview with captions, zooms, titles and colour grade → render a 1080×1920 video in the browser and download it → ask for changes in plain words.
- **Content board:** drag-and-drop pipeline (Idea → Scripted → Shot → Edited → Posted) with a 14-day calendar.
- **Instagram:** followers, reach, engagement and save rate, views by pillar / format / weekday, top posts. Live from the Instagram API, or a manual log.
- **Meta Ads & sales:** daily spend and revenue, campaigns and top ads with Scale / Hold / Cut / Refresh verdicts, store revenue from Shopify. Live, or via Ads Manager CSV import and manual daily numbers.
- **Business HQ:** profit per order, break-even CPA and ROAS, monthly target pacing, weekly tasks, and "Plan my week".
- **How to shoot:** phone setup, light and sound, shot sizes, camera moves, reel and aesthetic-film recipes, editing checklist.
- **Logins:** email + password through Supabase. Only emails you list can get in.

Built with Next.js 16, Supabase, Tailwind and Recharts. AI runs on Claude (`claude-opus-5-5`).

---

## Go live (about 20 minutes)

### 1. Supabase: logins and database (free plan is fine)
1. Create a project at [supabase.com](https://supabase.com).
2. Open `supabase/schema.sql`, change `you@example.com` at the bottom to your email (add a line per teammate), then paste the whole file into **SQL Editor → New query → Run**.
3. **Authentication → Sign In / Providers:** keep Email on and turn **off** "Allow new users to sign up".
4. **Authentication → Users → Add user → Create new user:** your email and a password, with "Auto confirm" ticked.
5. **Project Settings → API:** copy the Project URL and the `anon` public key.

### 2. Claude API key
Create a key at [console.anthropic.com](https://console.anthropic.com) → API keys. This powers the script studio and insights.

### 3. Vercel
1. **Add New → Project → Import** this GitHub repo.
2. Add these **Environment Variables** (see `.env.example`):
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `ALLOWED_EMAILS` (comma-separated, same emails as in `team_members`)
   - `ANTHROPIC_API_KEY`
3. **Deploy.** Open the URL and sign in.

At this point everything works with manual data: CSV import from Ads Manager, daily store numbers, and a manual Instagram log.

### 3b. Video Lab: free Gemini key
1. Open [Google AI Studio](https://aistudio.google.com/apikey), sign in and **Create API key** (no card needed on the free tier).
2. Already set up Supabase before? Run this once in **SQL Editor** (new installs get it from `schema.sql`):
   ```sql
   create table if not exists video_projects (
     id uuid primary key default gen_random_uuid(),
     title text not null default 'Untitled video',
     data jsonb not null default '{}'::jsonb,
     created_by uuid references auth.users(id) on delete set null,
     created_at timestamptz not null default now(),
     updated_at timestamptz not null default now()
   );
   alter table video_projects enable row level security;
   create policy team_all on video_projects for all to authenticated using (is_team_member()) with check (is_team_member());
   ```
3. In Vercel add `GEMINI_API_KEY` and redeploy. Or paste the key in Video Lab with the key button to use it on one device.

How it works: clips stay on your device (IndexedDB) and go straight from the browser to Gemini, which deletes them after analysing; nothing big passes through Vercel. The final video is rendered in your browser in real time, so keep the tab open while it renders. Chrome on a laptop gives the best results (MP4 on recent Chrome).

### 4. Optional: live Meta Ads + Instagram
1. Your Instagram must be a Professional account linked to a Facebook Page in your Meta Business portfolio.
2. In [Meta for Developers](https://developers.facebook.com), create a **Business** app and add the Marketing API and Instagram products.
3. In **Business Settings → Users → System users**, add a system user, assign it your ad account, Page and Instagram account, and **Generate token** for your app with: `ads_read`, `business_management`, `pages_show_list`, `pages_read_engagement`, `instagram_basic`, `instagram_manage_insights`.
4. Find your IDs: ad account id is in the Ads Manager URL (`act=123…`); Instagram user id comes from Graph API Explorer: `me/accounts?fields=instagram_business_account`.
5. In Vercel add `META_ACCESS_TOKEN`, `META_AD_ACCOUNT_ID`, `META_IG_USER_ID` and redeploy.

### 5. Live Bytedepth sales from the Google Sheet
1. console.cloud.google.com → create a project → enable the **Google Sheets API**.
2. IAM & Admin → **Service accounts** → Create → open it → Keys → Add key → JSON. A file downloads.
3. Open the ByteDepth Leads sheet → Share → paste the service account's email (ends in `iam.gserviceaccount.com`) → **Viewer**.
4. In Vercel add `GOOGLE_SERVICE_ACCOUNT_JSON` (the whole file's text, type Secret) and `GOOGLE_SHEET_ID`, then redeploy.

Rows whose Notes say TEST are left out. "Paid" rows count as orders.

### 6. Optional: live Shopify sales
1. Shopify admin → **Settings → Apps and sales channels → Develop apps → Create an app**.
2. Admin API scopes: `read_orders`. Install the app and copy the Admin API access token.
3. In Vercel add `SHOPIFY_STORE_DOMAIN` (`your-store.myshopify.com`) and `SHOPIFY_ADMIN_TOKEN`, then redeploy.

Not on Shopify? Add daily store orders and revenue on the Meta Ads & sales page, or ask Claude to add your store platform.

---

## Run locally
```bash
cp .env.example .env.local   # fill in values
npm install
npm run dev
```

## Notes
- Live Meta and Shopify data is cached for 30 minutes.
- AI calls use structured outputs with a server-side fallback model if a request is refused. Each shoot plan or insight run costs a few cents of Claude API usage.
- Row-level security means only emails in `team_members` can read or write data, even with the public anon key.
