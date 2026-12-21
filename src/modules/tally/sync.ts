import { TALLY_FORMAT, type TallyState } from './core'
import type { Op } from './ops'

export interface TallyDoc { version: number; state: TallyState }

/** Where the shared document lives. */
export interface Transport {
  /** 0 if there is no document. */
  version(): Promise<number>
  load(): Promise<TallyDoc | null>
  /** Saves over `version` and nothing else. False if someone saved in between. */
  save(state: TallyState, version: number): Promise<boolean>
}

export interface Snapshot {
  status: 'loading' | 'ready' | 'missing' | 'failed'
  /** The saved document with unsaved changes applied. */
  state: TallyState | null
  readOnly: boolean
  error: string | null
}

const ATTEMPTS = 5

/**
 * Edits Tally's document alongside Tally itself. Changes show at once, then are applied to the
 * latest saved version and written only if that version is still current. Nothing is ever merged
 * from an old copy, so other people's edits, notes and settings can't be lost.
 */
export function createSync(transport: Transport) {
  let doc: TallyDoc | null = null
  let ops: Op[] = []
  let snapshot: Snapshot = { status: 'loading', state: null, readOnly: false, error: null }
  const listeners = new Set<() => void>()
  let queue: Promise<void> = Promise.resolve()

  const update = (patch: Partial<Snapshot> = {}) => {
    snapshot = {
      ...snapshot,
      state: doc && ops.reduce((state, op) => op(state), doc.state),
      readOnly: doc !== null && doc.state.version !== TALLY_FORMAT,
      ...patch,
    }
    listeners.forEach((fn) => fn())
  }
  /** One network job at a time, so reads and writes can't cross. */
  const enqueue = (job: () => Promise<void>) => (queue = queue.then(job))

  async function load() {
    doc = await transport.load()
    update({ status: doc ? 'ready' : 'missing', error: null })
  }

  async function save() {
    for (let attempt = 0; ops.length && attempt < ATTEMPTS; attempt++) {
      if (!doc || snapshot.readOnly) break
      const count = ops.length
      const next = ops.slice(0, count).reduce((state, op) => op(state), doc.state)
      if (next === doc.state || (await transport.save(next, doc.version))) {
        if (next !== doc.state) doc = { state: next, version: doc.version + 1 }
        ops = ops.slice(count)
        update({ error: null })
        attempt = -1
      } else {
        await load()
      }
    }
    if (ops.length) throw new Error('Too many conflicts')
  }

  const refresh = () => enqueue(async () => {
    try {
      if (!doc || (await transport.version()) !== doc.version) await load()
      else if (snapshot.error) update({ error: null })
    } catch {
      update(doc ? { error: 'Can’t reach Tally. Showing your tasks from earlier.' } : { status: 'failed' })
    }
  })

  return {
    get: () => snapshot,
    subscribe(fn: () => void) {
      listeners.add(fn)
      return () => { listeners.delete(fn) }
    },
    refresh,
    hasUnsaved: () => ops.length > 0,
    apply(op: Op) {
      if (!doc || snapshot.readOnly) return
      ops = [...ops, op]
      update()
      void enqueue(async () => {
        try {
          await save()
        } catch {
          // The save may or may not have arrived. Don't repeat it: show what is really there.
          ops = []
          await load().catch(() => {})
          update({ error: 'Your last change may not have been saved. Check it below.' })
        }
      })
    },
  }
}

export type TallySync = ReturnType<typeof createSync>
