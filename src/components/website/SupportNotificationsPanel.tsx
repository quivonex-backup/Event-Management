import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import SearchableSelect from "../ui/SearchableSelect";
import { useLocation, useNavigate } from "react-router-dom";

import {
  closeSupportTicket,
  createSupportTicket,
  deleteNotifications,
  getSupportTicketDetail,
  markNotificationsRead,
  replySupportTicket,
  searchNotifications,
  searchSupportTickets,
  type NotificationItem,
  type SupportTicketDetail,
  type SupportTicketSummary,
  type TicketCategory,
} from "../../api/platform";

type Scope = "customer" | "supplier";
import { useAuth } from "../../context/AuthContext";

type Tab = "notifications" | "support";
const PAGE_SIZE = 20;
const CATEGORIES: TicketCategory[] = [
  "PAYMENT", "REQUEST", "DELIVERY", "LISTING", "ACCOUNT", "OTHER",
];

function errorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

function dateLabel(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Date unavailable" : date.toLocaleString();
}

function positiveId(value: unknown): number | null {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0
    ? value : null;
}

function groupNotifications(items: NotificationItem[]) {
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  const groups: Record<string, NotificationItem[]> = {
    Today: [], Yesterday: [], Earlier: [],
  };
  for (const item of items) {
    const day = new Date(item.created_at).toDateString();
    const key = day === today.toDateString() ? "Today"
      : day === yesterday.toDateString() ? "Yesterday" : "Earlier";
    groups[key].push(item);
  }
  return groups;
}

function Pagination({ page, pages, disabled, onChange }: {
  page: number;
  pages: number;
  disabled: boolean;
  onChange: (page: number) => void;
}) {
  if (pages <= 1) return null;
  return (
    <nav className="sn-pagination" aria-label="Results pagination">
      <button type="button" className="btn btn-secondary" disabled={disabled || page <= 1}
        onClick={() => onChange(page - 1)}>Previous</button>
      <span className="sn-muted">Page {page} of {pages}</span>
      <button type="button" className="btn btn-secondary" disabled={disabled || page >= pages}
        onClick={() => onChange(page + 1)}>Next</button>
    </nav>
  );
}

export function SupportNotificationsPanel({ scope }: { scope: Scope }) {
  return <SupportWorkspace key={scope} scope={scope} />;
}

