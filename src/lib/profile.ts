/**
 * Your profile: gender and height, entered once. Height is stored in cm and
 * shown in cm, or feet and inches when the app is set to lb.
 */
import { CM_PER_IN } from './measurements'
import type { WeightUnit } from './units'

export const GENDERS = ['male', 'female', 'other'] as const
export type Gender = (typeof GENDERS)[number]

export const GENDER_LABELS: Record<Gender, string> = { male: 'Male', female: 'Female', other: 'Other' }

export const HEIGHT_CM = { min: 100, max: 250 }

export interface ProfileValues {
  gender?: Gender
  /** cm */
  height?: number
}

export function isGender(v: unknown): v is Gender {
  return typeof v === 'string' && (GENDERS as readonly string[]).includes(v)
}

/** cm → whole feet and inches (inches to 0.5), carrying 12″ over to the next foot. */
export function cmToFeetInches(cm: number): { feet: number; inches: number } {
  const total = Math.round((cm / CM_PER_IN) * 2) / 2
  return { feet: Math.floor(total / 12), inches: Math.round((total % 12) * 10) / 10 }
}

export function feetInchesToCm(feet: number, inches: number): number {
  return Math.round((feet * 12 + inches) * CM_PER_IN * 10) / 10
}

/** "182 cm", or "6′0″" when the app is in lb. */
export function formatHeight(cm: number, unit: WeightUnit): string {
  if (unit === 'kg') return `${Math.round(cm * 10) / 10} cm`
  const { feet, inches } = cmToFeetInches(cm)
  return `${feet}′${inches}″`
}

function num(text: string): number | undefined | null {
  const t = text.trim().replace(',', '.')
  if (t === '') return undefined
  if (!/^\d+(\.\d+)?$|^\d+\.$|^\.\d+$/.test(t)) return null
  return Number(t)
}

export type HeightInput = { ok: true; height?: number } | { ok: false; error: string }

/**
 * Height as typed: cm in one box (kg), or feet and inches in two (lb).
 * All blank means not set.
 */
export function readHeightInput(unit: WeightUnit, cmText: string, feetText = '', inchesText = ''): HeightInput {
  let cm: number | undefined
  if (unit === 'kg') {
    const v = num(cmText)
    if (v === null) return { ok: false, error: 'Height isn’t a number.' }
    cm = v === undefined ? undefined : Math.round(v * 10) / 10
  } else {
    const ft = num(feetText)
    const inch = num(inchesText)
    if (ft === null || inch === null) return { ok: false, error: 'Height isn’t a number.' }
    if (ft === undefined && inch === undefined) cm = undefined
    else if (inch !== undefined && inch >= 12) return { ok: false, error: 'Inches should be under 12.' }
    else cm = feetInchesToCm(ft ?? 0, inch ?? 0)
  }
  if (cm !== undefined && (cm < HEIGHT_CM.min || cm > HEIGHT_CM.max)) {
    return { ok: false, error: `Height should be between ${formatHeight(HEIGHT_CM.min, unit)} and ${formatHeight(HEIGHT_CM.max, unit)}.` }
  }
  return cm === undefined ? { ok: true } : { ok: true, height: cm }
}

/** "Male · 182 cm", or "Not set". */
export function formatProfile(p: ProfileValues, unit: WeightUnit): string {
  const parts = [p.gender && GENDER_LABELS[p.gender], p.height !== undefined && formatHeight(p.height, unit)].filter(Boolean)
  return parts.length > 0 ? parts.join(' · ') : 'Not set'
}

/** The line for the AI export ("About me: male, 182 cm"), or null when nothing is set. */
export function profileLine(p: ProfileValues | undefined, unit: WeightUnit): string | null {
  if (!p) return null
  const parts = [p.gender && (p.gender === 'other' ? 'gender: other' : p.gender), p.height !== undefined && formatHeight(p.height, unit)].filter(Boolean)
  return parts.length > 0 ? `About me: ${parts.join(', ')}` : null
}
