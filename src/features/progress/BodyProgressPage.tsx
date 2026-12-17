import { useState } from 'react'
import { Page } from '../../components/Page'
import { Button } from '../../components/Button'
import { ButtonRow, ListGroup } from '../../components/List'
import { Segmented } from '../../components/Segmented'
import { useNow } from '../../components/useNow'
import { listMeasurements } from '../../db/measurements'
import type { Measurement } from '../../db/types'
import { useLiveQuery } from '../../db/useLiveQuery'
import { formatDay } from '../../lib/date'
import { bodyWeightToDisplay, cmToDisplay, formatBodyWeight, formatMeasurement, formatWaist, latestValues, lengthUnitFor, measurementSeries } from '../../lib/measurements'
import { filterRange, RANGES, type RangeKey } from '../../lib/progress'
import { useUnit } from '../settings/settingsStore'
import { LineChartCard, type ChartPoint } from './LineChartCard'
import { MeasurementSheet, type MeasureKind } from './MeasurementSheet'
import { ProfileSheet } from './ProfileSheet'
import { getProfile } from '../../db/profile'
import { formatProfile } from '../../lib/profile'

type Entry = Measurement & { id: number }

function signed(n: number, unitLabel: string) {
  const r = Math.round(n * 10) / 10
  if (r === 0) return 'no change'
  return `${r > 0 ? '+' : '−'}${Math.abs(r)} ${unitLabel}`
}

/** Latest value, and the change from the first to the last point in the range. */
function summary(points: ChartPoint[], format: (v: number) => string, unitLabel: string): string | null {
  if (points.length === 0) return null
  const last = points.at(-1)!
  const parts = [`Latest ${format(last.value)} (${formatDay(last.date)})`]
  if (points.length > 1) parts.push(`${signed(last.value - points[0]!.value, unitLabel)} in this period`)
  return parts.join(' · ')
}

/** Body weight and waist over time, and every entry (tap to edit). */
export default function BodyProgressPage() {
  const list = useLiveQuery(listMeasurements, [])
  const profile = useLiveQuery(getProfile, [])
  const [editProfile, setEditProfile] = useState(false)
  const [range, setRange] = useState<RangeKey>('6m')
  const [sheet, setSheet] = useState<{ entry?: Entry; kind?: MeasureKind } | null>(null)
  const now = useNow(60_000)
  const unit = useUnit()
  const lu = lengthUnitFor(unit)
  const back = { to: '/progress', label: 'Progress' }

  if (list === undefined || profile === undefined) return <Page title="Body" back={back} />

  const inRange = filterRange(list, range, now)
  const weightPoints: ChartPoint[] = measurementSeries(inRange, 'bodyWeight').map((p) => ({
    date: p.date,
    value: bodyWeightToDisplay(p.value, unit),
    label: formatBodyWeight(p.value, unit),
  }))
  const waistPoints: ChartPoint[] = measurementSeries(inRange, 'waist').map((p) => ({ date: p.date, value: cmToDisplay(p.value, lu), label: formatWaist(p.value, unit) }))
  const showWeight = (v: number) => `${Number(v.toFixed(1))} ${unit}`
  const showWaist = (v: number) => `${Number(v.toFixed(1))} ${lu}`

  return (
    <Page title="Body" back={back}>
      <ListGroup header="About you">
        <ButtonRow title="Gender & height" detail={formatProfile(profile, unit)} onClick={() => setEditProfile(true)} />
      </ListGroup>
      {list.length === 0 ? (
        <p className="mb-6 px-1 text-label-2">Log your body weight and waist (separately, whenever you measure) to see them charted here. Measuring at the same time of day (e.g. in the morning) gives the clearest trend.</p>
      ) : (
        <>
          <div className="mb-4">
            <Segmented label="Time range" options={RANGES.map((r) => ({ value: r.key, label: r.label }))} value={range} onChange={setRange} />
          </div>
          <LineChartCard title="Body weight" points={weightPoints} summary={summary(weightPoints, showWeight, unit)} formatValue={showWeight} emptyText="No body weight in this period." />
          <LineChartCard title="Waist" points={waistPoints} summary={summary(waistPoints, showWaist, lu)} formatValue={showWaist} emptyText="No waist measurement in this period." />
          <ListGroup header="Entries" footer="Tap an entry to edit or delete it.">
            {[...list].reverse().map((m) => (
              <ButtonRow key={m.id} title={formatDay(m.date)} detail={formatMeasurement(m, unit)} onClick={() => setSheet({ entry: m })} />
            ))}
          </ListGroup>
        </>
      )}
      {/* Two primary actions in the thumb zone: weight and waist are logged separately. */}
      <div className="sticky bottom-0 -mx-4 flex gap-2 bg-gradient-to-t from-bg via-bg/95 to-transparent px-4 pt-6 pb-3">
        <Button onClick={() => setSheet({ kind: 'bodyWeight' })}>Log weight</Button>
        <Button onClick={() => setSheet({ kind: 'waist' })}>Log waist</Button>
      </div>
      {editProfile && <ProfileSheet profile={profile} onClose={() => setEditProfile(false)} />}
      {sheet && <MeasurementSheet entry={sheet.entry} kind={sheet.kind} latest={latestValues(list)} onClose={() => setSheet(null)} />}
    </Page>
  )
}
