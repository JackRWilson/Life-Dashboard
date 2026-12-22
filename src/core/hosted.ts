import { matchMediaWithTheme } from './theme'

/**
 * Runs an app that was written as its own web page inside an element of this one.
 *
 * The app gets stand-ins for `window` and `document`:
 *  - <html>, <body> and every lookup mean the app's own element, so it can't touch the dashboard.
 *  - Scrolling and sizes are the real page's.
 *  - Events and animation frames only arrive while the app is on screen, so its keyboard
 *    shortcuts don't fire elsewhere. It keeps its state when you leave and come back.
 */

export interface HostedEnv {
  window: unknown
  document: unknown
  addEventListener: typeof window.addEventListener
  removeEventListener: typeof window.removeEventListener
  requestAnimationFrame: typeof window.requestAnimationFrame
  cancelAnimationFrame: typeof window.cancelAnimationFrame
  matchMedia: typeof window.matchMedia
  location: Location
  history: History
  self: unknown
}

export interface HostedPage {
  page: string
  html: string
  metas: string
  run(env: HostedEnv): void | Promise<void>
}

export interface HostedApp {
  /** Runs the app without showing it, e.g. so widgets can use its data. Showing it does this too. */
  start(): void | Promise<void>
  show(parent: HTMLElement): void
  hide(): void
  /** What the app put on its window. */
  exports: Record<PropertyKey, unknown>
  /** For apps that keep the current page in location.hash. */
  hash: string
  /** Called when the app itself goes to another page. */
  onHash: ((hash: string, replace: boolean) => void) | null
  /**
   * Shows one of the app's elements somewhere else on the page, such as Orbit's bottom bar, while the
   * app is on screen. The app still finds it. Returns a function that puts it back.
   */
  lend(selector: string, into: HTMLElement): () => void
}

type Listener = EventListenerOrEventListenerObject
type Options = boolean | AddEventListenerOptions | undefined

/** Needed even while hidden: saved data changed in another tab, or the browser tab is closing. */
const ALWAYS = new Set(['storage', 'pagehide', 'pageshow', 'beforeunload'])
/** Read from the real <html>, because the real page is what scrolls. */
const PAGE_SIZES = new Set(['scrollHeight', 'scrollWidth', 'clientHeight', 'clientWidth', 'scrollTop', 'scrollLeft'])

const isPlainFunction = (v: unknown): v is (...args: unknown[]) => unknown => typeof v === 'function' && !/^class\b|^function [A-Z]/.test(String(v))
const read = (target: object, key: PropertyKey) => {
  const value: unknown = Reflect.get(target, key, target)
  return isPlainFunction(value) ? value.bind(target) : value
}

const media = { matchMedia: matchMediaWithTheme }

/**
 * `globals` are added to the app's window, e.g. libraries it expects to find there.
 * `ownHash`: the app uses location.hash for its pages. It gets one of its own, so the dashboard's
 * router stays in charge of the address bar.
 */
