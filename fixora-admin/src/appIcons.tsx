/** The app's category icons and colours (fixora-app/src/components/Icon.tsx and theme/tokens.ts). The server accepts only these. */
import type { ReactNode } from 'react';

const ICONS: Record<string, ReactNode> = {
  broom: <path d="M6 21h12l-1-7H7l-1 7ZM12 14V7m0 0 4-3m-4 3L8 4" />,
  tap: <path d="M4 7h7v5a4 4 0 0 0 4 4h5M11 4v6M16 13l4 3-4 3" />,
  bolt: <path d="M13 3 5 13h6l-1 8 8-10h-6l1-8Z" />,
  ac: <><rect x="3" y="5" width="18" height="8" rx="2" /><path d="M7 17c0 2 2 2 2 4m4-4c0 2 2 2 2 4M6 9h12" /></>,
  hammer: <path d="M3 17 14 6l4 4L7 21H3v-4ZM13 7l4 4M16 3l5 5-3 3" />,
  roller: <><rect x="4" y="3" width="16" height="6" rx="2" /><path d="M12 9v4m0 0h3v8h-6v-8h3Z" /></>,
  bug: <><circle cx="12" cy="13" r="5" /><path d="M12 8V5m-5 8H3m18 0h-4M7 17l-3 3m13-3 3 3M7 9 4 6m13 3 3-3" /></>,
  scissors: <><circle cx="6" cy="6" r="2.5" /><circle cx="6" cy="18" r="2.5" /><path d="M8 7.5 20 18M8 16.5 20 6" /></>,
  sofa: <path d="M4 14v-3a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v3M3 14h18v5H3v-5ZM6 19v2m12-2v2" />,
  wrench: <path d="M14.7 6.3a3.8 3.8 0 0 0 4.9 4.9l-8.4 8.4a2.2 2.2 0 0 1-3.1-3.1l8.4-8.4Zm0 0L17.4 3.6" />,
  truck: <><path d="M3 16V9h11v7M14 11h3.5l2.5 3v2h-6" /><circle cx="7" cy="17.5" r="1.8" /><circle cx="17" cy="17.5" r="1.8" /></>,
  sparkle: <path d="M12 3.5 13.7 8.3 18.5 10 13.7 11.7 12 16.5 10.3 11.7 5.5 10 10.3 8.3 12 3.5ZM18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2Z" />,
  home: <path d="M4 11 12 4l8 7v8a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-8Z" />,
  gift: <path d="M5 12h14v8H5zM4 8h16v4H4zM12 8v12M12 8C10.5 3.5 6 4 7 6.5c.6 1.3 3 1.5 5 1.5Zm0 0c1.5-4.5 6-4 5-1.5-.6 1.3-3 1.5-5 1.5Z" />,
};
export const ICON_NAMES = Object.keys(ICONS);
export const ICON_LABELS: Record<string, string> = {
  broom: 'Broom', tap: 'Tap', bolt: 'Electric', ac: 'AC', hammer: 'Hammer', roller: 'Paint roller', bug: 'Bug', scissors: 'Scissors',
  sofa: 'Sofa', wrench: 'Spanner', truck: 'Truck', sparkle: 'Sparkle', home: 'House', gift: 'Gift',
};

export const TINTS: Record<string, { label: string; bg: string; fg: string }> = {
  clean: { label: 'Teal', bg: '#E3F0EC', fg: '#0B7A6B' },
  plumb: { label: 'Blue', bg: '#E6EEF6', fg: '#1F5C8B' },
  elec: { label: 'Orange', bg: '#FBEEE3', fg: '#B7591F' },
  ac: { label: 'Indigo', bg: '#EAEDF6', fg: '#3C4A8B' },
  carp: { label: 'Brown', bg: '#F2EDE4', fg: '#7A5F22' },
  paint: { label: 'Purple', bg: '#EDEDF7', fg: '#5B4A8B' },
  pest: { label: 'Green', bg: '#E8F1E6', fg: '#3F6B2E' },
  salon: { label: 'Pink', bg: '#F7E9EE', fg: '#8B3F5A' },
};

export const AppIcon = ({ name, size = 28 }: { name: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{ICONS[name]}</svg>
);
