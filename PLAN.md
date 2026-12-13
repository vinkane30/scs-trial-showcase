# SCS Trial Showcase — Build Plan

_Written 2026-12-13, before any app code._

## 1. Stack check

| Piece | Version used | Notes |
|---|---|---|
| Next.js | 16.5.1 (App Router, TypeScript) | `cacheComponents` is on by default in 16.x: all request-time work (cookies, DB reads) sits inside `<Suspense>`. Auth gate lives in `src/proxy.ts` (Next 16 renamed `middleware` to `proxy`). |
| React | 19.3 | |
| Tailwind CSS | 4.3 | Brand tokens in `globals.css` (`--color-navy: #1F3A5F`, `--color-teal: #1E8C8C`). System font stack, no web fonts. |
| Supabase | supabase-js 2.120, @supabase/ssr 0.12, CLI 3.6 | Postgres 17, Auth (GoTrue 2.199), Storage API 1.106 locally. |
| Uploads | tus-js-client 4.3 | Resumable (TUS) uploads straight from the phone to Supabase Storage. |
| Other | exifr (EXIF capture time), qrcode (QR PNG/SVG), @dnd-kit (drag to reorder, admin only) | The client page ships no third-party UI libraries. |
| Hosting | Vercel (Hobby to start) | |

## 2. Verified upload limits (Supabase Storage)

Source: Supabase docs, "Storage upload limits" (`guides/storage/uploads/file-limits`) and "Resumable Uploads" (`guides/storage/uploads/resumable-uploads`).
Read on 2026-12-13 from the docs source in the `supabase/supabase` GitHub repo (`apps/docs/content/guides/...`). The supabase.com website was not reachable from the build machine, so the text is the published docs source rather than the rendered page.

