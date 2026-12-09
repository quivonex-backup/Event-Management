import AdminDataPage from "./AdminDataPage";
import type { AdminResourceDefinition } from "../../types/admin";

type Props = {
  onSelectListing: (listingId: number) => void;
};

const definition: AdminResourceDefinition = {
  title: "Listings",
  singularTitle: "Listing",
  endpoint: "admin/listings/search/",
  detailEndpoint: "admin/listings/detail/",
  approveEndpoint: "admin/listings/approve/",
  description: "Review submitted supplier listings, filter by approval status, and inspect full listing details.",
  searchPlaceholder: "Search listings by title, supplier, category or city…",
  titlePaths: ["title", "name", "business_name", "supplier_name"],
  subtitlePaths: [
    "business_name",
    "supplier_name",
    "supplier.business_name",
    "supplier_business_name",
    "category_name",
    "category.name",
    "city",
  ],
  statusPath: "status",
  badgePaths: ["category_name", "city", "is_active"],
  currencyPaths: ["price", "base_price", "min_price", "max_price"],
  datePaths: ["created_at", "updated_at"],
  filterPath: "status",
  columns: [
    { key: "title", label: "Listing", paths: ["title", "name"], flex: 1.5 },
    {
      key: "supplier",
      label: "Supplier",
      paths: [
        "business_name",
        "supplier_name",
        "supplier.business_name",
        "supplier_business_name",
        "supplier.name",
        "vendor_name",
        "owner_name",
        "supplier_email",
        "user_email",
        "supplier",
      ],
      flex: 1.2,
    },
    { key: "category", label: "Category", paths: ["category_name", "category.name", "category"], flex: 1 },
    { key: "price", label: "Price", paths: ["price", "base_price", "min_price"], format: "currency", flex: 0.8 },
    { key: "status", label: "Status", paths: ["approval_status", "status"], format: "badge", flex: 0.9 },
  ],
};

export default function AdminListingsPage({ onSelectListing }: Props) {
  return (
    <AdminDataPage
      definition={definition}
      onSelectRecord={onSelectListing}
    />
  );
}
