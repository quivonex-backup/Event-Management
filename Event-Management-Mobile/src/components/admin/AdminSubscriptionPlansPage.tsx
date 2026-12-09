import AdminDataPage from "./AdminDataPage";
import type { AdminResourceDefinition } from "../../types/admin";

const definition: AdminResourceDefinition = {
  title: "Subscription plans",
  singularTitle: "Plan",
  endpoint: "admin/subscriptions/plans/",
  description: "Browse and filter available supplier membership tiers, pricing, and durations.",
  method: "GET",
  searchPlaceholder: "Filter plans by name, billing cycle or feature…",
  titlePaths: ["name", "title"],
  subtitlePaths: ["description", "billing_cycle", "interval"],
  statusPath: "is_active",
  badgePaths: ["duration_days", "billing_cycle", "max_listings"],
  currencyPaths: ["price", "amount", "monthly_price", "annual_price"],
  filterPath: "is_active",
  columns: [
    { key: "title", label: "Plan", paths: ["name", "title"], flex: 1.4 },
    { key: "price", label: "Price", paths: ["price", "amount"], format: "currency", flex: 0.9 },
    { key: "duration", label: "Duration (days)", paths: ["duration_days", "billing_cycle"], flex: 0.9 },
    { key: "status", label: "Status", paths: ["is_active", "status"], format: "badge", flex: 0.8 },
  ],
};

export default function AdminSubscriptionPlansPage() {
  return <AdminDataPage definition={definition} />;
}