function SupportWorkspace({ scope }: { scope: Scope }) {
  const { isApprovedSupplier } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const id = useId();
  const notificationVersion = useRef(0);
  const ticketVersion = useRef(0);
  const detailVersion = useRef(0);
  const notificationLock = useRef(false);
  const ticketLock = useRef(false);
  const mounted = useRef(true);
  const createFile = useRef<HTMLInputElement>(null);
  const replyFile = useRef<HTMLInputElement>(null);
  const selectedId = useRef<number | null>(null);

  const [tab, setTab] = useState<Tab>(() =>
    location.pathname.endsWith("/support") ? "support" : "notifications",
  );
  function selectTab(next: Tab) {
    if (location.pathname.startsWith("/" + scope + "/")) {
      navigate("/" + scope + "/" + next);
    }
    setTab(next);
  }
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unread, setUnread] = useState(0);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [notificationPage, setNotificationPage] = useState(1);
  const [notificationPages, setNotificationPages] = useState(1);
  const [notificationLoading, setNotificationLoading] = useState(true);
  const [notificationError, setNotificationError] = useState("");
  const [notificationBusy, setNotificationBusy] = useState(false);
  const [openNotifMenuId, setOpenNotifMenuId] = useState<number | null>(null);
  const [notificationAttempt, setNotificationAttempt] = useState(0);

  const [tickets, setTickets] = useState<SupportTicketSummary[]>([]);
  const [status, setStatus] = useState("");
  const [ticketPage, setTicketPage] = useState(1);
  const [ticketPages, setTicketPages] = useState(1);
  const [ticketLoading, setTicketLoading] = useState(false);
  const [ticketListError, setTicketListError] = useState("");
  const [ticketAttempt, setTicketAttempt] = useState(0);
  const [selectedTicket, setSelectedTicket] = useState<SupportTicketDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [ticketBusy, setTicketBusy] = useState<"create" | "reply" | "close" | null>(null);
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [subject, setSubject] = useState("");
  const [category, setCategory] = useState<TicketCategory>("OTHER");
  const [message, setMessage] = useState("");
  const [attachment, setAttachment] = useState<File | null>(null);
  const [reply, setReply] = useState("");
  const [replyAttachment, setReplyAttachment] = useState<File | null>(null);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      notificationVersion.current++;
      ticketVersion.current++;
      detailVersion.current++;
    };
  }, []);

  useEffect(() => {
    if (location.pathname.endsWith("/support")) setTab("support");
    if (location.pathname.endsWith("/notifications")) setTab("notifications");
  }, [location.pathname]);

  useEffect(() => {
    if (tab !== "notifications") return;
    const version = ++notificationVersion.current;
    setNotificationLoading(true);
    setNotificationError("");
    void searchNotifications(scope, {
      ...(unreadOnly ? { is_read: false } : {}),
      page: notificationPage, page_size: PAGE_SIZE,
    }).then((result) => {
      if (!mounted.current || version !== notificationVersion.current) return;
      const pages = Math.max(1, result.total_pages);
      if (notificationPage > pages) {
        setNotificationPage(pages);
        return;
      }
      setNotifications(result.results ?? []);
      setUnread(result.unread_count ?? 0);
      setNotificationPages(pages);
    }).catch((error: unknown) => {
      if (mounted.current && version === notificationVersion.current) {
        setNotificationError(errorMessage(error, "Could not load notifications."));
      }
    }).finally(() => {
      if (mounted.current && version === notificationVersion.current) setNotificationLoading(false);
    });
    return () => { notificationVersion.current++; };
  }, [scope, tab, unreadOnly, notificationPage, notificationAttempt]);

  useEffect(() => {
    if (tab !== "support") return;
    const version = ++ticketVersion.current;
    setTicketLoading(true);
    setTicketListError("");
    void searchSupportTickets(scope, {
      ...(status ? { status } : {}), page: ticketPage, page_size: PAGE_SIZE,
    }).then((result) => {
      if (!mounted.current || version !== ticketVersion.current) return;
      const pages = Math.max(1, result.total_pages);
      if (ticketPage > pages) {
        setTicketPage(pages);
        return;
      }
      setTickets(result.results ?? []);
      setTicketPages(pages);
    }).catch((error: unknown) => {
      if (mounted.current && version === ticketVersion.current) {
        setTicketListError(errorMessage(error, "Could not load tickets."));
      }
    }).finally(() => {
      if (mounted.current && version === ticketVersion.current) setTicketLoading(false);
    });
    return () => { ticketVersion.current++; };
  }, [scope, tab, status, ticketPage, ticketAttempt]);

  async function notificationAction(task: () => Promise<unknown>) {
    if (notificationLock.current) return;
    notificationLock.current = true;
    setNotificationBusy(true);
    setNotificationError("");
    try {
      await task();
      window.dispatchEvent(new Event("website-notifications-updated"));
      if (mounted.current) setNotificationAttempt((value) => value + 1);
    } catch (error) {
      if (mounted.current) setNotificationError(errorMessage(error, "Could not update notifications."));
    } finally {
      notificationLock.current = false;
      if (mounted.current) setNotificationBusy(false);
    }
  }

  async function openTicket(ticketId: number) {
    if (ticketLock.current) return;
    if (selectedTicket?.id !== ticketId && (reply.trim() || replyAttachment)) {
      if (!window.confirm("Discard your unsent reply and open another ticket?")) return;
    }
    const version = ++detailVersion.current;
    selectedId.current = ticketId;
    setDetailLoading(true);
    setDetailError("");
    setActionError("");
    setNotice("");
    setSelectedTicket(null);
    setReply("");
    setReplyAttachment(null);
    try {
      const result = await getSupportTicketDetail(scope, ticketId);
      if (mounted.current && version === detailVersion.current) setSelectedTicket(result);
    } catch (error) {
      if (mounted.current && version === detailVersion.current) {
        setDetailError(errorMessage(error, "Could not open this ticket."));
      }
    } finally {
      if (mounted.current && version === detailVersion.current) setDetailLoading(false);
    }
  }

  async function openNotification(item: NotificationItem) {
    if (notificationLock.current) return;
    if (!item.is_read) {
      await notificationAction(() => markNotificationsRead(scope, { ids: [item.id] }));
    }
    if (!mounted.current) return;
    const data = item.data ?? {};
    const requestId = positiveId(data.request_id);
    const leadId = positiveId(data.lead_id);
    const ticketId = positiveId(data.ticket_id);
    const listingId = positiveId(data.listing_id);
    if (item.kind.startsWith("ticket.") && ticketId) {
      selectTab("support");
      void openTicket(ticketId);
    } else if (scope === "customer") {
      navigate(item.kind === "review.request" ? "/customer/reviews"
        : requestId ? `/customer/requests/${requestId}` : "/customer/dashboard");
    } else {
      navigate(leadId ? `/supplier/leads/${leadId}`
        : item.kind.startsWith("lead.") ? "/supplier/leads"
        : listingId ? `/supplier/listings/${listingId}`
        : item.kind.startsWith("listing.") ? "/supplier/listings"
        : item.kind.startsWith("payment.") ? "/supplier/subscription?view=payments"
        : item.kind.startsWith("subscription.") ? "/supplier/subscription"
        : item.kind.startsWith("supplier.") ? "/supplier/profile" : "/supplier/dashboard");
    }
  }

  async function mutateTicket(kind: "create" | "reply" | "close", event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    if (ticketLock.current || detailLoading) return;
    setActionError("");
    setNotice("");
    if (kind === "create" && (!subject.trim() || !message.trim())) {
      setActionError("Enter a subject and message.");
      return;
    }
    if (kind !== "create" && !selectedTicket) return;
    if (kind === "reply" && !reply.trim()) {
      setActionError("Enter your reply before sending.");
      return;
    }
    if (kind === "close" && !window.confirm("Close this support ticket?")) return;
    ticketLock.current = true;
    setTicketBusy(kind);
    try {
      const result = kind === "create"
        ? await createSupportTicket(scope, { subject: subject.trim(), category, message: message.trim(), attachment })
        : kind === "reply"
          ? await replySupportTicket(scope, { id: selectedTicket!.id, message: reply.trim(), attachment: replyAttachment })
          : await closeSupportTicket(scope, selectedTicket!.id);
      if (!mounted.current) return;
      detailVersion.current++;
      selectedId.current = result.id;
      setSelectedTicket(result);
      setTicketAttempt((value) => value + 1);
      if (kind === "create") {
        setSubject(""); setMessage(""); setAttachment(null); setCategory("OTHER");
        setReply(""); setReplyAttachment(null); setShowCreate(false);
        if (createFile.current) createFile.current.value = "";
      }
      if (kind === "reply") {
        setReply(""); setReplyAttachment(null);
        if (replyFile.current) replyFile.current.value = "";
      }
      setNotice(kind === "create" ? "Ticket created." : kind === "reply" ? "Reply sent." : "Ticket closed.");
    } catch (error) {
      if (mounted.current) setActionError(errorMessage(error, "Could not complete this action. Please retry."));
    } finally {
      ticketLock.current = false;
      if (mounted.current) setTicketBusy(null);
    }
  }

  const grouped = groupNotifications(notifications);
  const ticketDisabled = ticketBusy !== null || detailLoading;

  return (
    <div className="sn-workspace">
      <style>{`
        .sn-workspace{display:grid;gap:16px;min-width:0;color:var(--text)}
        .sn-workspace *{box-sizing:border-box}
        .sn-tabs,.sn-toolbar,.sn-actions,.sn-pagination{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
        .sn-toolbar{justify-content:space-between}
        .sn-tabs{padding:5px;border:1px solid var(--border);border-radius:12px;background:var(--surface);width:fit-content;max-width:100%}
        .sn-workspace .btn{min-height:44px;padding:10px 13px;border-radius:9px;font-size:13px;white-space:normal}
        .sn-workspace button:disabled{opacity:.6;cursor:not-allowed}
        .sn-workspace :is(button,input,textarea,select,a):focus-visible{outline:2px solid var(--primary);outline-offset:3px}
        .sn-panel{min-width:0;padding:20px;border:1px solid var(--border);border-radius:13px;background:var(--surface)}
        .sn-panel h2{margin:0;color:var(--text);font-size:18px;line-height:1.4}
        .sn-panel h3{margin:0;font-size:14px;line-height:1.5;overflow-wrap:anywhere}
        .sn-muted{color:var(--muted);font-size:12px;line-height:1.6}
        .sn-empty{margin:0;padding:24px 0;color:var(--muted);font-size:14px;line-height:1.7}
        .sn-error,.sn-notice{margin:12px 0;padding:12px;border:1px solid var(--border);border-left:3px solid var(--error,#b42318);border-radius:9px;font-size:13px;line-height:1.6;overflow-wrap:anywhere}
        .sn-error{color:var(--error,#b42318)}
        .sn-notice{border-left-color:var(--success,#15803d)}
        .sn-group{display:grid;gap:0;margin-top:16px;border:1px solid var(--border);border-radius:10px;overflow:hidden;background:var(--surface)}
        .sn-group-title{margin:0;padding:8px 14px;color:var(--muted);font-size:11px;text-transform:uppercase;letter-spacing:.08em;background:var(--page);border-bottom:1px solid var(--border)}
        .sn-notification{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;padding:8px 12px;border-bottom:1px solid var(--border);min-width:0;transition:background 150ms ease}
        .sn-notification:hover{background:var(--page)}
        .sn-notification:last-child{border-bottom:none}
        .sn-notification[data-unread="true"]{background:var(--soft,var(--surface));border-left:3px solid var(--primary)}
        .sn-open-notification{display:grid;gap:2px;flex:1;width:100%;min-width:0;border:0;padding:0;background:transparent;color:inherit;text-align:left;font:inherit;cursor:pointer}
        .sn-open-notification strong{font-size:14px;line-height:1.5;overflow-wrap:anywhere}
        .sn-body{margin:0;font-size:13px;line-height:1.7;white-space:pre-wrap;overflow-wrap:anywhere}
        .sn-ticket-grid{display:grid;grid-template-columns:minmax(230px,.75fr) minmax(0,1.25fr);gap:12px;align-items:start}
        .sn-ticket-list{display:grid;gap:6px;margin-top:10px}
        .sn-ticket-option{display:grid;gap:3px;width:100%;min-height:0;padding:9px 11px;border:1px solid var(--border);border-radius:9px;background:var(--surface);color:var(--text);font:inherit;text-align:left;cursor:pointer}
        .sn-ticket-option[aria-pressed="true"]{border-color:var(--primary);background:var(--soft,var(--surface))}
        .sn-ticket-option strong{font-size:13px;line-height:1.6;overflow-wrap:anywhere}
        .sn-status{font-size:11px;color:var(--primary);font-weight:700}
        .sn-form{display:grid;gap:14px;margin-top:16px}
        .sn-field{display:grid;gap:7px;min-width:0}
        .sn-field label{font-size:13px;font-weight:600}
        .sn-workspace :is(input,select,textarea){width:100%;min-width:0;min-height:44px;padding:10px 12px;border:1px solid var(--border);border-radius:9px;background:var(--surface);color:var(--text);font:inherit;font-size:16px}
        .sn-workspace input[type="file"]{font-size:12px;padding:8px}
        .sn-workspace textarea{resize:vertical;line-height:1.6}
        .sn-filter{display:grid;gap:6px;margin-top:14px}
        .sn-filter label{font-size:12px;color:var(--muted)}
        .sn-messages{display:grid;gap:12px;margin-top:18px}
        .sn-message{min-width:0;padding:13px;border:1px solid var(--border);border-radius:10px}
        .sn-message[data-staff="true"]{background:var(--soft,var(--surface))}
        .sn-message strong{font-size:12px;overflow-wrap:anywhere}
        .sn-message a{display:inline-flex;align-items:center;min-height:44px;color:var(--primary);font-size:12px;overflow-wrap:anywhere}
        .sn-reply{margin-top:20px;padding-top:16px;border-top:1px solid var(--border)}
        .sn-pagination{justify-content:space-between;margin-top:18px}
        @media(max-width:760px){.sn-ticket-grid{grid-template-columns:minmax(0,1fr)}.sn-panel{padding:16px}.sn-tabs{width:100%}.sn-tabs>.btn{flex:1}.sn-panel h2{font-size:17px}}
        @media(hover:hover){.sn-ticket-option:hover{border-color:var(--primary)}.sn-open-notification:hover strong{text-decoration:underline}}
      `}</style>

      {tab === "notifications" ? (
        <section className="sn-panel" aria-label="Notifications" aria-busy={notificationLoading || notificationBusy}>
          <div className="sn-toolbar">
            <h2>Inbox · {unread} unread</h2>
            <div className="sn-actions">
              {isApprovedSupplier && (
                <select
                  aria-label="Notification inbox"
                  value={scope}
                  onChange={(e) => navigate(`/${e.target.value}/notifications`)}
                  style={{
                    width: "auto",
                    minWidth: "9rem",
                    minHeight: "36px",
                    padding: "6px 10px",
                    borderRadius: "8px",
                    border: "1px solid var(--border)",
                    background: "var(--surface)",
                    color: "var(--text)",
                    font: "inherit",
                    fontSize: "13px",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  <option value="customer">As Customer</option>
                  <option value="supplier">As Supplier</option>
                </select>
              )}
              <button type="button" className="btn btn-secondary" disabled={notificationBusy}
                aria-pressed={unreadOnly} onClick={() => { setUnreadOnly((value) => !value); setNotificationPage(1); }}>
                {unreadOnly ? "Show all" : "Unread only"}
              </button>
              <button type="button" className="btn btn-secondary" disabled={notificationLoading || notificationBusy}
                onClick={() => setNotificationAttempt((value) => value + 1)}>Refresh</button>
              <button type="button" className="btn btn-secondary" disabled={unread === 0 || notificationBusy || notificationLoading}
                onClick={() => void notificationAction(() => markNotificationsRead(scope, { all: true }))}>Mark all read</button>
            </div>
          </div>
          {notificationError && <div className="sn-error" role="alert">{notificationError}{" "}
            <button type="button" className="btn btn-secondary" disabled={notificationLoading || notificationBusy}
              onClick={() => setNotificationAttempt((value) => value + 1)}>Retry</button>
          </div>}
          {notificationLoading ? <p className="sn-empty" role="status">Loading notifications…</p>
            : notificationError ? null : notifications.length === 0
              ? <p className="sn-empty">{unreadOnly ? "You’re all caught up. No unread notifications." : "No notifications yet. Your updates will appear here."}</p>
              : Object.entries(grouped).map(([label, items]) => items.length > 0 && (
                <div className="sn-group" key={label}>
                  <h3 className="sn-group-title">{label}</h3>
                  {items.map((item) => (
                    <article key={item.id} className="sn-notification" data-unread={!item.is_read}>
                      <button type="button" className="sn-open-notification" disabled={notificationBusy}
                        onClick={() => void openNotification(item)}>
                        <strong>{item.title}{!item.is_read && <span className="sn-status"> · Unread</span>}</strong>
                        <span className="sn-body">{item.body}</span>
                        <span className="sn-muted">{dateLabel(item.created_at)}</span>
                      </button>
                      <div style={{ position: "relative", flexShrink: 0 }}>
                        <button
                          type="button"
                          aria-label={`Notification options for ${item.title}`}
                          aria-expanded={openNotifMenuId === item.id}
                          disabled={notificationBusy}
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpenNotifMenuId(openNotifMenuId === item.id ? null : item.id);
                          }}
                          style={{
                            width: "1.85rem",
                            height: "1.85rem",
                            borderRadius: "999px",
                            border: "1px solid var(--border)",
                            background: "var(--surface)",
                            color: "var(--text)",
                            display: "grid",
                            placeItems: "center",
                            cursor: "pointer",
                            fontSize: "1rem",
                            lineHeight: 1,
                          }}
                        >
                          ⋮
                        </button>
                        {openNotifMenuId === item.id && (
                          <div
                            role="menu"
                            onClick={(e) => e.stopPropagation()}
                            style={{
                              position: "absolute",
                              top: "2.1rem",
                              right: 0,
                              minWidth: "8.5rem",
                              background: "var(--surface)",
                              border: "1px solid var(--border)",
                              borderRadius: "10px",
                              boxShadow: "0 10px 24px rgba(0,0,0,0.12)",
                              padding: "0.3rem",
                              display: "grid",
                              gap: "0.15rem",
                              zIndex: 20,
                            }}
                          >
                            {!item.is_read && (
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                style={{ justifyContent: "flex-start", minHeight: "32px" }}
                                disabled={notificationBusy}
                                onClick={() => {
                                  setOpenNotifMenuId(null);
                                  void notificationAction(() => markNotificationsRead(scope, { ids: [item.id] }));
                                }}
                              >
                                Mark read
                              </button>
                            )}
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              style={{ justifyContent: "flex-start", minHeight: "32px", color: "var(--error, #b42318)" }}
                              disabled={notificationBusy}
                              aria-label={`Delete notification: ${item.title}`}
                              onClick={() => {
                                setOpenNotifMenuId(null);
                                if (window.confirm("Delete this notification?")) {
                                  void notificationAction(() => deleteNotifications(scope, { ids: [item.id] }));
                                }
                              }}
                            >
                              Delete
                            </button>
                          </div>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              ))}
          {!notificationError && <Pagination page={notificationPage} pages={notificationPages}
            disabled={notificationLoading || notificationBusy} onChange={setNotificationPage} />}
        </section>
      ) : (
        <>
          <div className="sn-toolbar">
            <div><h2 style={{ margin: 0, fontSize: 18 }}>Help & support</h2>
              <p className="sn-muted" style={{ margin: "5px 0 0" }}>Create a ticket or continue an existing conversation.</p></div>
            <button type="button" className="btn btn-primary" disabled={ticketDisabled}
              aria-expanded={showCreate} onClick={() => setShowCreate((value) => !value)}>
              {showCreate ? "Hide new ticket form" : "Create a ticket"}
            </button>
          </div>
          {actionError && <p className="sn-error" role="alert">{actionError}</p>}
          {notice && <p className="sn-notice" role="status">{notice}</p>}
          {showCreate && (
            <section className="sn-panel">
              <h2>New support ticket</h2>
              <form className="sn-form" onSubmit={(event) => void mutateTicket("create", event)} aria-busy={ticketBusy === "create"}>
                <div className="sn-field"><label htmlFor={`${id}-subject`}>Subject *</label>
                  <input id={`${id}-subject`} required maxLength={150} value={subject} disabled={ticketDisabled}
                    onChange={(event) => setSubject(event.target.value)} placeholder="Briefly describe your issue" /></div>
                <div className="sn-field"><label htmlFor={`${id}-category`}>Category</label>
                  <SearchableSelect id={`${id}-category`} value={category} disabled={ticketDisabled}
                    onChange={(event) => setCategory(event.target.value as TicketCategory)}>
                    {CATEGORIES.map((value) => <option key={value} value={value}>{value.charAt(0) + value.slice(1).toLowerCase()}</option>)}
                  </SearchableSelect></div>
                <div className="sn-field"><label htmlFor={`${id}-message`}>Message *</label>
                  <textarea id={`${id}-message`} rows={4} required maxLength={5000} value={message} disabled={ticketDisabled}
                    onChange={(event) => setMessage(event.target.value)} placeholder="Include the details our team needs to help." /></div>
                <div className="sn-field"><label htmlFor={`${id}-attachment`}>Attachment (optional)</label>
                  <input ref={createFile} id={`${id}-attachment`} type="file" accept=".pdf,image/jpeg,image/png,image/webp"
                    disabled={ticketDisabled} onChange={(event) => setAttachment(event.target.files?.[0] ?? null)} />
                  <span className="sn-muted">PDF, JPG, PNG or WebP. Server upload limits apply.</span></div>
                <div><button type="submit" className="btn btn-primary" disabled={ticketDisabled}>
                  {ticketBusy === "create" ? "Creating ticket…" : "Submit ticket"}</button></div>
              </form>
            </section>
          )}
          <div className="sn-ticket-grid">
            <section className="sn-panel" aria-busy={ticketLoading}>
              <div className="sn-toolbar"><h2>My tickets</h2>
                <button type="button" className="btn btn-secondary" disabled={ticketLoading}
                  onClick={() => setTicketAttempt((value) => value + 1)}>Refresh</button></div>
              <div className="sn-filter"><label htmlFor={`${id}-status`}>Ticket status</label>
                <SearchableSelect id={`${id}-status`} value={status} onChange={(event) => { setStatus(event.target.value); setTicketPage(1); }}>
                  <option value="">All statuses</option><option value="OPEN">Open</option>
                  <option value="RESOLVED">Resolved</option><option value="CLOSED">Closed</option>
                </SearchableSelect></div>
              {ticketListError && <p className="sn-error" role="alert">{ticketListError}</p>}
              {ticketLoading ? <p className="sn-empty" role="status">Loading tickets…</p>
                : ticketListError ? <button type="button" className="btn btn-secondary"
                  onClick={() => setTicketAttempt((value) => value + 1)}>Retry loading tickets</button>
                  : tickets.length === 0 ? <p className="sn-empty">No tickets match this status. Create a ticket if you need help.</p>
                    : <div className="sn-ticket-list">{tickets.map((ticket) => (
                      <button key={ticket.id} type="button" className="sn-ticket-option" disabled={ticketBusy !== null}
                        aria-pressed={selectedTicket?.id === ticket.id} onClick={() => void openTicket(ticket.id)}>
                        <strong>{ticket.subject}</strong><span className="sn-status">{ticket.status_label || ticket.status}</span>
                        <span className="sn-muted">Updated {dateLabel(ticket.last_message_at)}</span>
                      </button>
                    ))}</div>}
              {!ticketListError && <Pagination page={ticketPage} pages={ticketPages}
                disabled={ticketLoading} onChange={setTicketPage} />}
            </section>

            <section className="sn-panel" aria-busy={detailLoading || ticketBusy !== null}>
              {detailLoading ? <p className="sn-empty" role="status">Opening conversation…</p>
                : detailError ? <div className="sn-error" role="alert">{detailError}{" "}
                  <button type="button" className="btn btn-secondary" onClick={() => {
                    if (selectedId.current) void openTicket(selectedId.current);
                  }}>Retry</button></div>
                  : !selectedTicket ? <><h2>Ticket conversation</h2>
                    <p className="sn-empty">Select a ticket to view messages and reply.</p></>
                    : <>
                      <div className="sn-toolbar"><div style={{ minWidth: 0 }}><h3>{selectedTicket.subject}</h3>
                        <span className="sn-status">{selectedTicket.status_label || selectedTicket.status}</span></div>
                        {selectedTicket.status !== "CLOSED" && <button type="button" className="btn btn-secondary"
                          disabled={ticketDisabled} onClick={() => void mutateTicket("close")}>
                          {ticketBusy === "close" ? "Closing…" : "Close ticket"}</button>}
                      </div>
                      <div className="sn-messages">
                        {selectedTicket.messages.length === 0 && <p className="sn-muted">No messages are available.</p>}
                        {selectedTicket.messages.map((item) => (
                          <article key={item.id} className="sn-message" data-staff={item.is_staff}>
                            <div className="sn-toolbar"><strong>{item.author_name}{item.is_staff ? " · Support" : ""}</strong>
                              <span className="sn-muted">{dateLabel(item.created_at)}</span></div>
                            <p className="sn-body" style={{ marginTop: 7 }}>{item.text}</p>
                            {item.attachment_url && /^https?:\/\//i.test(item.attachment_url) && (
                              <a href={item.attachment_url} target="_blank" rel="noopener noreferrer">
                                {item.attachment_name || "Open attachment"} ↗
                              </a>
                            )}
                          </article>
                        ))}
                      </div>
                      {selectedTicket.status === "CLOSED" ? <p className="sn-muted" style={{ marginTop: 16 }}>This ticket is closed. Create a new ticket if you need more help.</p>
                        : <form className="sn-form sn-reply" key={selectedTicket.id} onSubmit={(event) => void mutateTicket("reply", event)}>
                          <div className="sn-field"><label htmlFor={`${id}-reply`}>Your reply *</label>
                            <textarea id={`${id}-reply`} rows={3} maxLength={5000} required value={reply} disabled={ticketDisabled}
                              onChange={(event) => setReply(event.target.value)} placeholder="Write your reply…" /></div>
                          <div className="sn-field"><label htmlFor={`${id}-reply-file`}>Attachment (optional)</label>
                            <input ref={replyFile} id={`${id}-reply-file`} type="file" accept=".pdf,image/jpeg,image/png,image/webp"
                              disabled={ticketDisabled} onChange={(event) => setReplyAttachment(event.target.files?.[0] ?? null)} /></div>
                          <div><button type="submit" className="btn btn-primary" disabled={ticketDisabled}>
                            {ticketBusy === "reply" ? "Sending reply…" : "Send reply"}</button></div>
                        </form>}
                    </>}
            </section>
          </div>
        </>
      )}
    </div>
  );
}

export default SupportNotificationsPanel;
