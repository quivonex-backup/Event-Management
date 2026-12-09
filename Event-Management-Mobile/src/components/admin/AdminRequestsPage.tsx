import AdminDataPage from "./AdminDataPage";
import type { AdminResourceDefinition } from "../../types/admin";

type Props = {
  onSelectRequest: (requestId: number) => void;
};

const definition: AdminResourceDefinition = {
  title: "Event requests",
  singularTitle: "Request",
  endpoint: "admin/requests/search/",
  detailEndpoint: "admin/requests/detail/",
  description: "Track customer event inquiries, filter by status, and open any request to inspect full requirements.",
  searchPlaceholder: "Search requests by event type, customer, city or title…",
  titlePaths: ["title", "event_title", "event_type_name", "event_type.name", "reference"],
  subtitlePaths: ["customer_name", "user_email", "customer.email", "city"],
  statusPath: "status",
  badgePaths: ["event_type_name", "city", "event_date"],
  currencyPaths: ["budget", "min_budget", "max_budget", "estimated_budget"],
  datePaths: ["event_date", "created_at", "updated_at"],
  filterPath: "status",
  columns: [
    { key: "title", label: "Event", paths: ["title", "event_title", "event_type_name", "reference"], flex: 1.4 },
    { key: "customer", label: "Customer", paths: ["customer_name", "user_email", "customer.email"], flex: 1.2 },
    { key: "city", label: "City", paths: ["city", "city_name"], flex: 0.9 },
    { key: "date", label: "Event date", paths: ["event_date", "created_at"], format: "date", flex: 1.1 },
    { key: "status", label: "Status", paths: ["status"], format: "badge", flex: 0.9 },
  ],
};

export default function AdminRequestsPage({ onSelectRequest }: Props) {
  return (
    <AdminDataPage
      definition={definition}
      onSelectRecord={onSelectRequest}
    />
  );
}
