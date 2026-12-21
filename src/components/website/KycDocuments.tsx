import BankVerification from "./BankVerification";
import SearchableSelect from "../ui/SearchableSelect";
import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { deleteSupplierKycDocument, uploadSupplierKycDocument, type KycDocument, type KycDocumentType, type SupplierProfile } from "../../api/platform";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { checkKycFile } from "../../lib/kycFile";
import "./kyc-documents.css";

const BANK_DOC_TYPES = ["Cancelled cheque", "Business bank statement"] as const;

const docTypeLabels: Record<KycDocumentType, string> = {
  BUSINESS_PROOF: "Business registration & tax",
  ID_PROOF: "Identity & PAN",
  ADDRESS_PROOF: "Business address",
  OTHER: "Bank supporting document",
};

type Attachment = { file: File; hash: string };

function FilePreview({ file }: { file: File }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    const preview = URL.createObjectURL(file);
    setUrl(preview);
    return () => URL.revokeObjectURL(preview);
  }, [file]);
  if (!url) return null;
  const pdf = file.name.toLowerCase().endsWith(".pdf");
  return <a className="kyc-preview" href={url} target="_blank" rel="noreferrer" aria-label={`Preview ${file.name} in a new tab`}>
    {pdf ? <b>PDF</b> : <img src={url} alt="" />}
    <span>Preview ↗</span>
  </a>;
}

