import { useId, useState } from 'react'
import { Sheet } from '../../components/Sheet'
import { Button } from '../../components/Button'
import { Segmented } from '../../components/Segmented'
import { attempt } from '../../components/attempt'
import { saveProfile } from '../../db/profile'
import { cmToFeetInches, GENDER_LABELS, GENDERS, readHeightInput, type Gender, type ProfileValues } from '../../lib/profile'
import { useUnit } from '../settings/settingsStore'

const fieldClass = 'min-h-12 w-full rounded-xl bg-surface-2 px-4 text-[17px] tabular-nums outline-none'

type GenderChoice = Gender | 'none'
const GENDER_OPTIONS: { value: GenderChoice; label: string }[] = [...GENDERS.map((g) => ({ value: g, label: GENDER_LABELS[g] })), { value: 'none', label: 'Not set' }]

/** Gender and height, entered once (used in Share with AI). */
export function ProfileSheet({ profile, onClose }: { profile: ProfileValues; onClose: () => void }) {
  const unit = useUnit()
  const id = useId()
  const fi = profile.height === undefined ? undefined : cmToFeetInches(profile.height)
  const [gender, setGender] = useState<GenderChoice>(profile.gender ?? 'none')
  const [cm, setCm] = useState(profile.height === undefined ? '' : String(profile.height))
  const [feet, setFeet] = useState(fi ? String(fi.feet) : '')
  const [inches, setInches] = useState(fi ? String(fi.inches) : '')
  const [error, setError] = useState<string | null>(null)

  const save = () => {
    const h = readHeightInput(unit, cm, feet, inches)
    if (!h.ok) return setError(h.error)
    void attempt(async () => {
      await saveProfile({ gender: gender === 'none' ? undefined : gender, height: h.height })
      onClose()
    })
  }
  const typed = (set: (t: string) => void) => (e: React.ChangeEvent<HTMLInputElement>) => (set(e.target.value), setError(null))

  return (
    <Sheet title="About you" onClose={onClose}>
      <p className="mb-1 px-1 text-[13px] text-label-2 uppercase">Gender</p>
      <div className="mb-4">
        <Segmented label="Gender" options={GENDER_OPTIONS} value={gender} onChange={setGender} />
      </div>
      <label className="mb-1 block px-1 text-[13px] text-label-2 uppercase" htmlFor={`${id}-h`}>
        Height
      </label>
      {unit === 'kg' ? (
        <div className="flex items-center gap-2">
          <input id={`${id}-h`} inputMode="decimal" enterKeyHint="done" placeholder="–" value={cm} onChange={typed(setCm)} className={fieldClass} />
          <span className="text-[17px] text-label-2">cm</span>
        </div>
      ) : (
        <div className="flex items-center gap-2">
          <input id={`${id}-h`} inputMode="numeric" enterKeyHint="next" placeholder="–" value={feet} onChange={typed(setFeet)} className={fieldClass} aria-label="Feet" />
          <span className="text-[17px] text-label-2">ft</span>
          <input inputMode="decimal" enterKeyHint="done" placeholder="–" value={inches} onChange={typed(setInches)} className={fieldClass} aria-label="Inches" />
          <span className="text-[17px] text-label-2">in</span>
        </div>
      )}
      <p className="mt-1 mb-2 min-h-5 px-1 text-[13px] text-danger">{error}</p>
      <p className="mb-3 px-1 text-[13px] text-label-2">Included when you share workouts with AI, so its feedback can take them into account. Leave blank to keep them out.</p>
      <Button className="mb-2" onClick={save}>
        Save
      </Button>
    </Sheet>
  )
}
