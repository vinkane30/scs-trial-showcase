# SCS Trial Showcase

A mobile web app for SCS solar panel cleaning trials.

- **You (admin)**: create a trial on your phone, fill in the results, upload photos and videos, then publish.
- **Your client**: gets a private link on WhatsApp and sees a clean, fast results page in Bahasa Indonesia (with an English button). No login needed.

Built with Next.js 16 + Supabase (database, login, file storage) and hosted on Vercel. All three have free plans.

---

## Set it up with one link (easiest)

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fvinkane30%2Fscs-trial-showcase&project-name=scs-trial-showcase&repository-name=scs-trial-showcase&env=ADMIN_EMAILS,ADMIN_PASSWORD&envDescription=ADMIN_EMAILS%3A%20your%20email%20%28the%20admin%20login%29.%20ADMIN_PASSWORD%3A%20a%20password%20you%20choose%2C%2012%2B%20characters.&stores=%5B%7B%22type%22%3A%22integration%22%2C%22integrationSlug%22%3A%22supabase%22%2C%22productSlug%22%3A%22supabase%22%7D%5D)

1. Press the **Deploy** button above. Log in to Vercel with GitHub (make a free account if asked).
2. Vercel asks to add **Supabase**. Accept it, and pick the region **Singapore**. This creates the database and file storage for you.
3. Fill in two boxes:
   - `ADMIN_EMAILS`: your email.
   - `ADMIN_PASSWORD`: a password you choose (12+ characters).
4. Press **Deploy** and wait about 3 minutes. The tables are created automatically during the build.
5. Open the address Vercel shows (for example `https://scs-trial-showcase.vercel.app`) on your iPhone, log in with that email and password, and press **+ New trial**.

Tip: in Safari, tap **Share → Add to Home Screen** so it opens like an app.

Notes:
- The button copies this code into a new repository on your GitHub. Changes to the app go there.
- To change the password or add someone: Vercel → your project → **Settings → Environment Variables** → edit `ADMIN_PASSWORD` or `ADMIN_EMAILS` (several emails: separate with commas), then **Deployments → ⋯ → Redeploy**. Everyone on the list uses the same password.
- The free Supabase plan allows **50 MB per file**. See "Video size" below if your videos are bigger.

Everything below is the **manual** setup. You only need it if you don't use the button.

---

## 1. Create the Supabase project (10 minutes)

