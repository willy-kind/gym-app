import { describe, expect, it } from 'vitest'
import {
  bodyLineForWorkout,
  bodyLinesForPeriod,
  bodyWeightInputText,
  cmFromDisplay,
  cmToDisplay,
  formatMeasurement,
  latestValues,
  measurementDate,
  measurementSeries,
  parseMeasureText,
  readMeasurementInput,
  toDateInput,
  waistInputText,
} from './measurements'

const day = (d: number, h = 8) => new Date(2026, 10, d, h).getTime() // November 2026

describe('units', () => {
  it('converts waist between cm and inches', () => {
    expect(cmToDisplay(88.5, 'cm')).toBe(88.5)
    expect(cmToDisplay(88.9, 'in')).toBe(35)
    expect(cmFromDisplay(35, 'in')).toBe(88.9)
    expect(cmToDisplay(cmFromDisplay(34.7, 'in'), 'in')).toBe(34.7)
  })

  it('formats an entry in either unit, leaving out what was not measured', () => {
    expect(formatMeasurement({ bodyWeight: 82.4, waist: 88.5 }, 'kg')).toBe('82.4 kg · waist 88.5 cm')
    expect(formatMeasurement({ bodyWeight: 82.4 }, 'lb')).toBe('181.7 lb')
    expect(formatMeasurement({ waist: 88.9 }, 'lb')).toBe('waist 35 in')
  })

  it('fills inputs blank when not measured', () => {
    expect(bodyWeightInputText(undefined, 'kg')).toBe('')
    expect(bodyWeightInputText(82.4, 'kg')).toBe('82.4')
    expect(waistInputText(88.9, 'lb')).toBe('35')
  })
})

describe('reading input', () => {
  it('parses numbers with a comma, blank as not measured, junk as null', () => {
    expect(parseMeasureText(' 82,4 ')).toBe(82.4)
    expect(parseMeasureText('')).toBeUndefined()
    expect(parseMeasureText('8x')).toBeNull()
  })

  it('converts to kg and cm', () => {
    expect(readMeasurementInput('82.4', '88.5', 'kg')).toEqual({ ok: true, bodyWeight: 82.4, waist: 88.5 })
    expect(readMeasurementInput('180', '35', 'lb')).toEqual({ ok: true, bodyWeight: 81.647, waist: 88.9 })
    expect(readMeasurementInput('', '90', 'kg')).toEqual({ ok: true, waist: 90 })
  })

  it('needs at least one value, and catches typos', () => {
    expect(readMeasurementInput('', '', 'kg')).toMatchObject({ ok: false, error: /both/ })
    expect(readMeasurementInput('824', '', 'kg')).toMatchObject({ ok: false, error: /Body weight should be between/ })
    expect(readMeasurementInput('', '9', 'kg')).toMatchObject({ ok: false, error: /Waist should be between/ })
    expect(readMeasurementInput('abc', '', 'kg')).toMatchObject({ ok: false, error: /isn’t a number/ })
  })
})

describe('series', () => {
  const list = [
    { date: day(3), bodyWeight: 83, waist: 90 },
    { date: day(10), bodyWeight: 82.5 },
    { date: day(1), waist: 91 },
  ]

  it('takes the latest of each value separately', () => {
    expect(latestValues(list)).toEqual({ bodyWeight: 82.5, waist: 90 })
    expect(latestValues([])).toEqual({ bodyWeight: undefined, waist: undefined })
  })

  it('builds each series oldest first, skipping gaps', () => {
    expect(measurementSeries(list, 'waist')).toEqual([
      { date: day(1), value: 91 },
      { date: day(3), value: 90 },
    ])
    expect(measurementSeries(list, 'bodyWeight').map((p) => p.value)).toEqual([83, 82.5])
  })
})

describe('dates', () => {
  it('keeps the time for today and uses noon for other days', () => {
    const now = day(14, 7)
    expect(measurementDate('2026-11-14', now)).toBe(now)
    expect(measurementDate('2026-11-12', now)).toBe(day(12, 12))
    expect(measurementDate('nope', now)).toBeNull()
    expect(toDateInput(day(5))).toBe('2026-11-05')
  })
})

describe('AI export lines', () => {
  const list = [
    { date: day(2), bodyWeight: 83, waist: 90 },
    { date: day(9), bodyWeight: 82.6 },
    { date: day(16), bodyWeight: 82.1, waist: 88.5 },
    { date: day(25), bodyWeight: 81 }, // after the period
  ]

  it('summarises a period and lists the entries', () => {
    expect(bodyLinesForPeriod(list, day(1), day(20), 'kg')).toEqual([
      'Body measurements, Mon 2 Nov – Mon 16 Nov (3 entries): weight 83 → 82.1 kg (−0.9 kg); waist 90 → 88.5 cm (−1.5 cm)',
      '  Mon 2 Nov: 83 kg · waist 90 cm',
      '  Mon 9 Nov: 82.6 kg',
      '  Mon 16 Nov: 82.1 kg · waist 88.5 cm',
    ])
  })

  it('says nothing when nothing was measured in the period', () => {
    expect(bodyLinesForPeriod(list, day(26), day(30), 'kg')).toEqual([])
  })

  it('gives the latest measurement in the two weeks before a workout', () => {
    expect(bodyLineForWorkout(list, day(17, 18), 'kg')).toBe('Body: 82.1 kg · waist 88.5 cm (measured Mon 16 Nov)')
    expect(bodyLineForWorkout(list, day(10, 18), 'kg')).toBe('Body: 82.6 kg · waist 90 cm (measured Mon 9 Nov)')
    expect(bodyLineForWorkout(list, day(1), 'kg')).toBeNull()
  })
})
