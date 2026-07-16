import * as SecureStore from 'expo-secure-store';

import type { AuthSession } from '@/types/auth';

const TOKEN_KEY = 'diam.token';
const USER_KEY = 'diam.user';

let cachedSession: AuthSession | null = null;
let hydrated = false;

type Listener = (session: AuthSession | null) => void;
const listeners = new Set<Listener>();

function notify() {
  for (const listener of listeners) listener(cachedSession);
}

export function subscribeToSession(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getCachedSession() {
  return cachedSession;
}

export async function getAccessToken() {
  if (!hydrated) await hydrateSession();
  return cachedSession?.token ?? null;
}

export async function hydrateSession(): Promise<AuthSession | null> {
  if (hydrated) return cachedSession;

  try {
    const [token, userJson] = await Promise.all([
      SecureStore.getItemAsync(TOKEN_KEY),
      SecureStore.getItemAsync(USER_KEY),
    ]);
    cachedSession = token && userJson ? { token, user: JSON.parse(userJson) } : null;
  } catch {
    // expo-secure-store has no web implementation; treat as no persisted session there.
    cachedSession = null;
  }

  hydrated = true;
  return cachedSession;
}

export async function saveSession(session: AuthSession) {
  cachedSession = session;
  hydrated = true;

  try {
    await Promise.all([
      SecureStore.setItemAsync(TOKEN_KEY, session.token),
      SecureStore.setItemAsync(USER_KEY, JSON.stringify(session.user)),
    ]);
  } catch {
    // expo-secure-store has no web implementation; the session just won't persist across reloads there.
  }
  notify();
}

export async function updateAccessToken(token: string) {
  if (!cachedSession) return;
  cachedSession = { ...cachedSession, token };
  hydrated = true;

  try {
    await SecureStore.setItemAsync(TOKEN_KEY, token);
  } catch {
    // expo-secure-store has no web implementation; the refreshed token just won't persist there.
  }
  notify();
}

export async function clearSession() {
  cachedSession = null;
  hydrated = true;

  try {
    await Promise.all([SecureStore.deleteItemAsync(TOKEN_KEY), SecureStore.deleteItemAsync(USER_KEY)]);
  } catch {
    // expo-secure-store has no web implementation; nothing to clear there.
  }
  notify();
}
