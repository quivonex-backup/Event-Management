import AdminDataPage from "./AdminDataPage";
import type { AdminResourceDefinition } from "../../types/admin";

type Props = {
  onSelectTicket: (ticketId: number) => void;
};

const definition: AdminResourceDefinition = {
  title: "Support tickets",
  singularTitle: "Ticket",
  endpoint: "admin/support/tickets/search/",
  detailEndpoint: "admin/support/tickets/detail/",
  description: "Triage customer and supplier support inquiries, filter by ticket status, and open conversations.",
  searchPlaceholder: "Search tickets by subject, ticket number or requester…",
  titlePaths: ["subject", "title", "ticket_number", "category"],
  subtitlePaths: ["user_email", "requester_email", "customer_name", "ticket_number"],
  statusPath: "status",
  badgePaths: ["priority", "category"],
  datePaths: ["created_at", "updated_at"],
  filterPath: "status",
  columns: [
    { key: "title", label: "Subject", paths: ["subject", "title", "ticket_number"], flex: 1.5 },
    { key: "requester", label: "Requester", paths: ["user_email", "requester_email", "customer_name"], flex: 1.2 },
    { key: "priority", label: "Priority", paths: ["priority"], format: "badge", flex: 0.8 },
    { key: "updated", label: "Updated", paths: ["updated_at", "created_at"], format: "date", flex: 1 },
    { key: "status", label: "Status", paths: ["status"], format: "badge", flex: 0.9 },
  ],
};

export default function AdminSupportPage({ onSelectTicket }: Props) {
  return (
    <AdminDataPage
      definition={definition}
      onSelectRecord={onSelectTicket}
    />
  );
}