1. Go to [supabase.com](https://supabase.com) → **New project**.
   - Region: **Southeast Asia (Singapore)**. This is closest to Indonesia, so pages load faster.
   - Save the database password somewhere safe.
2. Create the tables:
   - Open **SQL Editor** → **New query**.
   - Copy everything in `supabase/migrations/20261213000000_init.sql` and paste it in.
   - Press **Run**. You should see "Success".
3. Set up login emails:
   - **Authentication → URL Configuration**
     - Site URL: your Vercel address, for example `https://scs-trials.vercel.app`. (Come back and change this after step 3.)
     - Redirect URLs: add `https://scs-trials.vercel.app/**`.
   - **Authentication → Email Templates → Magic Link**: replace the content with `supabase/email-templates/magic-link.html`. This makes the login link work even when you open it inside the Gmail app, and it also shows a 6-digit code you can type instead.
   - Optional but recommended: Supabase's built-in email sender only allows a few emails per hour. If you ever get "Could not send the email", set up free SMTP (for example Resend or Brevo) under **Project Settings → Authentication → SMTP**.
4. Check the file size limit: **Storage → Settings → Global file size limit**. The Free plan maximum is **50 MB** per file.

### Which keys go where

In Supabase, open **Project Settings → API Keys** (or **API**).

| Supabase shows | Put it in | Secret? |
|---|---|---|
| Project URL | `NEXT_PUBLIC_SUPABASE_URL` | no |
| Publishable key (`sb_publishable_…`) or legacy **anon** key | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | no |
| Secret key (`sb_secret_…`) or legacy **service_role** key | `SUPABASE_SERVICE_ROLE_KEY` | **YES – never share or commit** |

You also set these yourself:

| Variable | What to put |
|---|---|
| `ADMIN_EMAILS` | Your email. Separate several with commas: `vincent@scs.co.id,ops@scs.co.id` |
| `NEXT_PUBLIC_SITE_URL` | Your app address without a trailing `/`, e.g. `https://scs-trials.vercel.app` |
| `APP_SECRET` | A long random string. Make one with `openssl rand -base64 32`, or type 40+ random characters |
| `NEXT_PUBLIC_MAX_UPLOAD_MB` | `50` on the Supabase Free plan |

`.env.example` lists all of them. **Never** commit a real `.env.local` file; `.gitignore` already blocks it.

## 2. Deploy to Vercel (5 minutes)

1. Push this folder to a GitHub repository (private is fine).
2. On [vercel.com](https://vercel.com): **Add New → Project** → pick the repository → **Deploy**.
3. Open **Settings → Environment Variables** and add all the variables from the tables above. Tick Production, Preview and Development.
4. Open **Deployments** → **⋯ → Redeploy**, so the variables take effect.
5. Copy your Vercel address (for example `https://scs-trials.vercel.app`) and:
   - set it as `NEXT_PUBLIC_SITE_URL` in Vercel, then redeploy;
   - set it as **Site URL** and add `https://…/**` under Redirect URLs in Supabase (step 1.3). The Supabase Site URL must be exactly the same as `NEXT_PUBLIC_SITE_URL`, or login links will land you back on the login page.
6. Optional: add your own domain (for example `laporan.scs.co.id`) in **Vercel → Settings → Domains**. Then update `NEXT_PUBLIC_SITE_URL` and the Supabase URLs to match.

`vercel.json` runs the app in Vercel's Singapore region, next to the database.

## 3. Add your email to the admin list

Only emails in `ADMIN_EMAILS` can log in.

1. In Vercel, open **Settings → Environment Variables** and edit `ADMIN_EMAILS`.
2. Redeploy.
3. Open `https://your-app/login`, type your email, then tap the link in the email or type the code.

To remove someone, take their email out and redeploy. They lose access at the next login. Any other email gets the same "check your inbox" message but never receives an email.

## 4. See a demo first (optional)

On a computer with this folder and `.env.local` filled in:

```bash
npm install
```

```bash
npm run demo:seed
```

This creates one published trial called "DEMO – PT Contoh Klien" with 10 placeholder photos and 3 videos, all clearly labelled DEMO. It then prints the link. To remove every demo trial and its files:

```bash
npm run demo:delete
```

You can also delete it in the app: open the trial → **4. Publish** → **Delete trial**.

---

## 5. A full trial from your phone in under 10 minutes

Tip: add the app to your home screen (Chrome: ⋮ → Add to Home screen; Safari: Share → Add to Home Screen).

1. **Before you leave the site**, take your photos and short videos as usual.
   - iPhone: set **Settings → Camera → Formats → Most Compatible** so photos and videos play everywhere.
   - Keep each video under 50 MB (about 1 minute at 1080p). The app warns you before uploading anything too big.
2. Open the app → **+ New trial** → client, site, city, date → **Create draft & continue**. *(30 s)*
   - Optional, on the **Info** step under **For the report**: the scope of work (left empty, a standard sentence is used) and the client contact's name and job title, who appears under "Diketahui oleh" in the sign-off.
   - Once, in **Settings**: **Report signed by** (your name and title) for the "Disiapkan oleh" signature.
3. **☑ Checklist** (yellow box, only you see it): every trial starts with "Confirm performance ratio and parameters with the client". Tick items when done, tap one to edit it, or add your own. **Use this list for every new trial** saves your list as the default. Open items show as "☑ 1 to do" on the Trials list and as a warning before publishing.
4. **Results** *(2 min)*:
   - Fill the main numbers: area cleaned, modules cleaned, spraying minutes, water used, safety incidents. Speed (m²/h) and water per m² are calculated for you.
   - **+ Add parameter** for anything else: "Performance ratio (PR) sebelum / sesudah" (%) are ready in your saved list; or pick a standard one (weather, capacity, drone model…) or **Create a new parameter** with its name, unit, and an optional "big number" tile. New ones are saved, so next time they are one tap away. Use **✎ Edit** to rename one, and **✎ Edit list** in the picker to delete saved ones.
   - **Used pure water (RO/DI)** is unticked by default: the client page then says nothing about pure water, RO or TDS. Tick it only on trials that used RO; the RO unit and TDS parameters appear then.
   - Write a 2–3 sentence **summary**. Recommendation & next steps, power before/after, and notes (findings and limitations) are under **More (optional)**.
5. **Photos & videos** *(3 min)*:
   - Tap **Before**, then **Add photos & videos**, and select your before photos. Do the same with **After** and **During cleaning**.
   - Uploads run in the background. You can go to the next step straight away. If the signal drops, they retry by themselves, or tap **Retry**.
   - Tap any photo to change its category, add a caption, or make it the **cover**. Drag ⠿ to reorder.
   - **Before/After** tab → **+ New pair** → tap the before photo → tap the after photo → type a label → **Save pair**.
   - **Videos** tab: give each video a title.
6. Tap **Preview** at the bottom to see exactly what the client will see.
7. **Publish** → **Publish & get link**. Then:
   - **Share via WhatsApp** opens WhatsApp with the link (and the PIN, if you set one);
   - or **Copy link**, or **Show QR code** (download the PNG for a printed report or a slide).
   - Optional: set a 4–6 digit **PIN** and/or an **expiry date**.
8. Back on the **Trials** list, each card shows 👁 views and ▶ video plays, so you know when the client opened it.

Everything you type is saved as you go. If you lose signal on a roof, the changes wait on your phone and are sent when you're back online ("Offline – kept on phone").

**Repeat visit at the same client?** Open the old trial → **Publish** → **Duplicate for a repeat visit**. The client, site and system details, and your custom parameter names, are copied into a new draft.

**What the client sees:** a formal trial work report from SCS ("Laporan Pekerjaan Uji Coba"). It opens with a cover (logo, client, location, report number, work date, cover photo), then numbered sections:

1. Ringkasan Eksekutif: your summary and the big-number tiles
2. Informasi Pekerjaan: job details, PV system data, site conditions
3. Metode Kerja: how the drone cleaning was done
4. Hasil Pekerjaan: a table of every result and parameter, plus power before/after if filled
5. Dokumentasi: before/after, videos, photos
6. Keselamatan Kerja (K3)
7. Temuan & Catatan
8. Rekomendasi Program Perawatan
9. Pengesahan: signature blocks for SCS ("Disiapkan oleh") and the client ("Diketahui oleh")

Sections you left empty are skipped and the numbers close up.

**Unduh PDF** (button at the bottom of the report, and in your Preview) makes the PDF on the server: A4, same look as the page, the sign-off on its own page, and no web link or date printed on the pages. It takes a few seconds. Making the PDF does not count as a client view.

**Deleting trials:** on the Trials list tap **✎ Edit**, then **Delete trial** on a card (you are asked to confirm; its photos and videos are deleted too). Tap **Done** when finished.

**Unpublish** makes the link show "This report is no longer available". Publishing again brings back the same link.

---

## Video size: options when 50 MB is not enough

| Option | Cost | Effort |
|---|---|---|
| Compress on the phone before uploading (iPhone "Most Compatible" + 1080p; apps such as Video Compress, Panda or InShot). 1080p at about 5 Mbit/s is about 37 MB per minute. | Free | None (recommended to start) |
| Upgrade Supabase to Pro and raise **Storage → Settings → Global file size limit** (up to 500 GB), then set `NEXT_PUBLIC_MAX_UPLOAD_MB` (e.g. `2000`) and redeploy | $25/month | 2 minutes |
| Cloudflare Stream or Mux: adaptive streaming (plays smoothly on weak 4G), automatic thumbnails | Stream: about $5 per 1,000 min stored + $1 per 1,000 min watched | Needs development work (not built) |

## Costs once you go past the free plans (rough, December 2026)

The Supabase storage, egress and file-size figures were checked against the Supabase docs on 2026-12-13. The Vercel prices are from memory, so check vercel.com/pricing before you decide.

| Service | Free plan | When you outgrow it |
|---|---|---|
| Supabase | 500 MB database, 1 GB file storage, 5 GB egress per month, 50 MB per file. Free projects pause after 1 week with no activity. | **Pro $25/month**: 8 GB database, 100 GB storage, 250 GB egress, files up to 500 GB, no pausing. Extra storage about $0.021/GB, extra egress $0.09/GB. |
| Vercel | Hobby: free, **but for non-commercial use only** | **Pro $20/month per member** (you alone = $20) |
| Email (SMTP) | Resend/Brevo free plans are plenty for login emails | $0 |
| Domain | – | about Rp 150–300k per year for `.co.id` / `.id` |

**Realistic budget for a business: about $45/month (Supabase Pro + Vercel Pro).** Storage grows with videos: 20 trials × 3 videos × 40 MB = about 2.4 GB, which is well inside Pro.

For a short test period the free plans work, but Supabase Free pauses an inactive project. Open the app at least once a week, or upgrade before you send links to real clients.

---

## Security and privacy (what the app does)

- Every database table has Row Level Security. Only allowlisted admins can read or write trial data with their login. The public page never talks to the database directly; a server route checks status, expiry and PIN first.
- The file storage bucket is **private**. Clients get signed links that expire after 1 hour and are renewed whenever the page loads.
- Photos are shrunk on your phone before upload and re-encoded, which removes GPS and all other hidden data. Only the capture time is kept (in the database).
- PIN: wrong attempts are limited (5 per visitor per 15 minutes, 30 per report per hour). Changing the PIN logs out everyone who used the old one. The PIN is stored readable by admins, so you can see it and resend it.
- Tracking stores trial, time, browser type (user agent) and which video was played. **No IP addresses** are stored. The PIN rate limiter keeps a one-way hash of the visitor's IP for 24 hours.
- All pages send `noindex`, and `robots.txt` blocks search engines. Links are random 12-character codes, so nobody can guess them.
- The WhatsApp link preview shows only a generic title ("Hasil Uji Coba – SCS"), never the client's name.

## Local development

You need Node 20+, Docker and the [Supabase CLI](https://supabase.com/docs/guides/local-development).

```bash
npm install
```

```bash
supabase start
```

```bash
cp .env.example .env.local
```

Fill `.env.local` with the URL and keys printed by `supabase start`. Set `ADMIN_EMAILS` to your email and `APP_SECRET` to any long string. Then:

```bash
npm run dev
```

Login emails appear in the local mail viewer (Mailpit) at http://127.0.0.1:54324.

Project map:

- `supabase/migrations/`: database schema, security rules and storage bucket
- `src/app/admin/`: admin pages (list, editor, preview, settings) and server actions
- `src/components/admin/editor/`: stepped form, autosave, upload queue, pairing
- `src/app/t/[slug]/`: the client page. `src/components/report/` holds its parts.
- `src/app/api/t/[slug]/`: PIN unlock and view tracking
- `src/lib/`: calculations (`calc.ts`), labels in both languages (`fields.ts`, `i18n.ts`), access checks (`report.ts`)
- `scripts/demo.ts`: demo data
- `PLAN.md`: technical plan and verified upload limits
