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
}

export interface HostedPage {
  page: string
  html: string
  metas: string
  run(env: HostedEnv): void
}

export interface HostedApp {
  show(parent: HTMLElement): void
  hide(): void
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

/** `globals` are added to the app's window, e.g. libraries it expects to find there. */
export function hostApp({ page, html, metas, run }: HostedPage, globals: Record<string, unknown>): HostedApp {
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
        target.addEventListener(type, listener, options)
      },
      removeEventListener(type: string, fn: Listener | null, options?: Options) {
        const list = wrapped.get(slot(type, options))
        const listener = fn && list?.get(fn)
        if (!listener) return
        list!.delete(fn)
        focusListeners.delete(listener)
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

  const find = (selector: string) => host.querySelector(selector) ?? head.querySelector(selector)
  const ownDocument: Record<PropertyKey, unknown> = {
    ...events(document),
    body: host,
    documentElement: rootElement,
    querySelector: find,
    querySelectorAll: (selector: string) => host.querySelectorAll(selector),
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

  const ownWindow: Record<PropertyKey, unknown> = { ...globals, ...events(window), ...frames, ...media, document: documentProxy }
  const windowProxy = new Proxy(window, {
    get: (_, key) => (key in ownWindow ? ownWindow[key] : read(window, key)),
    set(_, key, value) {
      ownWindow[key] = value
      return true
    },
    has: (_, key) => key in ownWindow || key in window,
  })
  ownWindow.window = windowProxy

  return {
    show(parent) {
      parent.append(host)
      active = true
      host.focus({ preventScroll: true })
      if (!started) {
        started = true
        run({ ...events(window), ...frames, ...media, window: windowProxy, document: documentProxy })
        return
      }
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
}
