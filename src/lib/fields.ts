import type { Trial } from "@/lib/types";

export type Lang = "id" | "en";
export type L = { en: string; id: string };

export type FieldType = "text" | "textarea" | "number" | "int" | "date" | "time" | "month" | "select";

export type FieldDef = {
  key: keyof Trial;
  type: FieldType;
  label: L;
  unit?: string;
  options?: { value: string; label: L }[];
  placeholder?: string;
  required?: boolean;
  /** One short plain-language line shown under the input. */
  help?: string;
};

const f = (key: keyof Trial, type: FieldType, en: string, id: string, extra: Partial<FieldDef> = {}): FieldDef => ({
  key,
  type,
  label: { en, id },
  ...extra,
});

export const INSTALLATION_TYPES: { value: string; label: L }[] = [
  { value: "rooftop", label: { en: "Rooftop", id: "Atap" } },
  { value: "ground", label: { en: "Ground-mounted", id: "Ground-mounted" } },
  { value: "carport", label: { en: "Carport", id: "Carport" } },
];

export const BASICS: FieldDef[] = [
  f("client_company", "text", "Client company", "Perusahaan klien", { required: true }),
  f("site_name", "text", "Site name", "Nama lokasi", { required: true }),
  f("city", "text", "City", "Kota"),
  f("trial_date", "date", "Trial date", "Tanggal uji coba", { required: true }),
  f("time_start", "time", "Time on site – start", "Waktu di lokasi – mulai"),
  f("time_end", "time", "Time on site – end", "Waktu di lokasi – selesai"),
];

/** Step 1 – the only things needed to start. */
export const INFO: FieldDef[] = BASICS.filter((d) => ["client_company", "site_name", "city", "trial_date"].includes(d.key));

/** Step 1 – what the formal report needs besides the basics. */
export const REPORT_INFO: FieldDef[] = [
  f("scope_of_work", "textarea", "Scope of work", "Lingkup pekerjaan", {
    help: "Shown in the report. Leave empty for the standard text: “Uji coba pembersihan modul surya menggunakan drone pada area yang disepakati.”",
  }),
  f("client_pic_name", "text", "Client contact name", "Nama PIC klien", { help: "Signs the report as “Diketahui oleh”. Leave empty for a blank signature line." }),
  f("client_pic_title", "text", "Client contact job title", "Jabatan PIC klien", { placeholder: "e.g. Facility Manager" }),
];

/** Step 2 – the main numbers every trial should have. */
export const CORE_RESULTS: FieldDef[] = [
  f("area_m2", "number", "Area cleaned", "Luas dibersihkan", { unit: "m²", help: "Total panel surface cleaned." }),
  f("modules_cleaned", "int", "Modules cleaned", "Modul dibersihkan", { help: "Number of panels cleaned." }),
  f("spraying_min", "number", "Spraying time", "Waktu penyemprotan", { unit: "min", help: "Minutes the drone was spraying. Used to work out the speed." }),
  f("water_used_l", "number", "Water used", "Air digunakan", { unit: "L", help: "Used to work out water per m²." }),
  f("safety_incidents", "int", "Safety incidents", "Insiden keselamatan", { help: "Type 0 if there were none." }),
];

export const SITE_SYSTEM: FieldDef[] = [
  f("capacity_kwp", "number", "Installed capacity", "Kapasitas terpasang", { unit: "kWp" }),
  f("installation_type", "select", "Installation type", "Jenis instalasi", { options: INSTALLATION_TYPES }),
  f("roof_type", "text", "Roof type", "Jenis atap"),
  f("roof_height_m", "number", "Roof height", "Tinggi atap", { unit: "m" }),
  f("module_brand_model", "text", "Module brand / model", "Merek / model modul"),
  f("tilt_deg", "number", "Tilt", "Kemiringan", { unit: "°" }),
  f("total_modules", "int", "Total modules", "Total modul"),
];

export const TRIAL_AREA: FieldDef[] = [
  f("area_name", "text", "Trial area (rows / strings)", "Area uji coba (baris / string)"),
  f("modules_cleaned", "int", "Modules cleaned", "Modul dibersihkan"),
  f("area_m2", "number", "Area cleaned", "Luas dibersihkan", { unit: "m²" }),
  f("control_area", "text", "Control area", "Area kontrol"),
];

