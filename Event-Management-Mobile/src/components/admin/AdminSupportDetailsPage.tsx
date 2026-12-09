import AdminRecordDetailsPage from "./AdminRecordDetailsPage";
import SupportTicketActionsCard from "./SupportTicketActionsCard";

type Props = {
  ticketId: number;
  onBack: () => void;
};

export default function AdminSupportDetailsPage({
  ticketId,
  onBack,
}: Props) {
  return (
    <AdminRecordDetailsPage
      title="Support tickets"
      endpoint="admin/support/tickets/detail/"
      recordId={ticketId}
      onBack={onBack}
      titlePaths={["subject", "title", "ticket_number"]}
      subtitlePaths={["user_email", "requester_email", "customer_name"]}
      statusPath="status"
      renderActions={(record, refresh) => (
        <SupportTicketActionsCard
          ticketId={ticketId}
          status={String(record.status ?? "OPEN")}
          onUpdated={refresh}
        />
      )}
    />
  );
}
