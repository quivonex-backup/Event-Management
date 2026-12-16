import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { deleteSupplierKycDocument, uploadSupplierKycDocument, type KycDocument, type KycDocumentType, type SupplierProfile } from "../../api/platform";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { checkKycFile } from "../../lib/kycFile";
import "./kyc-documents.css";

const proofs = {
  BUSINESS_PROOF: {
    label: "Business registration & tax",
    types: ["Certificate of incorporation", "Udyam or MSME certificate", "GST certificate", "Shop registration", "Partnership deed", "FSSAI licence", "Trade licence"],
    examples: "Incorporation certificate with CIN, Udyam/MSME certificate, shop registration, partnership deed or trade licence. Include GST registration if applicable and an FSSAI licence for food businesses where required.",
  },
  ID_PROOF: {
    label: "Identity & PAN",
    types: ["Business PAN", "Proprietor PAN", "Masked Aadhaar", "Passport", "Driving licence", "Voter ID", "Other identity proof"],
    examples: "Business or proprietor PAN, or an ID for the owner, director or authorised signatory. Use the name on your business application.",
  },
  ADDRESS_PROOF: {
    label: "Business address",
    types: ["Utility bill", "Lease agreement", "No-objection certificate", "Other address proof"],
    examples: "A recent utility bill or lease showing the business address. Include the owner's no-objection certificate if requested.",
  },
  OTHER: {
    label: "Supporting documents",
    types: ["Cancelled cheque", "Business bank statement", "Authorisation letter", "Board resolution", "Other supporting document"],
    examples: "Only if requested, provide a cancelled cheque, business bank statement, authorisation letter or board resolution. Never upload passwords, PINs or one-time codes.",
  },
} satisfies Record<KycDocumentType, { label: string; types: string[]; examples: string }>;

