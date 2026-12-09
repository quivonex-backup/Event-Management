import AdminDataPage from "./AdminDataPage";
import type { AdminResourceDefinition } from "../../types/admin";

const definition: AdminResourceDefinition = {
  title: "Notifications",
  singularTitle: "Notification",
  endpoint: "admin/notifications/search/",
  markReadEndpoint: "admin/notifications/mark-read/",
  description: "Review system alerts and notifications dispatched to customers and suppliers.",
  method: "POST",
  searchPlaceholder: "Filter notifications by title, recipient or message…",
  titlePaths: ["title", "subject", "notification_type", "type"],
  subtitlePaths: ["recipient_email", "user_email", "channel", "notification_type"],
  statusPath: "is_read",
  badgePaths: ["notification_type", "channel"],
  datePaths: ["created_at", "sent_at"],
  filterPath: "is_read",
  columns: [
    { key: "title", label: "Title", paths: ["title", "subject"], flex: 1.4 },
    { key: "recipient", label: "Recipient", paths: ["recipient_email", "user_email", "user.email"], flex: 1.2 },
    { key: "type", label: "Type", paths: ["notification_type", "type", "channel"], flex: 0.9 },
    { key: "sent", label: "Sent", paths: ["created_at", "sent_at"], format: "date", flex: 1 },
    { key: "status", label: "Read", paths: ["is_read", "status"], format: "badge", flex: 0.8 },
  ],
};

export default function AdminNotificationsPage() {
  return <AdminDataPage definition={definition} />;
}
