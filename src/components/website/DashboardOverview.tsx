import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { formatINR, type CustomerRequestSummary, type SupplierDashboard, type SupplierLeadCard } from "../../api/platform";
import { usePackage } from "../../context/PackageContext";
import { StatusBadge } from "../ui/PlatformUI";
import { PanelMetric } from "./PortalWorkspace";
import venue from "../../assets/sky-palace.jpg";
import "./dashboard.css";

function EventRow({ date, title, subtitle, to, children }: {
  date: string; title: string; subtitle: string; to: string; children?: ReactNode;
}) {
  const day = new Date(date.slice(0, 10) + "T00:00:00");
  return (
    <Link className="dash-row" to={to}>
      <time dateTime={date}>
        <b>{day.getDate()}</b>{day.toLocaleString("en-IN", { month: "short" })}
      </time>
      <div><strong>{title}</strong><small>{subtitle} · {day.getFullYear()}</small></div>
      {children}
      <span aria-hidden="true">→</span>
    </Link>
  );
}

function Views({ options, active, change }: {options: string[]; active: string; change: (value: string) => void}) {
  return <div className="dash-views">{options.map(label => (
    <button key={label} type="button" aria-pressed={active === label} onClick={() => change(label)}>{label}</button>
  ))}</div>;
}

export function CustomerOverview({ requests, total, reviews, loading, error, retry }: {
  requests: CustomerRequestSummary[]; total: number; reviews: number | null; loading: boolean; error: string; retry: () => void;
}) {
  const { items, estimatedTotal, details, shortlistIds } = usePackage();
  const [view, setView] = useState("Recent");
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const upcoming = requests.filter(row => !["CANCELLED","COMPLETED","DRAFT"].includes(row.status)
    && new Date(row.event_date + "T00:00:00") >= today).sort((a,b) => a.event_date.localeCompare(b.event_date));
  const rows = view === "Upcoming" ? upcoming : view === "Drafts" ? requests.filter(row => row.status === "DRAFT") : requests;
  const hasDraft = Boolean(items.length || details.eventTypeId || details.eventDate || details.venue);
  return (
    <div className="dash">
      <div className="ek-panel-metrics">
        <PanelMetric icon="requests" label="Event requests" value={loading || error ? "—" : total} to="/customer/requests" />
        <PanelMetric icon="listings" label="Saved services" value={shortlistIds.length} to="/customer/saved" />
        <PanelMetric icon="plan" label="In package" value={items.length} to="/package-builder" />
        <PanelMetric icon="reviews" label="Reviews due" value={loading ? "—" : reviews ?? "—"} to="/customer/reviews" />
      </div>
      <div className="dash-columns">
        <section className="card">
          <div className="dash-heading"><h2>My events</h2><Link to="/customer/requests">View all →</Link></div>
          <Views options={["Recent", "Upcoming", "Drafts"]} active={view} change={setView} />
          {loading ? <p role="status">Loading events…</p> : error ? <div role="alert"><p>{error}</p><button className="btn btn-secondary" onClick={retry}>Retry</button></div>
            : rows.length ? rows.slice(0,5).map(row => (
              <EventRow key={row.id} date={row.event_date} title={row.event_type.name} subtitle={row.city.name + " · #" + row.id}
                to={row.status === "DRAFT" ? "/package-builder?draftId=" + row.id : "/customer/requests/" + row.id}>
                <StatusBadge status={row.status} />
              </EventRow>
            )) : <div className="dash-empty">
              <strong>{view === "Drafts" ? "No saved drafts" : view === "Upcoming" ? "No upcoming events" : "Plan your first event"}</strong>
              <p>Choose a date, add services and request quotes from suppliers.</p>
              <Link to="/package-builder">{hasDraft ? "Continue planning" : "Create a package"} →</Link>
            </div>}
          {total > requests.length && <small>Showing matches from your latest {requests.length} requests.</small>}
        </section>
        <section className="card dash-plan">
          <img src={venue} alt="" />
          <div>
            <small>Current package</small>
            <h2>{hasDraft && details.eventTypeName ? details.eventTypeName : "Your event plan"}</h2>
            <p>{[details.cityName, details.eventDate].filter(Boolean).join(" · ") || "Choose your location and event date."}</p>
            {items.slice(0,3).map(item => <div className="dash-heading" key={item.id}><span>{item.title}</span><strong>× {item.quantity}</strong></div>)}
            {items.length > 3 && <small>+ {items.length - 3} more services</small>}
            {items.length > 0 && <div className="dash-heading"><span>Estimated total</span><strong>{formatINR(estimatedTotal)}</strong></div>}
            <Link className="btn btn-primary" to="/package-builder">{hasDraft ? "Continue planning" : "Start planning"}</Link>
          </div>
        </section>
      </div>
      <div className="dash-actions">
        <Link to="/services">Find services →</Link>
        <Link to="/compare">Compare suppliers →</Link>
        <Link to="/customer/support">Get help →</Link>
      </div>
    </div>
  );
}

