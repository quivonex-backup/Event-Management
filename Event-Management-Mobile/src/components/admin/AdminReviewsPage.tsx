import AdminDataPage from "./AdminDataPage";
import type { AdminResourceDefinition } from "../../types/admin";

const definition: AdminResourceDefinition = {
  title: "Reviews",
  singularTitle: "Review",
  endpoint: "admin/reviews/search/",
  description: "Monitor customer ratings and feedback across suppliers and listings.",
  searchPlaceholder: "Search reviews by customer, supplier, listing or comment…",
  titlePaths: ["supplier_name", "listing_title", "customer_name", "title"],
  subtitlePaths: ["customer_name", "customer_email", "user_email", "listing_title"],
  statusPath: "status",
  badgePaths: ["rating", "is_verified", "is_visible"],
  ratingPaths: ["rating"],
  datePaths: ["created_at", "updated_at"],
  filterPath: "rating",
  columns: [
    { key: "title", label: "Target", paths: ["supplier_name", "listing_title", "title"], flex: 1.3 },
    { key: "customer", label: "Reviewer", paths: ["customer_name", "customer_email", "user_email"], flex: 1.1 },
    { key: "rating", label: "Rating", paths: ["rating"], format: "rating", flex: 1 },
    { key: "comment", label: "Comment", paths: ["comment", "review", "feedback"], flex: 1.5 },
    { key: "date", label: "Posted", paths: ["created_at"], format: "date", flex: 1 },
  ],
};

export default function AdminReviewsPage() {
  return <AdminDataPage definition={definition} />;
}
