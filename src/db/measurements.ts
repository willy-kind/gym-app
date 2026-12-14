import { db } from './db'
import type { Measurement } from './types'

type WithId<T> = T & { id: number }

export interface MeasurementFields {
  date: number
  bodyWeight?: number
  waist?: number
}

function row(f: MeasurementFields): Measurement {
  if (f.bodyWeight === undefined && f.waist === undefined) throw new Error('Enter body weight, waist, or both.')
  return { date: f.date, ...(f.bodyWeight !== undefined && { bodyWeight: f.bodyWeight }), ...(f.waist !== undefined && { waist: f.waist }) }
}

/** All measurements, oldest first. */
export async function listMeasurements(): Promise<WithId<Measurement>[]> {
  return (await db.measurements.orderBy('date').toArray()) as WithId<Measurement>[]
}

export async function addMeasurement(f: MeasurementFields): Promise<number> {
  return (await db.measurements.add(row(f))) as number
}

/** Replaces the entry, so a value cleared in the form is removed. */
export async function updateMeasurement(id: number, f: MeasurementFields): Promise<void> {
  await db.measurements.put({ ...row(f), id })
}

export async function deleteMeasurement(id: number): Promise<void> {
  await db.measurements.delete(id)
}
