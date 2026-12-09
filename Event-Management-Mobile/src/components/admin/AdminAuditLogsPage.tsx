import AdminDataPage from "./AdminDataPage";
import type { AdminResourceDefinition } from "../../types/admin";

const definition: AdminResourceDefinition = {
  title: "Audit logs",
  singularTitle: "Log entry",
  endpoint: "admin/audit-logs/search/",
  description: "Inspect administrative actions, actors, and target resources across the platform.",
  searchPlaceholder: "Search logs by action, actor email, target or IP…",
  titlePaths: ["action", "event", "description"],
  subtitlePaths: ["actor_email", "admin_email", "user_email", "target_type"],
  statusPath: "action",
  badgePaths: ["target_type", "ip_address"],
  datePaths: ["created_at", "timestamp"],
  filterPath: "action",
  columns: [
    { key: "title", label: "Action", paths: ["action", "event"], flex: 1.2 },
    { key: "actor", label: "Actor", paths: ["actor_email", "admin_email", "user_email"], flex: 1.2 },
    { key: "target", label: "Target", paths: ["target_type", "model", "entity"], flex: 1 },
    { key: "ip", label: "IP address", paths: ["ip_address"], flex: 0.9 },
    { key: "time", label: "Timestamp", paths: ["created_at", "timestamp"], format: "date", flex: 1.1 },
  ],
};

export default function AdminAuditLogsPage() {
  return <AdminDataPage definition={definition} />;
}
