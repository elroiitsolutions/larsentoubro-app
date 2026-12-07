import { AxiosError, InternalAxiosRequestConfig, AxiosResponse } from "axios";
import { secureStorage } from "@/services/storage";
import { STORAGE_KEYS } from "@/constants/storageKeys";

/**
 * Request interceptor to attach Bearer token from SecureStore.
 */
export async function requestInterceptor(
  config: InternalAxiosRequestConfig
): Promise<InternalAxiosRequestConfig> {
  try {
    const token = await secureStorage.getItemAsync(STORAGE_KEYS.AUTH_TOKEN);
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  } catch (error) {
    // Fail gracefully if secure store read fails
  }
  return config;
}

/**
 * Request error interceptor.
 */
export function requestErrorInterceptor(error: AxiosError): Promise<never> {
  return Promise.reject(error);
}

/**
 * Response interceptor.
 */
export function responseInterceptor(response: AxiosResponse): AxiosResponse {
  return response;
}

type UnauthorizedHandler = () => void;
let onUnauthorizedHandler: UnauthorizedHandler | null = null;

export function setOnUnauthorized(handler: UnauthorizedHandler | null) {
  onUnauthorizedHandler = handler;
}

/**
 * Response error interceptor - handles 401 token cleanup and triggers auth state reset.
 */
export async function responseErrorInterceptor(error: AxiosError): Promise<never> {
  const status = error.response?.status;

  if (status === 401) {
    try {
      await secureStorage.deleteItemAsync(STORAGE_KEYS.AUTH_TOKEN);
      await secureStorage.deleteItemAsync(STORAGE_KEYS.USER_DATA);
    } catch (e) {
      // Ignore cleanup error
    }

    if (onUnauthorizedHandler) {
      onUnauthorizedHandler();
    }
  }

  return Promise.reject(error);
}
