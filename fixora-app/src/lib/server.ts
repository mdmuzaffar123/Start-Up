import Constants from 'expo-constants';

/**
 * Where the FastAPI backend lives.
 * - Set EXPO_PUBLIC_API_URL to override (e.g. your deployed Render URL).
 * - Otherwise we reuse the Expo dev-server host (your laptop's LAN IP) so a
 *   real phone on the same Wi-Fi can reach the backend on port 8000.
 * - Falls back to localhost (works in the web preview / emulator).
 */
function resolveBaseUrl(): string {
  const override = process.env.EXPO_PUBLIC_API_URL;
  if (override) return override.replace(/\/+$/, '');

  const hostUri =
    (Constants.expoConfig as any)?.hostUri ||
    (Constants as any).expoGoConfig?.hostUri ||
    (Constants as any).manifest?.debuggerHost ||
    '';
  const host = String(hostUri).split(':')[0];
  if (host) return `http://${host}:8000`;
  return 'http://localhost:8000';
}

export const API_URL = resolveBaseUrl();
