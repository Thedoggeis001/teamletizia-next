const TOKEN_KEY = "store_token";

export type StoreUser = {
  id: number;
  name: string;
  email: string;
  is_admin?: boolean;
  /** null = email non ancora confermata */
  email_verified_at?: string | null;
};

type ApiEnvelope<T> = {
  success?: boolean;
  message?: string;
  data?: T | null;
  user?: T;
  token?: string;
  errors?: Record<string, string[]> | null;
};

type AuthPayload = {
  token?: string;
  user?: StoreUser;
};

export type EmailVerificationParams = {
  id: string;
  hash: string;
  expires: string;
  signature: string;
};

function getApiBase() {
  return "/api/store";
}

function isBrowser() {
  return typeof window !== "undefined";
}

async function parseJson<T>(res: Response): Promise<T | null> {
  try {
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

/** Messaggio leggibile: prima gli errori dei campi, poi il messaggio generale */
function getErrorMessage(payload: unknown, fallback: string): string {
  if (payload && typeof payload === "object") {
    const data = payload as { errors?: unknown; message?: unknown };

    if (data.errors && typeof data.errors === "object") {
      const lines = Object.values(data.errors as Record<string, unknown>)
        .flat()
        .filter((line): line is string => typeof line === "string");

      if (lines.length > 0) return lines.join(" ");
    }

    if (typeof data.message === "string" && data.message) return data.message;
  }

  return fallback;
}

const TOO_MANY_ATTEMPTS = "Too many attempts. Please wait a few minutes and try again.";

function getAuthHeaders(includeJson = true): HeadersInit {
  const token = getStoreToken();

  return {
    Accept: "application/json",
    ...(includeJson ? { "Content-Type": "application/json" } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function authFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${getApiBase()}${path}`, {
    ...init,
    headers: {
      ...getAuthHeaders(!(init?.body instanceof FormData)),
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });

  const payload = await parseJson<T & ApiEnvelope<unknown>>(res);

  if (res.status === 401 || res.status === 403) {
    clearStoreToken();
  }

  if (res.status === 429) {
    throw new Error(TOO_MANY_ATTEMPTS);
  }

  if (!res.ok) {
    throw new Error(getErrorMessage(payload, "Something went wrong. Please try again."));
  }

  return (payload ?? {}) as T;
}

/** Richiesta senza account (password dimenticata, conferma email) */
async function publicPost(path: string, body: unknown, fallback: string): Promise<ApiEnvelope<unknown>> {
  const res = await fetch(`${getApiBase()}${path}`, {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  });

  const payload = await parseJson<ApiEnvelope<unknown>>(res);

  if (res.status === 429) {
    throw new Error(TOO_MANY_ATTEMPTS);
  }

  if (!res.ok) {
    throw new Error(getErrorMessage(payload, fallback));
  }

  return payload ?? {};
}

export function getStoreToken(): string | null {
  if (!isBrowser()) return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function setStoreToken(token: string): void {
  if (!isBrowser()) return;
  window.localStorage.setItem(TOKEN_KEY, token);
}

export function clearStoreToken(): void {
  if (!isBrowser()) return;
  window.localStorage.removeItem(TOKEN_KEY);
}

export function isStoreLoggedIn(): boolean {
  return !!getStoreToken();
}

/** L'email del cliente è confermata? (serve per pagare) */
export function isEmailVerified(user: StoreUser | null | undefined): boolean {
  return !!user?.email_verified_at;
}

export async function storeLogin(email: string, password: string): Promise<string> {
  const result = await authFetch<ApiEnvelope<AuthPayload>>("/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });

  const token = result.token ?? result.data?.token;

  if (!token) {
    throw new Error(getErrorMessage(result, "Login failed. Please try again."));
  }

  setStoreToken(token);
  return token;
}

export async function storeRegister(
  name: string,
  email: string,
  password: string,
  password_confirmation: string
): Promise<string> {
  const result = await authFetch<ApiEnvelope<AuthPayload>>("/register", {
    method: "POST",
    body: JSON.stringify({
      name,
      email,
      password,
      password_confirmation,
    }),
  });

  const token = result.token ?? result.data?.token;

  if (!token) {
    throw new Error(getErrorMessage(result, "Registration failed. Please try again."));
  }

  setStoreToken(token);
  return token;
}

export async function getStoreMe(): Promise<StoreUser> {
  const result = await authFetch<ApiEnvelope<StoreUser>>("/me", {
    method: "GET",
  });

  const user = result.user ?? result.data;

  if (!user) {
    clearStoreToken();
    throw new Error(getErrorMessage(result, "Could not load your account."));
  }

  return user;
}

export async function storeLogout(): Promise<void> {
  try {
    await authFetch("/logout", {
      method: "POST",
    });
  } catch {
    // puliamo comunque il token locale
  } finally {
    clearStoreToken();
  }
}

/** Password dimenticata: la risposta è sempre la stessa, che l'email esista o no */
export async function requestPasswordReset(email: string): Promise<string> {
  const result = await publicPost("/forgot-password", { email }, "Could not send the email. Please try again.");
  return result.message ?? "If an account exists for this email, we have sent a link to reset your password.";
}

/** Nuova password dal link dell'email (dopo il reset il cliente è disconnesso ovunque) */
export async function resetPassword(
  token: string,
  email: string,
  password: string,
  password_confirmation: string
): Promise<string> {
  const result = await publicPost(
    "/reset-password",
    { token, email, password, password_confirmation },
    "Could not reset your password. Please try again."
  );

  clearStoreToken();
  return result.message ?? "Your password has been reset. You can now log in.";
}

/** Conferma dell'email dal link (non serve essere connessi) */
export async function verifyEmail(params: EmailVerificationParams): Promise<string> {
  const result = await publicPost("/email/verify", params, "This confirmation link is not valid.");
  return result.message ?? "Your email address is confirmed. Thank you!";
}

/** Nuovo invio dell'email di conferma (cliente connesso) */
export async function resendVerificationEmail(): Promise<{ message: string; alreadyVerified: boolean }> {
  const result = await authFetch<ApiEnvelope<{ already_verified?: boolean }>>("/email/resend", {
    method: "POST",
    body: JSON.stringify({}),
  });

  return {
    message: result.message ?? "We sent you a new confirmation link. Check your inbox.",
    alreadyVerified: Boolean(result.data?.already_verified),
  };
}