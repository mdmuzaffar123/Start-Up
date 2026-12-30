/**
 * Fixora design tokens.
 * Single source of truth for colour, type, spacing and radius.
 * Mirrors the Fixora UI canvas — change a value here, not in a screen.
 */

export const color = {
  // Brand — customer app
  brand: '#0B7A6B',
  brandDark: '#06584C',
  brandSoft: '#E3F0EC',
  brandTint: '#F3FAF7',
  brandMint: '#9FE3CF',
  brandEdge: '#CFE0D8',

  // Accent — also the Fixora Partner app's primary
  accent: '#FF7A3D',
  accentSoft: '#FBEEE3',
  accentInk: '#B7591F',
  accentEdge: '#E4C4B4',

  // Ink
  ink: '#121614',
  ink2: '#36403A',
  muted: '#697670',
  faint: '#8A938A',
  hint: '#9AA39A',

  // Surfaces
  ground: '#F6F4F0',
  surface: '#FFFFFF',
  sunken: '#F2F4F0',
  line: '#EAECE7',
  hairline: '#F0F2ED',
  border: '#E4E7E2',
  borderStrong: '#D5D8D2',

  // Dark surfaces (Plus, partner header)
  dark: '#121614',
  dark2: '#1B201C',
  dark3: '#2A2E2B',
  onDark: '#B6BEB6',
  onDarkFaint: '#9AA39A',

  // Status
  success: '#1E8E4A',
  successSoft: '#E6F3EA',
  successInk: '#14532B',
  warn: '#B7791F',
  warnSoft: '#F7F0E2',
  warnInk: '#6B5518',
  danger: '#B3261E',
  dangerSoft: '#FDF1EF',
  dangerEdge: '#E8B9B0',

  // Category tints (bg / fg pairs)
  tint: {
    clean: { bg: '#E3F0EC', fg: '#0B7A6B' },
    plumb: { bg: '#E6EEF6', fg: '#1F5C8B' },
    elec: { bg: '#FBEEE3', fg: '#B7591F' },
    ac: { bg: '#EAEDF6', fg: '#3C4A8B' },
    carp: { bg: '#F2EDE4', fg: '#7A5F22' },
    paint: { bg: '#EDEDF7', fg: '#5B4A8B' },
    pest: { bg: '#E8F1E6', fg: '#3F6B2E' },
    salon: { bg: '#F7E9EE', fg: '#8B3F5A' },
  },
} as const;

export type TintName = keyof typeof color.tint;

export const font = {
  display: 'SpaceGrotesk_700Bold',
  displayMid: 'SpaceGrotesk_600SemiBold',
  body: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
} as const;

export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  screen: 20,
} as const;

export const radius = {
  sm: 7,
  md: 10,
  card: 14,
  sheet: 18,
  pill: 999,
} as const;

/** Minimum tappable height — never ship a control shorter than this. */
export const TOUCH = 44;

export const type = {
  hero: { fontFamily: font.display, fontSize: 30, lineHeight: 34, letterSpacing: -0.7 },
  h1: { fontFamily: font.display, fontSize: 23, lineHeight: 28, letterSpacing: -0.4 },
  h2: { fontFamily: font.display, fontSize: 19, lineHeight: 24, letterSpacing: -0.3 },
  h3: { fontFamily: font.display, fontSize: 16, lineHeight: 21 },
  price: { fontFamily: font.display, fontSize: 19, lineHeight: 24 },
  priceLg: { fontFamily: font.display, fontSize: 32, lineHeight: 36, letterSpacing: -0.6 },
  body: { fontFamily: font.body, fontSize: 14, lineHeight: 21 },
  bodyStrong: { fontFamily: font.semibold, fontSize: 14, lineHeight: 20 },
  small: { fontFamily: font.body, fontSize: 12.5, lineHeight: 18 },
  smallStrong: { fontFamily: font.semibold, fontSize: 12.5, lineHeight: 18 },
  caption: { fontFamily: font.body, fontSize: 11.5, lineHeight: 16 },
  overline: {
    fontFamily: font.bold,
    fontSize: 11.5,
    lineHeight: 16,
    letterSpacing: 0.7,
    textTransform: 'uppercase' as const,
  },
} as const;

export const shadow = {
  card: {
    shadowColor: '#121614',
    shadowOpacity: 0.05,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
} as const;
