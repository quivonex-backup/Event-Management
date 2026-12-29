import type { ReactNode } from "react";
import "./profile-summary.css";

type Props = {
  name: string;
  avatar?: ReactNode;
  fields: [string, string | undefined][];
  onEdit: () => void;
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "EK";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

function fieldIconPath(label: string): string {
  const l = label.toLowerCase();
  if (l.includes("email")) return "M4 6h16v12H4zM4 7l8 6 8-6";
  if (l.includes("mobile") || l.includes("phone")) return "M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.12.9.34 1.78.65 2.61a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.83.31 1.71.53 2.61.65A2 2 0 0 1 22 16.92z";
  if (l.includes("owner") || l.includes("name")) return "M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z";
  if (l.includes("pin") || l.includes("address") || l.includes("city") || l.includes("state")) return "M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0zM12 10m-3 0a3 3 0 1 0 6 0 3 3 0 1 0-6 0";
  if (l.includes("aadhaar") || l.includes("license") || l.includes("card")) return "M3 5h18v14H3zM7 10h6M7 14h4M16 10h2";
  if (l.includes("about") || l.includes("package")) return "M4 6h16M4 12h16M4 18h10";
  return "M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z";
}

function isWideField(label: string, value?: string): boolean {
  const l = label.toLowerCase();
  if (l.includes("address") || l.includes("about") || l.includes("package") || l.includes("email")) return true;
  return Boolean(value && value.length > 42);
}

export default function ProfileSummary({ name, avatar, fields, onEdit }: Props) {
  return (
    <div className="profile-summary">
      <div className="profile-summary-heading">
        <div className="profile-summary-identity">
          {avatar ?? (
            <span className="profile-summary-monogram" aria-hidden="true">
              {getInitials(name)}
            </span>
          )}
          <strong>{name}</strong>
        </div>
        <button type="button" className="btn btn-secondary profile-edit-btn" onClick={onEdit}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 16 17 3l4 4L8 20l-5 1zM14 6l4 4" />
          </svg>
          Edit profile
        </button>
      </div>
      <dl className="profile-summary-grid">
        {fields.map(([label, value]) => {
          const clean = value?.trim();
          const wide = isWideField(label, clean);
          return (
            <div key={label} className={`profile-info-tile${wide ? " is-wide" : ""}`}>
              <span className="profile-info-icon" aria-hidden="true">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                  <path d={fieldIconPath(label)} />
                </svg>
              </span>
              <div className="profile-info-copy">
                <dt>{label}</dt>
                <dd className={clean ? "" : "is-empty"}>{clean || "Not provided"}</dd>
              </div>
            </div>
          );
        })}
      </dl>
    </div>
  );
}
