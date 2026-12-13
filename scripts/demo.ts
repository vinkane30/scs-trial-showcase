/**
 * Demo data so you can see the layout.
 *
 *   npm run demo:seed     -> creates one published DEMO trial (10 photos, 3 videos) and prints its link
 *   npm run demo:delete   -> deletes every DEMO trial and its files
 *
 * Needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local.
 * All images are generated placeholders with a big "DEMO" label. No real data.
 */
import { config } from "dotenv";
import { randomBytes, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { createClient } from "@supabase/supabase-js";

config({ path: ".env.local" });
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;
if (!url || !key) {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local first.");
  process.exit(1);
}
const db = createClient(url, key, { auth: { persistSession: false } });
const BUCKET = "trial-media";
const site = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/+$/, "");

type Cat = "before" | "after" | "during" | "site" | "hse" | "other";
const PHOTOS: { cat: Cat; caption: string; color: string }[] = [
  { cat: "before", caption: "DEMO – Row A before", color: "#7d6a45" },
  { cat: "before", caption: "DEMO – Row C before", color: "#86704a" },
  { cat: "before", caption: "DEMO – Edge detail before", color: "#6f5e3d" },
  { cat: "after", caption: "DEMO – Row A after", color: "#24507e" },
  { cat: "after", caption: "DEMO – Row C after", color: "#2a5a8a" },
  { cat: "after", caption: "DEMO – Edge detail after", color: "#1f4a74" },
  { cat: "during", caption: "DEMO – Drone spraying", color: "#1E8C8C" },
  { cat: "during", caption: "DEMO – RO unit set-up", color: "#1a7a7a" },
  { cat: "site", caption: "DEMO – Site overview", color: "#4a5a6b" },
  { cat: "hse", caption: "DEMO – Safety briefing", color: "#9b2c2c" },
];

