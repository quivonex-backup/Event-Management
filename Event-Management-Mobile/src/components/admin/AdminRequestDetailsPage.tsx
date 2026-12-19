import AdminRecordDetailsPage from "./AdminRecordDetailsPage";

type Props = {
  requestId: number;
  onBack: () => void;
};

export default function AdminRequestDetailsPage({
  requestId,
  onBack,
}: Props) {
  return (
    <AdminRecordDetailsPage
      title="Event requests"
      endpoint="admin/requests/detail/"
      recordId={requestId}
      onBack={onBack}
      titlePaths={["title", "event_title", "event_type.name", "event_type_name", "reference"]}
      subtitlePaths={["customer_name", "user_email", "city.name"]}
      statusPath="status"
      currencyPaths={["budget", "min_budget", "max_budget", "estimated_budget"]}
    />
  );
}
