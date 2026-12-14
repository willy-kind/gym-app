import { useRef, useState } from 'react'
import { countOf } from '../../lib/format'
import { ListGroup } from '../../components/List'
import { Button } from '../../components/Button'
import { Sheet } from '../../components/Sheet'
import { shareFile } from '../../components/shareFile'
import { exportAll, restoreAll } from '../../db/backup'
import { getActiveSession } from '../../db/sessions'
import { backupCounts, backupFileName, createBackup, parseBackup, serializeBackup, type BackupFile } from '../../lib/backup'
import { formatClock, formatDay } from '../../lib/date'
import { clearRest } from '../session/restTimerStore'
import { updateSettings, useSettings } from '../settings/settingsStore'

type Prepared = { file: File; counts: ReturnType<typeof backupCounts> }
type Pending = { backup: BackupFile; activeHere: boolean }

/** Export everything to a JSON file via the share sheet, or restore one (with confirmation). */
export function BackupSection() {
  const { lastBackupAt } = useSettings()
  const fileInput = useRef<HTMLInputElement>(null)
  const [prepared, setPrepared] = useState<Prepared | null>(null)
  const [pending, setPending] = useState<Pending | null>(null)
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null)
  const [busy, setBusy] = useState(false)

  const prepare = async () => {
    setBusy(true)
    setMessage(null)
    try {
      const now = Date.now()
      const data = await exportAll()
      const json = serializeBackup(createBackup(data, now))
      setPrepared({ file: new File([json], backupFileName(now), { type: 'application/json' }), counts: backupCounts(data) })
    } catch (e) {
      setMessage({ text: `Couldn’t read the data: ${e instanceof Error ? e.message : String(e)}`, error: true })
    } finally {
      setBusy(false)
    }
  }

  // Called straight from the tap: iOS only opens the share sheet from a user gesture.
  const share = async (p: Prepared) => {
    try {
      if (!(await shareFile(p.file))) return // share sheet cancelled
      updateSettings({ lastBackupAt: Date.now() })
      setPrepared(null)
      setMessage({ text: `Backup saved: ${p.file.name}` })
    } catch (e) {
      setMessage({ text: `Couldn’t save the backup: ${e instanceof Error ? e.message : String(e)}`, error: true })
    }
  }

  const pick = async (file: File | undefined) => {
    if (!file) return
    setMessage(null)
    let text: string
    try {
      text = await file.text()
    } catch {
      return setMessage({ text: 'Couldn’t read that file.', error: true })
    }
    const result = parseBackup(text)
    if (!result.ok) return setMessage({ text: result.error, error: true })
    setPending({ backup: result.backup, activeHere: (await getActiveSession()) !== undefined })
  }

  const restore = async (backup: BackupFile) => {
    setBusy(true)
    try {
      await restoreAll(backup.data)
      clearRest()
      setPending(null)
      const c = backupCounts(backup.data)
      setMessage({ text: `Restored ${countOf(c.sessions, 'workout')} and ${countOf(c.programs, 'program')}.` })
    } catch (e) {
      setMessage({ text: `Restore failed; nothing was changed. ${e instanceof Error ? e.message : String(e)}`, error: true })
    } finally {
      setBusy(false)
    }
  }

  const exportedAt = pending ? Date.parse(pending.backup.exportedAt) : NaN

  return (
    <>
      <ListGroup header="Backup">
        <li className="px-4 pt-3 pb-4">
          <p className="text-[17px]">
            {lastBackupAt ? `Last backup: ${formatDay(lastBackupAt)}, ${formatClock(lastBackupAt)}` : 'No backup made from this phone yet.'}
          </p>
          <p className="mb-3 text-[13px] text-label-2">Your data only lives on this phone. Export a backup regularly and keep it in Files or iCloud Drive.</p>
          <div className="flex flex-col gap-2">
            {prepared ? (
              <Button onClick={() => void share(prepared)}>Save or share backup</Button>
            ) : (
              <Button onClick={() => void prepare()} disabled={busy}>
                Export backup
              </Button>
            )}
            <Button variant="secondary" disabled={busy} onClick={() => fileInput.current?.click()}>
              Restore from backup…
            </Button>
          </div>
          <input
            ref={fileInput}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              void pick(e.target.files?.[0])
              e.target.value = '' // allow picking the same file again
            }}
          />
          {prepared && (
            <p className="mt-2 text-[13px] text-label-2">
              Ready: {countOf(prepared.counts.sessions, 'workout')}, {countOf(prepared.counts.sets, 'set')}, {countOf(prepared.counts.programs, 'program')}. Tap above, then “Save to Files”.
            </p>
          )}
        </li>
      </ListGroup>
      {message && <p className={`mb-4 px-1 text-[15px] ${message.error ? 'text-danger' : 'text-label-2'}`}>{message.text}</p>}

      {pending && (
        <Sheet title="Restore backup?" onClose={() => setPending(null)}>
          <p className="mb-2 px-1">
            Backup from {Number.isNaN(exportedAt) ? 'an unknown date' : `${formatDay(exportedAt)}, ${formatClock(exportedAt)}`}:
          </p>
          <p className="mb-3 px-1 text-label-2">
            {(() => {
              const c = backupCounts(pending.backup.data)
              return [
                countOf(c.sessions, 'workout'),
                countOf(c.sets, 'set'),
                countOf(c.programs, 'program'),
                countOf(c.exercises, 'exercise'),
                c.measurements !== null && countOf(c.measurements, 'body measurement'),
              ]
                .filter(Boolean)
                .join(' · ')
            })()}
          </p>
          {(pending.backup.data.measurements === undefined || pending.backup.data.profile === undefined) && (
            <p className="mb-3 px-1 text-label-2">This backup is from an older version of the app. Body measurements and your profile that it doesn’t contain are kept as they are on this phone.</p>
          )}
          <p className="mb-4 px-1 font-semibold text-danger">
            Everything on this phone will be replaced by this backup{pending.activeHere ? ', including the workout in progress' : ''}. This can’t be undone.
          </p>
          <Button variant="danger" className="mb-2" disabled={busy} onClick={() => void restore(pending.backup)}>
            Replace all data
          </Button>
        </Sheet>
      )}
    </>
  )
}
