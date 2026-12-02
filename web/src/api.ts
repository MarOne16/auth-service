const BASE = import.meta.env.VITE_API_BASE ?? "http://localhost:4000";

let accessToken: string | null = null;

export function setAccessToken(token: string | null) {
  accessToken = token;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("Content-Type", "application/json");
  if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);

  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers,
    credentials: "include",
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? `request_failed_${res.status}`);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export interface AuthUser {
  id: string;
  email: string;
  role: "user" | "admin";
}

export interface Session {
  accessToken: string;
  user: AuthUser;
}

export type LoginResult = Session | { mfaRequired: true; mfaToken: string };

export function isMfaChallenge(r: LoginResult): r is { mfaRequired: true; mfaToken: string } {
  return "mfaRequired" in r;
}

export const api = {
  register(email: string, password: string) {
    return request<{ id: string; email: string }>("/auth/register", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
  },
  login(email: string, password: string) {
    return request<LoginResult>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
  },
  mfaVerify(mfaToken: string, code: string) {
    return request<Session>("/auth/mfa/verify", {
      method: "POST",
      body: JSON.stringify({ mfaToken, code }),
    });
  },
  mfaStatus() {
    return request<{ mfaEnabled: boolean }>("/auth/mfa/status");
  },
  mfaSetup() {
    return request<{ otpauth: string; qrDataUrl: string }>("/auth/mfa/setup", {
      method: "POST",
    });
  },
  mfaEnable(code: string) {
    return request<{ enabled: true; recoveryCodes: string[] }>("/auth/mfa/enable", {
      method: "POST",
      body: JSON.stringify({ code }),
    });
  },
  mfaDisable(code: string) {
    return request<void>("/auth/mfa/disable", {
      method: "POST",
      body: JSON.stringify({ code }),
    });
  },
  refresh() {
    return request<{ accessToken: string }>("/auth/refresh", { method: "POST" });
  },
  logout() {
    return request<void>("/auth/logout", { method: "POST" });
  },
  me() {
    return request<{ user: AuthUser }>("/auth/me");
  },
};