export default function KycDocuments({ profile, docs, update, setProfile, approved = false }: {
  profile: SupplierProfile;
  docs: KycDocument[];
  update: Dispatch<SetStateAction<KycDocument[]>>;
  setProfile: Dispatch<SetStateAction<SupplierProfile | null>>;
  approved?: boolean;
}) {
  const { user } = useAuth();
  const kind: KycDocumentType = "OTHER";
  const [documentName, setDocumentName] = useState("");
  const [holder, setHolder] = useState("");
  const [bankName, setBankName] = useState("");
  const [ifsc, setIfsc] = useState("");
  const [last4, setLast4] = useState("");
  function resetProof() {
    setHolder(""); setBankName(""); setIfsc(""); setLast4(""); setAttachments([]);
    setFieldErrors({}); setConfirmed(false); setError(""); setMessage("");
  }
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [attaching, setAttaching] = useState(false);
  const [showSupportingProof, setShowSupportingProof] = useState(false);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [drag, setDrag] = useState(false);
  const hashes = useRef(new Map<number, string>());

  async function selectFiles(files: File[]) {
    if (busy || !files.length) return;
    setBusy(true);
    setError("");
    try {
      const pending: Attachment[] = [];
      const seen = new Set([...hashes.current.values(), ...attachments.map(item => item.hash)]);
      for (const file of files) {
        setMessage("Checking " + file.name + "…");
        await checkKycFile(file);
        const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
        const hash = Array.from(new Uint8Array(digest)).join("-");
        if (seen.has(hash)) throw new Error("This document was already selected or uploaded during this session.");
        seen.add(hash);
        pending.push({ file, hash });
      }
      setAttachments(previous => [...previous, ...pending]);
      setConfirmed(false);
      setMessage("");
    } catch (err) {
      setMessage("");
      setError(err instanceof Error ? err.message : "Could not check this file.");
    } finally { setBusy(false); }
  }

  async function upload() {
    if (busy || !confirmed || !attachments.length) return;
    setError("");
    setBusy(true);
    try {
      for (const { file, hash } of attachments) {
        setMessage("Uploading " + file.name + "…");
        const extension = file.name.slice(file.name.lastIndexOf("."));
        const uploadName = documentName.replaceAll(" ", "-") + "-" + crypto.randomUUID().slice(0, 8) + extension;
        const saved = await uploadSupplierKycDocument(kind, new File([file], uploadName, { type: file.type }));
        hashes.current.set(saved.id, hash);
        update(previous => [...previous, saved]);
        setAttachments(previous => previous.filter(item => item.hash !== hash));
      }
      setMessage(documentName + " submitted for review.");
      setConfirmed(false);
      setAttaching(false);
      setDocumentName("");
      setHolder("");
      setBankName("");
      setIfsc("");
      setLast4("");
    } catch (err) {
      setMessage("");
      setError(err instanceof Error ? err.message : "Could not process this file.");
    } finally { setBusy(false); }
  }

  async function remove(id: number) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await deleteSupplierKycDocument(id);
      hashes.current.delete(id);
      update(previous => previous.filter(doc => doc.id !== id));
    } catch { setError("Could not remove this document. Please try again."); }
    finally { setBusy(false); }
  }

  function validateFields(): Record<string, string> {
    const errs: Record<string, string> = {};
    const trimmedHolder = holder.trim();
    const trimmedBank = bankName.trim();
    const trimmedIfsc = ifsc.trim().toUpperCase();
    const trimmedLast4 = last4.trim();

    if (!trimmedHolder) {
      errs.holder = "Enter the account holder name.";
    } else if (trimmedHolder.length < 2 || !/[a-zA-Z]/.test(trimmedHolder)) {
      errs.holder = "Enter a valid account holder name (at least 2 letters).";
    }

    if (!trimmedBank) {
      errs.bankName = "Enter the bank name.";
    } else if (trimmedBank.length < 2 || !/[a-zA-Z]/.test(trimmedBank)) {
      errs.bankName = "Enter a valid bank name.";
    }

    if (!trimmedIfsc) {
      errs.ifsc = "Enter the 11-character IFSC code.";
    } else if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(trimmedIfsc)) {
      errs.ifsc = "Enter a valid 11-character IFSC code (e.g. HDFC0001234).";
    }

    if (!trimmedLast4) {
      errs.last4 = "Enter the last 4 digits of your account number.";
    } else if (!/^[0-9]{4}$/.test(trimmedLast4)) {
      errs.last4 = "Enter exactly 4 digits.";
    }

    return errs;
  }

  return <section className="kyc-docs card" aria-busy={busy}>
    {(profile.bank_verified || profile.approval_status === "APPROVED") && (
      <div
        className="alert alert-success"
        role="status"
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "0.75rem",
          flexWrap: "wrap",
        }}
      >
        <span>
          <strong>✓ KYC Done</strong> — Your KYC verification is complete. You can now post your business listings.
        </span>
        <Link className="btn btn-primary btn-sm" to="/supplier/listings/create">
          Post Business Listing →
        </Link>
      </div>
    )}
    <div className="kyc-contact">
      <div><strong>{profile.business_name}</strong><small>{user?.email}</small></div>
      {user?.is_verified ? <span>Email verified</span> : <Link className="btn btn-secondary btn-sm" to="/verify-email">Verify email with OTP</Link>}
    </div>
    <BankVerification profile={profile} onResult={bank => {
      setProfile(previous => previous?.id === profile.id ? { ...previous, ...bank } : previous);
    }} />
    <h3 style={{ margin: 0 }}>
      <button
        type="button"
        onClick={() => setShowSupportingProof(prev => !prev)}
        aria-expanded={showSupportingProof}
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: "0.5rem",
          background: "none",
          border: "none",
          padding: 0,
          font: "inherit",
          color: "inherit",
          cursor: "pointer",
        }}
      >
        <span>Supporting bank proof (optional)</span>
        <span
          aria-hidden="true"
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            width: "1.4rem",
            height: "1.4rem",
            borderRadius: "999px",
            border: "1px solid var(--border, #d8ced4)",
            flexShrink: 0,
          }}
        >
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round">
            <line x1="2.5" y1="6" x2="9.5" y2="6" />
            {!showSupportingProof && <line x1="6" y1="2.5" x2="6" y2="9.5" />}
          </svg>
        </span>
      </button>
    </h3>
    {showSupportingProof && (
      <>
    <ol className="kyc-steps" aria-label="Verification steps">
      <li aria-current={!attaching ? "step" : undefined}><b>{attaching ? "✓" : "1"}</b> Bank document details</li>
      <li aria-current={attaching ? "step" : undefined}><b>2</b> Upload &amp; review</li>
    </ol>
    {!attaching ? (
      <form className="kyc-form" noValidate onSubmit={event => {
        event.preventDefault();
        if (!documentName) { setError("Select a bank document type first."); return; }
        const errs = validateFields();
        setFieldErrors(errs);
        if (Object.keys(errs).length > 0) {
          setError("Please fix the highlighted fields before uploading.");
          return;
        }
        setError(""); setMessage(""); setAttaching(true); setConfirmed(false);
      }}>
        <div className="kyc-fields">
          <label>Bank document type
            <SearchableSelect required value={documentName} onChange={e => { const name = e.target.value;
              resetProof(); setDocumentName(name); }}>
              <option value="">Choose a document</option>
              {BANK_DOC_TYPES.map(type => <option key={type}>{type}</option>)}
            </SearchableSelect>
          </label>
        </div>
        <p className="kyc-guide">Upload a cancelled cheque or recent business bank statement if requested.</p>
        {documentName && <>
          <div className="kyc-fields">
            <label>Account holder name *
              <input
                required
                maxLength={120}
                autoComplete="off"
                aria-invalid={Boolean(fieldErrors.holder)}
                placeholder={profile.business_name || "Enter account holder name"}
                value={holder}
                onChange={event => {
                  setHolder(event.target.value);
                  setFieldErrors(prev => ({ ...prev, holder: "" }));
                  setError("");
                }}
              />
              {fieldErrors.holder && <span className="field-error" role="alert">{fieldErrors.holder}</span>}
            </label>
            <label>Bank name *
              <input
                required
                maxLength={100}
                autoComplete="off"
                aria-invalid={Boolean(fieldErrors.bankName)}
                placeholder="e.g. HDFC Bank, SBI"
                value={bankName}
                onChange={event => {
                  setBankName(event.target.value);
                  setFieldErrors(prev => ({ ...prev, bankName: "" }));
                  setError("");
                }}
              />
              {fieldErrors.bankName && <span className="field-error" role="alert">{fieldErrors.bankName}</span>}
            </label>
            <label>IFSC code *
              <input
                required
                autoComplete="off"
                spellCheck={false}
                maxLength={11}
                aria-invalid={Boolean(fieldErrors.ifsc)}
                placeholder="e.g. HDFC0001234"
                value={ifsc}
                onChange={e => {
                  setIfsc(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""));
                  setFieldErrors(prev => ({ ...prev, ifsc: "" }));
                  setError("");
                }}
              />
              {fieldErrors.ifsc && <span className="field-error" role="alert">{fieldErrors.ifsc}</span>}
            </label>
            <label>Account number (last 4 digits) *
              <input
                required
                autoComplete="off"
                inputMode="numeric"
                maxLength={4}
                aria-invalid={Boolean(fieldErrors.last4)}
                placeholder="e.g. 4321"
                value={last4}
                onChange={e => {
                  setLast4(e.target.value.replace(/\D/g, ""));
                  setFieldErrors(prev => ({ ...prev, last4: "" }));
                  setError("");
                }}
              />
              {fieldErrors.last4 && <span className="field-error" role="alert">{fieldErrors.last4}</span>}
            </label>
          </div>
        </>}
        <div className="kyc-actions">
          <small>Fill in the bank document details above to unlock file upload.</small>
          <button className="btn btn-primary" type="submit" disabled={busy || !documentName}>Continue to upload →</button>
        </div>
      </form>
    ) : (
      <div className="kyc-form">
        <div className="kyc-summary">
          <div>
            <small>{docTypeLabels[kind]}</small>
            <h3>{documentName}</h3>
            <p>{holder.trim()} · {bankName.trim()} · {ifsc.trim()} · Ending in {last4.trim()}</p>
          </div>
          <button disabled={busy} type="button" className="btn btn-secondary btn-sm" onClick={() => {
            setAttaching(false); setError(""); setMessage("");
          }}>Edit details</button>
        </div>
        <label className="kyc-drop" data-active={drag}
          onDragOver={event => { event.preventDefault(); if (!busy) setDrag(true); }}
          onDragLeave={() => setDrag(false)}
          onDrop={event => { event.preventDefault(); setDrag(false); void selectFiles(Array.from(event.dataTransfer.files)); }}>
          <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
            <path d="M12 16V3m-5 5 5-5 5 5M3 14v6h18v-6"/>
          </svg>
          <strong>{attachments.length ? "Add another page" : "Choose a photo or PDF"}</strong>
          <span>Drop files here or browse · JPEG, PNG, WebP or PDF · 5 MB each</span>
          <input type="file" multiple disabled={busy} accept="image/jpeg,image/png,image/webp,application/pdf"
            onChange={e => { void selectFiles(Array.from(e.target.files ?? [])); e.target.value = ""; }} />
        </label>
        {attachments.map(({ file, hash }) => <div className="kyc-file" key={hash}>
          <FilePreview file={file} />
          <div><strong>{file.name}</strong><small>{Math.ceil(file.size / 1024)} KB · Ready to submit</small></div>
          <button type="button" className="btn btn-secondary btn-sm" disabled={busy}
            onClick={() => { setAttachments(previous => previous.filter(item => item.hash !== hash)); setConfirmed(false); setError(""); }}>Remove</button>
        </div>)}
        <label className="kyc-confirm">
          <input type="checkbox" checked={confirmed} disabled={busy || !attachments.length} onChange={e => setConfirmed(e.target.checked)} />
          I confirm the attached pages are clear, complete and match the document details above.
        </label>
        <div className="kyc-actions">
          <small>Only the proof category and files are sent. Each file is renamed using the document type.</small>
          <button type="button" disabled={busy || !confirmed || !attachments.length} className="btn btn-primary" onClick={() => void upload()}>Submit for review</button>
        </div>
      </div>
    )}
      </>
    )}
    {message && <p role="status">{message}</p>}
    {error && <p className="alert alert-error" role="alert">{error}</p>}
    <h3>Uploaded documents ({docs.length})</h3>
    {docs.map(doc => <div className="kyc-file" key={doc.id}>
      <div><strong>{docTypeLabels[doc.document_type] ?? doc.document_type}</strong><small>{doc.original_name} · {Math.ceil(doc.size_bytes / 1024)} KB</small></div>
      {approved && doc.file_url && <a href={doc.file_url} target="_blank" rel="noreferrer">View</a>}
      {!approved && <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => void remove(doc.id)}>Remove</button>}
    </div>)}
  </section>;
}
