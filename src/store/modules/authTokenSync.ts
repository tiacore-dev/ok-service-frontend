interface RefreshedAuthTokens {
  access_token: string;
  refresh_token: string;
  session_id: string;
}

const REFRESHED_AUTH_TOKENS_KEY = "ok-service.refreshed-auth-tokens";

const getSessionId = (token?: string | null): string | null => {
  if (!token || typeof atob === "undefined") return null;

  try {
    const payload = token.split(".")[1];
    if (!payload) return null;

    const base64 = payload.replace(/-/g, "+").replace(/_/g, "/");
    const decoded = atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "="));
    const claims: unknown = JSON.parse(decoded);
    if (!claims || typeof claims !== "object") return null;

    const sessionId = (claims as Record<string, unknown>).session_id;
    return typeof sessionId === "string" ? sessionId : null;
  } catch {
    return null;
  }
};

export const readRefreshedAuthTokens = (
  accessToken?: string | null,
): RefreshedAuthTokens | null => {
  const currentSessionId = getSessionId(accessToken);
  if (!currentSessionId || typeof localStorage === "undefined") return null;

  try {
    const serialized = localStorage.getItem(REFRESHED_AUTH_TOKENS_KEY);
    if (!serialized) return null;

    const tokens: unknown = JSON.parse(serialized);
    if (!tokens || typeof tokens !== "object") return null;

    const stored = tokens as Record<string, unknown>;
    if (
      stored.session_id !== currentSessionId ||
      typeof stored.access_token !== "string" ||
      typeof stored.refresh_token !== "string"
    ) {
      return null;
    }

    return {
      session_id: currentSessionId,
      access_token: stored.access_token,
      refresh_token: stored.refresh_token,
    };
  } catch {
    return null;
  }
};

export const saveRefreshedAuthTokens = (
  tokens: Omit<RefreshedAuthTokens, "session_id">,
): void => {
  if (typeof localStorage === "undefined") return;
  const sessionId = getSessionId(tokens.access_token);
  if (!sessionId) return;

  try {
    localStorage.setItem(
      REFRESHED_AUTH_TOKENS_KEY,
      JSON.stringify({ ...tokens, session_id: sessionId }),
    );
  } catch {
    // Token refresh must still succeed if browser storage is unavailable.
  }
};

export const clearRefreshedAuthTokens = (): void => {
  if (typeof localStorage === "undefined") return;

  try {
    localStorage.removeItem(REFRESHED_AUTH_TOKENS_KEY);
  } catch {
    // Local auth state is cleared independently of browser storage.
  }
};