const referenceLabels: Record<string, string> = {
  "Certificate of incorporation": "Corporate identity number (CIN)",
  "Udyam or MSME certificate": "Registration number",
  "GST certificate": "GSTIN",
  "Shop registration": "Shop registration number",
  "Partnership deed": "Partnership name",
  "FSSAI licence": "FSSAI licence number",
  "Trade licence": "Trade licence number",
  "Passport": "Passport number",
  "Driving licence": "Driving licence number",
  "Voter ID": "Voter ID number",
  "Utility bill": "Utility provider",
  "Lease agreement": "Leased property address",
  "No-objection certificate": "Property address",
  "Cancelled cheque": "Bank name",
  "Business bank statement": "Bank name",
  "Authorisation letter": "Authorised representative",
  "Board resolution": "Authorised representative",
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

function todayLocal() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

export default function KycDocuments({ profile, docs, update, approved = false }: {
  profile: SupplierProfile;
  docs: KycDocument[];
  update: Dispatch<SetStateAction<KycDocument[]>>;
  approved?: boolean;
}) {
  const { user } = useAuth();
  const [kind, setKind] = useState<KycDocumentType>("BUSINESS_PROOF");
  const [documentName, setDocumentName] = useState("");
  const [holder, setHolder] = useState(profile.business_name || "");
  const [reference, setReference] = useState("");
  const pan = documentName.endsWith(" PAN");
  const aadhaar = documentName === "Masked Aadhaar";
  const businessPan = documentName === "Business PAN";
  const personal = kind === "ID_PROOF" && !businessPan;
  const dateLabel = businessPan ? "Date of incorporation or formation" :
    personal ? "Date of birth" : documentName === "Utility bill" ? "Bill date" :
    documentName === "Lease agreement" ? "Lease start date" : "Issue date (if shown)";
  const hasExpiry = ["Driving licence", "Passport", "FSSAI licence", "Trade licence", "Lease agreement"].includes(documentName);
  function resetProof() {
    setReference(""); setIssued(""); setExpires(""); setAttachments([]);
    setConfirmed(false); setError(""); setMessage("");
  }
  const [issued, setIssued] = useState("");
  const [expires, setExpires] = useState("");
  const [attaching, setAttaching] = useState(false);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [confirmed, setConfirmed] = useState(false);
  const today = todayLocal();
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
      setReference("");
      setHolder(kind === "ID_PROOF" ? profile.owner_name || "" : profile.business_name || "");
      setIssued("");
      setExpires("");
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

  return <section className="kyc-docs card" aria-busy={busy}>
    <div className="kyc-contact">
      <div><strong>{profile.business_name}</strong><small>{user?.email}</small></div>
      {user?.is_verified ? <span>Email verified</span> : <Link className="btn btn-secondary btn-sm" to="/verify-email">Verify email with OTP</Link>}
    </div>
    <ol className="kyc-steps" aria-label="Verification steps">
      <li aria-current={!attaching ? "step" : undefined}><b>{attaching ? "✓" : "1"}</b> Document details</li>
      <li aria-current={attaching ? "step" : undefined}><b>2</b> Upload &amp; review</li>
    </ol>
    {!attaching ? (
      <form className="kyc-form" onSubmit={event => {
        event.preventDefault();
        if (!holder.trim()) { setError("Enter the name printed on the document."); return; }
        setError(""); setMessage(""); setAttaching(true); setConfirmed(false);
      }}>
        <div className="kyc-fields">
          <label>Proof category
            <select value={kind} disabled={busy} required onChange={e => {
              const next = e.target.value as KycDocumentType;
              setKind(next); setDocumentName(""); resetProof();
              setHolder(next === "ID_PROOF" ? profile.owner_name || "" : profile.business_name || "");
            }}>
              {(Object.keys(proofs) as KycDocumentType[]).map(key =>
                <option key={key} value={key}>{proofs[key].label}</option>)}
            </select>
          </label>
          <label>Document type
            <select required value={documentName} onChange={e => { const name = e.target.value;
              resetProof(); setDocumentName(name);
              setHolder(kind === "ID_PROOF" && name !== "Business PAN" ? profile.owner_name || "" : profile.business_name || ""); }}>
              <option value="">Choose a document</option>
              {proofs[kind].types.map(type => <option key={type}>{type}</option>)}
            </select>
          </label>
        </div>
        <p className="kyc-guide">{proofs[kind].examples}</p>
        {documentName && <>
          {aadhaar && <p className="kyc-guide">Use a masked Aadhaar copy with the first eight digits hidden. Never enter the full number.</p>}
          <label>{businessPan ? "Business name on PAN" : personal ? "Full name on the document" : "Name on the document"} *
            <input required maxLength={160} autoComplete="off" value={holder}
              onChange={event => { setHolder(event.target.value); setError(""); }} />
          </label>
          <div className="kyc-fields">
            <label>{pan ? "PAN number" : aadhaar ? "Last four digits of Aadhaar" : referenceLabels[documentName] ?? "Document name"} *
              <input required autoComplete="off" spellCheck={false} value={reference}
                pattern={pan ? "[A-Z]{5}[0-9]{4}[A-Z]" : aadhaar ? "[0-9]{4}" : ".*\\S.*"}
                maxLength={pan ? 10 : aadhaar ? 4 : 160} inputMode={aadhaar ? "numeric" : "text"}
                placeholder={pan ? "ABCDE1234F" : aadhaar ? "1234" : undefined}
                title={pan ? "Enter five letters, four digits and one letter" : aadhaar ? "Enter four digits" : undefined}
                onChange={e => setReference(pan ? e.target.value.toUpperCase() : e.target.value)} />
            </label>
            <label>{dateLabel}{(personal || businessPan) && " *"}
              <input type="date" required={personal || businessPan} max={today} value={issued} onChange={e => setIssued(e.target.value)} />
            </label>
            {hasExpiry && <label>Expiry date (if shown)
              <input type="date" min={today} value={expires} onChange={e => setExpires(e.target.value)} />
            </label>}
          </div>
        </>}
        <div className="kyc-actions">
          <small>These details are checked in this tab only. Only your file and proof category go to the reviewer.</small>
          <button className="btn btn-primary" type="submit" disabled={busy || !documentName}>Continue to upload →</button>
        </div>
      </form>
    ) : (
      <div className="kyc-form">
        <div className="kyc-summary">
          <div>
            <small>{proofs[kind].label}</small>
            <h3>{documentName}</h3>
            <p>{holder.trim()}{(pan || aadhaar) && " · Ending in " + reference.slice(-4)}{issued && " · " + dateLabel + " " + issued}{expires && " · Expires " + expires}</p>
          </div>
          <button disabled={busy} type="button" className="btn btn-secondary btn-sm" onClick={() => {
            setAttaching(false); setError(""); setMessage("");
          }}>Edit details</button>
        </div>
        {aadhaar && <strong>Upload a masked copy only. Check the preview before submitting.</strong>}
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
    {message && <p role="status">{message}</p>}
    {error && <p className="alert alert-error" role="alert">{error}</p>}
    <h3>Uploaded documents ({docs.length})</h3>
    {docs.map(doc => <div className="kyc-file" key={doc.id}>
      <div><strong>{proofs[doc.document_type]?.label ?? doc.document_type}</strong><small>{doc.original_name} · {Math.ceil(doc.size_bytes / 1024)} KB</small></div>
      {approved && doc.file_url && <a href={doc.file_url} target="_blank" rel="noreferrer">View</a>}
      {!approved && <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => void remove(doc.id)}>Remove</button>}
    </div>)}
  </section>;
}