| Plan | Max size per file |
|---|---|
| Free | **50 MB** (the global limit can't be set higher) |
| Pro / Team | up to **500 GB** (raise "Global file size limit" in Storage settings; default stays 50 MB until you change it) |
| Enterprise | custom |

- Resumable (TUS) upload is recommended for files over 6 MB or on unstable networks. The chunk size must be exactly 6 MB.
- For big files, use the direct storage host `https://<project-ref>.storage.supabase.co`. The app does this automatically.
- Egress quota (from `guides/platform/manage-your-usage/egress`): Free 5 GB uncached + 5 GB cached per month. Pro 250 GB + 250 GB, then $0.09/GB uncached and $0.03/GB cached.

**In the app:** `NEXT_PUBLIC_MAX_UPLOAD_MB` (default `50`) is shown on the Media step. Any video over it is stopped *before* upload with a clear message. Set it to match your plan (for example `2000` after you upgrade to Pro and raise the global limit).

**If trial videos will often be bigger than 50 MB** (a 1-minute 4K phone clip is about 350–400 MB):
1. **Compress on the phone first** (free). Use the phone's "Most compatible / 1080p" camera setting, or an app such as Video Compressor / Panda / InShot. 1080p at about 5 Mbit/s is about 37 MB per minute, which looks good on a phone screen.
2. **Supabase Pro** ($25/month) with the limit raised. Same code, no change. Watch the egress: each client view streams the full file.
3. **Cloudflare Stream** (about $5 per 1,000 minutes stored + $1 per 1,000 minutes watched) or **Mux**. Adaptive streaming (smaller on slow 4G), automatic posters. Needs a new upload path and player. Not built yet.

## 3. Schema (`supabase/migrations/20261213000000_init.sql`)

- `app_admins(email)` holds the allowlist, synced from `ADMIN_EMAILS` on every login. `is_admin()` (security definer) checks `auth.jwt()->>'email'` against it.
- `settings` (one row) holds the logo path, company name, phone, email, website and default WhatsApp number.
- `trials` has one row per report:
  - Basics: client, site, city, date, start and end time, `report_no`, status, slug, `pin`, `expires_at`, `cover_photo_id`, `is_demo`.
  - Site and system, trial area, conditions and crew, water and equipment, key results: one typed column per field from the Word template.
  - `visual_ratings jsonb` (criterion → 1–5).
  - Performance before/after pairs (current A, power kW, each with irradiance).
  - Narrative: `summary`, `observations jsonb[]`, `limitations jsonb[]`, recommendation fields, `next_steps jsonb[{action,owner,date}]`.
  - CTA: WhatsApp number, message, `quotation_path`.
- `report_counters(year, last_no)` with trigger `assign_report_no()` gives `SCS-TR-YYYY-NNN`, atomically, from the trial date's year.
- `photos`: path_full (2000 px), path_md (1280 px), path_sm (640 px), width, height, category (enum check), caption, location_label, captured_at, sort_order.
- `photo_pairs`: before_photo_id, after_photo_id, label, sort_order (cascade on photo delete).
- `videos`: path, poster_path, title, description, duration_s, size_bytes, mime, sort_order.
- `page_views` (trial_id, viewed_at, user_agent) and `video_plays` (trial_id, video_id, played_at, user_agent). **No IP column.**
- `pin_attempts` (trial_id, client_hash, attempted_at). `client_hash` is an HMAC of the IP with a server secret, so it is not reversible, and rows older than 24 h are deleted.
- View `trial_stats` (security_invoker) gives views, last_viewed_at and video_plays per trial.
- **RLS on every table.** Admin tables allow all operations only when `is_admin()`. `page_views`, `video_plays` and `pin_attempts` have no public policy; only the server (service role) writes them.
- Storage: one **private** bucket `trial-media` (images, video, PDF). Objects can be read and written only when `is_admin()`. Clients only ever get short-lived signed URLs.

## 4. Routes

| Route | Who | What |
|---|---|---|
| `/login` | public | Email → magic link + 6-digit code. Only `ADMIN_EMAILS` get mail (same reply for everyone). |
| `/auth/confirm` | public | `token_hash` verify, so the link works even when opened in the Gmail in-app browser. Syncs the allowlist. |
| `/admin` | admin | Trials list: cards with status, views, last opened, Copy link. |
| `/admin/trials/new` | admin | Basics (client, site, date) → creates the draft. |
| `/admin/trials/[id]` | admin | Stepped editor: Basics → Site & area → Conditions → Results → Media → Narrative → Publish. Autosaves. |
| `/admin/trials/[id]/preview` | admin | The exact client page, no tracking. |
| `/admin/settings` | admin | Logo + company contact. |
| `/t/[slug]` | client | Report page (noindex). PIN form if needed. "No longer available" / "expired" pages. |
| `POST /api/t/[slug]/unlock` | client | PIN check, rate-limited, sets a signed httpOnly cookie. |
| `POST /api/t/[slug]/track` | client | Beacon for page view / video play (sent by JS, so WhatsApp link previews and bots don't count). |

Server actions (admin only, every one re-checks the allowlist): create, duplicate, delete, publish, unpublish, set PIN/expiry, reorder.

## 5. Components

- **Report (client page)**: `ReportView` is a server component shared by `/t/[slug]` and preview. Small client islands:
  - `LangToggle` (EN/ID, cookie, ID default)
  - `BeforeAfterCarousel` (scroll-snap + `CompareSlider` with pointer and keyboard + full-screen dialog)
  - `VideoList` (poster, `preload="none"`, no autoplay, play beacon)
  - `Gallery` + `Lightbox` (swipe)
  - `TrackBeacon`
  - `PrintButton` (loads lazy images, then prints)
  - `SignedUrlRefresher` (re-renders when the URLs are older than 50 min)
  - Stat tiles and sections render only when they have data. All numbers come from `lib/calc.ts`; each value is computed only when its inputs exist.
- **Admin**:
  - `TrialEditor` (step shell, sticky Back/Next bar, save status)
  - `useAutosave` (debounced per-field update + localStorage outbox, flushed when back online)
  - `UploadProvider` (queue at the editor layout level, so uploads keep going across steps): per-file progress, retry, TUS
  - `processPhoto` (EXIF time → canvas resize to 2000/1280/640; re-encoding drops all EXIF, which removes GPS)
  - `processVideo` (duration + poster frame at 1 s)
  - `PhotoGrid` (category chips, caption, dnd-kit reorder)
  - `PairBuilder` (before → after → label)
  - `PublishPanel` (copy, WhatsApp, QR PNG download, PIN, expiry, unpublish)

## 6. Storage approach

- Path layout: `trials/<trial_id>/photos/<uuid>-{sm,md,full}.(webp|jpg)`, `trials/<trial_id>/videos/<uuid>.<ext>`, `.../posters/<uuid>.jpg`, `.../docs/quotation-<uuid>.pdf`, `settings/logo-<uuid>.<ext>`.
- Photos are processed in the browser. Only the cleaned copies are uploaded: WebP at 0.8 where the browser can encode it, else JPEG at 0.8. The original (with GPS) never leaves the phone.
- The client page uses `srcset` (640/1280/2000 w) with `loading="lazy"`, plus explicit width and height so nothing shifts while loading. No Vercel image optimisation, so there is no extra cost.
- Signed URLs last 1 h and are batch-created per page render. The page refreshes them if it stays open longer.

## 7. Build order (one commit each)

(a) schema + auth + trials CRUD + autosave → (b) media upload + pairing → (c) client page → (d) publish/share/PIN/expiry → (e) print stylesheet → (f) view tracking → demo seed + README + end-to-end test at 360×800 + Lighthouse.

## 8. Local test setup used during the build

The Supabase CLI stack runs in Docker, with images from Docker Hub: `SUPABASE_INTERNAL_IMAGE_REGISTRY=docker.io supabase start`. Magic links are tested with `auth.admin.generateLink`, because there is no mail server locally.
