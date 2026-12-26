import postcss, { type AtRule, type ChildNode, type Rule } from 'postcss'

/** Rules that only work at the top level: animations and the browser's page transition layers. */
function isGlobal(node: ChildNode): boolean {
  if (node.type === 'atrule') {
    if (/keyframes$/.test(node.name)) return true
    return Boolean(node.nodes?.length) && node.nodes!.every((n) => n.type === 'comment' || isGlobal(n))
  }
  return node.type === 'rule' && node.selectors.every((s) => s.includes('::view-transition'))
}

function wrap(css: string, params: string, rewrite?: (rule: Rule) => void): string {
  const root = postcss.parse(css)
  const scope: AtRule = postcss.atRule({ name: 'scope', params, nodes: [] })
  const top: ChildNode[] = []
  for (const node of [...root.nodes]) {
    if (node.type === 'comment') continue
    if (isGlobal(node)) top.push(node)
    else scope.append(node)
  }
  if (rewrite) scope.walkRules(rewrite)
  return postcss.root({ nodes: [...top, scope] }).toString()
}

/**
 * Fences a whole page's CSS into one element, which plays the part of both <html> and <body>. It stops at an
 * island of Orbit's own ([data-orbit]) that the page has room for, such as Garmin's cards on Tempo's Progress.
 */
export const scopePage = (css: string, host: string) =>
  wrap(css, `(${host}) to ([data-orbit])`, (rule) => {
    rule.selectors = rule.selectors.map((s) => s.replace(/:root/g, ':scope').replace(/(^|[\s>+~(])(?:html|body)(?=$|[\s>+~.:[)])/g, '$1:scope'))
  })

/** Keeps the dashboard's own CSS out of hosted apps, except in an island of its own inside one ([data-orbit]). */
export const excludeHosted = (css: string) =>
  wrap(css, "(:root, [data-orbit]) to ([data-hosted]:not([data-hosted='buddy']))", (rule) => {
    // Inside @scope, plain selectors only match descendants of the root, not the root itself. What was for the
    // page's root stays on it: an island takes its colors from the page around it.
    rule.selector = rule.selector.replace(/:root/g, ':scope:where(:root)')
  })