export const CONDITIONS: FieldDef[] = [
  f("weather", "text", "Weather", "Cuaca"),
  f("wind_ms", "number", "Wind", "Angin", { unit: "m/s" }),
  f("ambient_c", "number", "Ambient temperature", "Suhu lingkungan", { unit: "°C" }),
  f("module_c", "number", "Module temperature", "Suhu modul", { unit: "°C" }),
  f("irradiance_wm2", "number", "Irradiance", "Iradiasi", { unit: "W/m²" }),
];

export const CREW: FieldDef[] = [
  f("scs_crew", "textarea", "SCS crew", "Tim SCS"),
  f("client_attendees", "textarea", "Client attendees", "Perwakilan klien"),
];

export const WATER_EQUIPMENT: FieldDef[] = [
  f("drone_model", "text", "Drone model", "Model drone"),
  f("ro_unit", "text", "RO unit", "Unit RO"),
  f("source_tds_ppm", "number", "Source water TDS", "TDS air sumber", { unit: "ppm" }),
  f("final_tds_ppm", "number", "Final-rinse TDS", "TDS bilasan akhir", { unit: "ppm" }),
  f("water_used_l", "number", "Water used", "Air digunakan", { unit: "L" }),
];

export const RESULTS_TIME: FieldDef[] = [
  f("spraying_min", "number", "Spraying time", "Waktu penyemprotan", { unit: "min" }),
  f("onsite_min", "number", "Total time on site", "Total waktu di lokasi", { unit: "min" }),
];

export const SAFETY: FieldDef[] = [
  f("safety_incidents", "int", "Safety incidents", "Insiden keselamatan"),
  f("safety_near_misses", "int", "Near misses", "Nyaris celaka (near miss)"),
  f("damage_observed", "textarea", "Damage observed", "Kerusakan yang diamati"),
];

export const RECOMMENDATION: FieldDef[] = [
  f("rec_frequency", "text", "Recommended frequency", "Frekuensi yang direkomendasikan"),
  f("rec_program", "textarea", "Proposed program", "Program yang diusulkan"),
  f("rec_first_visit_month", "month", "First visit month", "Bulan kunjungan pertama"),
];

export const CTA: FieldDef[] = [
  f("cta_whatsapp", "text", "WhatsApp number (e.g. 62812…)", "Nomor WhatsApp", { placeholder: "6281234567890" }),
  f("cta_message", "textarea", "Prefilled WhatsApp message", "Pesan WhatsApp"),
];

/**
 * Optional standard parameters. They stay hidden until the admin adds them
 * with "+ Add parameter" (or they already have a value).
 */
export const PARAM_CATALOG: { group: string; fields: FieldDef[] }[] = [
  { group: "Site & system", fields: [...SITE_SYSTEM, ...TRIAL_AREA.filter((d) => d.key !== "modules_cleaned" && d.key !== "area_m2")] },
  { group: "Weather & conditions", fields: [...BASICS.filter((d) => d.key === "time_start" || d.key === "time_end"), ...CONDITIONS] },
  { group: "Equipment & water", fields: WATER_EQUIPMENT.filter((d) => d.key !== "water_used_l") },
  { group: "Time & team", fields: [...RESULTS_TIME.filter((d) => d.key !== "spraying_min"), ...CREW] },
  { group: "Safety", fields: SAFETY.filter((d) => d.key !== "safety_incidents") },
];
export const CATALOG_FIELDS: FieldDef[] = PARAM_CATALOG.flatMap((g) => g.fields);

/** Parameters that only make sense with pure water (RO/DI); hidden unless the trial uses it. */
export const RO_KEYS: (keyof Trial)[] = ["ro_unit", "source_tds_ppm", "final_tds_ppm"];
export const isRoField = (key: keyof Trial) => RO_KEYS.includes(key);


export const CATEGORY_LABELS: Record<string, L> = {
  before: { en: "Before", id: "Sebelum" },
  after: { en: "After", id: "Sesudah" },
  during: { en: "During cleaning", id: "Saat pembersihan" },
  site: { en: "Site", id: "Lokasi" },
  hse: { en: "Safety (HSE)", id: "Keselamatan (K3)" },
  other: { en: "Other", id: "Lainnya" },
};

export function defaultCtaMessage(site: string) {
  return `Halo SCS, kami sudah melihat hasil uji coba di ${site}. Mohon kirimkan penawaran.`;
}
