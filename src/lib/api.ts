import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { router } from 'expo-router';

import { API_BASE_URL, AUTH_ROUTES } from '@/lib/config';
import { clearSession, getAccessToken, updateAccessToken } from '@/lib/session-store';

declare module 'axios' {
  export interface InternalAxiosRequestConfig {
    _retry?: boolean;
  }
}

const UNAUTHENTICATED_ROUTES: string[] = [AUTH_ROUTES.login, AUTH_ROUTES.loginPin, AUTH_ROUTES.refresh];

// eslint-disable-next-line import/no-named-as-default-member -- axios's default export legitimately has `.create`
export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
});

api.interceptors.request.use(async (config) => {
  if (config.url && UNAUTHENTICATED_ROUTES.includes(config.url)) return config;

  const token = await getAccessToken();
  if (token) {
    config.headers.set('Authorization', `Bearer ${token}`);
  }
  return config;
});

// Dedupe concurrent refresh attempts so a burst of 401s only triggers one refresh call.
let refreshPromise: Promise<string | null> | null = null;

// /api/mobile/auth/refresh re-verifies the current access token's own signature/expiry
// and re-signs it — there is no separate long-lived refresh token. So this only succeeds
// if the token is still valid when the 401 arrived (e.g. a transient server-side rejection);
// once the token has actually expired, this call also fails and the user is logged out.
async function refreshAccessToken(): Promise<string | null> {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const currentToken = await getAccessToken();
        const { data } = await axios.post(`${API_BASE_URL}${AUTH_ROUTES.refresh}`, { token: currentToken });
        await updateAccessToken(data.token);
        return data.token as string;
      } catch {
        return null;
      } finally {
        refreshPromise = null;
      }
    })();
  }
  return refreshPromise;
}

async function forceLogout() {
  await clearSession();
  router.replace('/login');
}

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as InternalAxiosRequestConfig | undefined;

    if (error.response?.status !== 401 || !originalRequest) {
      return Promise.reject(error);
    }

    if (originalRequest.url && UNAUTHENTICATED_ROUTES.includes(originalRequest.url)) {
      return Promise.reject(error);
    }

    if (originalRequest._retry) {
      await forceLogout();
      return Promise.reject(error);
    }
    originalRequest._retry = true;

    const newToken = await refreshAccessToken();
    if (!newToken) {
      await forceLogout();
      return Promise.reject(error);
    }

    originalRequest.headers.set('Authorization', `Bearer ${newToken}`);
    return api(originalRequest);
  },
);
