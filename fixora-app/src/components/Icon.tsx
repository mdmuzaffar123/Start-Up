import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { color as C } from '@/theme/tokens';

export type IconName =
  | 'back' | 'chevron' | 'search' | 'pin' | 'home' | 'calendar' | 'star' | 'user'
  | 'bell' | 'plus' | 'minus' | 'check' | 'phone' | 'chat' | 'share' | 'shield'
  | 'clock' | 'wallet' | 'card' | 'info' | 'navigate' | 'camera' | 'gift' | 'cross'
  | 'broom' | 'wrench' | 'bolt' | 'ac' | 'hammer' | 'roller' | 'bug' | 'scissors'
  | 'truck' | 'tap' | 'sofa'
  | 'sparkle' | 'download' | 'copy' | 'edit' | 'rupee' | 'bank' | 'headset'
  | 'bookmark' | 'globe' | 'doc' | 'lock' | 'mail' | 'gear' | 'team' | 'briefcase' | 'book' | 'logout';

type Props = {
  name: IconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
  /** Solid icons (star, check badge) ignore stroke and fill instead. */
  filled?: boolean;
};

export function Icon({
  name,
  size = 20,
  color = C.ink,
  strokeWidth = 1.8,
  filled = false,
}: Props) {
  const s = { stroke: color, strokeWidth, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {name === 'back' && <Path d="M19 12H5m6 6-6-6 6-6" {...s} />}
      {name === 'chevron' && <Path d="m9 6 6 6-6 6" {...s} />}
      {name === 'mail' && <Path d="M4 6h16v12H4zm0 1 8 6 8-6" {...s} />}
      {name === 'cross' && <Path d="M6 6l12 12M18 6 6 18" {...s} />}
      {name === 'search' && (
        <>
          <Circle cx="11" cy="11" r="7" {...s} />
          <Path d="m16.5 16.5 4 4" {...s} />
        </>
      )}
      {name === 'pin' && (
        <>
          <Path d="M12 21s7-7.6 7-12a7 7 0 1 0-14 0c0 4.4 7 12 7 12Z" {...s} />
          <Circle cx="12" cy="9" r="2.5" {...s} />
        </>
      )}
      {name === 'home' && <Path d="M4 11 12 4l8 7v8a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-8Z" {...s} />}
      {name === 'calendar' && (
        <>
          <Rect x="4" y="5" width="16" height="16" rx="2" {...s} />
          <Path d="M8 3v4m8-4v4M4 10h16" {...s} />
        </>
      )}
      {name === 'star' &&
        (filled ? (
          <Path d="m12 3 2.6 5.6 6 .8-4.4 4.2 1.1 6.1L12 16.8 6.7 19.7l1.1-6.1L3.4 9.4l6-.8L12 3Z" fill={color} />
        ) : (
          <Path d="m12 3 2.6 5.6 6 .8-4.4 4.2 1.1 6.1L12 16.8 6.7 19.7l1.1-6.1L3.4 9.4l6-.8L12 3Z" {...s} />
        ))}
      {name === 'user' && (
        <>
          <Circle cx="12" cy="8" r="4" {...s} />
          <Path d="M5 21a7 7 0 0 1 14 0" {...s} />
        </>
      )}
      {name === 'bell' && (
        <>
          <Path d="M6 10a6 6 0 0 1 12 0c0 4 1.5 5.5 1.5 5.5h-15S6 14 6 10Z" {...s} />
          <Path d="M10 19a2 2 0 0 0 4 0" {...s} />
        </>
      )}
      {name === 'plus' && <Path d="M12 5v14M5 12h14" {...s} />}
      {name === 'minus' && <Path d="M5 12h14" {...s} />}
      {name === 'check' &&
        (filled ? (
          <>
            <Circle cx="12" cy="12" r="10" fill={color} />
            <Path d="m7.6 12.2 2.8 2.8 6-6.2" stroke={C.surface} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
          </>
        ) : (
          <Path d="m6 12.5 4 4L18 8" {...s} strokeWidth={strokeWidth + 0.4} />
        ))}
      {name === 'phone' && (
        <Path d="M5 4h4l2 5-2.5 1.5a12 12 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1Z" {...s} />
      )}
      {name === 'chat' && <Path d="M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H9l-5 4V6Z" {...s} />}
      {name === 'share' && (
        <>
          <Path d="M12 16V4m0 0 4 4m-4-4L8 8" {...s} />
          <Path d="M5 14v5a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-5" {...s} />
        </>
      )}
      {name === 'shield' && (
        <>
          <Path d="M12 3 5 6v6c0 4.4 3 8.2 7 9 4-.8 7-4.6 7-9V6l-7-3Z" {...s} />
          <Path d="m9 12 2.2 2.2L15 10.4" {...s} />
        </>
      )}
      {name === 'clock' && (
        <>
          <Circle cx="12" cy="12" r="9" {...s} />
          <Path d="M12 7.5V12l3 2" {...s} />
        </>
      )}
      {name === 'wallet' && (
        <>
          <Rect x="4" y="7" width="16" height="12" rx="2" {...s} />
          <Circle cx="12" cy="13" r="2.6" {...s} />
        </>
      )}
      {name === 'card' && (
        <>
          <Rect x="3" y="6" width="18" height="12" rx="2" {...s} />
          <Path d="M3 10h18" {...s} />
        </>
      )}
      {name === 'info' && (
        <>
          <Circle cx="12" cy="12" r="9" {...s} />
          <Path d="M12 8v5m0 3h.01" {...s} />
        </>
      )}
      {name === 'navigate' && <Path d="M21 4 3 11l7 3 3 7 8-17Z" {...s} />}
      {name === 'camera' && (
        <>
          <Rect x="3" y="6" width="18" height="14" rx="2" {...s} />
          <Circle cx="12" cy="13" r="3.4" {...s} />
          <Path d="M9 6l1.4-2h3.2L15 6" {...s} />
        </>
      )}
      {name === 'gift' && (
        <>
          <Path d="M5 12h14v8H5zM4 8h16v4H4zM12 8v12" {...s} />
          <Path d="M12 8C10.5 3.5 6 4 7 6.5c.6 1.3 3 1.5 5 1.5Zm0 0c1.5-4.5 6-4 5-1.5-.6 1.3-3 1.5-5 1.5Z" {...s} />
        </>
      )}
      {name === 'truck' && (
        <>
          <Path d="M3 16V9h11v7M14 11h3.5l2.5 3v2h-6" {...s} />
          <Circle cx="7" cy="17.5" r="1.8" {...s} />
          <Circle cx="17" cy="17.5" r="1.8" {...s} />
        </>
      )}
      {name === 'broom' && (
        <>
          <Path d="M6 21h12l-1-7H7l-1 7Z" {...s} />
          <Path d="M12 14V7m0 0 4-3m-4 3L8 4" {...s} />
        </>
      )}
      {name === 'wrench' && (
        <Path d="M14.7 6.3a3.8 3.8 0 0 0 4.9 4.9l-8.4 8.4a2.2 2.2 0 0 1-3.1-3.1l8.4-8.4Zm0 0L17.4 3.6" {...s} />
      )}
      {name === 'tap' && (
        <>
          <Path d="M4 7h7v5a4 4 0 0 0 4 4h5" {...s} />
          <Path d="M11 4v6M16 13l4 3-4 3" {...s} />
        </>
      )}
      {name === 'bolt' && <Path d="M13 3 5 13h6l-1 8 8-10h-6l1-8Z" {...s} />}
      {name === 'ac' && (
        <>
          <Rect x="3" y="5" width="18" height="8" rx="2" {...s} />
          <Path d="M7 17c0 2 2 2 2 4m4-4c0 2 2 2 2 4M6 9h12" {...s} />
        </>
      )}
      {name === 'hammer' && (
        <>
          <Path d="M3 17 14 6l4 4L7 21H3v-4Z" {...s} />
          <Path d="m13 7 4 4M16 3l5 5-3 3" {...s} />
        </>
      )}
      {name === 'roller' && (
        <>
          <Rect x="4" y="3" width="16" height="6" rx="2" {...s} />
          <Path d="M12 9v4m0 0h3v8h-6v-8h3Z" {...s} />
        </>
      )}
      {name === 'bug' && (
        <>
          <Circle cx="12" cy="13" r="5" {...s} />
          <Path d="M12 8V5m-5 8H3m18 0h-4M7 17l-3 3m13-3 3 3M7 9 4 6m13 3 3-3" {...s} />
        </>
      )}
      {name === 'scissors' && (
        <>
          <Circle cx="6" cy="6" r="2.5" {...s} />
          <Circle cx="6" cy="18" r="2.5" {...s} />
          <Path d="M8 7.5 20 18M8 16.5 20 6" {...s} />
        </>
      )}
      {name === 'sparkle' && (
        <>
          <Path d="M12 3.5 13.7 8.3 18.5 10 13.7 11.7 12 16.5 10.3 11.7 5.5 10 10.3 8.3 12 3.5Z" {...s} />
          <Path d="M18.5 15.5 19.3 17.7 21.5 18.5 19.3 19.3 18.5 21.5 17.7 19.3 15.5 18.5 17.7 17.7 18.5 15.5Z" {...s} />
        </>
      )}
      {name === 'download' && <Path d="M12 4v10m0 0 4-4m-4 4-4-4M5 19h14" {...s} />}
      {name === 'copy' && (
        <>
          <Rect x="9" y="9" width="11" height="11" rx="2" {...s} />
          <Path d="M5 15V5a2 2 0 0 1 2-2h8" {...s} />
        </>
      )}
      {name === 'edit' && (
        <>
          <Path d="M4 20h4L18.5 9.5a2.12 2.12 0 0 0-3-3L5 17v3Z" {...s} />
          <Path d="m13.5 6.5 3 3" {...s} />
        </>
      )}
      {name === 'rupee' && <Path d="M7 5h10M7 9h10M15 5c0 5-4 6-8 6l7 8" {...s} />}
      {name === 'bank' && (
        <>
          <Path d="M4 10 12 4l8 6" {...s} />
          <Path d="M5 10v8m4-8v8m6-8v8m4-8v8M3 21h18" {...s} />
        </>
      )}
      {name === 'headset' && (
        <>
          <Path d="M5 13v-1a7 7 0 0 1 14 0v1" {...s} />
          <Rect x="3" y="13" width="4" height="6" rx="1.5" {...s} />
          <Rect x="17" y="13" width="4" height="6" rx="1.5" {...s} />
          <Path d="M19 19a4 4 0 0 1-4 3h-2" {...s} />
        </>
      )}
      {name === 'sofa' && (
        <>
          <Path d="M4 14v-3a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v3" {...s} />
          <Path d="M3 14h18v5H3v-5ZM6 19v2m12-2v2" {...s} />
        </>
      )}
      {name === 'bookmark' && (
        <Path d="M6 4h12a1 1 0 0 1 1 1v15l-7-4-7 4V5a1 1 0 0 1 1-1Z" {...s} fill={filled ? color : 'none'} />
      )}
      {name === 'globe' && (
        <>
          <Circle cx="12" cy="12" r="9" {...s} />
          <Path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" {...s} />
        </>
      )}
      {name === 'doc' && (
        <>
          <Path d="M7 3h7l4 4v14H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z" {...s} />
          <Path d="M14 3v4h4M9 12h6M9 16h6" {...s} />
        </>
      )}
      {name === 'team' && (
        <>
          <Circle cx="9" cy="8.5" r="3" {...s} />
          <Path d="M3.5 19a5.5 5.5 0 0 1 11 0M16 5.8a3 3 0 0 1 0 5.4M17.5 14a5.5 5.5 0 0 1 3 5" {...s} />
        </>
      )}
      {name === 'briefcase' && (
        <>
          <Rect x="4" y="8" width="16" height="11" rx="2" {...s} />
          <Path d="M9 8V6a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M4 13h16" {...s} />
        </>
      )}
      {name === 'book' && <Path d="M12 7c-2-1.5-4.5-2-8-2v13c3.5 0 6 .5 8 2 2-1.5 4.5-2 8-2V5c-3.5 0-6 .5-8 2Zm0 0v13" {...s} />}
      {name === 'logout' && <Path d="M10 5H6a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h4M15 8l4 4-4 4M19 12h-9" {...s} />}
      {name === 'gear' && (
        <>
          <Path d="M4 7h9m5 0h2M4 17h2m5 0h9" {...s} />
          <Circle cx="15.5" cy="7" r="2.5" {...s} />
          <Circle cx="8.5" cy="17" r="2.5" {...s} />
        </>
      )}
      {name === 'lock' && (
        <>
          <Rect x="5" y="11" width="14" height="9" rx="2" {...s} />
          <Path d="M8 11V8a4 4 0 0 1 8 0v3" {...s} />
        </>
      )}
    </Svg>
  );
}
