import QRCode from "qrcode";
import { calculate, fmtNum, fmtPct, type PerfChange } from "@/lib/calc";
import { CATEGORY_LABELS, INSTALLATION_TYPES, defaultCtaMessage, type Lang } from "@/lib/fields";
import { fmtDate, fmtDuration, fmtMonth } from "@/lib/format";
import { makeT, type DictKey } from "@/lib/i18n";
import type { ReportData } from "@/lib/report";
import { PHOTO_CATEGORIES, type CustomParam, type Photo } from "@/lib/types";
import Img, { srcSet } from "./Img";
import Gallery, { type GalleryGroup } from "./Gallery";
import LangToggle from "./LangToggle";
import PairsCarousel, { type ImgData, type PairData } from "./PairsCarousel";
import PrintButton from "./PrintButton";
import VideoList, { type VideoData } from "./VideoList";

type Props = {
  data: ReportData;
  lang: Lang;
  /** Public URL of this report (for print QR codes). Null in an unpublished preview. */
  reportUrl: string | null;
  /** Slug for tracking beacons; null = do not track (admin preview). */
  trackSlug: string | null;
};

type Row = [string, React.ReactNode];

const present = (v: unknown): boolean => {
  if (v === null || v === undefined) return false;
  if (typeof v === "string") return v.trim().length > 0;
  if (typeof v === "number") return Number.isFinite(v);
  if (Array.isArray(v)) return v.length > 0;
  return true;
};
const keep = (rows: Row[]) => rows.filter(([, v]) => present(v));

function waLink(number: string, message: string) {
  let digits = number.replace(/\D/g, "");
  if (digits.startsWith("0")) digits = `62${digits.slice(1)}`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

function imgData(p: Photo, urls: Record<string, string>): ImgData {
  return { src: urls[p.path_md] ?? urls[p.path_sm], srcSet: srcSet(p, urls), w: p.width, h: p.height, alt: p.caption ?? "" };
}

const paramLabel = (p: CustomParam, lang: Lang) => (lang === "en" ? p.label_en || p.label : p.label);
const paramValue = (p: CustomParam) => (p.unit ? `${p.value.trim()} ${p.unit}` : p.value.trim());

/* ------------------------------------------------------------------ */
/* Building blocks                                                     */
/* ------------------------------------------------------------------ */

function Section({ id, no, title, children, tint }: { id: string; no: number; title: string; children: React.ReactNode; tint?: boolean }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className={`report-section scroll-mt-4 px-5 py-9 ${tint ? "bg-paper" : ""}`}>
      <header className="mb-5">
        <p className="section-no text-[13px] font-extrabold tracking-[0.18em] text-gold-dark" aria-hidden>
          {String(no).padStart(2, "0")}
        </p>
        <h2 id={`${id}-h`} className="mt-1 text-[24px] font-extrabold leading-tight tracking-tight text-navy">
          {title}
        </h2>
        <div className="mt-3 h-[3px] w-12 rounded-full bg-gold" aria-hidden />
      </header>
      {children}
    </section>
  );
}

function SubHead({ children }: { children: React.ReactNode }) {
  return <h3 className="mb-2 mt-7 text-[13px] font-extrabold uppercase tracking-[0.12em] text-muted first:mt-0">{children}</h3>;
}

