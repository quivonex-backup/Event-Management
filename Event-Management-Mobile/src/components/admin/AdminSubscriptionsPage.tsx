import AdminDataPage from "./AdminDataPage";
import type { AdminResourceDefinition } from "../../types/admin";

const definition: AdminResourceDefinition = {
  title: "Subscriptions",
  singularTitle: "Subscription",
  endpoint: "admin/subscriptions/search/",
  description: "Monitor active, trial, and expired supplier subscriptions across plans.",
  searchPlaceholder: "Search by supplier, email or plan name…",
  titlePaths: ["supplier_name", "supplier.business_name", "plan_name", "plan.name"],
  subtitlePaths: ["plan_name", "plan.name", "supplier_email", "user_email"],
  statusPath: "status",
  badgePaths: ["plan_name", "auto_renew"],
  currencyPaths: ["amount", "price"],
  datePaths: ["start_date", "end_date", "expires_at", "created_at"],
  filterPath: "status",
  columns: [
    { key: "title", label: "Supplier", paths: ["supplier_name", "supplier.business_name", "supplier_email"], flex: 1.4 },
    { key: "plan", label: "Plan", paths: ["plan_name", "plan.name"], flex: 1 },
    { key: "start", label: "Starts", paths: ["start_date", "created_at"], format: "date", flex: 1 },
    { key: "end", label: "Expires", paths: ["end_date", "expires_at"], format: "date", flex: 1 },
    { key: "status", label: "Status", paths: ["status"], format: "badge", flex: 0.9 },
  ],
};

export default function AdminSubscriptionsPage() {
  return <AdminDataPage definition={definition} />;
}
