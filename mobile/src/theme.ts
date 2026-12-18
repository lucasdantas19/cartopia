/** Semantic tokens are grouped by theme so neutral and dark palettes can be
 * added without changing component APIs. Only the vibrant theme is active. */
export const themes = {
  vibrant: {
    brand: {
      primary: '#7028E4',
      violet: '#A855F7',
      coral: '#FF526D',
      yellow: '#FFBD24',
      cyan: '#20BDE0',
      green: '#24C98A',
    },
    surface: {
      canvas: '#FAF7FF',
      default: '#FFFFFF',
      tinted: '#F3EBFF',
      cyanTint: '#DFF8FE',
      coralTint: '#FFE8EE',
      greenTint: '#E4FBF2',
      yellowTint: '#FFF4D6',
      unread: '#FCF9FF',
      brandVioletTint: '#D7B7FF',
      letterPaper: '#FFFCF4',
    },
    text: {
      primary: '#251638',
      secondary: '#6D607D',
      onPrimary: '#FFFFFF',
      link: '#50139B',
      inverse: '#FFFFFF',
      letter: '#40314D',
    },
    border: {
      subtle: '#E8DFF3',
      default: '#E1D6EF',
      focus: '#7028E4',
      unread: '#D6BDFB',
      letterPaper: '#EDE3CE',
    },
    action: {
      primary: '#7028E4',
      primaryPressed: '#50139B',
      secondary: '#F3EBFF',
      destructive: '#C52249',
    },
    state: {
      success: '#087B50',
      warning: '#7A4B00',
      error: '#C52249',
      info: '#076B82',
    },
    overlay: {
      scrim: 'rgba(37, 22, 56, 0.32)',
    },
  },
} as const

export type ThemeName = 'vibrant' | 'neutral' | 'dark'
export type ThemeTokens = typeof themes.vibrant

export const colors = {
  ...themes.vibrant.text,
  ink: themes.vibrant.text.primary,
  muted: themes.vibrant.text.secondary,
  inactive: themes.vibrant.text.secondary,
  background: themes.vibrant.surface.canvas,
  sand: themes.vibrant.surface.tinted,
  line: themes.vibrant.border.subtle,
  primary: themes.vibrant.action.primary,
  primaryDark: themes.vibrant.text.link,
  notification: themes.vibrant.state.error,
  surface: themes.vibrant.surface.default,
  cyanTint: themes.vibrant.surface.cyanTint,
  coralTint: themes.vibrant.surface.coralTint,
  greenTint: themes.vibrant.surface.greenTint,
  yellowTint: themes.vibrant.surface.yellowTint,
  unread: themes.vibrant.surface.unread,
  unreadBorder: themes.vibrant.border.unread,
  cyan: themes.vibrant.state.info,
  coral: themes.vibrant.state.error,
  green: themes.vibrant.state.success,
  yellow: themes.vibrant.state.warning,
  scrim: themes.vibrant.overlay.scrim,
  brandVioletTint: themes.vibrant.surface.brandVioletTint,
  letterPaper: themes.vibrant.surface.letterPaper,
  letterBorder: themes.vibrant.border.letterPaper,
  borderDefault: themes.vibrant.border.default,
  letterText: themes.vibrant.text.letter,
  brandYellow: themes.vibrant.brand.yellow,
} as const

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  '2xl': 24,
  '3xl': 32,
  '4xl': 40,
} as const

export const radii = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  pill: 999,
} as const

export const elevation = {
  card: {
    shadowColor: '#251638',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  floating: {
    shadowColor: '#251638',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 5,
  },
} as const

export const iconStyle = {
  size: { sm: 16, md: 20, lg: 24 } as const,
  strokeWidth: 1.8,
  lineCap: 'round' as const,
  lineJoin: 'round' as const,
}

export const fontFamilies = {
  regular: 'NunitoSans_400Regular',
  semiBold: 'NunitoSans_600SemiBold',
  bold: 'NunitoSans_700Bold',
} as const

export const typography = {
  display: { fontFamily: fontFamilies.bold, fontSize: 28, lineHeight: 36 },
  title: { fontFamily: fontFamilies.bold, fontSize: 20, lineHeight: 26 },
  body: { fontFamily: fontFamilies.regular, fontSize: 14, lineHeight: 20 },
  label: { fontFamily: fontFamilies.semiBold, fontSize: 12, lineHeight: 16 },
  caption: { fontFamily: fontFamilies.regular, fontSize: 11, lineHeight: 15 },
} as const

export const displayFont = fontFamilies.bold
