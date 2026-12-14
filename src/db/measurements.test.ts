import { beforeEach, describe, expect, it } from 'vitest'
import Dexie from 'dexie'
import { db } from './db'
import { addMeasurement, deleteMeasurement, listMeasurements, updateMeasurement } from './measurements'

beforeEach(async () => {
  await db.delete()
  await db.open()
})

describe('measurements', () => {
  it('adds, lists oldest first, edits and deletes', async () => {
    const b = await addMeasurement({ date: 2000, bodyWeight: 82.1 })
    const a = await addMeasurement({ date: 1000, bodyWeight: 83, waist: 90 })
    expect((await listMeasurements()).map((m) => m.id)).toEqual([a, b])

    // Clearing a value removes it.
    await updateMeasurement(a, { date: 1000, waist: 89.5 })
    expect((await listMeasurements())[0]).toEqual({ id: a, date: 1000, waist: 89.5 })

    await deleteMeasurement(b)
    expect(await listMeasurements()).toHaveLength(1)
  })

  it('refuses an entry with nothing measured', async () => {
    await expect(addMeasurement({ date: 1000 })).rejects.toThrow(/both/)
  })
})

describe('upgrading from schema version 1', () => {
  it('keeps existing data and adds empty measurements and profile tables', async () => {
    db.close()
    await Dexie.delete('gym')
    const v1 = new Dexie('gym')
    v1.version(1).stores({
      exercises: '++id, name',
      programs: '++id, name',
      programDays: '++id, programId',
      programDayExercises: '++id, programDayId, exerciseId',
      sessions: '++id, programDayId, startedAt',
      sets: '++id, sessionId, exerciseId, [exerciseId+completedAt]',
    })
    await v1.table('sessions').add({ startedAt: 1000, finishedAt: 2000 })
    v1.close()

    await db.open()
    expect(db.verno).toBe(3)
    expect(await db.sessions.count()).toBe(1)
    expect(await db.measurements.count()).toBe(0)
    expect(await db.profile.count()).toBe(0)
  })
})
