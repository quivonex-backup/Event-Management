import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { deleteSupplierKycDocument, uploadSupplierKycDocument, type KycDocument, type KycDocumentType, type SupplierProfile } from "../../api/platform";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { checkKycFile } from "../../lib/kycFile";
import "./kyc-documents.css";

const KYC_DOC_TYPES: Array<{ value: KycDocumentType; label: string }> = [
  { value: "AADHAAR_CARD", label: "Aadhaar Card" },
  { value: "VISITING_CARD", label: "Visiting Card" },
  { value: "SHOP_ACT_LICENSE", label: "Shop Act License" },
];

const docTypeLabels: Record<KycDocumentType, string> = {
  AADHAAR_CARD: "Aadhaar Card",
  VISITING_CARD: "Visiting Card",
  SHOP_ACT_LICENSE: "Shop Act License",
  BUSINESS_PROOF: "Business registration & tax",
  ID_PROOF: "Identity & PAN",
  ADDRESS_PROOF: "Business address",
  OTHER: "Supporting document",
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
  return (
    <a className="kyc-preview" href={url} target="_blank" rel="noreferrer" aria-label={`Preview ${file.name} in a new tab`}>
      {pdf ? <b>PDF</b> : <img src={url} alt="" />}
      <span>Preview ↗</span>
    </a>
  );
}

export default function KycDocuments({ profile, docs, update, approved = false }: {
  profile: SupplierProfile;
  docs: KycDocument[];
  update: Dispatch<SetStateAction<KycDocument[]>>;
  setProfile?: Dispatch<SetStateAction<SupplierProfile | null>>;
  approved?: boolean;
}) {
  const { user } = useAuth();
  const [docType, setDocType] = useState<KycDocumentType>("AADHAAR_CARD");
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
    } finally {
      setBusy(false);
    }
  }

  async function upload() {
    if (busy || !confirmed || !attachments.length) return;
    setError("");
    setBusy(true);
    const label = docTypeLabels[docType] ?? docType;
    try {
      for (const { file, hash } of attachments) {
        setMessage("Uploading " + file.name + "…");
        const extension = file.name.slice(file.name.lastIndexOf("."));
        const uploadName = label.replaceAll(" ", "-") + "-" + crypto.randomUUID().slice(0, 8) + extension;
        const saved = await uploadSupplierKycDocument(docType, new File([file], uploadName, { type: file.type }));
        hashes.current.set(saved.id, hash);
        update(previous => [...previous, saved]);
        setAttachments(previous => previous.filter(item => item.hash !== hash));
      }
      setMessage(label + " uploaded for review.");
      setConfirmed(false);
    } catch (err) {
      setMessage("");
      setError(err instanceof Error ? err.message : "Could not process this file.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: number) {
    if (busy) return;
    setBusy(true);
    setError("");
    setMessage("Removing document…");
    try {
      await deleteSupplierKycDocument(id);
      hashes.current.delete(id);
      update(previous => previous.filter(doc => doc.id !== id));
      setMessage("Document removed.");
    } catch (err) {
      setMessage("");
      setError(err instanceof Error ? err.message : "Could not remove this document.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="kyc-docs card" aria-busy={busy}>
      {profile.approval_status === "APPROVED" && (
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

      <h3 style={{ margin: 0 }}>Business KYC Documents</h3>
      <div className="kyc-form">
        <label className="field">
          <span>Document type *</span>
          <select
            value={docType}
            disabled={busy}
            onChange={(e) => {
              setDocType(e.target.value as KycDocumentType);
              setError("");
            }}
          >
            {KYC_DOC_TYPES.map((item) => (
              <option key={item.value} value={item.value}>{item.label}</option>
            ))}
          </select>
        </label>

        <label
          className="kyc-drop"
          data-active={drag}
          onDragOver={e => { e.preventDefault(); setDrag(true); }}
          onDragLeave={() => setDrag(false)}
          onDrop={e => { e.preventDefault(); setDrag(false); void selectFiles(Array.from(e.dataTransfer.files)); }}
        >
          <span>Drop your {docTypeLabels[docType]} file here or click to choose</span>
          <small>PDF, JPG, PNG or WebP up to 5 MB</small>
          <input
            type="file"
            multiple
            accept=".pdf,image/jpeg,image/png,image/webp"
            disabled={busy}
            onChange={e => { void selectFiles(Array.from(e.target.files ?? [])); e.target.value = ""; }}
          />
        </label>

        {attachments.map(({ file, hash }) => (
          <div className="kyc-file" key={hash}>
            <FilePreview file={file} />
            <div><strong>{file.name}</strong><small>{Math.ceil(file.size / 1024)} KB · Ready to submit</small></div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={busy}
              onClick={() => { setAttachments(previous => previous.filter(item => item.hash !== hash)); setConfirmed(false); setError(""); }}
            >
              Remove
            </button>
          </div>
        ))}

        <label className="kyc-confirm">
          <input type="checkbox" checked={confirmed} disabled={busy || !attachments.length} onChange={e => setConfirmed(e.target.checked)} />
          I confirm the attached document is clear, complete, and authentic.
        </label>

        <div className="kyc-actions">
          <small>Select Aadhaar Card, Visiting Card, or Shop Act License and upload.</small>
          <button type="button" disabled={busy || !confirmed || !attachments.length} className="btn btn-primary" onClick={() => void upload()}>
            Submit for review
          </button>
        </div>
      </div>

      {message && <p role="status">{message}</p>}
      {error && <p className="alert alert-error" role="alert">{error}</p>}

      <h3>Uploaded documents ({docs.length})</h3>
      {docs.map(doc => (
        <div className="kyc-file" key={doc.id}>
          <div>
            <strong>{docTypeLabels[doc.document_type] ?? doc.document_type}</strong>
            <small>{doc.original_name} · {Math.ceil(doc.size_bytes / 1024)} KB</small>
          </div>
          {approved && doc.file_url && <a href={doc.file_url} target="_blank" rel="noreferrer">View</a>}
          {!approved && <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => void remove(doc.id)}>Remove</button>}
        </div>
      ))}
    </section>
  );
}
