import { useEffect, useRef, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import "./portal-workspace.css";

const icons = {
  add: "M4 4h16v16H4zM12 8v8M8 12h8",
  history: "M3 11a9 9 0 1 1 2 7M3 5v6h6M12 7v5l4 2",
  verify: "M12 2 4 5v6q0 7 8 11 8-4 8-11V5ZM8 11l3 3 5-5",
  plan: "M3 6h18v15H3zM7 3v6M17 3v6M3 11h18",
  business: "M3 7h18v13H3zM8 7V4h8v3M3 11q9 5 18 0M12 12v3",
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
  mode: "customer" | "supplier";
  title: string;
  description: string;
  links: PortalLink[];
  action?: ReactNode;
  sidebarNotice?: ReactNode;
  children: ReactNode;
};

export default function PortalWorkspace({ mode, title, description, links, action, sidebarNotice, children }: Props) {
  const standalone = useLocation().state?.standalone;
  const { isApprovedSupplier, setPortalView } = useAuth();
  useEffect(() => {
    if (mode === "customer" || isApprovedSupplier) setPortalView(mode);
  }, [mode, isApprovedSupplier, setPortalView]);

  const profile = links.find(link => link.icon === "account");
  const drawer = useRef<HTMLDialogElement>(null);
  const role = mode === "customer" ? "Customer" : "Supplier";
  const workspace = role + " workspace";
  const current = links.find((link) => link.active)?.label;

  function renderMenu() {
    return (
      <nav aria-label={workspace} className="ek-portal-menu">
        {links.filter(link => link !== profile).map((link) => (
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

  const navigation = (
    <>
      {isApprovedSupplier && <nav className="ek-portal-switch" aria-label="Choose workspace">
        {(["customer", "supplier"] as const).map(view => {
          return (
            <Link key={view} to={`/${view}/dashboard`}
              aria-current={mode === view ? "true" : undefined}
              onClick={() => setPortalView(view)}>
              <PanelIcon icon={view === "customer" ? "account" : "business"} />
              {view === "customer" ? "As Customer" : "As Supplier"}
            </Link>
          );
        })}
      </nav>}
      <div className="ek-panel-title">
        <PanelIcon icon={mode === "customer" ? "account" : "business"} />
        <div>
          <strong>{mode === "customer" ? "Your Account" : "Your Business"}</strong>
          <small>{mode === "customer" ? "Profile, requests and reviews" : "Listings, leads and payments"}</small>
        </div>
        {profile && (
          <Link to={profile.to} aria-current={profile.active ? "page" : undefined}>
            <PanelIcon icon="account" />
            {profile.label}
          </Link>
        )}
      </div>
      <p className="ek-portal-workspace">Menu</p>
      {renderMenu()}
      {sidebarNotice}
    </>
  );

  return (
    <div className="container ek-page ek-portal" data-mode={mode} style={standalone ? { gridTemplateColumns: "minmax(0, 1fr)" } : undefined}>
      {!standalone && <>
      <aside className="ek-portal-sidebar">{navigation}</aside>
      <div className="ek-portal-mobile-menu">
        <button type="button" aria-label="Open workspace menu" aria-haspopup="dialog" onClick={() => drawer.current?.showModal()}>
          <svg width="20" height="20" viewBox="0 0 20 20" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M2 4h16M2 10h16M2 16h16" /></svg>
        </button>
        <strong>{current}</strong><small>{role}</small>
      </div>
      <dialog className="ek-panel-drawer" aria-label={workspace} ref={drawer} onClick={event => {
        if (event.target === event.currentTarget || (event.target instanceof Element && event.target.closest("a"))) drawer.current?.close();
      }}>
        <div>
          <div className="ek-panel-drawer-head">
            <strong>{role} Menu</strong>
            <button type="button" aria-label="Close workspace menu" onClick={() => drawer.current?.close()}>×</button>
          </div>
          {navigation}
        </div>
      </dialog>
      </>}

      <div className="ek-portal-main">
        {title && <header className="ek-portal-header">
          <div>
            <h1>{title}</h1>
            <p>{description}</p>
          </div>
          {action}
        </header>}
        {children}
      </div>
    </div>
  );
}

function PanelIcon({ icon }: { icon: PortalLink["icon"] }) {
  return <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={icons[icon]} /></svg>;
}

export function PanelMetric({ icon, label, value, sub, to }: Pick<PortalLink, "icon" | "label" | "to"> & { value: ReactNode; sub?: string }) {
  return (
    <Link className="ek-panel-metric" to={to}>
      <PanelIcon icon={icon} />
      <div><strong>{value}</strong><span>{label}</span>{sub && <small>{sub}</small>}</div>
    </Link>
  );
}
