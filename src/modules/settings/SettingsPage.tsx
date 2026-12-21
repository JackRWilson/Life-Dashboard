import { ArrowDown, ArrowUp, Download, ExternalLink } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useAuth } from '@/core/auth'
import { toKey } from '@/core/dates'
import { MODULES } from '@/core/modules'
import { localKeys, useStore } from '@/core/store'
import { isSupabaseConfigured } from '@/core/supabase'
import { themeStore } from '@/core/theme'
import { useLayout } from '@/modules/dashboard/widgets'
import { useHabits } from '@/modules/habits'
import { Card, Check, PageHeader, Segmented } from '@/ui/ui'

function Row({ title, detail, children }: { title: string; detail?: ReactNode; children?: ReactNode }) {
  return (
    <li>
      <div className="grow"><b>{title}</b>{detail && <p className="muted">{detail}</p>}</div>
      {children}
    </li>
  )
}

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="Settings" />
      <div className="settings">
        <Appearance />
        <DashboardSettings />
        <Account />
        <Connections />
        <Data />
      </div>
    </>
  )
}

function Appearance() {
  const theme = useStore(themeStore)
  return (
    <Card title="Appearance">
      <ul className="rows settings-rows">
        <Row title="Theme" detail="System follows your device.">
          <Segmented label="Theme" value={theme} onChange={themeStore.set} options={[
            { value: 'system', label: 'System' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' },
          ]} />
        </Row>
      </ul>
    </Card>
  )
}

function DashboardSettings() {
  const { all, visible, isVisible, setVisible, step, reset } = useLayout()
  return (
    <Card title="Dashboard widgets" aside={<button className="btn quiet" onClick={reset}>Reset layout</button>}>
      <ul className="rows">
        {all.map((w) => {
          const at = visible.indexOf(w)
          return (
            <li key={w.id}>
              <Check checked={isVisible(w.id)} label={`Show ${w.name}`} onChange={() => setVisible(w.id, !isVisible(w.id))} />
              <span className="grow">{w.name}</span>
              <button className="icon-btn" aria-label={`Move ${w.name} up`} disabled={at < 1} onClick={() => step(w.id, -1)}><ArrowUp size={16} /></button>
              <button className="icon-btn" aria-label={`Move ${w.name} down`} disabled={at < 0 || at === visible.length - 1} onClick={() => step(w.id, 1)}><ArrowDown size={16} /></button>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}

function Account() {
  const auth = useAuth()
  return (
    <Card title="Account">
      <ul className="rows settings-rows">
        {!isSupabaseConfigured ? (
          <Row title="Sign-in is not set up" detail="Your habits are saved in this browser only. Add a Supabase project to sync them between devices; the README has the steps." />
        ) : auth.status === 'signed-in' ? (
          <Row title={auth.user?.email ?? 'Signed in'} detail="Your habits sync to your account.">
            <button className="btn" onClick={auth.signOut}>Sign out</button>
          </Row>
        ) : (
          <Row title="Not signed in" detail="Sign in to sync your habits between devices.">
            <button className="btn primary" disabled={auth.status === 'loading'} onClick={auth.signIn}>Sign in with Google</button>
          </Row>
        )}
      </ul>
      {auth.error && <p className="error-text" role="alert">{auth.error}</p>}
    </Card>
  )
}

function Connections() {
  return (
    <Card title="Connected apps">
      <ul className="rows settings-rows">
        {MODULES.filter((m) => m.standaloneUrl).map((m) => (
          <Row key={m.id} title={m.name} detail="Not connected yet. The dashboard shows sample data.">
            <a className="btn" href={m.standaloneUrl} target="_blank" rel="noreferrer">Open app<ExternalLink size={16} aria-hidden /></a>
          </Row>
        ))}
        <Row title="Garmin" detail="Not connected yet. Sync status and history import will appear here." />
      </ul>
    </Card>
  )
}

function Data() {
  const { habits, logs, sample } = useHabits()
  const [confirming, setConfirming] = useState(false)

  const download = () => {
    const local = Object.fromEntries(localKeys().map((k) => [k, JSON.parse(localStorage.getItem(k) ?? 'null') as unknown]))
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), habits, logs, local }, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = Object.assign(document.createElement('a'), { href: url, download: `life-dashboard-${toKey(new Date())}.json` })
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  const reset = () => {
    for (const k of localKeys()) localStorage.removeItem(k)
    location.reload()
  }

  return (
    <Card title="Data">
      <ul className="rows settings-rows">
        <Row title="Export" detail={`A JSON file with your ${sample ? 'sample ' : ''}habits, their history and your settings.`}>
          <button className="btn" onClick={download}><Download size={16} aria-hidden />Download</button>
        </Row>
        <Row title="Reset this browser" detail={confirming
          ? 'This deletes the settings, tasks and habits saved in this browser. Habits synced to an account stay there. Tally, Tempo and Plateful are not affected.'
          : 'Start over with the sample data and the default layout.'}>
          {confirming ? (
            <div className="actions">
              <button className="btn" onClick={() => setConfirming(false)}>Cancel</button>
              <button className="btn danger" onClick={reset}>Reset</button>
            </div>
          ) : <button className="btn" onClick={() => setConfirming(true)}>Reset</button>}
        </Row>
      </ul>
    </Card>
  )
}
