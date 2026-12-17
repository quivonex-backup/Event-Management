import { getSupplierProfile } from "../api/platform";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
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
import { ApiError, SESSION_EXPIRED_EVENT } from "../api/client";

import { disableWebNotifications } from "../lib/webNotifications";

export type PortalView = "customer" | "supplier";

export type SiteLocation = {
  state_id?: number;
  state_name?: string;
  city_id?: number;
  city_name?: string;
};

type AuthContextValue = {
  isApprovedSupplier: boolean;
  ownBusinessName: string | null;
  checkingSupplier: boolean;
  supplierCheckFailed: boolean;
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
    tokens?: {
      access: string;
      refresh: string;
    },
  ) => void;

  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
};

const PORTAL_VIEW_KEY = "event-management.portal-view";
const SITE_LOCATION_KEY = "event-management.site-location";
const WELCOME_SEEN_PREFIX = "event-management.welcome-seen.";

const AuthContext = createContext<AuthContextValue | undefined>(
  undefined,
);

function isSupplier(user: AuthUser | null): boolean {
  return Boolean(
    user?.supplier_status || user?.is_supplier ||
      user?.role?.toUpperCase() === "SUPPLIER",
  );
}

function hasSeenWelcome(userId: number | undefined): boolean {
  if (!userId) return true;

  try {
    return (
      localStorage.getItem(`${WELCOME_SEEN_PREFIX}${userId}`) === "1"
    );
  } catch {
    return false;
  }
}

function markWelcomeSeen(userId: number | undefined): void {
  if (!userId) return;

  try {
    localStorage.setItem(`${WELCOME_SEEN_PREFIX}${userId}`, "1");
  } catch {
    // The interface remains usable when browser storage is unavailable.
  }
}

function getStoredPortalView(): PortalView | null {
  try {
    const value = sessionStorage.getItem(PORTAL_VIEW_KEY);

    return value === "customer" || value === "supplier"
      ? value
      : null;
  } catch {
    return null;
  }
}

function storePortalView(view: PortalView): void {
  try {
    sessionStorage.setItem(PORTAL_VIEW_KEY, view);
  } catch {
    // Keep the selected view in memory when storage is unavailable.
  }
}

function resolvePortalView(
  user: AuthUser | null,
  preferred: PortalView | null,
): PortalView {
  if (!isSupplier(user)) return "customer";

  return preferred ?? "supplier";
}

function isValidId(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value > 0
  );
}

function normalizeLocation(value: unknown): SiteLocation {
  if (typeof value !== "object" || value === null) return {};

  const source = value as Record<string, unknown>;
  const result: SiteLocation = {};

  if (isValidId(source.state_id)) {
    result.state_id = source.state_id;

    if (typeof source.state_name === "string") {
      result.state_name = source.state_name.trim();
    }
  }

  if (isValidId(source.city_id)) {
    result.city_id = source.city_id;

    if (typeof source.city_name === "string") {
      result.city_name = source.city_name.trim();
    }
  }

  return result;
}

function getStoredLocation(): SiteLocation {
  try {
    const raw = localStorage.getItem(SITE_LOCATION_KEY);

    return raw ? normalizeLocation(JSON.parse(raw)) : {};
  } catch {
    return {};
  }
}

function safelyClearSession(): void {
  try {
    clearSession("user");
  } catch {
    // In-memory authentication is cleared independently.
  }
}

function persistUpdatedSession(session: AuthSession): void {
  try {
    saveSession(session, "user");
  } catch {
    // A storage failure should not discard a valid in-memory account.
  }
}

