import { beforeEach, describe, expect, it } from 'vitest'
import { db } from './db'
import { getProfile, saveProfile } from './profile'

beforeEach(async () => {
  await db.delete()
  await db.open()
})

describe('profile', () => {
  it('is empty at first, then saves, replaces and clears', async () => {
    expect(await getProfile()).toEqual({})
    await saveProfile({ gender: 'female', height: 168 })
    expect(await getProfile()).toEqual({ gender: 'female', height: 168 })
    await saveProfile({ height: 170 })
    expect(await getProfile()).toEqual({ height: 170 })
    await saveProfile({})
    expect(await db.profile.count()).toBe(0)
  })
})
