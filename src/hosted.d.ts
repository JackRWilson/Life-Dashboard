declare module 'virtual:hosted/*' {
  export const page: string
  export const html: string
  export const metas: string
  export function run(env: import('@/core/hosted').HostedEnv): void
}
