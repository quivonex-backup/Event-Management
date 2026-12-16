import type { ReactNode } from "react";
import "./profile-summary.css";

type Props = {
  name: string;
  avatar?: ReactNode;
  fields: [string, string | undefined][];
  onEdit: () => void;
};

export default function ProfileSummary({ name, avatar, fields, onEdit }: Props) {
  return (
    <div className="profile-summary">
      <div className="profile-summary-heading">
        {avatar}
        <strong>{name}</strong>
        <button type="button" className="btn btn-secondary" onClick={onEdit}>
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 16 17 3l4 4L8 20l-5 1zM14 6l4 4"/>
          </svg>
          Edit profile
        </button>
      </div>
      <dl>
        {fields.map(([label, value]) => (
          <div key={label}><dt>{label}</dt><dd>{value?.trim() || "Not provided"}</dd></div>
        ))}
      </dl>
    </div>
  );
}
