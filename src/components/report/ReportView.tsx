import QRCode from "qrcode";
import { calculate, fmtNum, fmtPct, type PerfChange } from "@/lib/calc";
import { CATEGORY_LABELS, INSTALLATION_TYPES, RATING_LABELS, defaultCtaMessage, type Lang } from "@/lib/fields";
import { fmtDate, fmtDuration, fmtMonth } from "@/lib/format";
import { makeT } from "@/lib/i18n";
import type { ReportData } from "@/lib/report";
import { PHOTO_CATEGORIES, RATING_KEYS, type CustomParam, type Photo } from "@/lib/types";
import Img, { srcSet } from "./Img";
import Gallery, { type GalleryGroup } from "./Gallery";
import LangToggle from "./LangToggle";
import PairsCarousel, { type ImgData, type PairData } from "./PairsCarousel";
import OpenDetailsOnPrint from "./OpenDetailsOnPrint";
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

const present = (v: unknown): boolean => {
  if (v === null || v === undefined) return false;
  if (typeof v === "string") return v.trim().length > 0;
  if (typeof v === "number") return Number.isFinite(v);
  if (Array.isArray(v)) return v.length > 0;
  return true;
};

function waLink(number: string, message: string) {
  let digits = number.replace(/\D/g, "");
  if (digits.startsWith("0")) digits = `62${digits.slice(1)}`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

function imgData(p: Photo, urls: Record<string, string>): ImgData {
  return { src: urls[p.path_md] ?? urls[p.path_sm], srcSet: srcSet(p, urls), w: p.width, h: p.height, alt: p.caption ?? "" };
}

function Section({ id, title, children, className = "" }: { id: string; title: string; children: React.ReactNode; className?: string }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className={`report-section px-4 py-7 ${className}`}>
      <h2 id={`${id}-h`} className="mb-4 text-[22px] font-extrabold leading-tight text-navy">
        {title}
      </h2>
      {children}
    </section>
  );
}

