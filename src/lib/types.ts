export type PhotoCategory = "before" | "after" | "during" | "site" | "hse" | "other";
export const PHOTO_CATEGORIES: PhotoCategory[] = ["before", "after", "during", "site", "hse", "other"];

export type RatingKey = "dust" | "bird_droppings" | "water_spots" | "uniformity" | "edges";
export const RATING_KEYS: RatingKey[] = ["dust", "bird_droppings", "water_spots", "uniformity", "edges"];

export type NextStep = { action: string; owner?: string; date?: string };

/** A parameter the admin adds to one trial (e.g. agreed with the client). */
export type CustomParam = {
  id: string;
  /** Name in Bahasa Indonesia (always shown if no English name). */
  label: string;
  label_en?: string;
  value: string;
  unit?: string;
  /** Show as a big number tile at the top of the client page. */
  big?: boolean;
};

/** One item of the private (admin-only) checklist on a trial. */
export type ChecklistItem = { id: string; text: string; done: boolean };

/** A saved parameter definition, reusable on future trials. */
export type LibraryParam = Omit<CustomParam, "id" | "value">;

export type Trial = {
  id: string;
  client_company: string;
  site_name: string;
  city: string | null;
  trial_date: string;
  time_start: string | null;
  time_end: string | null;
  report_no: string | null;
  status: "draft" | "published";
  slug: string | null;
  pin: string | null;
  pin_version: number;
  expires_at: string | null;
  published_at: string | null;
  cover_photo_id: string | null;
  is_demo: boolean;
  created_at: string;
  updated_at: string;

  capacity_kwp: number | null;
  installation_type: "rooftop" | "ground" | "carport" | null;
  roof_type: string | null;
  roof_height_m: number | null;
  module_brand_model: string | null;
  tilt_deg: number | null;
  total_modules: number | null;

  area_name: string | null;
  modules_cleaned: number | null;
  area_m2: number | null;
  control_area: string | null;

  weather: string | null;
  wind_ms: number | null;
  ambient_c: number | null;
  module_c: number | null;
  irradiance_wm2: number | null;
  scs_crew: string | null;
  client_attendees: string | null;

  drone_model: string | null;
  /** Pure water (RO/DI) used on this trial. Off = RO/TDS and "pure water" are never shown. */
  uses_ro: boolean;
  ro_unit: string | null;
  source_tds_ppm: number | null;
  final_tds_ppm: number | null;
  water_used_l: number | null;

  spraying_min: number | null;
  onsite_min: number | null;
  visual_ratings: Partial<Record<RatingKey, number>>;
  perf_current_before_a: number | null;
  perf_current_before_irr: number | null;
  perf_current_after_a: number | null;
  perf_current_after_irr: number | null;
  perf_power_before_kw: number | null;
  perf_power_before_irr: number | null;
  perf_power_after_kw: number | null;
  perf_power_after_irr: number | null;
  safety_incidents: number | null;
  safety_near_misses: number | null;
  damage_observed: string | null;

  summary: string | null;
  observations: string[];
  limitations: string[];
  rec_frequency: string | null;
  rec_program: string | null;
  rec_first_visit_month: string | null;
  next_steps: NextStep[];

  cta_whatsapp: string | null;
  cta_message: string | null;
  quotation_path: string | null;
  custom_params: CustomParam[];
  checklist: ChecklistItem[];
  scope_of_work: string | null;
  client_pic_name: string | null;
  client_pic_title: string | null;
};

export type Photo = {
  id: string;
  trial_id: string;
  path_full: string;
  path_md: string;
  path_sm: string;
  width: number;
  height: number;
  category: PhotoCategory;
  caption: string | null;
  location_label: string | null;
  captured_at: string | null;
  sort_order: number;
  created_at: string;
};

export type PhotoPair = {
  id: string;
  trial_id: string;
  before_photo_id: string;
  after_photo_id: string;
  label: string | null;
  sort_order: number;
};

export type Video = {
  id: string;
  trial_id: string;
  path: string;
  poster_path: string | null;
  title: string | null;
  description: string | null;
  duration_s: number | null;
  size_bytes: number | null;
  mime: string | null;
  width: number | null;
  height: number | null;
  sort_order: number;
  created_at: string;
};

export type Settings = {
  id: number;
  company_name: string;
  logo_path: string | null;
  contact_phone: string | null;
  contact_email: string | null;
  website: string | null;
  default_whatsapp: string | null;
  param_library: LibraryParam[];
  checklist_template: string[];
  signer_name: string | null;
  signer_title: string | null;
};

export type TrialStats = {
  trial_id: string;
  views: number;
  last_viewed_at: string | null;
  video_plays: number;
};
