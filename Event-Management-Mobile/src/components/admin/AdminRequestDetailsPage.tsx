import { useState } from "react";
import { apiRequest } from "../../api/client";
import AdminRecordDetailsPage from "./AdminRecordDetailsPage";

type Props = {
  requestId: number;
  onBack: () => void;
};

export default function AdminRequestDetailsPage({
  requestId,
  onBack,
}: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  return (
    <AdminRecordDetailsPage
      title="Event requests"
      endpoint="admin/requests/detail/"
      recordId={requestId}
      onBack={onBack}
      titlePaths={["title", "event_title", "event_type_name", "reference"]}
      subtitlePaths={["customer_name", "user_email", "city"]}
      statusPath="status"
      currencyPaths={["budget", "min_budget", "max_budget", "estimated_budget"]}
      renderActions={(record, refresh) => {
        const status = String(record.status || "").toUpperCase();
        if (status !== "SUBMITTED" && status !== "UNDER_REVIEW") return null;
        return (
          <div style={{ display: "grid", gap: "0.5rem" }}>
            {error && <p className="alert alert-error" style={{ margin: 0 }}>{error}</p>}
            <button
              type="button"
              className="btn btn-primary"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                setError("");
                try {
                  await apiRequest("admin/requests/change-status/", {
                    method: "POST",
                    body: { id: requestId, status: "SUPPLIERS_CONTACTED" },
                  });
                  refresh();
                } catch (err) {
                  setError(err instanceof Error ? err.message : "Could not approve request.");
                } finally {
                  setBusy(false);
                }
              }}
            >
              {busy ? "Approving…" : "Approve & Forward to Suppliers"}
            </button>
          </div>
        );
      }}
    />
  );
}