async function makePhoto(label: string, color: string, i: number) {
  const W = 2000;
  const H = 1500;
  // Noise makes file sizes realistic (a flat colour would compress to nothing).
  const base = sharp({ create: { width: W, height: H, channels: 3, background: color, noise: { type: "gaussian", mean: 0, sigma: 22 } } });
  const svg = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
      <rect width="100%" height="100%" fill="${color}" opacity="0.55"/>
      <text x="50%" y="46%" text-anchor="middle" font-family="sans-serif" font-weight="bold" font-size="420" fill="#ffffff" opacity="0.92">DEMO</text>
      <text x="50%" y="62%" text-anchor="middle" font-family="sans-serif" font-weight="bold" font-size="90" fill="#ffffff">${label}</text>
      <text x="50%" y="72%" text-anchor="middle" font-family="sans-serif" font-size="60" fill="#ffffff">Placeholder image ${i + 1} – not real data</text>
    </svg>`,
  );
  const full = await base.composite([{ input: svg }]).webp({ quality: 80 }).toBuffer();
  const md = await sharp(full).resize(1280).webp({ quality: 80 }).toBuffer();
  const sm = await sharp(full).resize(640).webp({ quality: 80 }).toBuffer();
  return { full, md, sm, width: W, height: H };
}

async function put(path: string, body: Buffer, contentType: string) {
  const { error } = await db.storage.from(BUCKET).upload(path, body, { contentType, upsert: true, cacheControl: "31536000" });
  if (error) throw new Error(`upload ${path}: ${error.message}`);
}

async function seed() {
  const slug = Array.from(randomBytes(12), (b) => "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789"[b % 57]).join("");
  const { data: trial, error } = await db
    .from("trials")
    .insert({
      is_demo: true,
      client_company: "DEMO – PT Contoh Klien",
      site_name: "DEMO Gudang Contoh",
      city: "Kota Contoh",
      trial_date: new Date().toISOString().slice(0, 10),
      time_start: "08:00",
      time_end: "11:30",
      status: "published",
      slug,
      published_at: new Date().toISOString(),
      capacity_kwp: 999,
      installation_type: "rooftop",
      roof_type: "DEMO metal deck",
      roof_height_m: 12,
      module_brand_model: "DEMO Module 550W",
      tilt_deg: 10,
      total_modules: 1800,
      area_name: "DEMO rows A–C",
      modules_cleaned: 240,
      area_m2: 620,
      control_area: "DEMO row D (not cleaned)",
      weather: "DEMO – sunny",
      wind_ms: 2.5,
      ambient_c: 31,
      module_c: 48,
      irradiance_wm2: 800,
      scs_crew: "DEMO pilot, DEMO assistant",
      client_attendees: "DEMO site manager",
      drone_model: "DEMO drone",
      ro_unit: "DEMO RO 500 L/h",
      source_tds_ppm: 250,
      final_tds_ppm: 5,
      water_used_l: 300,
      spraying_min: 40,
      onsite_min: 120,
      visual_ratings: { dust: 5, bird_droppings: 4, water_spots: 5, uniformity: 4, edges: 4 },
      perf_power_before_kw: 10,
      perf_power_before_irr: 800,
      perf_power_after_kw: 11,
      perf_power_after_irr: 810,
      safety_incidents: 0,
      safety_near_misses: 0,
      damage_observed: "None observed",
      summary: "DEMO SUMMARY. This is a demo report with placeholder numbers to show the layout. None of these values are real.",
      observations: ["DEMO observation one.", "DEMO observation two."],
      limitations: ["DEMO limitation."],
      rec_frequency: "DEMO – every 6 weeks",
      rec_program: "DEMO program text",
      rec_first_visit_month: new Date().toISOString().slice(0, 7),
      next_steps: [{ action: "DEMO – send quotation", owner: "SCS", date: new Date().toISOString().slice(0, 10) }],
      cta_whatsapp: "6280000000000",
      cta_message: "Halo SCS, ini pesan DEMO.",
    })
    .select("id")
    .single();
  if (error || !trial) throw error;
  const id = trial.id as string;
  console.log("Creating demo photos…");

  const photoIds: string[] = [];
  for (const [i, p] of PHOTOS.entries()) {
    const pid = randomUUID();
    const img = await makePhoto(p.caption.replace("DEMO – ", ""), p.color, i);
    const base = `trials/${id}/photos/${pid}`;
    await Promise.all([put(`${base}-full.webp`, img.full, "image/webp"), put(`${base}-md.webp`, img.md, "image/webp"), put(`${base}-sm.webp`, img.sm, "image/webp")]);
    const { error: e } = await db.from("photos").insert({
      id: pid,
      trial_id: id,
      path_full: `${base}-full.webp`,
      path_md: `${base}-md.webp`,
      path_sm: `${base}-sm.webp`,
      width: img.width,
      height: img.height,
      category: p.cat,
      caption: p.caption,
      sort_order: i,
    });
    if (e) throw e;
    photoIds.push(pid);
  }
  await db.from("photo_pairs").insert([
    { trial_id: id, before_photo_id: photoIds[0], after_photo_id: photoIds[3], label: "DEMO – Row A", sort_order: 0 },
    { trial_id: id, before_photo_id: photoIds[1], after_photo_id: photoIds[4], label: "DEMO – Row C", sort_order: 1 },
    { trial_id: id, before_photo_id: photoIds[2], after_photo_id: photoIds[5], label: "DEMO – Edges", sort_order: 2 },
  ]);

  console.log("Uploading demo videos…");
  for (let i = 1; i <= 3; i++) {
    const vid = randomUUID();
    const file = readFileSync(join(process.cwd(), "scripts/demo-assets", `demo-video-${i}.mp4`));
    const poster = await sharp({ create: { width: 640, height: 360, channels: 3, background: "#1F3A5F" } })
      .composite([{ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360"><text x="50%" y="55%" text-anchor="middle" font-family="sans-serif" font-weight="bold" font-size="64" fill="#fff">DEMO VIDEO ${i}</text></svg>`) }])
      .jpeg({ quality: 75 })
      .toBuffer();
    await put(`trials/${id}/videos/${vid}.mp4`, file, "video/mp4");
    await put(`trials/${id}/posters/${vid}.jpg`, poster, "image/jpeg");
    await db.from("videos").insert({
      id: vid,
      trial_id: id,
      path: `trials/${id}/videos/${vid}.mp4`,
      poster_path: `trials/${id}/posters/${vid}.jpg`,
      title: `DEMO video ${i}`,
      description: "Placeholder clip.",
      duration_s: 8,
      size_bytes: file.length,
      mime: "video/mp4",
      width: 640,
      height: 360,
      sort_order: i,
    });
  }
  console.log(`\nDemo trial ready:\n  Client page: ${site}/t/${slug}\n  Admin:       ${site}/admin/trials/${id}\n\nRemove it with: npm run demo:delete`);
}

async function removeFolder(prefix: string) {
  const bucket = db.storage.from(BUCKET);
  const stack = [prefix];
  while (stack.length) {
    const dir = stack.pop()!;
    const { data } = await bucket.list(dir, { limit: 1000 });
    if (!data) continue;
    const files = data.filter((d) => d.id !== null).map((d) => `${dir}/${d.name}`);
    data.filter((d) => d.id === null).forEach((d) => stack.push(`${dir}/${d.name}`));
    if (files.length) await bucket.remove(files);
  }
}

async function remove() {
  const { data } = await db.from("trials").select("id, client_company").eq("is_demo", true);
  for (const t of data ?? []) {
    await db.from("trials").delete().eq("id", t.id);
    await removeFolder(`trials/${t.id}`);
    console.log(`Deleted ${t.client_company} (${t.id})`);
  }
  if (!data?.length) console.log("No demo trials found.");
}

const cmd = process.argv[2];
(cmd === "delete" ? remove() : seed()).catch((e) => {
  console.error(e);
  process.exit(1);
});
