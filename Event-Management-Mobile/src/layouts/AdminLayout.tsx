import { useEffect, useState } from "react";
import {
  BackHandler,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import {
  SafeAreaProvider,
  SafeAreaView,
} from "react-native-safe-area-context";

import AdminHeader from "../components/admin/AdminHeader";
import AdminSidebar, {
  adminMenuGroups,
} from "../components/admin/AdminSidebar";

import AdminUsersPage from "../components/admin/AdminUsersPage";
import AdminUserDetailsPage from "../components/admin/AdminUserDetailsPage";
import AdminUserStatusActions from "../components/admin/AdminUserStatusActions";
import AdminSuppliersPage from "../components/admin/AdminSuppliersPage";
import AdminSupplierDetailsPage from "../components/admin/AdminSupplierDetailsPage";
import AdminNavigator from "../navigation/AdminNavigator";

import { apiRequest } from "../api/client";
import { useTheme } from "../theme/ThemeProvider";
import type { AdminScreen } from "../types/navigation";

type AdminLayoutProps = {
  onLogoutSuccess: () => void;
};

type SelectedUser = {
  id: number;
  is_active: boolean;
};

function UserAccessPanel({
  userId,
  onUpdated,
}: {
  userId: number;
  onUpdated: () => void;
}) {
  const { colors } = useTheme();

  const [user, setUser] = useState<SelectedUser | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadAccess() {
      setUser(null);
      setError("");

      try {
        const result = await apiRequest<SelectedUser>(
          "admin/users/detail/",
          {
            method: "POST",
            session: "admin",
            signal: controller.signal,
            body: { id: userId },
          },
        );

        if (
          result?.id !== userId ||
          typeof result.is_active !== "boolean"
        ) {
          throw new Error("Could not read account status.");
        }

        if (!controller.signal.aborted) setUser(result);
      } catch (requestError) {
        if (!controller.signal.aborted) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Could not load account access.",
          );
        }
      }
    }

    void loadAccess();

    return () => controller.abort();
  }, [userId]);

  if (error) {
    return (
      <Text accessibilityRole="alert" style={{ color: colors.error }}>
        {error}
      </Text>
    );
  }

  if (!user) {
    return <Text style={{ color: colors.muted }}>Loading account access…</Text>;
  }

  return (
    <AdminUserStatusActions
      userId={user.id}
      isActive={user.is_active}
      onUpdated={onUpdated}
    />
  );
}

