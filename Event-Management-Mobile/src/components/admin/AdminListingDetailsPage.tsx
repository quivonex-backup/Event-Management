import AdminRecordDetailsPage from "./AdminRecordDetailsPage";
import ApprovalModerationCard from "./ApprovalModerationCard";

type Props = {
  listingId: number;
  onBack: () => void;
};

export default function AdminListingDetailsPage({
  listingId,
  onBack,
}: Props) {
  return (
    <AdminRecordDetailsPage
      title="Listings"
      endpoint="admin/listings/detail/"
      recordId={listingId}
      onBack={onBack}
      titlePaths={["title", "name"]}
      subtitlePaths={["business_name", "supplier_name", "supplier.business_name", "category_name", "city"]}
      statusPath="status"
      currencyPaths={["price", "base_price", "min_price", "max_price"]}
      renderActions={(record, refresh) => (
        <ApprovalModerationCard
          resourceLabel="listing"
          recordId={listingId}
          status={String(record.status ?? record.approval_status ?? "PENDING_APPROVAL")}
          approveEndpoint="admin/listings/approve/"
          rejectEndpoint="admin/listings/reject/"
          currentReason={
            typeof record.status_reason === "string"
              ? record.status_reason
              : typeof record.rejection_reason === "string"
                ? record.rejection_reason
                : ""
          }
          onUpdated={refresh}
        />
      )}
    />
  );
}
