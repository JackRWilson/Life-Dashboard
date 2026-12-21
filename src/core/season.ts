/** Tally's month colors, January first. Your own from Tally's settings replace them. */
export const MONTH_COLORS = ['#a9c6ec', '#b0c9e0', '#acd8cf', '#b3e0b0', '#cbe6a0', '#e6e696', '#f6dc8a', '#f7c785', '#f2b27e', '#e99c76', '#cfa39a', '#b8b9da']

/** Every accent and seasonal shade follows from this one color (src/styles/base.css). */
export function applyMonthColor(colors: string[] | undefined, today: string) {
  const list = colors?.length === 12 ? colors : MONTH_COLORS
  document.documentElement.style.setProperty('--month', list[Number(today.slice(5, 7)) - 1]!)
}
