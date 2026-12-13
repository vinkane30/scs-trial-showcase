import type { Trial } from "@/lib/types";

const has = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

export type PerfChange = {
  before: number;
  after: number;
  pct: number;
  unit: string;
  /** % change after dividing each value by its irradiance; only when both irradiances exist. */
  normalizedPct: number | null;
  beforeIrr: number | null;
  afterIrr: number | null;
};

function perf(
  before: number | null,
  after: number | null,
  beforeIrr: number | null,
  afterIrr: number | null,
  unit: string,
): PerfChange | null {
  if (!has(before) || !has(after) || before === 0) return null;
  const pct = ((after - before) / before) * 100;
  let normalizedPct: number | null = null;
  if (has(beforeIrr) && has(afterIrr) && beforeIrr > 0 && afterIrr > 0) {
    const b = before / beforeIrr;
    const a = after / afterIrr;
    normalizedPct = ((a - b) / b) * 100;
  }
  return { before, after, pct, unit, normalizedPct, beforeIrr: has(beforeIrr) ? beforeIrr : null, afterIrr: has(afterIrr) ? afterIrr : null };
}

/** Every value is null unless all its inputs exist. */
export function calculate(t: Trial) {
  const area = has(t.area_m2) && t.area_m2 > 0 ? t.area_m2 : null;
  return {
    m2PerHourSpraying: area && has(t.spraying_min) && t.spraying_min > 0 ? area / (t.spraying_min / 60) : null,
    m2PerHourOnsite: area && has(t.onsite_min) && t.onsite_min > 0 ? area / (t.onsite_min / 60) : null,
    litersPerM2: area && has(t.water_used_l) ? t.water_used_l / area : null,
    current: perf(t.perf_current_before_a, t.perf_current_after_a, t.perf_current_before_irr, t.perf_current_after_irr, "A"),
    power: perf(t.perf_power_before_kw, t.perf_power_after_kw, t.perf_power_before_irr, t.perf_power_after_irr, "kW"),
  };
}

export type Calc = ReturnType<typeof calculate>;

export function fmtNum(n: number, lang: "id" | "en", maxFrac = 1): string {
  return new Intl.NumberFormat(lang === "id" ? "id-ID" : "en-GB", { maximumFractionDigits: maxFrac }).format(n);
}

export function fmtPct(n: number, lang: "id" | "en"): string {
  const s = fmtNum(Math.abs(n), lang, 1);
  return `${n > 0 ? "+" : n < 0 ? "−" : ""}${s}%`;
}
