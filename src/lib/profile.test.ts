import { describe, expect, it } from 'vitest'
import { cmToFeetInches, feetInchesToCm, formatHeight, formatProfile, isGender, profileLine, readHeightInput } from './profile'

describe('height units', () => {
  it('converts between cm and feet/inches', () => {
    expect(cmToFeetInches(182.9)).toEqual({ feet: 6, inches: 0 })
    expect(cmToFeetInches(180)).toEqual({ feet: 5, inches: 11 })
    expect(cmToFeetInches(182.5)).toEqual({ feet: 6, inches: 0 }) // 71.85″ rounds up to 72″: carries to the next foot
    expect(feetInchesToCm(6, 0)).toBe(182.9)
    expect(cmToFeetInches(feetInchesToCm(5, 9.5))).toEqual({ feet: 5, inches: 9.5 })
  })

  it('formats in the app’s unit', () => {
    expect(formatHeight(182, 'kg')).toBe('182 cm')
    expect(formatHeight(182.9, 'lb')).toBe('6′0″')
  })
})

describe('reading height', () => {
  it('reads cm', () => {
    expect(readHeightInput('kg', '182,5')).toEqual({ ok: true, height: 182.5 })
    expect(readHeightInput('kg', '')).toEqual({ ok: true })
    expect(readHeightInput('kg', 'x')).toMatchObject({ ok: false })
    expect(readHeightInput('kg', '18')).toMatchObject({ ok: false, error: /between 100 cm and 250 cm/ })
  })

  it('reads feet and inches', () => {
    expect(readHeightInput('lb', '', '6', '0')).toEqual({ ok: true, height: 182.9 })
    expect(readHeightInput('lb', '', '6', '')).toEqual({ ok: true, height: 182.9 })
    expect(readHeightInput('lb', '', '', '')).toEqual({ ok: true })
    expect(readHeightInput('lb', '', '5', '13')).toMatchObject({ ok: false, error: /under 12/ })
  })
})

describe('profile text', () => {
  it('summarises and builds the AI line', () => {
    expect(formatProfile({ gender: 'male', height: 182 }, 'kg')).toBe('Male · 182 cm')
    expect(formatProfile({}, 'kg')).toBe('Not set')
    expect(profileLine({ gender: 'female', height: 168 }, 'kg')).toBe('About me: female, 168 cm')
    expect(profileLine({ gender: 'other' }, 'kg')).toBe('About me: gender: other')
    expect(profileLine({ height: 182.9 }, 'lb')).toBe('About me: 6′0″')
    expect(profileLine({}, 'kg')).toBeNull()
    expect(profileLine(undefined, 'kg')).toBeNull()
  })

  it('checks gender values', () => {
    expect(isGender('male')).toBe(true)
    expect(isGender('x')).toBe(false)
  })
})
