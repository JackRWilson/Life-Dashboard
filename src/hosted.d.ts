/** Orbit's version, from package.json. */
declare const __ORBIT_VERSION__: string
declare const __PLATEFUL_VERSION__: string
declare const __TEMPO_VERSION__: string
declare const __TALLY_VERSION__: string

declare module 'virtual:hosted/*' {
  export const page: string
  export const html: string
  export const metas: string
  export function run(env: import('@/core/hosted').HostedEnv): void
}
