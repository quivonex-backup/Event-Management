import AdminRecordDetailsPage from "./AdminRecordDetailsPage";

type Props = {
  paymentId: number;
  onBack: () => void;
};

export default function AdminPaymentDetailsPage({
  paymentId,
  onBack,
}: Props) {
  return (
    <AdminRecordDetailsPage
      title="Payments"
      endpoint="admin/payments/detail/"
      recordId={paymentId}
      onBack={onBack}
      titlePaths={["reference", "transaction_id", "order_id"]}
      subtitlePaths={["user_email", "supplier_name", "payment_method"]}
      statusPath="status"
      currencyPaths={["amount", "total_amount", "fee"]}
    />
  );
}
