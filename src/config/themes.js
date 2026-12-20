export const THEME_STORAGE_KEY = 'pbh_board_theme'

export const BOARD_THEMES = {
  obsidian: {
    id: 'obsidian',
    name: 'Obsidian Lounge',
    tagline: 'Matte charcoal & warm gold',
    swatch: ['#111318', '#F5B82E'],
    bgHex: '#111318',
    fogDensity: 0.014,
    groundColor: 0x0e1015,
    plinthColor: 0x13161e,
    rimColor: 0x1c212c,
    pillarColor: 0x1e2430,
    lanternColor: 0xf5b82e,
    hemiSky: 0xe2e8f0,
    hemiGround: 0x161922,
    keyColor: 0xfff4df,
    keyIntensity: 1.38,
    rimLightColor: 0xf5b82e,
    rimLightIntensity: 0.45,
    particleColor: 0xf5b82e,
  },
  sunset: {
    id: 'sunset',
    name: 'Sunset Resort',
    tagline: 'Twilight sandstone & turquoise',
    swatch: ['#261b2a', '#F26457'],
    bgHex: '#1e1722',
    fogDensity: 0.0135,
    groundColor: 0x18121c,
    plinthColor: 0x2b2029,
    rimColor: 0x45353c,
    pillarColor: 0x4c3a40,
    lanternColor: 0x2dd4bf,
    hemiSky: 0xffedd5,
    hemiGround: 0x2a1b24,
    keyColor: 0xffc699,
    keyIntensity: 1.42,
    rimLightColor: 0x2dd4bf,
    rimLightIntensity: 0.52,
    particleColor: 0xfdba74,
  },
  arcade: {
    id: 'arcade',
    name: 'Midnight Arcade',
    tagline: 'Deep indigo, cyan & emerald',
    swatch: ['#0D1020', '#38BDF8'],
    bgHex: '#0d1020',
    fogDensity: 0.0145,
    groundColor: 0x090b17,
    plinthColor: 0x13192e,
    rimColor: 0x1f2a48,
    pillarColor: 0x1d2742,
    lanternColor: 0x38bdf8,
    hemiSky: 0xcffafe,
    hemiGround: 0x11152b,
    keyColor: 0xe0f2fe,
    keyIntensity: 1.32,
    rimLightColor: 0x3ecf8e,
    rimLightIntensity: 0.55,
    particleColor: 0x38bdf8,
  },
}

export const BOARD_THEME_LIST = Object.values(BOARD_THEMES)

export function loadSavedTheme() {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY)
    return saved && BOARD_THEMES[saved] ? saved : 'obsidian'
  } catch {
    return 'obsidian'
  }
}

export function saveTheme(themeId) {
  try {
    if (BOARD_THEMES[themeId]) {
      window.localStorage.setItem(THEME_STORAGE_KEY, themeId)
    }
  } catch {
    // Ignore storage errors
  }
}

export function getThemeConfig(themeId) {
  return BOARD_THEMES[themeId] || BOARD_THEMES.obsidian
}