export function hostApp({ page, html, metas, run }: HostedPage, globals: Record<string, unknown>, { ownHash = false, takeFocus = true } = {}): HostedApp {
  const host = document.createElement('div')
  host.dataset.hosted = page
  host.tabIndex = -1
  host.innerHTML = html
  const head = document.createElement('div')
  head.innerHTML = metas

  let active = false
  let started = false
  let waiting: FrameRequestCallback[] = []
  const focusListeners = new Set<EventListener>()
  const hashListeners = new Set<EventListener>()
  const isPage = (node: unknown) => node === document.body || node === document.documentElement

  /** With nothing focused, key events belong to <body>, which is the host as far as the app knows. */
  const localEvent = (e: Event) => !isPage(e.target) ? e
    : new Proxy(e, { get: (t, key) => (key === 'target' ? host : read(t, key)), set: (t, key, v) => Reflect.set(t, key, v, t) })

  function events(target: EventTarget) {
    const wrapped = new Map<string, Map<Listener, EventListener>>()
    const slot = (type: string, options: Options) => `${type} ${typeof options === 'object' ? Boolean(options.capture) : Boolean(options)}`
    return {
      addEventListener(type: string, fn: Listener | null, options?: Options) {
        if (!fn) return
        const key = slot(type, options)
        const list = wrapped.get(key) ?? new Map<Listener, EventListener>()
        if (list.has(fn)) return
        const listener: EventListener = (e) => {
          if (!active && !ALWAYS.has(type)) return
          const event = localEvent(e)
          if (typeof fn === 'function') fn.call(target, event)
          else fn.handleEvent(event)
        }
        wrapped.set(key, list.set(fn, listener))
        if (type === 'focus') focusListeners.add(listener)
        if (type === 'hashchange' && ownHash) {
          hashListeners.add(listener)
          return
        }
        target.addEventListener(type, listener, options)
      },
      removeEventListener(type: string, fn: Listener | null, options?: Options) {
        const list = wrapped.get(slot(type, options))
        const listener = fn && list?.get(fn)
        if (!listener) return
        list!.delete(fn)
        focusListeners.delete(listener)
        hashListeners.delete(listener)
        target.removeEventListener(type, listener, options)
      },
    }
  }

  const frames = {
    requestAnimationFrame(fn: FrameRequestCallback) {
      if (active) return window.requestAnimationFrame(fn)
      return -waiting.push(fn)
    },
    cancelAnimationFrame(id: number) {
      if (id < 0) waiting[-id - 1] = () => {}
      else window.cancelAnimationFrame(id)
    },
  }

  // The app marks its page transitions with data-vt, and those styles need the real <html>.
  const dataOf = (key: PropertyKey) => (key === 'vt' ? document.documentElement : host).dataset
  const dataset = new Proxy(host.dataset, {
    get: (_, key) => Reflect.get(dataOf(key), key),
    set: (_, key, value) => Reflect.set(dataOf(key), key, value),
    has: (_, key) => Reflect.has(dataOf(key), key),
    deleteProperty: (_, key) => Reflect.deleteProperty(dataOf(key), key),
  })
  const rootElement = new Proxy(host, {
    get: (_, key) => (key === 'dataset' ? dataset : read(PAGE_SIZES.has(String(key)) ? document.documentElement : host, key)),
    set: (_, key, value) => Reflect.set(host, key, value, host),
  })

  /** Elements shown elsewhere for now (lend), still part of the app. */
  const lent = new Set<Element>()
  const inLent = (selector: string) => {
    for (const el of lent) {
      const hit = el.matches(selector) ? el : el.querySelector(selector)
      if (hit) return hit
    }
    return null
  }
  const find = (selector: string) => host.querySelector(selector) ?? inLent(selector) ?? head.querySelector(selector)
  /** The real <head>, except that tab icons stay the app's own: Orbit's icon is the one in the tab. */
  const isIcon = (n: unknown) => n instanceof HTMLLinkElement && /\bicon\b/.test(n.rel)
  const headProxy = new Proxy(document.head, {
    get(target, key) {
      if (key === 'append' || key === 'appendChild') {
        return (...nodes: Node[]) => {
          for (const n of nodes) (isIcon(n) ? head : target).append(n)
          return nodes[0]
        }
      }
      return read(target, key)
    },
  })
  const ownDocument: Record<PropertyKey, unknown> = {
    ...events(document),
    head: headProxy,
    body: host,
    documentElement: rootElement,
    querySelector: find,
    querySelectorAll: (selector: string) => {
      if (!lent.size) return host.querySelectorAll(selector)
      const all = [...host.querySelectorAll(selector)]
      for (const el of lent) all.push(...(el.matches(selector) ? [el] : []), ...el.querySelectorAll(selector))
      return all as unknown as NodeListOf<Element>
    },
    getElementById: (id: string) => find(`#${CSS.escape(id)}`),
  }
  const documentProxy = new Proxy(document, {
    get(_, key) {
      if (key in ownDocument) return ownDocument[key]
      if (key === 'activeElement') return isPage(document.activeElement) ? host : document.activeElement
      if (key === 'hidden') return !active || document.hidden
      if (key === 'visibilityState') return active ? document.visibilityState : 'hidden'
      return read(document, key)
    },
    // The dashboard sets the tab title.
    set: (_, key, value) => key === 'title' || Reflect.set(document, key, value, document),
  })

  let hash = ''
  /** Pages before this one, and how many of them are entries in the browser's history. */
  const past: string[] = []
  let steps = 0
  function setHash(next: string) {
    next = next && !next.startsWith('#') ? `#${next}` : next
    if (next === '#') next = ''
    if (next === hash) return false
    hash = next
    // Browsers report the change after the current code has finished.
    if (started) setTimeout(() => hashListeners.forEach((fn) => fn(new Event('hashchange'))))
    return true
  }
  function goTo(next: string, replace = false) {
    const from = hash
    if (!setHash(next)) return
    if (!replace) past.push(from)
    if (!active) return
    if (!replace) steps++
    app.onHash?.(hash, replace)
  }
  const isHash = (url: unknown): url is string => typeof url === 'string' && url.startsWith('#')
  const history: History = !ownHash ? window.history : new Proxy(window.history, {
    get(target, key) {
      if (key === 'pushState') {
        return (state: unknown, title: string, url?: string) => {
          if (!isHash(url)) return target.pushState(state, title, url)
          // Unlike setting location.hash, this makes no hashchange event.
          hash = url
          steps++
          app.onHash?.(url, false)
        }
      }
      if (key === 'back') {
        return () => {
          // Only go back in the browser while that stays inside this app.
          if (steps > 0) target.back()
          else goTo(past.pop() ?? '', true)
        }
      }
      return read(target, key)
    },
  })
  const location: Location = !ownHash ? window.location : new Proxy({} as Location, {
    // Not a stand-in for the real one, whose methods can't be replaced.
    get(_, key) {
      if (key === 'hash') return hash
      if (key === 'replace') return (url: string) => (isHash(url) ? goTo(url, true) : window.location.replace(url))
      return read(window.location, key)
    },
    set(_, key, value) {
      if (key === 'hash') goTo(String(value))
      else Reflect.set(window.location, key, value, window.location)
      return true
    },
  })
  if (ownHash) {
    host.addEventListener('click', (e) => {
      const link = (e.target as Element).closest('a[href^="#"]')
      if (!link || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
      e.preventDefault()
      goTo(link.getAttribute('href')!)
    })
  }

  const ownWindow: Record<PropertyKey, unknown> = { ...globals, ...events(window), ...frames, ...media, document: documentProxy, location, history }
  const windowProxy = new Proxy(window, {
    get: (_, key) => (key in ownWindow ? ownWindow[key] : read(window, key)),
    set(_, key, value) {
      ownWindow[key] = value
      return true
    },
    has: (_, key) => key in ownWindow || key in window,
  })
  ownWindow.window = windowProxy
  ownWindow.self = windowProxy

  const app: HostedApp = {
    exports: ownWindow,
    onHash: null,
    lend(selector, into) {
      const el = host.querySelector(selector)
      if (!el) return () => {}
      const spot = document.createComment(selector)
      el.replaceWith(spot)
      // Wrapped in an element marked as the app's, so its styles still apply.
      const wrap = document.createElement('div')
      wrap.dataset.hosted = page
      wrap.className = 'lent'
      wrap.append(el)
      into.append(wrap)
      lent.add(el)
      return () => {
        lent.delete(el)
        if (spot.isConnected) spot.replaceWith(el)
        else host.append(el)
        wrap.remove()
      }
    },
    get hash() { return hash },
    set hash(next) {
      const from = hash
      if (!setHash(next)) return
      if (hash === past.at(-1)) {
        past.pop()
        steps = Math.max(0, steps - 1)
      } else past.push(from)
    },
    start() {
      if (started) return
      started = true
      return run({ ...events(window), ...frames, ...media, window: windowProxy, self: windowProxy, document: documentProxy, location, history })
    },
    show(parent) {
      parent.append(host)
      active = true
      steps = 0
      if (takeFocus) host.focus({ preventScroll: true })
      if (!started) return void app.start()
      const callbacks = waiting
      waiting = []
      callbacks.forEach((fn) => window.requestAnimationFrame(fn))
      // As if coming back to the app's tab: it checks for changes made elsewhere.
      focusListeners.forEach((fn) => fn(new Event('focus')))
    },
    hide() {
      // An open dialog would come back broken, outside the browser's top layer.
      host.querySelectorAll('dialog[open]').forEach((d) => (d as HTMLDialogElement).close())
      active = false
      host.remove()
    },
  }
  return app
}
