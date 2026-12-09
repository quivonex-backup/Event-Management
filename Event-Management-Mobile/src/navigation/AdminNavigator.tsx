import AdminCategoriesPage from "../components/admin/AdminCategoriesPage";
import AdminCitiesPage from "../components/admin/AdminCitiesPage";
import AdminDashboardPage from "../components/admin/AdminDashboardPage";
import AdminEventTypesPage from "../components/admin/AdminEventTypesPage";
import AdminPincodesPage from "../components/admin/AdminPincodesPage";
import AdminAuditLogsPage from "../components/admin/AdminAuditLogsPage";
import AdminListingDetailsPage from "../components/admin/AdminListingDetailsPage";
import AdminListingsPage from "../components/admin/AdminListingsPage";
import AdminNotificationsPage from "../components/admin/AdminNotificationsPage";
import AdminPaymentDetailsPage from "../components/admin/AdminPaymentDetailsPage";
import AdminPaymentsPage from "../components/admin/AdminPaymentsPage";
import AdminReportsPage from "../components/admin/AdminReportsPage";
import AdminRequestDetailsPage from "../components/admin/AdminRequestDetailsPage";
import AdminRequestsPage from "../components/admin/AdminRequestsPage";
import AdminReviewsPage from "../components/admin/AdminReviewsPage";
import AdminStatesPage from "../components/admin/AdminStatesPage";
import AdminSubscriptionPlansPage from "../components/admin/AdminSubscriptionPlansPage";
import AdminSubscriptionsPage from "../components/admin/AdminSubscriptionsPage";
import AdminSupportDetailsPage from "../components/admin/AdminSupportDetailsPage";
import AdminSupportPage from "../components/admin/AdminSupportPage";
import type { AdminScreen } from "../types/navigation";

type Props = {
  activeScreen: AdminScreen;
  selectedListingId: number | null;
  selectedRequestId: number | null;
  selectedPaymentId: number | null;
  selectedTicketId: number | null;
  onNavigateScreen: (screen: AdminScreen) => void;
  onSelectListing: (id: number) => void;
  onSelectRequest: (id: number) => void;
  onSelectPayment: (id: number) => void;
  onSelectTicket: (id: number) => void;
  onBackToList: () => void;
};

export default function AdminNavigator({
  activeScreen,
  selectedListingId,
  selectedRequestId,
  selectedPaymentId,
  selectedTicketId,
  onNavigateScreen,
  onSelectListing,
  onSelectRequest,
  onSelectPayment,
  onSelectTicket,
  onBackToList,
}: Props) {
  switch (activeScreen) {
    case "dashboard":
      return (
        <AdminDashboardPage
          onNavigate={(target) => {
            switch (target) {
              case "suppliers_to_review":
                onNavigateScreen("suppliers");
                break;
              case "listings_to_review":
                onNavigateScreen("listings");
                break;
              case "new_requests":
              case "unassigned_requests":
                onNavigateScreen("requests");
                break;
              case "tickets_to_answer":
                onNavigateScreen("support");
                break;
            }
          }}
        />
      );
    case "categories":
      return <AdminCategoriesPage />;
    case "event-types":
      return <AdminEventTypesPage />;
    case "states":
      return <AdminStatesPage />;
    case "cities":
      return <AdminCitiesPage />;
    case "pincodes":
      return <AdminPincodesPage />;
    case "listings":
      return selectedListingId === null ? (
        <AdminListingsPage onSelectListing={onSelectListing} />
      ) : (
        <AdminListingDetailsPage
          listingId={selectedListingId}
          onBack={onBackToList}
        />
      );
    case "requests":
      return selectedRequestId === null ? (
        <AdminRequestsPage onSelectRequest={onSelectRequest} />
      ) : (
        <AdminRequestDetailsPage
          requestId={selectedRequestId}
          onBack={onBackToList}
        />
      );
    case "subscription-plans":
      return <AdminSubscriptionPlansPage />;
    case "subscriptions":
      return <AdminSubscriptionsPage />;
    case "payments":
      return selectedPaymentId === null ? (
        <AdminPaymentsPage onSelectPayment={onSelectPayment} />
      ) : (
        <AdminPaymentDetailsPage
          paymentId={selectedPaymentId}
          onBack={onBackToList}
        />
      );
    case "reviews":
      return <AdminReviewsPage />;
    case "support":
      return selectedTicketId === null ? (
        <AdminSupportPage onSelectTicket={onSelectTicket} />
      ) : (
        <AdminSupportDetailsPage
          ticketId={selectedTicketId}
          onBack={onBackToList}
        />
      );
    case "notifications":
      return <AdminNotificationsPage />;
    case "audit-logs":
      return <AdminAuditLogsPage />;
    case "reports":
      return <AdminReportsPage />;
    default:
      return null;
  }
}