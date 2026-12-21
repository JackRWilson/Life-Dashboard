/** The router sets this, so hosted apps can lead to the dashboard's settings without knowing about routes. */
export const settingsLink: { open(section: string): void } = { open: () => {} }
