import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import {
  clearSession,
  getCurrentUser,
  getSession,
  logout as apiLogout,
  saveSession,
  type AuthSession,
  type AuthUser,
} from "../api/auth";

export type PortalView = "customer" | "supplier";

export type SiteLocation = {
  state_id?: number;
  state_name?: string;
  city_id?: number;
  city_name?: string;
};

const PORTAL_VIEW_KEY = "event-management.portal-view";
const SITE_LOCATION_KEY = "event-management.site-location";
const WELCOME_SEEN_PREFIX = "event-management.welcome-seen.";

function hasSeenWelcome(userId: number | undefined): boolean {
  if (!userId) return true;
  try {
    return localStorage.getItem(`${WELCOME_SEEN_PREFIX}${userId}`) === "1";
  } catch {
    return false;
  }
}

function markWelcomeSeen(userId: number | undefined): void {
  if (!userId) return;
  try {
    localStorage.setItem(`${WELCOME_SEEN_PREFIX}${userId}`, "1");
  } catch {
    // Ignore storage error
  }
}

function getStoredPortalView(): PortalView | null {
  try {
    const val = sessionStorage.getItem(PORTAL_VIEW_KEY);
    return val === "customer" || val === "supplier" ? val : null;
  } catch {
    return null;
  }
}

function getStoredLocation(): SiteLocation {
  try {
    const raw = localStorage.getItem(SITE_LOCATION_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as SiteLocation;
    return typeof parsed === "object" && parsed !== null ? parsed : {};
  } catch {
    return {};
  }
}

type AuthContextValue = {
  user: AuthUser | null;
  loading: boolean;
  portalView: PortalView;
  setPortalView: (view: PortalView) => void;
  location: SiteLocation;
  setLocation: (next: SiteLocation) => void;
  welcomeOpen: boolean;
  openWelcome: () => void;
  dismissWelcome: () => void;
  setAuthenticatedSession: (session: AuthSession) => void;
  updateUserAndTokens: (
    user: AuthUser,
    tokens?: { access: string; refresh: string },
  ) => void;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function resolvePortalView(
  user: AuthUser | null,
  preferred: PortalView | null,
): PortalView {
  if (user?.is_supplier || user?.role === "SUPPLIER") {
    return preferred ?? "supplier";
  }
  return "customer";
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() => {
    return getSession("user")?.user ?? null;
  });
  const [loading, setLoading] = useState(() => Boolean(getSession("user")));
  const [portalView, setPortalViewState] = useState<PortalView>(() =>
    resolvePortalView(getSession("user")?.user ?? null, getStoredPortalView()),
  );
  const [location, setLocationState] = useState<SiteLocation>(getStoredLocation);
  const [welcomeOpen, setWelcomeOpen] = useState<boolean>(() => {
    const initialUser = getSession("user")?.user;
    return Boolean(initialUser && !hasSeenWelcome(initialUser.id));
  });

  const openWelcome = useCallback(() => {
    setWelcomeOpen(true);
  }, []);

  const dismissWelcome = useCallback(() => {
    markWelcomeSeen(user?.id);
    setWelcomeOpen(false);
  }, [user?.id]);

  const setPortalView = useCallback(
    (view: PortalView) => {
      const next = resolvePortalView(user, view);
      setPortalViewState(next);
      try {
        sessionStorage.setItem(PORTAL_VIEW_KEY, next);
      } catch {
        // Ignore storage error
      }
    },
    [user],
  );

  const setLocation = useCallback((next: SiteLocation) => {
    setLocationState(next);
    try {
      localStorage.setItem(SITE_LOCATION_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage error
    }
  }, []);

  const refreshUser = useCallback(async () => {
    const existing = getSession("user");
    if (!existing) {
      setUser(null);
      setLoading(false);
      return;
    }

    try {
      const me = await getCurrentUser("user");
      setUser(me);
      const latestSession = getSession("user") ?? existing;
      saveSession({ ...latestSession, user: me }, "user");
      setPortalViewState((curr) => resolvePortalView(me, curr));
    } catch {
      clearSession("user");
      setUser(null);
      setPortalViewState("customer");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  const setAuthenticatedSession = useCallback((session: AuthSession) => {
    saveSession(session, "user");
    setUser(session.user);
    setPortalViewState(resolvePortalView(session.user, getStoredPortalView()));
    setLoading(false);
    if (!hasSeenWelcome(session.user?.id)) {
      setWelcomeOpen(true);
    }
  }, []);

  const updateUserAndTokens = useCallback(
    (nextUser: AuthUser, tokens?: { access: string; refresh: string }) => {
      const existing = getSession("user");
      if (existing) {
        saveSession(
          {
            access: tokens?.access ?? existing.access,
            refresh: tokens?.refresh ?? existing.refresh,
            user: nextUser,
          },
          "user",
        );
      }
      setUser(nextUser);
      setPortalViewState(resolvePortalView(nextUser, getStoredPortalView()));
    },
    [],
  );

  const logout = useCallback(async () => {
    try {
      await apiLogout("user");
    } catch {
      clearSession("user");
    } finally {
      setUser(null);
      setWelcomeOpen(false);
      setPortalViewState("customer");
      try {
        sessionStorage.removeItem(PORTAL_VIEW_KEY);
      } catch {
        // Ignore storage error
      }
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        portalView,
        setPortalView,
        location,
        setLocation,
        welcomeOpen,
        openWelcome,
        dismissWelcome,
        setAuthenticatedSession,
        updateUserAndTokens,
        refreshUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider.");
  }
  return ctx;
}
