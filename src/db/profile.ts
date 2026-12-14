import { db } from './db'
import type { Profile } from './types'
import type { ProfileValues } from '../lib/profile'

/** The profile is a single row with this id. */
export const PROFILE_ID = 1

export async function getProfile(): Promise<ProfileValues> {
  const p = await db.profile.get(PROFILE_ID)
  return { ...(p?.gender && { gender: p.gender }), ...(p?.height !== undefined && { height: p.height }) }
}

/** Replaces the profile; with nothing set, the row is removed. */
export async function saveProfile(v: ProfileValues): Promise<void> {
  const row: Profile = { id: PROFILE_ID, ...(v.gender && { gender: v.gender }), ...(v.height !== undefined && { height: v.height }) }
  if (row.gender === undefined && row.height === undefined) await db.profile.delete(PROFILE_ID)
  else await db.profile.put(row)
}
