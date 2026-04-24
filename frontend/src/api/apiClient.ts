import axios, { AxiosError, InternalAxiosRequestConfig } from "axios";

const API_BASE_URL = "http://localhost:4000";
const ACCESS_TOKEN_KEY = "access_token";
const REFRESH_TOKEN_KEY = "refresh_token";
const USER_KEY = "user";

interface ApiErrorResponse {
  message?: string;
  code?: string;
}

interface RetryableConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

const refreshClient = axios.create({
  baseURL: API_BASE_URL,
  headers: { "Content-Type": "application/json" },
});

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: { "Content-Type": "application/json" },
});

const authExcludedPaths = ["/api/auth/login", "/api/auth/register", "/api/auth/refresh"];

const clearAuthStorage = () => {
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
};

const redirectToLogin = () => {
  if (typeof window === "undefined") return;
  if (window.location.pathname !== "/login") {
    window.location.href = "/login";
  }
};

const refreshAccessToken = async (): Promise<string | null> => {
  const refreshToken = localStorage.getItem(REFRESH_TOKEN_KEY);
  if (!refreshToken) return null;

  const { data } = await refreshClient.post<{
    accessToken: string;
    refreshToken: string;
    user?: unknown;
  }>("/api/auth/refresh", { refreshToken });

  localStorage.setItem(ACCESS_TOKEN_KEY, data.accessToken);
  localStorage.setItem(REFRESH_TOKEN_KEY, data.refreshToken);
  if (data.user) localStorage.setItem(USER_KEY, JSON.stringify(data.user));

  return data.accessToken;
};

export const getApiErrorMessage = (error: unknown, fallbackMessage: string): string => {
  if (axios.isAxiosError<ApiErrorResponse>(error)) {
    return error.response?.data?.message || fallbackMessage;
  }

  if (error instanceof Error && error.message) {
    return error.message;
  }

  return fallbackMessage;
};

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem(ACCESS_TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let pendingRefresh: Promise<string | null> | null = null;

apiClient.interceptors.response.use(
  (res) => res,
  async (error: AxiosError<ApiErrorResponse>) => {
    const status = error.response?.status;
    const originalConfig = error.config as RetryableConfig | undefined;

    if (!originalConfig || status !== 401) {
      return Promise.reject(error);
    }

    const requestUrl = originalConfig.url || "";
    const isAuthExcluded = authExcludedPaths.some((path) => requestUrl.includes(path));
    if (isAuthExcluded || originalConfig._retry) {
      clearAuthStorage();
      redirectToLogin();
      return Promise.reject(error);
    }

    try {
      if (!pendingRefresh) {
        pendingRefresh = refreshAccessToken().finally(() => {
          pendingRefresh = null;
        });
      }
      const newAccessToken = await pendingRefresh;

      if (!newAccessToken) {
        clearAuthStorage();
        redirectToLogin();
        return Promise.reject(error);
      }

      originalConfig._retry = true;
      originalConfig.headers.Authorization = `Bearer ${newAccessToken}`;
      return apiClient(originalConfig);
    } catch (refreshError) {
      clearAuthStorage();
      redirectToLogin();
      return Promise.reject(refreshError);
    }
  },
);

export { ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY, USER_KEY };
export default apiClient;
