import apiClient from "./apiClient";

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
  role?: string;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: string;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
}

export const authApi = {
  login: async (payload: LoginPayload): Promise<AuthResponse> => {
    const { data } = await apiClient.post("/api/auth/login", payload);
    return data as AuthResponse;
  },

  register: async (payload: RegisterPayload): Promise<AuthResponse> => {
    const { data } = await apiClient.post("/api/auth/register", payload);
    return data as AuthResponse;
  },

  refresh: async (refreshToken: string): Promise<AuthResponse> => {
    const { data } = await apiClient.post("/api/auth/refresh", { refreshToken });
    return data as AuthResponse;
  },

  logout: async (refreshToken?: string): Promise<void> => {
    await apiClient.post("/api/auth/logout", { refreshToken });
  },

  me: async (): Promise<{ user: AuthUser }> => {
    const { data } = await apiClient.get("/api/auth/me");
    return data as { user: AuthUser };
  },
};
