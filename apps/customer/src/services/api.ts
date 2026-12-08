import { createApiClient, type AuthTokens, type AuthUser } from "@bautistago/api-client";
import { io, type Socket } from "socket.io-client";
import { WS_URL } from "@bautistago/ws-client";

const AUTH_STORAGE_KEY = "bautistago-customer-auth";

interface PersistedSession {
  user: AuthUser;
  tokens: AuthTokens;
}

function readStoredSession(): PersistedSession | null {
  try {
    if (typeof window === "undefined" || typeof window.localStorage === "undefined") {
      return null;
    }
    const raw = window.localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedSession>;
    if (parsed?.user?.id && parsed?.tokens?.accessToken && parsed?.tokens?.refreshToken) {
      return { user: parsed.user, tokens: parsed.tokens };
    }
    return null;
  } catch {
    return null;
  }
}

function writeStoredSession(user: AuthUser | null, tokens: AuthTokens | null): void {
  try {
    if (typeof window === "undefined" || typeof window.localStorage === "undefined") {
      return;
    }
    if (user && tokens) {
      window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify({ user, tokens }));
    } else {
      window.localStorage.removeItem(AUTH_STORAGE_KEY);
    }
  } catch {
    // Ignorar errores de almacenamiento (modo privado o cuota excedida)
  }
}

const initialSession = readStoredSession();

let currentTokens: AuthTokens | null = initialSession?.tokens ?? null;
let currentUser: AuthUser | null = initialSession?.user ?? null;
let socketInstance: Socket | null = null;

const tokenListeners = new Set<(tokens: AuthTokens | null) => void>();
const userListeners = new Set<(user: AuthUser | null) => void>();

export const authStorage = {
  getTokens: () => currentTokens,
  getUser: () => currentUser,
  setSession: (user: AuthUser | null, tokens: AuthTokens | null) => {
    currentUser = user;
    currentTokens = tokens;
    writeStoredSession(user, tokens);
    userListeners.forEach((l) => l(user));
    tokenListeners.forEach((l) => l(tokens));
    if (socketInstance) {
      socketInstance.disconnect();
      if (tokens?.accessToken) {
        socketInstance.connect();
      }
    }
  },
  subscribeTokens: (l: (t: AuthTokens | null) => void) => {
    tokenListeners.add(l);
    return () => {
      tokenListeners.delete(l);
    };
  },
  subscribeUser: (l: (u: AuthUser | null) => void) => {
    userListeners.add(l);
    return () => {
      userListeners.delete(l);
    };
  },
};

export const api = createApiClient({
  getTokens: () => currentTokens,
  setTokens: (t) => {
    currentTokens = t;
    writeStoredSession(currentUser, t);
    tokenListeners.forEach((l) => l(t));
  },
  onSessionExpired: () => {
    authStorage.setSession(null, null);
  },
});

export function getSocket(): Socket {
  if (!socketInstance) {
    socketInstance = io(WS_URL, {
      transports: ["websocket", "polling"],
      auth: (cb) => cb({ token: currentTokens?.accessToken }),
      autoConnect: Boolean(currentTokens?.accessToken),
      reconnectionDelayMax: 5000,
    });
  }
  return socketInstance;
}
