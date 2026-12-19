import { useRef, useState, type FormEvent } from "react";
import { verifySupplierBank, type SupplierBank, type SupplierProfile } from "../../api/platform";

export default function BankVerification({ profile, onResult }: {
  profile: SupplierProfile;
  onResult: (bank: SupplierBank) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [pendingReview, setPendingReview] = useState(false);
  const pending = useRef(false);

  async function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const account_number = String(fields.get("account_number") ?? "").trim();
    const confirmation = String(fields.get("confirmation") ?? "").trim();
    const account_holder_name = String(fields.get("account_holder_name") ?? "").trim();
    const ifsc = String(fields.get("ifsc") ?? "").trim().toUpperCase();
    setError("");
    setPendingReview(false);

    const errs: Record<string, string> = {};
    if (!account_holder_name) {
      errs.account_holder_name = "Enter the name on your bank account.";
    } else if (account_holder_name.length < 2 || !/[a-zA-Z]/.test(account_holder_name)) {
      errs.account_holder_name = "Enter a valid account holder name (at least 2 letters).";
    }
    if (!ifsc) {
      errs.ifsc = "Enter your 11-character IFSC code.";
    } else if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc)) {
      errs.ifsc = "Enter a valid 11-character IFSC code (e.g. HDFC0001234).";
    }
    if (!account_number) {
      errs.account_number = "Enter your bank account number.";
    } else if (!/^[0-9]{9,18}$/.test(account_number)) {
      errs.account_number = "Account number must be 9 to 18 digits.";
    }
    if (!confirmation) {
      errs.confirmation = "Re-enter your bank account number.";
    } else if (account_number !== confirmation) {
      errs.confirmation = "The account numbers do not match.";
    }

    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) {
      setError("Please fix the highlighted bank details.");
      return;
    }

    pending.current = true;
    setBusy(true);
    try {
      const result = await verifySupplierBank({ account_number, account_holder_name, ifsc });
      const { bank_verified, bank_registered_name, bank_ifsc, bank_last4 } = result;
      onResult({ bank_verified, bank_registered_name, bank_ifsc, bank_last4 });
      form.reset();
      setEditing(false);
      if (bank_verified) return;
      if (["created", "processing", "pending", "queued"].includes(result.status?.toLowerCase() ?? "")) {
        setPendingReview(true);
      } else setError("The bank account was not verified. Check the details before trying again.");
    } catch (err) {
      // Provider errors may contain sensitive banking information.
      setError(err instanceof Error && err.message.includes("RazorpayX is not configured")
        ? "Bank verification is unavailable. Please contact support."
        : "Could not confirm verification. Check your profile before trying again.");
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return <section className="kyc-bank" aria-label="Bank verification" aria-busy={busy}>
    <div className="kyc-summary" aria-live="polite">
      <div>
        <h3>Bank account</h3>
        <p>{profile.bank_verified ? "Verified" : pendingReview ? "Verification pending" : "Not verified"}
          {profile.bank_last4 && " · Ending in " + profile.bank_last4.slice(-4)}
          {profile.bank_ifsc && " · " + profile.bank_ifsc}</p>
        {profile.bank_registered_name && <small>{profile.bank_registered_name}</small>}
      </div>
      {!editing && !pendingReview && <button type="button" className="btn btn-secondary btn-sm" onClick={() => {
        setEditing(true); setError(""); setFieldErrors({}); setPendingReview(false);
      }}>{profile.bank_verified ? "Change bank account" : "Verify bank account"}</button>}
    </div>
    {editing && <form className="kyc-form" noValidate onSubmit={verify} autoComplete="off">
      <p>RazorpayX may send a ₹1 credit to check this account. Enter the details exactly as shown in your bank records.</p>
      {profile.bank_verified && <p>A new verification will replace your current bank verification details.</p>}
      <div className="kyc-fields">
        <label>Account holder name *
          <input
            name="account_holder_name"
            required
            maxLength={120}
            aria-invalid={Boolean(fieldErrors.account_holder_name)}
            defaultValue={profile.bank_registered_name || profile.owner_name || profile.business_name}
            disabled={busy}
            onChange={() => setFieldErrors(prev => ({ ...prev, account_holder_name: "" }))}
          />
          {fieldErrors.account_holder_name && <span className="field-error" role="alert">{fieldErrors.account_holder_name}</span>}
        </label>
        <label>IFSC code *
          <input
            name="ifsc"
            required
            maxLength={11}
            aria-invalid={Boolean(fieldErrors.ifsc)}
            placeholder="e.g. HDFC0001234"
            title="Enter the 11-character IFSC"
            disabled={busy}
            style={{ textTransform: "uppercase" }}
            onChange={e => {
              e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "");
              setFieldErrors(prev => ({ ...prev, ifsc: "" }));
            }}
          />
          {fieldErrors.ifsc && <span className="field-error" role="alert">{fieldErrors.ifsc}</span>}
        </label>
        <label>Account number *
          <input
            type="password"
            autoComplete="new-password"
            name="account_number"
            required
            maxLength={18}
            inputMode="numeric"
            aria-invalid={Boolean(fieldErrors.account_number)}
            placeholder="9–18 digit account number"
            disabled={busy}
            onChange={e => {
              e.target.value = e.target.value.replace(/\D/g, "");
              setFieldErrors(prev => ({ ...prev, account_number: "" }));
            }}
          />
          {fieldErrors.account_number && <span className="field-error" role="alert">{fieldErrors.account_number}</span>}
        </label>
        <label>Confirm account number *
          <input
            name="confirmation"
            required
            maxLength={18}
            inputMode="numeric"
            aria-invalid={Boolean(fieldErrors.confirmation)}
            placeholder="Re-enter account number"
            disabled={busy}
            onChange={e => {
              e.target.value = e.target.value.replace(/\D/g, "");
              setFieldErrors(prev => ({ ...prev, confirmation: "" }));
            }}
          />
          {fieldErrors.confirmation && <span className="field-error" role="alert">{fieldErrors.confirmation}</span>}
        </label>
      </div>
      <div className="kyc-actions">
        <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => {
          setEditing(false); setError(""); setFieldErrors({});
        }}>Cancel</button>
        <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? "Verifying..." : "Verify account"}</button>
      </div>
    </form>}
    {error && <p className="field-error" role="alert">{error}</p>}
    {pendingReview && <p role="status">Check your profile again later before submitting another verification.</p>}
  </section>;
}
