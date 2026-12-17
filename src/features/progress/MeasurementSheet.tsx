import { useState } from 'react'
import { Sheet } from '../../components/Sheet'
import { Button } from '../../components/Button'
import { StepperInput } from '../../components/StepperInput'
import { attempt } from '../../components/attempt'
import { addMeasurement, deleteMeasurement, updateMeasurement } from '../../db/measurements'
import type { Measurement } from '../../db/types'
import {
  BODY_WEIGHT_KG,
  WAIST_CM,
  bodyWeightInputText,
  bodyWeightToDisplay,
  cmToDisplay,
  lengthUnitFor,
  measurementDate,
  parseMeasureText,
  readMeasurementInput,
  toDateInput,
  waistInputText,
} from '../../lib/measurements'
import { useUnit } from '../settings/settingsStore'

const parse = (t: string) => parseMeasureText(t) ?? null
const show = (v: number) => String(Number(v.toFixed(2)))

export type MeasureKind = 'bodyWeight' | 'waist'

const NEW_TITLES: Record<MeasureKind, string> = { bodyWeight: 'Log weight', waist: 'Log waist' }

/**
 * Log body weight or waist (one at a time), or edit/delete an entry. A new
 * entry is prefilled with your latest value. Editing shows the values the entry has.
 */
export function MeasurementSheet({
  entry,
  kind = 'bodyWeight',
  latest,
  onClose,
}: {
  /** The entry to edit; a new one when absent. */
  entry?: Measurement & { id: number }
  /** What a new entry logs. */
  kind?: MeasureKind
  latest: { bodyWeight?: number; waist?: number }
  onClose: () => void
}) {
  const unit = useUnit()
  const lu = lengthUnitFor(unit)
  const start = entry ?? { [kind]: latest[kind] }
  const showWeight = entry ? entry.bodyWeight !== undefined : kind === 'bodyWeight'
  const showWaist = entry ? entry.waist !== undefined : kind === 'waist'
  const [today] = useState(() => toDateInput(Date.now()))
  const [date, setDate] = useState(entry ? toDateInput(entry.date) : today)
  const [weight, setWeight] = useState(bodyWeightInputText(start.bodyWeight, unit))
  const [waist, setWaist] = useState(waistInputText(start.waist, unit))
  const [error, setError] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const save = () => {
    if (weight.trim() === '' && waist.trim() === '') {
      return setError(entry ? 'Enter a value, or delete the entry.' : showWeight ? 'Enter your body weight.' : 'Enter your waist.')
    }
    const input = readMeasurementInput(showWeight ? weight : '', showWaist ? waist : '', unit)
    if (!input.ok) return setError(input.error)
    const now = Date.now()
    // Editing without changing the day keeps the original time.
    const when = entry && date === toDateInput(entry.date) ? entry.date : measurementDate(date, now)
    if (when === null) return setError('Pick a date.')
    if (when > now + 60_000) return setError('The date can’t be in the future.')
    const fields = { date: when, bodyWeight: input.bodyWeight, waist: input.waist }
    void attempt(async () => {
      if (entry) await updateMeasurement(entry.id, fields)
      else await addMeasurement(fields)
      onClose()
    })
  }

  return (
    <Sheet title={entry ? 'Edit measurement' : NEW_TITLES[kind]} onClose={onClose}>
      <label className="mb-1 block px-1 text-[13px] text-label-2 uppercase" htmlFor="measure-date">
        Date
      </label>
      <input
        id="measure-date"
        type="date"
        value={date}
        max={today}
        onChange={(e) => (setDate(e.target.value), setError(null))}
        className="mb-3 min-h-12 w-full rounded-xl bg-surface-2 px-4 text-[17px] outline-none"
      />
      <div className={`mb-1 grid gap-2 ${showWeight && showWaist ? 'grid-cols-2' : 'grid-cols-1'}`}>
        {showWeight && (
          <StepperInput
            label="Body weight"
            unit={unit}
            text={weight}
            onText={(t) => (setWeight(t), setError(null))}
            parse={parse}
            format={show}
            step={unit === 'kg' ? 0.1 : 0.2}
            min={bodyWeightToDisplay(BODY_WEIGHT_KG.min, unit)}
            max={bodyWeightToDisplay(BODY_WEIGHT_KG.max, unit)}
            inputMode="decimal"
            placeholder="–"
          />
        )}
        {showWaist && (
          <StepperInput
            label="Waist"
            unit={lu}
            text={waist}
            onText={(t) => (setWaist(t), setError(null))}
            parse={parse}
            format={show}
            step={lu === 'cm' ? 0.5 : 0.25}
            min={cmToDisplay(WAIST_CM.min, lu)}
            max={cmToDisplay(WAIST_CM.max, lu)}
            inputMode="decimal"
            placeholder="–"
          />
        )}
      </div>
      <p className="mb-2 min-h-5 px-1 text-[13px] text-danger">{error}</p>
      {!entry && start[kind] !== undefined && <p className="mb-3 px-1 text-[13px] text-label-2">Filled in with your last value.</p>}
      <Button className="mb-2" onClick={save}>
        Save
      </Button>
      {entry &&
        (confirmDelete ? (
          <Button
            variant="danger"
            className="mb-2"
            onClick={() =>
              void attempt(async () => {
                await deleteMeasurement(entry.id)
                onClose()
              })
            }
          >
            Tap again to delete
          </Button>
        ) : (
          <Button variant="danger" className="mb-2" onClick={() => setConfirmDelete(true)}>
            Delete entry
          </Button>
        ))}
    </Sheet>
  )
}