export function AuthProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [initialSession] = useState(() => getSession("user"));

  const [user, setUser] = useState<AuthUser | null>(
    initialSession?.user ?? null,
  );

  const userRef = useRef<AuthUser | null>(
    initialSession?.user ?? null,
  );

  const sessionVersion = useRef(0);

  const [loading, setLoading] = useState(
    Boolean(initialSession),
  );

  const [portalView, setPortalViewState] = useState<PortalView>(
    () =>
      resolvePortalView(
        initialSession?.user ?? null,
        getStoredPortalView(),
      ),
  );

  const portalViewRef = useRef(portalView);

  // Retire previously registered browser push tokens now that the site uses a badge.
  useEffect(() => {
    if (!loading && user) void disableWebNotifications(portalViewRef.current, user.id).catch(() => undefined);
  }, [loading, user]);
  const [access, setAccess] = useState<{ account: AuthUser; granted: boolean; failed?: boolean; businessName?: string | null } | null>(null);
  const candidate = isSupplier(user);
  const checkingSupplier = candidate && access?.account !== user;
  const isApprovedSupplier = candidate && access?.account === user && access.granted;
  const ownBusinessName = access?.account === user ? access.businessName ?? null : null;
  const supplierCheckFailed = candidate && access?.account === user && Boolean(access.failed);

  useEffect(() => {
    if (loading || !user || !candidate) return;
    let active = true;
    let busy = false;
    let timer: number | undefined;
    // The business record owns approval. Personal details are checked when applying.
    async function check(account: AuthUser) {
      if (!active || busy) return;
      busy = true;
      window.clearTimeout(timer);
      try {
        const business = await getSupplierProfile();
        if (!active) return;
        setAccess({ account, granted: business.approval_status === "APPROVED", businessName: business.business_name || null });
        if (business.approval_status === "PENDING") {
          timer = window.setTimeout(() => void check(account), 20000);
        }
      } catch (error) {
        if (active) setAccess({ account, granted: false, failed: !(error instanceof ApiError && [400, 403, 404].includes(error.status)) });
      } finally {
        busy = false;
      }
    }
    const recheck = () => void check(user);
    recheck();
    window.addEventListener("focus", recheck);
    return () => {
      active = false;
      window.clearTimeout(timer);
      window.removeEventListener("focus", recheck);
    };
  }, [user, loading, candidate]);

  const [location, setLocationState] = useState<SiteLocation>(
    getStoredLocation,
  );

  const [welcomeOpen, setWelcomeOpen] = useState(() => {
    const initialUser = initialSession?.user;

    return Boolean(
      initialUser && !hasSeenWelcome(initialUser.id),
    );
  });

  const applyUser = useCallback((nextUser: AuthUser | null) => {
    userRef.current = nextUser;
    setUser(nextUser);
  }, []);

  const applyPortalView = useCallback((next: PortalView) => {
    portalViewRef.current = next;
    setPortalViewState(next);
    storePortalView(next);
  }, []);

  const resetAuthentication = useCallback(() => {
    safelyClearSession();
    applyUser(null);
    applyPortalView("customer");
    setWelcomeOpen(false);
    setLoading(false);
  }, [applyUser, applyPortalView]);

  useEffect(() => {
    function handleExpiredSession() {
      sessionVersion.current += 1;
      resetAuthentication();
    }
    window.addEventListener(SESSION_EXPIRED_EVENT, handleExpiredSession);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, handleExpiredSession);
  }, [resetAuthentication]);

  const openWelcome = useCallback(() => {
    if (userRef.current) {
      setWelcomeOpen(true);
    }
  }, []);

  const dismissWelcome = useCallback(() => {
    markWelcomeSeen(userRef.current?.id);
    setWelcomeOpen(false);
  }, []);

  const setPortalView = useCallback(
    (view: PortalView) => {
      applyPortalView(
        resolvePortalView(userRef.current, view),
      );
    },
    [applyPortalView],
  );

  const setLocation = useCallback((next: SiteLocation) => {
    const normalized = normalizeLocation(next);

    setLocationState(normalized);

    try {
      localStorage.setItem(
        SITE_LOCATION_KEY,
        JSON.stringify(normalized),
      );
    } catch {
      // Location selection still works without persistent storage.
    }
  }, []);

  const refreshUser = useCallback(async () => {
    const version = ++sessionVersion.current;
    const existing = getSession("user");

    if (!existing) {
      resetAuthentication();
      return;
    }

    try {
      const account = await getCurrentUser("user");

      if (version !== sessionVersion.current) return;

      const latest = getSession("user") ?? existing;

      persistUpdatedSession({
        ...latest,
        user: account,
      });

      applyUser(account);

      applyPortalView(
        resolvePortalView(account, portalViewRef.current),
      );
    } catch (requestError) {
      if (version !== sessionVersion.current) return;

      if (
        requestError instanceof ApiError &&
        requestError.status === 401
      ) {
        resetAuthentication();
      }

      // Preserve the saved account on temporary network/server errors.
      // Backend permissions remain authoritative for every request.
    } finally {
      if (version === sessionVersion.current) {
        setLoading(false);
      }
    }
  }, [applyUser, applyPortalView, resetAuthentication]);

  useEffect(() => {
    void refreshUser();

    return () => {
      sessionVersion.current += 1;
    };
  }, [refreshUser]);

  const setAuthenticatedSession = useCallback(
    (session: AuthSession) => {
      // Persist before updating the interface so failures reach the caller.
      saveSession(session, "user");

      sessionVersion.current += 1;

      applyUser(session.user);

      applyPortalView(
        resolvePortalView(
          session.user,
          getStoredPortalView(),
        ),
      );

      setLoading(false);
      setWelcomeOpen(!hasSeenWelcome(session.user.id));
    },
    [applyUser, applyPortalView],
  );

  const updateUserAndTokens = useCallback(
    (
      nextUser: AuthUser,
      tokens?: {
        access: string;
        refresh: string;
      },
    ) => {
      const existing = getSession("user");

      if (
        !userRef.current ||
        userRef.current.id !== nextUser.id ||
        (existing && existing.user.id !== nextUser.id)
      ) {
        return;
      }

      sessionVersion.current += 1;

      if (existing) {
        persistUpdatedSession({
          access: tokens?.access ?? existing.access,
          refresh: tokens?.refresh ?? existing.refresh,
          user: nextUser,
        });
      }

      applyUser(nextUser);

      applyPortalView(
        resolvePortalView(
          nextUser,
          portalViewRef.current,
        ),
      );

      setLoading(false);
    },
    [applyUser, applyPortalView],
  );

  const logout = useCallback(async () => {
    const version = ++sessionVersion.current;

    try {
      const account = userRef.current;
      if (account) {
        await disableWebNotifications(portalViewRef.current, account.id).catch(() => undefined);
      }
      if (version === sessionVersion.current) await apiLogout("user");
    } catch {
      // Local sign-out should still complete if the API is unavailable.
    } finally {
      if (version === sessionVersion.current) {
        resetAuthentication();
      }
    }
  }, [resetAuthentication]);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        checkingSupplier,
        supplierCheckFailed,
        isApprovedSupplier,
        ownBusinessName,
        portalView: isApprovedSupplier ? portalView : "customer",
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

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error(
      "useAuth must be used inside AuthProvider.",
    );
  }

  return context;
}
