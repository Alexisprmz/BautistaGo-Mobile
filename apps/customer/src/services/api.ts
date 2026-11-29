import { createApiClient, type AuthTokens, type AuthUser } from "@bautistago/api-client";
import { io, type Socket } from "socket.io-client";
import { WS_URL } from "@bautistago/ws-client";

let currentTokens: AuthTokens | null = null;
let currentUser: AuthUser | null = null;
let socketInstance: Socket | null = null;

const tokenListeners = new Set<(tokens: AuthTokens | null) => void>();
const userListeners = new Set<(user: AuthUser | null) => void>();

export const authStorage = {
  getTokens: () => currentTokens,
  getUser: () => currentUser,
  setSession: (user: AuthUser | null, tokens: AuthTokens | null) => {
    currentUser = user;
    currentTokens = tokens;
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
    tokenListeners.forEach((l) => l(t));
  },
  onSessionExpired: () => {
    authStorage.setSession(null, null);
  },
});

export function getSocket(): Socket {
  if (!socketInstance) {
    socketInstance = io(WS_URL, {
      transports: ["websocket"],
      auth: (cb) => cb({ token: currentTokens?.accessToken }),
      autoConnect: true,
      reconnectionDelayMax: 5000,
    });
  }
  return socketInstance;
}
