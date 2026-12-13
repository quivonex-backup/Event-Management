import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import "./portal-workspace.css";

const icons = {
  overview: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  requests: "M8 3h8v4H8zM8 5H5v16h14V5h-3M8 12h8M8 16h5",
  listings: "M4 4h16v16H4zM4 15l5-5 4 4 2-2 5 5",
  leads: "M4 5h16v12H9l-5 4zM8 9h8M8 13h5",
  payments: "M3 5h18v14H3zM3 10h18M7 15h3",
  reviews: "m12 3 2.7 5.6 6.2.9-4.5 4.4 1 6.1-5.4-2.9-5.4 2.9 1-6.1L3.1 9.5l6.2-.9z",
  alerts: "M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4",
  account: "M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z",
};

export type PortalLink = {
  label: string;
  to: string;
  icon: keyof typeof icons;
  active?: boolean;
  count?: number;
};

type Props = {
  workspace: string;
  title: string;
  description: string;
  links: PortalLink[];
  action?: ReactNode;
  switchAction?: ReactNode;
  children: ReactNode;
};

export default function PortalWorkspace({ workspace, title, description, links, action, switchAction, children }: Props) {
  const current = links.find((link) => link.active)?.label;

  function renderMenu() {
    return (
      <nav aria-label={workspace} className="ek-portal-menu">
        {links.map((link) => (
          <Link key={link.to} to={link.to} aria-current={link.active ? "page" : undefined}>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d={icons[link.icon]} />
            </svg>
            <span>{link.label}</span>
            {Boolean(link.count) && <span className="ek-portal-count">{link.count}</span>}
          </Link>
        ))}
      </nav>
    );
  }

  return (
    <div className="container ek-page ek-portal">
      <aside className="ek-portal-sidebar">
        <p className="ek-portal-workspace">{workspace}</p>
        {renderMenu()}
        {switchAction && <div className="ek-portal-switch">{switchAction}</div>}
      </aside>

      <details className="ek-portal-mobile-menu">
        <summary>
          <strong>{workspace}</strong>
          <span>{current ?? "Menu"} <span aria-hidden="true">?</span></span>
        </summary>
        <div onClick={(event) => {
          if (event.target instanceof Element && event.target.closest("a")) {
            event.currentTarget.closest("details")?.removeAttribute("open");
          }
        }}>
          {renderMenu()}
          {switchAction && <div className="ek-portal-switch">{switchAction}</div>}
        </div>
      </details>

      <div className="ek-portal-main">
        <header className="ek-portal-header">
          <div>
            <h1>{title}</h1>
            <p>{description}</p>
          </div>
          {action}
        </header>
        {children}
      </div>
    </div>
  );
}
