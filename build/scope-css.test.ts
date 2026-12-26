import { expect, it } from 'vitest'
import { excludeHosted, scopePage } from './scope-css.ts'

const flat = (css: string) => css.replace(/\s*([{}])\s*/g, ' $1 ').replace(/\s+/g, ' ').trim()

it('maps the page root to the host and leaves other selectors alone', () => {
  const css = flat(scopePage('html, body { margin: 0 } :root[data-theme="dark"] .a { color: red } body[data-page="x"] .body-text {} html.held * {}', '.host'))
  expect(css).toContain('@scope (.host)')
  expect(css).toContain(':scope, :scope { margin: 0 }')
  expect(css).toContain(':scope[data-theme="dark"] .a')
  expect(css).toContain(':scope[data-page="x"] .body-text')
  expect(css).toContain(':scope.held *')
})

it('keeps animations and page transition layers outside the scope', () => {
  const css = flat(scopePage('.a {} @keyframes k { to { opacity: 0 } } :root[data-vt]::view-transition-old(cal) { animation: none }', '.host'))
  expect(css.indexOf('@keyframes')).toBeLessThan(css.indexOf('@scope'))
  expect(css.indexOf(':root[data-vt]::view-transition-old(cal)')).toBeLessThan(css.indexOf('@scope'))
})

it('keeps the dashboard’s styles out of hosted apps but applies them to the root', () => {
  expect(flat(excludeHosted(':root { --a: 1 }'))).toBe("@scope (:root, [data-orbit]) to ([data-hosted]:not([data-hosted='buddy'])) { :scope:where(:root) { --a: 1 } }")
})