function Rows({ rows }: { rows: [string, React.ReactNode][] }) {
  if (rows.length === 0) return null;
  return (
    <dl className="divide-y divide-line rounded-xl border border-line">
      {rows.map(([k, v]) => (
        <div key={k} className="flex gap-3 px-3 py-2.5 text-[15px]">
          <dt className="w-[45%] shrink-0 text-muted">{k}</dt>
          <dd className="min-w-0 flex-1 whitespace-pre-line font-semibold">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

type TileData = { value: string; unit?: string; label: string; hint?: string };

function Tile({ value, unit, label, hint }: TileData) {
  return (
    <div className="stat-tile flex min-h-[112px] flex-col justify-between rounded-2xl bg-navy p-4 text-white">
      <p className="text-[28px] font-extrabold leading-none tracking-tight break-words">
        {value}
        {unit && <span className="ml-1 text-base font-bold opacity-85">{unit}</span>}
      </p>
      <div className="mt-2">
        <p className="text-[15px] font-bold leading-snug">{label}</p>
        {hint && <p className="mt-0.5 text-[13px] leading-snug opacity-80">{hint}</p>}
      </div>
    </div>
  );
}

function SubHead({ children }: { children: React.ReactNode }) {
  return <h3 className="mb-2 mt-6 font-bold text-navy first:mt-0">{children}</h3>;
}

const paramLabel = (p: CustomParam, lang: Lang) => (lang === "en" ? p.label_en || p.label : p.label);
const paramValue = (p: CustomParam) => (p.unit ? `${p.value.trim()} ${p.unit}` : p.value.trim());

export default async function ReportView({ data, lang, reportUrl, trackSlug }: Props) {
  const { trial: t, photos, pairs, videos, settings, urls, quotationUrl } = data;
  const T = makeT(lang);
  const c = calculate(t);
  const n = (v: number, frac = 1) => fmtNum(v, lang, frac);
  const withUnit = (v: number | null, unit: string, frac = 1) => (present(v) ? `${n(v as number, frac)} ${unit}` : null);
  const perHour = lang === "id" ? "m²/jam" : "m²/h";

  // ---- Hero
  const cover = photos.find((p) => p.id === t.cover_photo_id) ?? photos.find((p) => p.category === "during") ?? photos.find((p) => p.category === "after") ?? null;
  const logoUrl = settings?.logo_path ? urls[settings.logo_path] : null;
  const companyName = settings?.company_name || "SCS Karya Nusantara";

  // ---- Stat tiles (only what exists), each with a plain-language line
  const tiles: TileData[] = [];
  if (present(t.area_m2)) tiles.push({ value: n(t.area_m2!, 0), unit: "m²", label: T("areaCleaned"), hint: T("areaHint") });
  if (c.m2PerHourSpraying !== null) tiles.push({ value: n(c.m2PerHourSpraying, 0), unit: perHour, label: T("rate"), hint: T("rateHint") });
  if (present(t.modules_cleaned)) tiles.push({ value: n(t.modules_cleaned!, 0), label: T("modulesCleaned"), hint: T("modulesHint") });
  if (c.litersPerM2 !== null) tiles.push({ value: n(c.litersPerM2, 2), unit: "L", label: T("water"), hint: t.uses_ro ? T("waterHintRo") : T("waterHint") });
  if (present(t.safety_incidents))
    tiles.push({ value: n(t.safety_incidents!, 0), unit: t.safety_incidents === 1 ? T("incident") : T("incidents"), label: T("safety"), hint: T("safetyHint") });
  const headlinePerf = c.power ?? c.current;
  if (headlinePerf)
    tiles.push({ value: fmtPct(headlinePerf.pct, lang), label: c.power ? T("powerChange") : T("currentChange"), hint: c.power ? T("perfHint") : T("currentHint") });
  const customParams = (t.custom_params ?? []).filter((p) => present(p.label) && present(p.value));
  for (const p of customParams.filter((p) => p.big)) tiles.push({ value: p.value.trim(), unit: p.unit, label: paramLabel(p, lang) });
  const extraRows: [string, React.ReactNode][] = customParams.filter((p) => !p.big).map((p) => [paramLabel(p, lang), paramValue(p)]);

  const resultRows: [string, React.ReactNode][] = [];
  if (c.m2PerHourOnsite !== null) resultRows.push([T("rateOnsite"), `${n(c.m2PerHourOnsite, 0)} ${perHour}`]);
  if (present(t.spraying_min)) resultRows.push([T("sprayingTime"), `${n(t.spraying_min!, 0)} ${T("minutes")}`]);
  if (present(t.onsite_min)) resultRows.push([T("onsiteTime"), `${n(t.onsite_min!, 0)} ${T("minutes")}`]);
  if (present(t.water_used_l)) resultRows.push([lang === "id" ? "Total air digunakan" : "Total water used", `${n(t.water_used_l!, 0)} L`]);

  const ratings = RATING_KEYS.filter((k) => present(t.visual_ratings?.[k]));

  // ---- Pairs / videos / gallery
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

  // ---- Details
  const instType = INSTALLATION_TYPES.find((o) => o.value === t.installation_type)?.label[lang];
  const siteRows: [string, React.ReactNode][] = (
    [
      [lang === "id" ? "Kapasitas terpasang" : "Installed capacity", withUnit(t.capacity_kwp, "kWp")],
      [lang === "id" ? "Jenis instalasi" : "Installation type", instType ?? null],
      [lang === "id" ? "Jenis atap" : "Roof type", t.roof_type],
      [lang === "id" ? "Tinggi atap" : "Roof height", withUnit(t.roof_height_m, "m")],
      [lang === "id" ? "Merek / model modul" : "Module brand / model", t.module_brand_model],
      [lang === "id" ? "Kemiringan" : "Tilt", present(t.tilt_deg) ? `${n(t.tilt_deg!)}°` : null],
      [lang === "id" ? "Total modul" : "Total modules", present(t.total_modules) ? n(t.total_modules!, 0) : null],
    ] as [string, React.ReactNode][]
  ).filter(([, v]) => present(v));
  const areaRows: [string, React.ReactNode][] = (
    [
      [lang === "id" ? "Area" : "Area", t.area_name],
      [lang === "id" ? "Area kontrol" : "Control area", t.control_area],
    ] as [string, React.ReactNode][]
  ).filter(([, v]) => present(v));
  const time = [t.time_start?.slice(0, 5), t.time_end?.slice(0, 5)].filter(Boolean).join(" – ");
  const condRows: [string, React.ReactNode][] = (
    [
      [T("timeOnSite"), time || null],
      [lang === "id" ? "Cuaca" : "Weather", t.weather],
      [lang === "id" ? "Angin" : "Wind", withUnit(t.wind_ms, "m/s")],
      [lang === "id" ? "Suhu lingkungan" : "Ambient temperature", withUnit(t.ambient_c, "°C")],
      [lang === "id" ? "Suhu modul" : "Module temperature", withUnit(t.module_c, "°C")],
      [lang === "id" ? "Iradiasi" : "Irradiance", withUnit(t.irradiance_wm2, "W/m²", 0)],
    ] as [string, React.ReactNode][]
  ).filter(([, v]) => present(v));
  const waterRows: [string, React.ReactNode][] = (
    [
      [lang === "id" ? "Model drone" : "Drone model", t.drone_model],
      [lang === "id" ? "Unit RO" : "RO unit", t.uses_ro ? t.ro_unit : null],
      [lang === "id" ? "TDS air sumber" : "Source water TDS", t.uses_ro ? withUnit(t.source_tds_ppm, "ppm", 0) : null],
      [lang === "id" ? "TDS bilasan akhir" : "Final-rinse TDS", t.uses_ro ? withUnit(t.final_tds_ppm, "ppm", 0) : null],
    ] as [string, React.ReactNode][]
  ).filter(([, v]) => present(v));
  const teamRows: [string, React.ReactNode][] = (
    [
      [lang === "id" ? "Tim SCS" : "SCS crew", t.scs_crew],
      [lang === "id" ? "Perwakilan klien" : "Client attendees", t.client_attendees],
    ] as [string, React.ReactNode][]
  ).filter(([, v]) => present(v));

  const safetyItems: string[] = [];
  if (present(t.safety_incidents)) safetyItems.push(`${n(t.safety_incidents!, 0)} ${t.safety_incidents === 1 ? T("incident") : T("incidents")}`);
  if (present(t.safety_near_misses)) safetyItems.push(`${T("nearMisses")}: ${n(t.safety_near_misses!, 0)}`);
  if (present(t.damage_observed)) safetyItems.push(`${T("damage")}: ${t.damage_observed}`);

  const observations = (t.observations ?? []).filter((x) => present(x));
  const limitations = (t.limitations ?? []).filter((x) => present(x));
  const nextSteps = (t.next_steps ?? []).filter((s) => present(s.action));
  const recRows: [string, React.ReactNode][] = (
    [
      [lang === "id" ? "Frekuensi" : "Frequency", t.rec_frequency],
      [lang === "id" ? "Program" : "Program", t.rec_program],
      [lang === "id" ? "Kunjungan pertama" : "First visit", present(t.rec_first_visit_month) ? fmtMonth(t.rec_first_visit_month, lang) : null],
    ] as [string, React.ReactNode][]
  ).filter(([, v]) => present(v));

  const wa = present(t.cta_whatsapp) ? waLink(t.cta_whatsapp!, t.cta_message?.trim() || defaultCtaMessage(t.site_name)) : null;
  const hasBar = !!wa || !!quotationUrl;

  // Print: QR codes pointing at the online report (videos can't play on paper).
  const qrSvg = reportUrl && videoData.length ? await QRCode.toString(reportUrl, { type: "svg", margin: 0, errorCorrectionLevel: "M" }) : null;

  return (
    <main className={`report mx-auto max-w-2xl bg-white ${hasBar ? "pb-24" : "pb-6"}`} lang={lang}>
      {/* 1. Hero */}
      <header className="hero relative isolate overflow-hidden bg-navy text-white">
        {cover && (
          <Img photo={cover} urls={urls} sizes="(max-width: 672px) 100vw, 672px" priority alt="" className="hero-img absolute inset-0 -z-10 h-full w-full object-cover" />
        )}
        <div className="absolute inset-0 -z-10 bg-gradient-to-b from-navy/70 via-navy/40 to-navy/95" />
        <div className="flex items-center justify-between px-4 pt-4">
          <Logo url={logoUrl} alt={companyName} className="h-20" />
          <LangToggle lang={lang} />
        </div>
        <div className={`px-4 pb-7 ${cover ? "pt-36" : "pt-10"}`}>
          <p className="mb-2 inline-block rounded-full bg-teal-dark px-3 py-1 text-[13px] font-bold">{t.report_no}</p>
          <h1 className="text-[28px] font-extrabold leading-[1.15]">{T("heroTitle")}</h1>
          <p className="mt-3 text-[19px] font-bold">{t.client_company}</p>
          <p className="text-[16px] opacity-95">
            {t.site_name}
            {t.city ? `, ${t.city}` : ""}
          </p>
          <p className="text-[15px] opacity-90">{fmtDate(t.trial_date, lang)}</p>
        </div>
      </header>

      {/* 2. Key results: summary + big numbers */}
      {(tiles.length > 0 || present(t.summary)) && (
        <Section id="results" title={T("keyResults")}>
          {present(t.summary) && <p className="mb-5 whitespace-pre-line text-[17px] leading-relaxed">{t.summary}</p>}
          {tiles.length > 0 && (
            <div className="tiles grid grid-cols-2 gap-3">
              {tiles.map((tile) => (
                <Tile key={tile.label} {...tile} />
              ))}
            </div>
          )}
        </Section>
      )}

      {/* 3. Before / after */}
      {pairData.length > 0 && (
        <Section id="before-after" title={T("beforeAfter")} className="bg-soft">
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
        </Section>
      )}

      {/* 4. Videos */}
      {videoData.length > 0 && (
        <Section id="videos" title={T("videos")}>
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
        </Section>
      )}

      {/* 5. Photo gallery */}
      {groups.length > 0 && (
        <Section id="photos" title={T("photos")} className="bg-soft">
          <Gallery groups={groups} labels={{ close: T("close"), prev: T("prev"), next: T("next") }} />
        </Section>
      )}

      {/* 6. Recommendation + next steps */}
      {(recRows.length > 0 || nextSteps.length > 0) && (
        <Section id="next-steps" title={T("recAndNext")}>
          {recRows.length > 0 && <Rows rows={recRows} />}
          {nextSteps.length > 0 && (
            <ol className={`space-y-2 ${recRows.length ? "mt-4" : ""}`}>
              {nextSteps.map((s, i) => (
                <li key={i} className="flex gap-3 rounded-xl border border-line p-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-navy text-sm font-bold text-white">{i + 1}</span>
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
          )}
        </Section>
      )}

      <OpenDetailsOnPrint />
      {/* 7. Everything else, folded away so the page stays simple */}
      <section id="details" className="report-section px-4 py-6">
        <details className="report-details group rounded-2xl border border-line">
          <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3 px-4 py-3">
            <span className="flex-1">
              <span className="block text-[20px] font-extrabold text-navy">{T("allDetails")}</span>
              <span className="block text-[14px] text-muted">{T("allDetailsHint")}</span>
            </span>
            <span aria-hidden className="text-2xl text-navy transition-transform group-open:rotate-180">
              ⌄
            </span>
          </summary>
          <div className="px-4 pb-5">
            <SubHead>{T("howWeCleaned")}</SubHead>
            <ul className="grid gap-2">
              {(t.uses_ro ? (["method1", "method2", "method3", "method4"] as const) : (["method4", "method2", "method3"] as const)).map((k) => (
                <li key={k} className="flex items-start gap-3 rounded-xl bg-soft p-3 text-[15px] font-semibold">
                  <span aria-hidden className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-teal text-sm text-white">
                    ✓
                  </span>
                  {T(k)}
                </li>
              ))}
            </ul>
            {extraRows.length > 0 && (
              <>
                <SubHead>{T("extraData")}</SubHead>
                <Rows rows={extraRows} />
              </>
            )}
            {resultRows.length > 0 && (
              <>
                <SubHead>{T("keyResults")}</SubHead>
                <Rows rows={resultRows} />
              </>
            )}
            {(c.current || c.power) && (
              <div className="break-inside-avoid">
                <SubHead>{T("performance")}</SubHead>
                <div className="space-y-3">
                  {c.current && <PerfRow label={T("currentChange")} p={c.current} lang={lang} T={T} />}
                  {c.power && <PerfRow label={T("powerChange")} p={c.power} lang={lang} T={T} />}
                </div>
              </div>
            )}
            {ratings.length > 0 && (
              <div className="break-inside-avoid">
                <SubHead>{T("visualRating")}</SubHead>
                <ul className="space-y-2">
                  {ratings.map((k) => {
                    const v = t.visual_ratings[k]!;
                    return (
                      <li key={k} className="flex items-center gap-3">
                        <span className="w-[42%] text-[15px]">{RATING_LABELS[k][lang]}</span>
                        <span className="flex flex-1 gap-1" aria-hidden>
                          {[1, 2, 3, 4, 5].map((i) => (
                            <span key={i} className={`h-3 flex-1 rounded-full ${i <= v ? "bg-teal" : "bg-soft"}`} />
                          ))}
                        </span>
                        <span className="w-9 text-right font-bold">{v}/5</span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
            {condRows.length > 0 && (
              <>
                <SubHead>{T("trialConditions")}</SubHead>
                <Rows rows={condRows} />
              </>
            )}
            {waterRows.length > 0 && (
              <>
                <SubHead>{T("waterEquipment")}</SubHead>
                <Rows rows={waterRows} />
              </>
            )}
            {siteRows.length > 0 && (
              <>
                <SubHead>{T("siteSystem")}</SubHead>
                <Rows rows={siteRows} />
              </>
            )}
            {areaRows.length > 0 && (
              <>
                <SubHead>{T("trialArea")}</SubHead>
                <Rows rows={areaRows} />
              </>
            )}
            {teamRows.length > 0 && (
              <>
                <SubHead>{T("team")}</SubHead>
                <Rows rows={teamRows} />
              </>
            )}
            {safetyItems.length > 0 && (
              <>
                <SubHead>{T("safety")}</SubHead>
                <ul className="space-y-1 text-[15px]">
                  {safetyItems.map((x) => (
                    <li key={x} className="whitespace-pre-line">
                      ✓ {x}
                    </li>
                  ))}
                </ul>
              </>
            )}
            {observations.length > 0 && (
              <div id="observations">
                <SubHead>{T("observations")}</SubHead>
                <ul className="list-disc space-y-2 pl-5 text-[15px] leading-relaxed marker:text-teal">
                  {observations.map((o, i) => (
                    <li key={i} className="whitespace-pre-line">
                      {o}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {limitations.length > 0 && (
              <div id="limitations">
                <SubHead>{T("limitations")}</SubHead>
                <ul className="list-disc space-y-2 pl-5 text-[15px] leading-relaxed marker:text-muted">
                  {limitations.map((o, i) => (
                    <li key={i} className="whitespace-pre-line">
                      {o}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </details>
      </section>

      {/* 10. Footer */}
      <footer className="report-footer mt-2 bg-navy px-4 py-7 text-[14px] text-white">
        <p className="font-bold">
          {T("reportNo")} {t.report_no}
        </p>
        <p className="opacity-90">
          {T("confidential")} {t.client_company}
        </p>
        <div className="mt-5 flex items-start gap-4">
          <Logo url={logoUrl} alt="" className="h-16 shrink-0" />
          <div className="space-y-0.5 opacity-90">
          <p className="font-bold">{companyName}</p>
          {settings?.contact_phone && <p>{settings.contact_phone}</p>}
          {settings?.contact_email && <p>{settings.contact_email}</p>}
          {settings?.website && <p>{settings.website}</p>}
          </div>
        </div>
        <div className="screen-only mt-5">
          <PrintButton label={T("savePdf")} />
        </div>
      </footer>

      {/* 9. Sticky action bar */}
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

function PerfRow({ label, p, lang, T }: { label: string; p: PerfChange; lang: Lang; T: ReturnType<typeof makeT> }) {
  const v = (x: number) => `${fmtNum(x, lang, 2)} ${p.unit}`;
  const irr = (x: number | null) => (x !== null ? ` (${fmtNum(x, lang, 0)} W/m²)` : "");
  return (
    <div className="rounded-xl border border-line p-3">
      <p className="mb-1 font-semibold">{label}</p>
      <div className="grid grid-cols-3 gap-2 text-center">
        <div>
          <p className="text-xs text-muted">{T("before")}</p>
          <p className="font-bold">{v(p.before)}</p>
          {p.beforeIrr !== null && <p className="text-xs text-muted">{irr(p.beforeIrr).trim()}</p>}
        </div>
        <div>
          <p className="text-xs text-muted">{T("after")}</p>
          <p className="font-bold">{v(p.after)}</p>
          {p.afterIrr !== null && <p className="text-xs text-muted">{irr(p.afterIrr).trim()}</p>}
        </div>
        <div>
          <p className="text-xs text-muted">{T("change")}</p>
          <p className="text-lg font-extrabold text-teal-dark">{fmtPct(p.pct, lang)}</p>
        </div>
      </div>
      {p.normalizedPct !== null && (
        <p className="mt-2 text-sm">
          {T("normalized")}: <b>{fmtPct(p.normalizedPct, lang)}</b>
        </p>
      )}
    </div>
  );
}

/** The SCS logo on a white badge (the navy parts of the logo need a light background). An uploaded logo in Settings replaces it. */
function Logo({ url, alt, className }: { url: string | null; alt: string; className: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={url ?? "/brand/scs-logo.webp"}
      alt={alt}
      width={218}
      height={240}
      className={`${className} w-auto rounded-xl bg-white object-contain p-1.5`}
    />
  );
}
