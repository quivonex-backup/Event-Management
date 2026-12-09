import AdminDataPage from "./AdminDataPage";
import type { AdminResourceDefinition } from "../../types/admin";

type Props = {
  onSelectPayment: (paymentId: number) => void;
};

const definition: AdminResourceDefinition = {
  title: "Payments",
  singularTitle: "Payment",
  endpoint: "admin/payments/search/",
  detailEndpoint: "admin/payments/detail/",
  description: "Inspect payment transactions, amounts, and statuses, and open any payment for full gateway details.",
  searchPlaceholder: "Search by reference, transaction ID, email or supplier…",
  titlePaths: ["reference", "transaction_id", "order_id", "user_email", "supplier_name"],
  subtitlePaths: ["user_email", "supplier_name", "payment_method", "provider"],
  statusPath: "status",
  badgePaths: ["amount", "payment_method", "provider"],
  currencyPaths: ["amount", "total_amount", "fee"],
  datePaths: ["paid_at", "created_at", "updated_at"],
  filterPath: "status",
  columns: [
    { key: "title", label: "Reference", paths: ["reference", "transaction_id", "order_id"], flex: 1.3 },
    { key: "payer", label: "Account", paths: ["user_email", "supplier_name", "email"], flex: 1.3 },
    { key: "amount", label: "Amount", paths: ["amount", "total_amount"], format: "currency", flex: 0.9 },
    { key: "paid", label: "Date", paths: ["paid_at", "created_at"], format: "date", flex: 1.1 },
    { key: "status", label: "Status", paths: ["status", "payment_status"], format: "badge", flex: 0.9 },
  ],
};

export default function AdminPaymentsPage({ onSelectPayment }: Props) {
  return (
    <AdminDataPage
      definition={definition}
      onSelectRecord={onSelectPayment}
    />
  );
}
