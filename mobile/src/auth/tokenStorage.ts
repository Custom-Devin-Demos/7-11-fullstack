import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";

const TOKEN_KEY = "sensor_api_jwt";
const DEVICE_KEY = "sensor_api_device_id";

/**
 * `expo-secure-store` is native-only; on the web target (used for local visual
 * verification) it falls back to `localStorage`.
 */
const webStore = {
  getItem(key: string): string | null {
    if (typeof localStorage === "undefined") return null;
    return localStorage.getItem(key);
  },
  setItem(key: string, value: string): void {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(key, value);
  },
  removeItem(key: string): void {
    if (typeof localStorage === "undefined") return;
    localStorage.removeItem(key);
  },
};

async function read(key: string): Promise<string | null> {
  if (Platform.OS === "web") return webStore.getItem(key);
  return SecureStore.getItemAsync(key);
}

async function write(key: string, value: string): Promise<void> {
  if (Platform.OS === "web") {
    webStore.setItem(key, value);
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

async function remove(key: string): Promise<void> {
  if (Platform.OS === "web") {
    webStore.removeItem(key);
    return;
  }
  await SecureStore.deleteItemAsync(key);
}

export interface StoredSession {
  token: string;
  deviceId: string | null;
}

export async function loadSession(): Promise<StoredSession | null> {
  const token = await read(TOKEN_KEY);
  if (!token) return null;
  return { token, deviceId: await read(DEVICE_KEY) };
}

export async function saveSession(session: StoredSession): Promise<void> {
  await write(TOKEN_KEY, session.token);
  if (session.deviceId) {
    await write(DEVICE_KEY, session.deviceId);
  } else {
    await remove(DEVICE_KEY);
  }
}

export async function clearSession(): Promise<void> {
  await remove(TOKEN_KEY);
  await remove(DEVICE_KEY);
}
