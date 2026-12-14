/**
 * Body measurements: body weight (stored in kg) and waist (stored in cm).
 * Waist follows the weight unit setting: kg → cm, lb → inches.
 */
import { fromDisplay, toDisplay, type WeightUnit } from './units'

export const CM_PER_IN = 2.54

export type LengthUnit = 'cm' | 'in'

/** Sensible limits, so a typo like 8240 is caught before it lands in a chart. */
export const BODY_WEIGHT_KG = { min: 20, max: 400 }
export const WAIST_CM = { min: 30, max: 250 }

export interface MeasurementValues {
  date: number
  /** kg */
  bodyWeight?: number
  /** cm */
  waist?: number
}

export function lengthUnitFor(unit: WeightUnit): LengthUnit {
  return unit === 'kg' ? 'cm' : 'in'
}

/** cm → number shown, to 0.1. */
export function cmToDisplay(cm: number, unit: LengthUnit): number {
  return Math.round((unit === 'cm' ? cm : cm / CM_PER_IN) * 10) / 10
}

/** Number typed → cm to store. Inches keep 3 decimals so they convert back exactly. */
export function cmFromDisplay(value: number, unit: LengthUnit): number {
  return unit === 'cm' ? value : Math.round(value * CM_PER_IN * 1000) / 1000
}

/** Body weight in the display unit (kg to 0.01, lb to 0.1). */
export function bodyWeightToDisplay(kg: number, unit: WeightUnit): number {
  return toDisplay(kg, unit)
}

/** "82.4 kg" */
export function formatBodyWeight(kg: number, unit: WeightUnit): string {
  return `${bodyWeightToDisplay(kg, unit)} ${unit}`
}

/** "88.5 cm", "34.8 in" */
export function formatWaist(cm: number, unit: WeightUnit): string {
  const u = lengthUnitFor(unit)
  return `${cmToDisplay(cm, u)} ${u}`
}

/** "82.4 kg · waist 88.5 cm", or just the part that was measured. */
export function formatMeasurement(m: Omit<MeasurementValues, 'date'>, unit: WeightUnit): string {
  const parts: string[] = []
  if (m.bodyWeight !== undefined) parts.push(formatBodyWeight(m.bodyWeight, unit))
  if (m.waist !== undefined) parts.push(`waist ${formatWaist(m.waist, unit)}`)
  return parts.join(' · ')
}

/**
 * A number typed on the decimal keypad ("," allowed). Blank means "not measured"
 * (undefined); anything that isn't a number is null.
 */
export function parseMeasureText(text: string): number | undefined | null {
  const t = text.trim().replace(',', '.')
  if (t === '') return undefined
  if (!/^\d+(\.\d+)?$|^\d+\.$|^\.\d+$/.test(t)) return null
  const n = Number(t)
  return Number.isFinite(n) ? n : null
}

export type MeasurementInput = { ok: true; bodyWeight?: number; waist?: number } | { ok: false; error: string }

/** Checks what was typed (in display units) and converts it to kg / cm. At least one value is needed. */
export function readMeasurementInput(weightText: string, waistText: string, unit: WeightUnit): MeasurementInput {
  const w = parseMeasureText(weightText)
  const waist = parseMeasureText(waistText)
  if (w === null) return { ok: false, error: 'Body weight isn’t a number.' }
  if (waist === null) return { ok: false, error: 'Waist isn’t a number.' }
  if (w === undefined && waist === undefined) return { ok: false, error: 'Enter body weight, waist, or both.' }

  const kg = w === undefined ? undefined : fromDisplay(Math.round(w * 100) / 100, unit)
  const cm = waist === undefined ? undefined : cmFromDisplay(waist, lengthUnitFor(unit))
  if (kg !== undefined && (kg < BODY_WEIGHT_KG.min || kg > BODY_WEIGHT_KG.max)) {
    return { ok: false, error: `Body weight should be between ${formatBodyWeight(BODY_WEIGHT_KG.min, unit)} and ${formatBodyWeight(BODY_WEIGHT_KG.max, unit)}.` }
  }
  if (cm !== undefined && (cm < WAIST_CM.min || cm > WAIST_CM.max)) {
    return { ok: false, error: `Waist should be between ${formatWaist(WAIST_CM.min, unit)} and ${formatWaist(WAIST_CM.max, unit)}.` }
  }
  return { ok: true, ...(kg !== undefined && { bodyWeight: kg }), ...(cm !== undefined && { waist: cm }) }
}

/** Text for an input box: blank when not measured. */
export function bodyWeightInputText(kg: number | undefined, unit: WeightUnit): string {
  return kg === undefined ? '' : String(bodyWeightToDisplay(kg, unit))
}