export function SupplierOverview({ data, leads, canPost, verified, leadError, businessDetailsCount = 0 }: {
  data: SupplierDashboard; leads: SupplierLeadCard[]; canPost: boolean; verified: boolean; leadError: boolean; businessDetailsCount?: number;
}) {
  const { cards, subscription, upcoming_events } = data;
  const [view, setView] = useState("Needs a reply");
  const pending = leads.filter(lead => ["SENT","VIEWED"].includes(lead.status) && !lead.is_expired);
  const jobs = [...upcoming_events].sort((a,b) => a.event_date.localeCompare(b.event_date));
  const renew = canPost && (subscription.days_left ?? 99) <= 7;
  return (
    <div className="dash">
      <div className="ek-panel-metrics">
        <PanelMetric icon="leads" label="New leads" value={cards.new_leads} sub={cards.leads_this_month + " this month"} to="/supplier/leads" />
        <PanelMetric icon="listings" label="Live listings" value={cards.live_listings} sub={cards.listings_waiting_approval + " pending approval"} to="/supplier/listings" />
        <PanelMetric icon="requests" label="Won this month" value={cards.won_this_month} sub={cards.connections_this_month + " connected"} to="/supplier/leads" />
        <PanelMetric icon="reviews" label="Rating" value={cards.rating_average?.toFixed(1) ?? "—"} sub={cards.rating_count + " reviews"} to="/supplier/reviews" />
      </div>
      <div className="dash-columns">
        <section className="card">
          <div className="dash-heading"><h2>Leads & jobs</h2><Link to="/supplier/leads">View all →</Link></div>
          <Views options={["Needs a reply","Upcoming jobs"]} active={view} change={setView} />
          {view === "Needs a reply" ? leadError ? <p role="alert">Could not load the latest leads. <Link to="/supplier/leads">Open leads</Link></p>
            : pending.length ? pending.slice(0,5).map(lead => (
              <EventRow key={lead.id} date={lead.event_date} title={lead.event_type} subtitle={lead.category + " · " + lead.city} to={"/supplier/leads/" + lead.id}>
                <StatusBadge status={lead.status} />
              </EventRow>
            )) : <div className="dash-empty"><strong>No leads awaiting a reply</strong><p>New enquiries will appear here.</p><Link to="/supplier/listings">Check your listings →</Link></div>
            : jobs.length ? jobs.slice(0,5).map(job => (
              <EventRow key={job.connection_id} date={job.event_date} title={job.event_type} subtitle={job.service + " · " + job.city} to={"/supplier/leads/" + job.lead_id} />
            )) : <div className="dash-empty">No upcoming jobs scheduled.</div>}
        </section>
        <section className="card dash-business">
          <div className="dash-heading"><h2>Business status</h2><StatusBadge status={data.profile.approval_status} /></div>
          <small>Subscription</small>
          <h3>{!verified ? "Status unavailable" : canPost ? subscription.plan_name || "Active plan" : "No active plan"}</h3>
          {canPost ? <>
            {subscription.days_left != null && <p>{subscription.days_left} days remaining</p>}
            <div className="dash-heading"><span>Listings used</span><strong>{Math.max(subscription.listings_used, data.profile.business_details?.length ?? 0, businessDetailsCount)} / {subscription.listings_limit}</strong></div>
            <progress aria-label="Listing allowance used" value={Math.max(subscription.listings_used, data.profile.business_details?.length ?? 0, businessDetailsCount)} max={subscription.listings_limit || 1} />
            <Link className="btn btn-primary" to="/supplier/listings/create">Add listing</Link>
          </> : <p>{verified ? "Activate a plan to publish services and receive leads." : "Check your subscription before publishing a service."}</p>}
          <Link className={canPost && !renew ? "btn btn-secondary" : "btn btn-primary"} to="/supplier/subscription">{renew ? "Renew plan" : canPost ? "Manage billing" : "View plans"}</Link>
        </section>
      </div>
    </div>
  );
}