function AdminContent({ onLogoutSuccess }: AdminLayoutProps) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 900;

  const [activeScreen, setActiveScreen] = useState<AdminScreen>("dashboard");
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);
  const [selectedSupplierId, setSelectedSupplierId] =
    useState<number | null>(null);
  const [selectedListingId, setSelectedListingId] =
    useState<number | null>(null);
  const [selectedRequestId, setSelectedRequestId] =
    useState<number | null>(null);
  const [selectedPaymentId, setSelectedPaymentId] =
    useState<number | null>(null);
  const [selectedTicketId, setSelectedTicketId] =
    useState<number | null>(null);

  const [userVersion, setUserVersion] = useState(0);
  const [unreadNotifications, setUnreadNotifications] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function loadUnreadCount() {
      try {
        const result = await apiRequest<unknown>("admin/notifications/", {
          session: "admin",
          signal: controller.signal,
        });

        const list = Array.isArray(result)
          ? result
          : result &&
              typeof result === "object" &&
              Array.isArray((result as { results?: unknown }).results)
            ? (result as { results: unknown[] }).results
            : [];

        const unread = list.filter(
          (item) =>
            item &&
            typeof item === "object" &&
            (item as { is_read?: unknown }).is_read === false,
        ).length;

        if (!controller.signal.aborted) {
          setUnreadNotifications(unread);
        }
      } catch {
        // Non-blocking badge fetch; ignore silently if unavailable
      }
    }

    void loadUnreadCount();
    return () => controller.abort();
  }, [activeScreen]);

  const selectedItem = adminMenuGroups
    .flatMap((group) => [...group.items])
    .find((item) => item.key === activeScreen);

  let title = selectedItem?.label ?? "Admin panel";

  if (activeScreen === "users" && selectedUserId !== null) {
    title = "User details";
  }

  if (activeScreen === "suppliers" && selectedSupplierId !== null) {
    title = "Supplier details";
  }

  if (activeScreen === "listings" && selectedListingId !== null) {
    title = "Listing details";
  }

  if (activeScreen === "requests" && selectedRequestId !== null) {
    title = "Request details";
  }

  if (activeScreen === "payments" && selectedPaymentId !== null) {
    title = "Payment details";
  }

  if (activeScreen === "support" && selectedTicketId !== null) {
    title = "Ticket details";
  }

  function selectScreen(screen: AdminScreen) {
    setActiveScreen(screen);
    setSelectedUserId(null);
    setSelectedSupplierId(null);
    setSelectedListingId(null);
    setSelectedRequestId(null);
    setSelectedPaymentId(null);
    setSelectedTicketId(null);
    if (!isDesktop) {
      setMobileMenuOpen(false);
    }
  }

  function clearSelectedRecord() {
    setSelectedListingId(null);
    setSelectedRequestId(null);
    setSelectedPaymentId(null);
    setSelectedTicketId(null);
  }

  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        if (!isDesktop && mobileMenuOpen) {
          setMobileMenuOpen(false);
          return true;
        }

        if (selectedUserId !== null) {
          setSelectedUserId(null);
          return true;
        }

        if (selectedSupplierId !== null) {
          setSelectedSupplierId(null);
          return true;
        }

        if (
          selectedListingId !== null ||
          selectedRequestId !== null ||
          selectedPaymentId !== null ||
          selectedTicketId !== null
        ) {
          clearSelectedRecord();
          return true;
        }

        if (activeScreen !== "dashboard") {
          setActiveScreen("dashboard");
          return true;
        }

        return false;
      },
    );

    return () => subscription.remove();
  }, [
    activeScreen,
    isDesktop,
    mobileMenuOpen,
    selectedUserId,
    selectedSupplierId,
    selectedListingId,
    selectedRequestId,
    selectedPaymentId,
    selectedTicketId,
  ]);

  function renderScreen() {
    switch (activeScreen) {
      case "users":
        if (selectedUserId !== null) {
          return (
            <AdminUserDetailsPage
              key={`details-${selectedUserId}-${userVersion}`}
              userId={selectedUserId}
              onBack={() => setSelectedUserId(null)}
              footer={
                <UserAccessPanel
                  key={`access-${selectedUserId}-${userVersion}`}
                  userId={selectedUserId}
                  onUpdated={() => setUserVersion((value) => value + 1)}
                />
              }
            />
          );
        }

        return <AdminUsersPage onSelectUser={setSelectedUserId} />;

      case "suppliers":
        if (selectedSupplierId !== null) {
          return (
            <AdminSupplierDetailsPage
              supplierId={selectedSupplierId}
              onBack={() => setSelectedSupplierId(null)}
            />
          );
        }

        return (
          <AdminSuppliersPage onSelectSupplier={setSelectedSupplierId} />
        );

      default:
        return (
          <AdminNavigator
            activeScreen={activeScreen}
            selectedListingId={selectedListingId}
            selectedRequestId={selectedRequestId}
            selectedPaymentId={selectedPaymentId}
            selectedTicketId={selectedTicketId}
            onNavigateScreen={selectScreen}
            onSelectListing={setSelectedListingId}
            onSelectRequest={setSelectedRequestId}
            onSelectPayment={setSelectedPaymentId}
            onSelectTicket={setSelectedTicketId}
            onBackToList={clearSelectedRecord}
          />
        );
    }
  }

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <SafeAreaView
        edges={["top", "left", "right"]}
        style={{ backgroundColor: colors.primary }}
      >
        <AdminHeader
          title={title}
          menuOpen={isDesktop ? desktopSidebarOpen : mobileMenuOpen}
          notificationsActive={activeScreen === "notifications"}
          unreadNotifications={unreadNotifications}
          onMenuPress={() => {
            if (isDesktop) {
              setDesktopSidebarOpen((open) => !open);
            } else {
              setMobileMenuOpen((open) => !open);
            }
          }}
          onNotificationsPress={() => selectScreen("notifications")}
          onLogoutSuccess={onLogoutSuccess}
        />
      </SafeAreaView>

      <SafeAreaView
        edges={["bottom", "left", "right"]}
        style={[styles.bodyRow, { backgroundColor: colors.background }]}
      >
        {isDesktop ? (
          <AdminSidebar
            variant="inline"
            open={desktopSidebarOpen}
            activeScreen={activeScreen}
            onOpen={() => setDesktopSidebarOpen(true)}
            onClose={() => setDesktopSidebarOpen(false)}
            onSelect={selectScreen}
          />
        ) : null}

        <View style={styles.content}>{renderScreen()}</View>
      </SafeAreaView>

      {!isDesktop ? (
        <AdminSidebar
          variant="modal"
          open={mobileMenuOpen}
          activeScreen={activeScreen}
          onOpen={() => setMobileMenuOpen(true)}
          onClose={() => setMobileMenuOpen(false)}
          onSelect={selectScreen}
        />
      ) : null}
    </View>
  );
}

export default function AdminLayout(props: AdminLayoutProps) {
  return (
    <SafeAreaProvider>
      <AdminContent {...props} />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  bodyRow: {
    flex: 1,
    flexDirection: "row",
  },
  content: {
    flex: 1,
    minWidth: 0,
  },
});