export function waistInputText(cm: number | undefined, unit: WeightUnit): string {
  return cm === undefined ? '' : String(cmToDisplay(cm, lengthUnitFor(unit)))
}

/** The most recent value of each, for prefilling a new entry. */
export function latestValues(list: readonly MeasurementValues[]): { bodyWeight?: number; waist?: number } {
  const byDate = [...list].sort((a, b) => b.date - a.date)
  return {
    bodyWeight: byDate.find((m) => m.bodyWeight !== undefined)?.bodyWeight,
    waist: byDate.find((m) => m.waist !== undefined)?.waist,
  }
}

/** One series (oldest first), skipping entries where it wasn't measured. */
export function measurementSeries(list: readonly MeasurementValues[], key: 'bodyWeight' | 'waist'): { date: number; value: number }[] {
  return list
    .filter((m) => m[key] !== undefined)
    .map((m) => ({ date: m.date, value: m[key]! }))
    .sort((a, b) => a.date - b.date)
}

/**
 * When a measurement is dated: today keeps the current time; another day is
 * stored at noon local time so time zones never shift it to a neighbouring day.
 */
export function measurementDate(dateInput: string, now: number): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateInput)
  if (!m) return null
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12)
  if (Number.isNaN(d.getTime())) return null
  const today = new Date(now)
  if (d.getFullYear() === today.getFullYear() && d.getMonth() === today.getMonth() && d.getDate() === today.getDate()) return now
  return d.getTime()
}

/** Timestamp → "2026-12-14" (local) for a date input. */
export function toDateInput(timestamp: number): string {
  const d = new Date(timestamp)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

const DAY_MS = 24 * 3600_000

/** "Mon 3 Nov": absolute, since the AI reads it later. */
function shortDate(timestamp: number): string {
  return new Date(timestamp).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', '')
}

/** For a single workout: the latest measurement within this many days before it. */
export const BODY_LOOKBACK_DAYS = 14
/** A range of workouts lists each measurement when there are at most this many; otherwise just first → last. */
const MAX_LISTED = 10

function change(first: number, last: number, format: (v: number) => string): string {
  const diff = Math.round((last - first) * 10) / 10
  if (diff === 0) return 'no change'
  return `${diff > 0 ? '+' : '−'}${format(Math.abs(diff))}`
}

function trend(series: { date: number; value: number }[], label: string, show: (v: number) => number, unitLabel: string): string | null {
  if (series.length === 0) return null
  const first = show(series[0]!.value)
  const last = show(series.at(-1)!.value)
  if (series.length === 1) return `${label} ${first} ${unitLabel}`
  return `${label} ${first} → ${last} ${unitLabel} (${change(first, last, (v) => `${Number(v.toFixed(1))} ${unitLabel}`)})`
}

/**
 * Body measurement lines for the AI export, for the period [from, to]: a trend
 * line, and each entry when there aren't many. Empty when nothing was measured.
 */
export function bodyLinesForPeriod(list: readonly MeasurementValues[], from: number, to: number, unit: WeightUnit): string[] {
  const inRange = list.filter((m) => m.date >= from && m.date <= to).sort((a, b) => a.date - b.date)
  if (inRange.length === 0) return []
  const lu = lengthUnitFor(unit)
  const parts = [
    trend(measurementSeries(inRange, 'bodyWeight'), 'weight', (v) => bodyWeightToDisplay(v, unit), unit),
    trend(measurementSeries(inRange, 'waist'), 'waist', (v) => cmToDisplay(v, lu), lu),
  ].filter(Boolean)
  const lines = [`Body measurements, ${shortDate(inRange[0]!.date)} – ${shortDate(inRange.at(-1)!.date)} (${inRange.length} ${inRange.length === 1 ? 'entry' : 'entries'}): ${parts.join('; ')}`]
  if (inRange.length <= MAX_LISTED && inRange.length > 1) {
    for (const m of inRange) lines.push(`  ${shortDate(m.date)}: ${formatMeasurement(m, unit)}`)
  }
  return lines
}

/** For one workout: the latest measurement in the two weeks up to it, or null. */
export function bodyLineForWorkout(list: readonly MeasurementValues[], workoutAt: number, unit: WeightUnit): string | null {
  const recent = list.filter((m) => m.date <= workoutAt + DAY_MS / 2 && m.date >= workoutAt - BODY_LOOKBACK_DAYS * DAY_MS)
  if (recent.length === 0) return null
  const { bodyWeight, waist } = latestValues(recent)
  const latest = Math.max(...recent.map((m) => m.date))
  return `Body: ${formatMeasurement({ bodyWeight, waist }, unit)} (measured ${shortDate(latest)})`
}
