import AdminRecordDetailsPage from "./AdminRecordDetailsPage";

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
      subtitlePaths={["supplier_name", "supplier.business_name", "category_name", "city"]}
      statusPath="approval_status"
      currencyPaths={["price", "base_price", "min_price", "max_price"]}
    />
  );
}