/** Two-column label/value table, like a formal report. */
function InfoTable({ rows }: { rows: Row[] }) {
  if (rows.length === 0) return null;
  return (
    <dl className="info-table overflow-hidden rounded-xl border border-line bg-white">
      {rows.map(([k, v], i) => (
        <div key={k} className={`grid grid-cols-[42%_1fr] gap-3 px-4 py-3 text-[15px] ${i % 2 ? "bg-paper/60" : ""} ${i ? "border-t border-line" : ""}`}>
          <dt className="text-muted">{k}</dt>
          <dd className="min-w-0 whitespace-pre-line font-semibold text-ink">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

type Kpi = { value: string; unit?: string; label: string; hint?: string };

function KpiCard({ value, unit, label, hint }: Kpi) {
  return (
    <div className="kpi relative overflow-hidden rounded-xl border border-line bg-white p-4 shadow-[0_1px_2px_rgb(19_32_47/0.06)]">
      <span className="absolute inset-x-0 top-0 h-1 bg-gold" aria-hidden />
      <p className="kpi-value break-words text-[28px] font-extrabold leading-none tracking-tight text-navy">
        {value}
        {unit && <span className="ml-1 text-[15px] font-bold text-muted">{unit}</span>}
      </p>
      <p className="mt-2.5 text-[14px] font-bold leading-snug text-ink">{label}</p>
      {hint && <p className="mt-0.5 text-[13px] leading-snug text-muted">{hint}</p>}
    </div>
  );
}

function Check({ children, detail }: { children: React.ReactNode; detail?: string }) {
  return (
    <li className="flex gap-3 rounded-xl border border-line bg-white p-4">
      <span aria-hidden className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-navy text-[13px] font-bold text-white">
        ✓
      </span>
      <span>
        <span className="block text-[16px] font-bold text-ink">{children}</span>
        {detail && <span className="mt-0.5 block text-[14px] leading-snug text-muted">{detail}</span>}
      </span>
    </li>
  );
}

/** The SCS logo. An uploaded logo in Settings replaces it. */
function Logo({ url, alt, className }: { url: string | null; alt: string; className: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url ?? "/brand/scs-logo.webp"} alt={alt} width={218} height={240} className={`${className} w-auto object-contain`} />
  );
}

/* ------------------------------------------------------------------ */

export default async function ReportView({ data, lang, reportUrl, trackSlug }: Props) {
  const { trial: t, photos, pairs, videos, settings, urls, quotationUrl } = data;
  const T = makeT(lang);
  const c = calculate(t);
  const n = (v: number, frac = 1) => fmtNum(v, lang, frac);
  const withUnit = (v: number | null, unit: string, frac = 1) => (present(v) ? `${n(v as number, frac)} ${unit}` : null);
  const perHour = lang === "id" ? "m²/jam" : "m²/h";
  const L = (id: string, en: string) => (lang === "id" ? id : en);

  const cover = photos.find((p) => p.id === t.cover_photo_id) ?? photos.find((p) => p.category === "during") ?? photos.find((p) => p.category === "after") ?? null;
  const logoUrl = settings?.logo_path ? urls[settings.logo_path] : null;
  const companyName = settings?.company_name || "SCS Karya Nusantara";
  const location = [t.site_name, t.city].filter(Boolean).join(", ");

  // ---- KPIs (only what exists)
  const kpis: Kpi[] = [];
  if (present(t.area_m2)) kpis.push({ value: n(t.area_m2!, 0), unit: "m²", label: T("areaCleaned"), hint: T("areaHint") });
  if (c.m2PerHourSpraying !== null) kpis.push({ value: n(c.m2PerHourSpraying, 0), unit: perHour, label: T("rate"), hint: T("rateHint") });
  if (present(t.modules_cleaned)) kpis.push({ value: n(t.modules_cleaned!, 0), label: T("modulesCleaned"), hint: T("modulesHint") });
  if (c.litersPerM2 !== null) kpis.push({ value: n(c.litersPerM2, 2), unit: "L", label: T("water"), hint: t.uses_ro ? T("waterHintRo") : T("waterHint") });
  if (present(t.safety_incidents))
    kpis.push({ value: n(t.safety_incidents!, 0), unit: t.safety_incidents === 1 ? T("incident") : T("incidents"), label: T("safety"), hint: T("safetyHint") });
  const headlinePerf = c.power ?? c.current;
  if (headlinePerf) kpis.push({ value: fmtPct(headlinePerf.pct, lang), label: c.power ? T("powerChange") : T("currentChange"), hint: c.power ? T("perfHint") : T("currentHint") });
  const customParams = (t.custom_params ?? []).filter((p) => present(p.label) && present(p.value));
  for (const p of customParams.filter((p) => p.big)) kpis.push({ value: p.value.trim(), unit: p.unit, label: paramLabel(p, lang) });

  // ---- Job information
  const time = [t.time_start?.slice(0, 5), t.time_end?.slice(0, 5)].filter(Boolean).join(" – ");
  const jobRows = keep([
    [T("client"), t.client_company],
    [T("location"), location],
    [T("workDate"), fmtDate(t.trial_date, lang)],
    [T("timeOnSite"), time || null],
    [T("scope"), t.scope_of_work?.trim() || T("scopeDefault")],
    [L("Area uji coba", "Trial area"), t.area_name],
    [L("Area kontrol (tidak dibersihkan)", "Control area (not cleaned)"), t.control_area],
    [L("Tim SCS", "SCS team"), t.scs_crew],
    [L("Perwakilan klien", "Client representatives"), t.client_attendees],
    [T("equipment"), [t.drone_model, t.uses_ro ? t.ro_unit : null].filter(present).join("\n") || null],
  ]);
  const instType = INSTALLATION_TYPES.find((o) => o.value === t.installation_type)?.label[lang];
  const systemRows = keep([
    [L("Kapasitas terpasang", "Installed capacity"), withUnit(t.capacity_kwp, "kWp")],
    [L("Jenis instalasi", "Installation type"), instType ?? null],
    [L("Jenis atap", "Roof type"), t.roof_type],
    [L("Tinggi atap", "Roof height"), withUnit(t.roof_height_m, "m")],
    [L("Merek / model modul", "Module brand / model"), t.module_brand_model],
    [L("Kemiringan modul", "Module tilt"), present(t.tilt_deg) ? `${n(t.tilt_deg!)}°` : null],
    [L("Total modul", "Total modules"), present(t.total_modules) ? n(t.total_modules!, 0) : null],
  ]);
  const condRows = keep([
    [L("Cuaca", "Weather"), t.weather],
    [L("Kecepatan angin", "Wind speed"), withUnit(t.wind_ms, "m/s")],
    [L("Suhu lingkungan", "Ambient temperature"), withUnit(t.ambient_c, "°C")],
    [L("Suhu modul", "Module temperature"), withUnit(t.module_c, "°C")],
    [L("Iradiasi", "Irradiance"), withUnit(t.irradiance_wm2, "W/m²", 0)],
    [L("TDS air sumber", "Source water TDS"), t.uses_ro ? withUnit(t.source_tds_ppm, "ppm", 0) : null],
    [L("TDS bilasan akhir", "Final-rinse TDS"), t.uses_ro ? withUnit(t.final_tds_ppm, "ppm", 0) : null],
  ]);

  // ---- Results table
  const resultRows = keep([
    [T("areaCleaned"), withUnit(t.area_m2, "m²", 0)],
    [T("modulesCleaned"), present(t.modules_cleaned) ? n(t.modules_cleaned!, 0) : null],
    [T("sprayingTime"), withUnit(t.spraying_min, T("minutes"), 0)],
    [T("onsiteTime"), withUnit(t.onsite_min, T("minutes"), 0)],
    [L("Kecepatan pembersihan (penyemprotan)", "Cleaning speed (spraying)"), c.m2PerHourSpraying !== null ? `${n(c.m2PerHourSpraying, 0)} ${perHour}` : null],
    [T("rateOnsite"), c.m2PerHourOnsite !== null ? `${n(c.m2PerHourOnsite, 0)} ${perHour}` : null],
    [L("Total air digunakan", "Total water used"), withUnit(t.water_used_l, "L", 0)],
    [T("water"), c.litersPerM2 !== null ? `${n(c.litersPerM2, 2)} L/m²` : null],
    ...customParams.map((p): Row => [paramLabel(p, lang), paramValue(p)]),
  ]);

  // ---- Media
  const byId = new Map(photos.map((p) => [p.id, p]));
  const pairData: PairData[] = pairs
    .filter((p) => byId.has(p.before_photo_id) && byId.has(p.after_photo_id))
    .map((p) => ({ id: p.id, label: p.label, before: imgData(byId.get(p.before_photo_id)!, urls), after: imgData(byId.get(p.after_photo_id)!, urls) }));
  const videoData: VideoData[] = videos
    .filter((v) => urls[v.path])
    .map((v, i) => ({
      id: v.id,
      src: urls[v.path],
      mime: v.mime,
      poster: v.poster_path ? urls[v.poster_path] ?? null : null,
      title: v.title || `${T("video")} ${i + 1}`,
      description: v.description,
      duration: fmtDuration(v.duration_s),
      w: v.width,
      h: v.height,
    }));
  const groups: GalleryGroup[] = PHOTO_CATEGORIES.map((cat) => ({
    key: cat,
    title: CATEGORY_LABELS[cat][lang],
    items: photos
      .filter((p) => p.category === cat)
      .map((p) => ({ ...imgData(p, urls), thumb: urls[p.path_sm], id: p.id, caption: p.caption, location: p.location_label })),
  })).filter((g) => g.items.length > 0);

  // ---- Safety, notes, recommendation
  const hasSafety = present(t.safety_incidents) || present(t.safety_near_misses) || present(t.damage_observed);
  const safeOk = present(t.safety_incidents) && t.safety_incidents === 0;
  const safetyRows = keep([
    [L("Insiden keselamatan", "Safety incidents"), present(t.safety_incidents) ? n(t.safety_incidents!, 0) : null],
    [T("nearMisses"), present(t.safety_near_misses) ? n(t.safety_near_misses!, 0) : null],
    [T("damage"), t.damage_observed],
  ]);
  const observations = (t.observations ?? []).filter((x) => present(x));
  const limitations = (t.limitations ?? []).filter((x) => present(x));
  const nextSteps = (t.next_steps ?? []).filter((s) => present(s.action));
  const recRows = keep([
    [L("Frekuensi pembersihan", "Cleaning frequency"), t.rec_frequency],
    [L("Program yang diusulkan", "Proposed program"), t.rec_program],
    [L("Kunjungan pertama", "First visit"), present(t.rec_first_visit_month) ? fmtMonth(t.rec_first_visit_month, lang) : null],
  ]);

  const wa = present(t.cta_whatsapp) ? waLink(t.cta_whatsapp!, t.cta_message?.trim() || defaultCtaMessage(t.site_name)) : null;
  const hasBar = !!wa || !!quotationUrl;
  const qrSvg = reportUrl && videoData.length ? await QRCode.toString(reportUrl, { type: "svg", margin: 0, errorCorrectionLevel: "M" }) : null;

  // ---- Which sections exist (numbered in order)
  const methodKeys = (t.uses_ro ? ["method4", "method1", "method2", "method3"] : ["method4", "method2", "method3"]) as ("method1" | "method2" | "method3" | "method4")[];
  const sections = [
    { id: "summary", title: T("secSummary"), show: present(t.summary) || kpis.length > 0 },
    { id: "job", title: T("secJob"), show: true },
    { id: "method", title: T("secMethod"), show: true },
    { id: "results", title: T("secResults"), show: resultRows.length > 0 || !!c.current || !!c.power },
    { id: "docs", title: T("secDocs"), show: pairData.length > 0 || videoData.length > 0 || groups.length > 0 },
    { id: "safety", title: T("secSafety"), show: hasSafety },
    { id: "notes", title: T("secNotes"), show: observations.length > 0 || limitations.length > 0 },
    { id: "recommendation", title: T("secRec"), show: recRows.length > 0 || nextSteps.length > 0 },
    { id: "signoff", title: T("secSign"), show: true },
  ].filter((s) => s.show);
  const no = (id: string) => sections.findIndex((s) => s.id === id) + 1;
  const has = (id: string) => no(id) > 0;
  const normalized = [
    c.current && c.current.normalizedPct !== null ? `${L("arus", "current")} ${fmtPct(c.current.normalizedPct, lang)}` : null,
    c.power && c.power.normalizedPct !== null ? `${L("daya", "power")} ${fmtPct(c.power.normalizedPct, lang)}` : null,
  ].filter(Boolean);

  return (
    <main className={`report mx-auto max-w-2xl bg-white ${hasBar ? "pb-24" : "pb-0"}`} lang={lang}>
      {/* ============ Cover ============ */}
      <header className="cover">
        <div className="flex items-center gap-3 px-5 py-3">
          <Logo url={logoUrl} alt={companyName} className="h-14" />
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate text-[15px] font-extrabold text-navy">{companyName}</p>
            <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-muted">Solar Panel Cleaning</p>
          </div>
          <LangToggle lang={lang} />
        </div>
        <div className="cover-band bg-navy px-5 pb-7 pt-8 text-white">
          <p className="text-[12px] font-extrabold uppercase tracking-[0.22em] text-gold">{T("coverEyebrow")}</p>
          <h1 className="mt-2 text-[29px] font-extrabold leading-[1.12] tracking-tight">{T("coverTitle")}</h1>
          <p className="mt-5 text-[12px] font-bold uppercase tracking-[0.14em] text-white/70">{T("preparedFor")}</p>
          <p className="text-[21px] font-bold leading-snug">{t.client_company}</p>
          <p className="text-[16px] text-white/85">{location}</p>
          <dl className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-xl bg-white/15 text-[14px]">
            {(
              [
                [T("reportNo"), t.report_no],
                [T("workDate"), fmtDate(t.trial_date, lang)],
                [T("preparedBy"), companyName],
                [L("Jenis dokumen", "Document type"), L("Laporan uji coba", "Trial report")],
              ] as [string, string | null][]
            ).map(([k, v]) => (
              <div key={k} className="bg-navy px-3 py-2.5">
                <dt className="text-[12px] text-white/70">{k}</dt>
                <dd className="font-bold">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
        {cover && (
          <figure className="cover-photo">
            <Img photo={cover} urls={urls} sizes="(max-width: 672px) 100vw, 672px" priority alt={cover.caption ?? ""} className="aspect-[16/9] w-full object-cover" />
          </figure>
        )}
        <nav aria-label={T("contents")} className="screen-only border-b border-line bg-white px-5 py-3">
          <p className="mb-2 text-[12px] font-extrabold uppercase tracking-[0.12em] text-muted">{T("contents")}</p>
          <ol className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5">
            {sections.map((s, i) => (
              <li key={s.id} className="shrink-0">
                <a href={`#${s.id}`} className="flex min-h-10 items-center gap-1.5 rounded-full border border-line px-3 text-[14px] font-semibold text-navy">
                  <span className="text-gold-dark">{String(i + 1).padStart(2, "0")}</span>
                  {s.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>
      </header>

      {/* ============ Executive summary ============ */}
      {has("summary") && (
        <Section id="summary" no={no("summary")} title={T("secSummary")}>
          {present(t.summary) && <p className="mb-6 whitespace-pre-line text-[17px] leading-relaxed text-ink">{t.summary}</p>}
          {kpis.length > 0 && (
            <div className="kpis grid grid-cols-2 gap-3">
              {kpis.map((k) => (
                <KpiCard key={k.label} {...k} />
              ))}
            </div>
          )}
        </Section>
      )}

      {/* ============ Job information ============ */}
      <Section id="job" no={no("job")} title={T("secJob")} tint>
        <SubHead>{T("jobDetails")}</SubHead>
        <InfoTable rows={jobRows} />
        {systemRows.length > 0 && (
          <>
            <SubHead>{T("systemData")}</SubHead>
            <InfoTable rows={systemRows} />
          </>
        )}
        {condRows.length > 0 && (
          <>
            <SubHead>{T("conditions")}</SubHead>
            <InfoTable rows={condRows} />
          </>
        )}
      </Section>

      {/* ============ Method ============ */}
      <Section id="method" no={no("method")} title={T("secMethod")}>
        <ul className="grid gap-2.5">
          {methodKeys.map((k) => (
            <Check key={k} detail={T(`${k}d` as DictKey)}>
              {T(k)}
            </Check>
          ))}
        </ul>
      </Section>

      {/* ============ Results ============ */}
      {has("results") && (
        <Section id="results" no={no("results")} title={T("secResults")} tint>
          {resultRows.length > 0 && (
            <table className="w-full overflow-hidden rounded-xl border border-line bg-white text-[15px]">
              <thead>
                <tr className="bg-navy text-left text-white">
                  <th scope="col" className="px-4 py-2.5 font-bold">
                    {T("parameter")}
                  </th>
                  <th scope="col" className="px-4 py-2.5 text-right font-bold">
                    {T("result")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {resultRows.map(([k, v], i) => (
                  <tr key={k} className={i % 2 ? "bg-paper/60" : ""}>
                    <th scope="row" className="border-t border-line px-4 py-3 text-left font-normal text-muted">
                      {k}
                    </th>
                    <td className="whitespace-nowrap border-t border-line px-4 py-3 text-right font-bold text-ink">{v}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {(c.current || c.power) && (
            <div className={`break-inside-avoid ${resultRows.length ? "mt-7" : ""}`}>
              <SubHead>{T("perfTitle")}</SubHead>
              <table className="w-full table-fixed overflow-hidden rounded-xl border border-line bg-white text-[13px]">
                <colgroup>
                  <col className="w-[31%]" />
                  <col className="w-[22%]" />
                  <col className="w-[22%]" />
                  <col className="w-[25%]" />
                </colgroup>
                <thead>
                  <tr className="bg-navy text-white">
                    <th scope="col" className="px-2 py-2.5 text-left font-bold">
                      {T("parameter")}
                    </th>
                    <th scope="col" className="px-2 py-2.5 text-right font-bold">
                      {T("before")}
                    </th>
                    <th scope="col" className="px-2 py-2.5 text-right font-bold">
                      {T("after")}
                    </th>
                    <th scope="col" className="px-2 py-2.5 text-right font-bold">
                      {T("change")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {c.current && <PerfRow label={L("Arus string", "String current")} p={c.current} lang={lang} />}
                  {c.power && <PerfRow label={L("Daya string", "String power")} p={c.power} lang={lang} />}
                </tbody>
              </table>
              {normalized.length > 0 && (
                <p className="mt-2 text-[13px] text-muted">
                  {T("normalized")}: {normalized.join(" · ")}
                </p>
              )}
            </div>
          )}
        </Section>
      )}

      {/* ============ Documentation ============ */}
      {has("docs") && (
        <Section id="docs" no={no("docs")} title={T("secDocs")}>
          {pairData.length > 0 && (
            <>
              <SubHead>{T("beforeAfter")}</SubHead>
              <div className="screen-only">
                <PairsCarousel pairs={pairData} labels={{ before: T("before"), after: T("after"), hint: T("dragHint"), fullscreen: T("fullscreen"), close: T("close"), prev: T("prev"), next: T("next") }} />
              </div>
              <div className="print-only space-y-4">
                {pairData.map((p) => (
                  <figure key={p.id} className="break-inside-avoid">
                    <div className="grid grid-cols-2 gap-2">
                      {[p.before, p.after].map((im, i) => (
                        <div key={i}>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={im.src} alt={im.alt} width={im.w} height={im.h} className="aspect-[4/3] w-full object-cover" />
                          <p className="text-center text-sm font-bold">{i === 0 ? T("before") : T("after")}</p>
                        </div>
                      ))}
                    </div>
                    {p.label && <figcaption className="mt-1 text-center font-semibold">{p.label}</figcaption>}
                  </figure>
                ))}
              </div>
            </>
          )}
          {videoData.length > 0 && (
            <>
              <SubHead>{T("videos")}</SubHead>
              <div className="screen-only">
                <VideoList videos={videoData} trackSlug={trackSlug} playLabel={T("play")} />
              </div>
              <div className="print-only space-y-3">
                {videoData.map((v) => (
                  <div key={v.id} className="flex break-inside-avoid items-center gap-3 border border-line p-2">
                    {v.poster && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={v.poster} alt="" className="h-24 w-40 object-cover" />
                    )}
                    <div className="flex-1">
                      <p className="font-bold">{v.title}</p>
                      {v.duration && <p className="text-sm">{v.duration}</p>}
                      {reportUrl && (
                        <p className="text-sm break-all">
                          {T("watchOnline")}: {reportUrl}#video-{v.id}
                        </p>
                      )}
                    </div>
                    {qrSvg && (
                      <div className="w-20 text-center text-[10px]">
                        <div className="h-20 w-20" dangerouslySetInnerHTML={{ __html: qrSvg }} />
                        {T("scanToWatch")}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}
          {groups.length > 0 && (
            <>
              <SubHead>{T("photos")}</SubHead>
              <Gallery groups={groups} labels={{ close: T("close"), prev: T("prev"), next: T("next") }} />
            </>
          )}
        </Section>
      )}

      {/* ============ Safety ============ */}
      {has("safety") && (
        <Section id="safety" no={no("safety")} title={T("secSafety")} tint>
          {present(t.safety_incidents) && (
            <p
              className={`mb-4 flex items-center gap-3 rounded-xl border p-4 text-[16px] font-bold ${
                safeOk ? "border-[#9cd3b0] bg-[#eef8f1] text-[#14532d]" : "border-[#f1b4ad] bg-[#fdf1f0] text-[#8a1c12]"
              }`}
            >
              <span aria-hidden className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white ${safeOk ? "bg-[#15803d]" : "bg-[#b42318]"}`}>
                {safeOk ? "✓" : "!"}
              </span>
              {safeOk ? T("safeOk") : T("safeIssue")}
            </p>
          )}
          <InfoTable rows={safetyRows} />
        </Section>
      )}

      {/* ============ Findings & notes ============ */}
      {has("notes") && (
        <Section id="notes" no={no("notes")} title={T("secNotes")}>
          {observations.length > 0 && (
            <>
              <SubHead>{T("findings")}</SubHead>
              <ul className="space-y-2">
                {observations.map((o, i) => (
                  <li key={i} className="flex gap-3 text-[16px] leading-relaxed">
                    <span aria-hidden className="mt-[9px] h-2 w-2 shrink-0 rounded-full bg-gold" />
                    <span className="whitespace-pre-line">{o}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
          {limitations.length > 0 && (
            <>
              <SubHead>{T("notes")}</SubHead>
              <ul className="space-y-2">
                {limitations.map((o, i) => (
                  <li key={i} className="flex gap-3 text-[15px] leading-relaxed text-muted">
                    <span aria-hidden className="mt-[9px] h-2 w-2 shrink-0 rounded-full bg-line" />
                    <span className="whitespace-pre-line">{o}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Section>
      )}

      {/* ============ Recommendation ============ */}
      {has("recommendation") && (
        <Section id="recommendation" no={no("recommendation")} title={T("secRec")} tint>
          <InfoTable rows={recRows} />
          {nextSteps.length > 0 && (
            <>
              <SubHead>{T("nextSteps")}</SubHead>
              <ol className="space-y-2">
                {nextSteps.map((s, i) => (
                  <li key={i} className="flex gap-3 rounded-xl border border-line bg-white p-4">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-navy text-[13px] font-bold text-white">{i + 1}</span>
                    <div>
                      <p className="font-semibold">{s.action}</p>
                      {(present(s.owner) || present(s.date)) && (
                        <p className="text-sm text-muted">
                          {present(s.owner) && `${T("owner")}: ${s.owner}`}
                          {present(s.owner) && present(s.date) && " · "}
                          {present(s.date) && fmtDate(s.date, lang)}
                        </p>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
            </>
          )}
        </Section>
      )}

      {/* ============ Sign-off ============ */}
      <Section id="signoff" no={no("signoff")} title={T("secSign")}>
        <p className="mb-5 text-[15px] text-muted">{T("signNote")}</p>
        <div className="signoff grid grid-cols-2 gap-3">
          {(
            [
              [T("preparedBy"), settings?.signer_name || companyName, settings?.signer_name ? [settings.signer_title, companyName].filter(Boolean).join(", ") : null],
              [T("acknowledgedBy"), t.client_pic_name, [t.client_pic_title, t.client_company].filter(Boolean).join(", ")],
            ] as [string, string | null, string | null][]
          ).map(([role, name, sub]) => (
            <div key={role} className="flex flex-col rounded-xl border border-line p-4">
              <p className="text-[12px] font-extrabold uppercase tracking-[0.12em] text-muted">{role}</p>
              <div className="sign-space mt-10 border-b border-dashed border-[#8a99a8]" aria-hidden />
              <p className="mt-2 min-h-6 font-bold text-ink">{name || " "}</p>
              {sub && <p className="text-[13px] text-muted">{sub}</p>}
              <p className="print-only mt-1 text-[10px] text-muted">{T("signature")}</p>
            </div>
          ))}
        </div>
      </Section>

      {/* ============ Footer ============ */}
      <footer className="report-footer bg-navy px-5 py-8 text-[14px] text-white">
        <div className="flex items-start gap-4">
          <Logo url={logoUrl} alt="" className="h-16 shrink-0 rounded-lg bg-white p-1" />
          <div className="space-y-0.5">
            <p className="font-bold">{companyName}</p>
            {settings?.contact_phone && <p className="text-white/85">{settings.contact_phone}</p>}
            {settings?.contact_email && <p className="text-white/85">{settings.contact_email}</p>}
            {settings?.website && <p className="text-white/85">{settings.website}</p>}
          </div>
        </div>
        <p className="mt-5 border-t border-white/15 pt-4 text-[13px] text-white/75">
          {T("reportNo")} {t.report_no} · {T("confidential")} {t.client_company}
        </p>
        <div className="screen-only mt-5">
          <PrintButton label={T("savePdf")} />
        </div>
      </footer>

      {/* Sticky action bar */}
      {hasBar && (
        <div className="sticky-bar fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 backdrop-blur pb-[max(10px,env(safe-area-inset-bottom))]">
          <div className="mx-auto flex max-w-2xl gap-2 px-3 pt-2.5">
            {wa && (
              <a href={wa} target="_blank" rel="noopener" className="btn flex-1 bg-[#127b42] text-white">
                <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5 fill-current">
                  <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z" />
                </svg>
                {T("chatWa")}
              </a>
            )}
            {quotationUrl && (
              <a href={quotationUrl} className="btn btn-outline flex-1" rel="noopener">
                {T("downloadQuote")}
              </a>
            )}
          </div>
        </div>
      )}
    </main>
  );
}

function PerfRow({ label, p, lang }: { label: string; p: PerfChange; lang: Lang }) {
  const v = (x: number) => `${fmtNum(x, lang, 2)} ${p.unit}`;
  const good = p.pct >= 0;
  return (
    <tr>
      <th scope="row" className="border-t border-line px-2 py-3 text-left font-normal text-muted">
        {label}
      </th>
      <td className="border-t border-line px-2 py-3 text-right">{v(p.before)}</td>
      <td className="border-t border-line px-2 py-3 text-right">{v(p.after)}</td>
      <td className={`border-t border-line px-2 py-3 text-right font-extrabold ${good ? "text-[#15803d]" : "text-[#b42318]"}`}>{fmtPct(p.pct, lang)}</td>
    </tr>
  );
}
