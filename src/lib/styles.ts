// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

// The styles to choose from in Settings. The colours themselves are in app.css; these
// copies (light, dark) are for the browser's own bar and the pictures in the picker.
export const STYLES = [
  { id: 'potting-shed', label: 'Potting shed', hint: 'Leaf green, drawn in ink', ground: ['#eef4e0', '#1a1510'], accent: ['#2f7036', '#a4d285'] },
  { id: 'greenhouse', label: 'Greenhouse', hint: 'Glass and cool teal', ground: ['#dff0ee', '#0b1a1a'], accent: ['#0f6e69', '#7fdcd4'] },
  { id: 'terracotta', label: 'Terracotta', hint: 'Clay pots in the sun', ground: ['#f7e3d6', '#1c100b'], accent: ['#a8472a', '#f2a888'] },
] as const

export type Style = (typeof STYLES)[number]

/** The style with this id, or the standard one. */
export const styleOf = (id: unknown): Style => STYLES.find((s) => s.id === id) ?? STYLES[0]

/** Shows a style right away; the server does the same for the next page, from the cookie. */
export function showStyle({ id, ground }: Style) {
  document.documentElement.dataset.style = id
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
    meta.content = ground[meta.media.includes('dark') ? 1 : 0]
  }
}
