import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import SearchableSelect from "../ui/SearchableSelect";
import { ConfirmModal } from "../ui/PlatformUI";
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
  const [notifications, setNotifications] = useState<Array<NotificationItem & { _scope: Scope }>>([]);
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
  const [confirmState, setConfirmState] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    danger?: boolean;
    onConfirm: () => void;
  } | null>(null);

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
    const query = {
      ...(unreadOnly ? { is_read: false } : {}),
      page: notificationPage,
      page_size: PAGE_SIZE,
    };
    const scopes: Scope[] = isApprovedSupplier ? ["customer", "supplier"] : [scope];
    void Promise.allSettled(
      scopes.map((s) =>
        searchNotifications(s, query).then((result) => ({ scope: s, result })),
      ),
    ).then((settled) => {
      if (!mounted.current || version !== notificationVersion.current) return;
      const fulfilled = settled
        .filter((entry): entry is PromiseFulfilledResult<{ scope: Scope; result: Awaited<ReturnType<typeof searchNotifications>> }> => entry.status === "fulfilled")
        .map((entry) => entry.value);
      if (fulfilled.length === 0) {
        const firstRejected = settled.find((entry): entry is PromiseRejectedResult => entry.status === "rejected");
        setNotificationError(errorMessage(firstRejected?.reason, "Could not load notifications."));
        return;
      }
      const pages = Math.max(1, ...fulfilled.map((entry) => entry.result.total_pages || 1));
      if (notificationPage > pages) {
        setNotificationPage(pages);
        return;
      }
      const merged: Array<NotificationItem & { _scope: Scope }> = [];
      const seenIds = new Set<number>();
      const seenContent = new Set<string>();
      for (const { scope: s, result } of fulfilled) {
        for (const row of result.results ?? []) {
          const contentKey = `${(row.title || "").trim().toLowerCase()}|${(row.body || "").trim().toLowerCase()}|${(row.created_at || "").slice(0, 16)}`;
          if (seenIds.has(row.id) || seenContent.has(contentKey)) continue;
          seenIds.add(row.id);
          seenContent.add(contentKey);
          const isCustomerNotif = /^request\.|supplier accepted|booking confirmed/i.test(`${row.kind || ""} ${row.title || ""}`);
          const inferredScope: Scope = isCustomerNotif
            ? "customer"
            : /^(lead|listing|payment|subscription|supplier)\./.test(row.kind || "")
              ? "supplier"
              : s;
          merged.push({ ...row, _scope: inferredScope });
        }
      }
      merged.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      const mergedUnread = merged.filter((item) => !item.is_read).length;
      const maxReportedUnread = Math.max(0, ...fulfilled.map((entry) => entry.result.unread_count ?? 0));
      setNotifications(merged);
      setUnread(Math.max(mergedUnread, maxReportedUnread));
      setNotificationPages(pages);
    }).catch((error: unknown) => {
      if (mounted.current && version === notificationVersion.current) {
        setNotificationError(errorMessage(error, "Could not load notifications."));
      }
    }).finally(() => {
      if (mounted.current && version === notificationVersion.current) setNotificationLoading(false);
    });
    return () => { notificationVersion.current++; };
  }, [scope, isApprovedSupplier, tab, unreadOnly, notificationPage, notificationAttempt]);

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

  async function openTicket(ticketId: number, skipDirtyCheck = false) {
    if (ticketLock.current) return;
    if (!skipDirtyCheck && selectedTicket?.id !== ticketId && (reply.trim() || replyAttachment)) {
      setConfirmState({
        title: "Discard unsent reply?",
        message: "You have an unsent reply. Discard it and open another ticket?",
        confirmLabel: "Discard",
        danger: true,
        onConfirm: () => {
          setConfirmState(null);
          void openTicket(ticketId, true);
        },
      });
      return;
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

  async function openNotification(item: NotificationItem & { _scope: Scope }) {
    if (notificationLock.current) return;
    const itemScope = item._scope;
    if (!item.is_read) {
      await notificationAction(() => markNotificationsRead(itemScope, { ids: [item.id] }));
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
    } else if (itemScope === "customer") {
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

  async function mutateTicket(kind: "create" | "reply" | "close", event?: FormEvent<HTMLFormElement>, skipConfirm = false) {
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
    if (kind === "close" && !skipConfirm) {
      setConfirmState({
        title: "Close support ticket?",
        message: "Are you sure you want to close this support ticket?",
        confirmLabel: "Close ticket",
        danger: true,
        onConfirm: () => {
          setConfirmState(null);
          void mutateTicket("close", undefined, true);
        },
      });
      return;
    }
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

  const formatShortTime = (value: string) => {
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return dateLabel(value);
    const diffMs = Date.now() - d.getTime();
    const diffMin = Math.floor(diffMs / 60000);
    if (diffMin < 1) return "Just now";
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h ago`;
    const diffDays = Math.floor(diffHr / 24);
    if (diffDays === 1) return "Yesterday";
    if (diffDays < 7) return `${diffDays}d ago`;
    return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
  };

  const getNotifMeta = (title: string) => {
    const t = title.toLowerCase();
    if (/confirm|accept|approv|book/.test(t)) {
      return {
        bg: "rgba(21, 128, 61, 0.12)",
        color: "#15803d",
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20 6 9 17l-5-5" />
          </svg>
        ),
      };
    }
    if (/lead|request|quote|enquir|inquir/.test(t)) {
      return {
        bg: "color-mix(in srgb, var(--primary) 13%, transparent)",
        color: "var(--primary-dark, var(--primary))",
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
            <path d="M16 3.13a4 4 0 0 1 0 7.75" />
          </svg>
        ),
      };
    }
    if (/pay|plan|subscrip|invoice|fee|refund/.test(t)) {
      return {
        bg: "rgba(180, 83, 9, 0.12)",
        color: "#b45309",
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="2" y="5" width="20" height="14" rx="2" />
            <line x1="2" y1="10" x2="22" y2="10" />
          </svg>
        ),
      };
    }
    if (/review|rating|star/.test(t)) {
      return {
        bg: "rgba(126, 34, 206, 0.12)",
        color: "#7e22ce",
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
          </svg>
        ),
      };
    }
    return {
      bg: "color-mix(in srgb, var(--primary) 11%, transparent)",
      color: "var(--primary)",
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
      ),
    };
  };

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
        .sn-panel-notif{padding:14px !important;border:1px solid var(--border);border-radius:16px;background:var(--surface)}
        .sn-notif-top{display:flex;align-items:center;justify-content:space-between;gap:10px}
        .sn-notif-title-wrap{display:flex;align-items:center;gap:8px;min-width:0}
        .sn-notif-title-wrap h2{margin:0;font-size:18px;font-weight:700;color:var(--text)}
        .sn-unread-pill{padding:2px 8px;border-radius:999px;background:color-mix(in srgb,var(--primary) 12%,transparent);color:var(--primary-dark,var(--primary));font-size:11px;font-weight:700;white-space:nowrap}
        .sn-top-icons{display:flex;align-items:center;gap:6px;flex-shrink:0}
        .sn-icon-btn{width:34px;height:34px;border-radius:999px;border:1px solid var(--border);background:var(--surface);color:var(--text);display:grid;place-items:center;cursor:pointer;padding:0;transition:background .15s ease,border-color .15s ease}
        .sn-icon-btn:hover:not(:disabled){background:var(--soft);border-color:var(--primary)}
        .sn-text-action{border:0;background:transparent;color:var(--primary-dark,var(--primary));font:inherit;font-size:12.5px;font-weight:600;padding:6px 8px;border-radius:8px;cursor:pointer;white-space:nowrap}
        .sn-text-action:hover:not(:disabled){background:color-mix(in srgb,var(--primary) 8%,transparent)}
        .sn-chip-row{display:flex;align-items:center;gap:8px;margin-top:12px;overflow-x:auto;padding-bottom:2px;scrollbar-width:none}
        .sn-chip-row::-webkit-scrollbar{display:none}
        .sn-seg{display:inline-flex;padding:3px;border-radius:999px;background:var(--soft);border:1px solid var(--border);flex-shrink:0}
        .sn-seg button{border:0;background:transparent;color:var(--muted);font:inherit;font-size:12.5px;font-weight:600;padding:5px 11px;border-radius:999px;cursor:pointer;white-space:nowrap;transition:background .15s ease,color .15s ease}
        .sn-seg button.is-active{background:var(--surface);color:var(--text);box-shadow:0 1px 4px rgba(0,0,0,.08)}
        .sn-pill{border:1px solid var(--border);background:var(--surface);color:var(--text);font:inherit;font-size:12.5px;font-weight:600;padding:6px 12px;border-radius:999px;cursor:pointer;white-space:nowrap;flex-shrink:0;transition:background .15s ease,border-color .15s ease,color .15s ease}
        .sn-pill.is-active{background:var(--primary);border-color:var(--primary);color:#fff}
        .sn-group{display:grid;gap:0;margin-top:14px}
        .sn-group-title{margin:0 0 6px;padding:0 4px;color:var(--muted);font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.08em}
        .sn-group-card{display:grid;width:100%;border:1px solid var(--border);border-radius:14px;overflow:visible;background:var(--surface)}
        .sn-notification{display:flex;align-items:flex-start;gap:11px;width:100%;padding:12px;border-bottom:1px solid var(--border);min-width:0;position:relative;transition:background 150ms ease}
        .sn-notification:first-child{border-top-left-radius:13px;border-top-right-radius:13px}
        .sn-notification:last-child{border-bottom:none;border-bottom-left-radius:13px;border-bottom-right-radius:13px}
        .sn-notification:hover{background:var(--page)}
        .sn-notification[data-unread="true"]{background:color-mix(in srgb,var(--primary) 6%,var(--surface))}
        .sn-notif-avatar{width:40px;height:40px;border-radius:999px;display:grid;place-items:center;flex-shrink:0;margin-top:1px}
        .sn-open-notification{display:grid;gap:3px;flex:1;min-width:0;border:0;padding:0;background:transparent;color:inherit;text-align:left;font:inherit;cursor:pointer}
        .sn-notif-row-head{display:flex;align-items:baseline;justify-content:space-between;gap:8px;min-width:0}
        .sn-notif-row-head strong{font-size:13.5px;line-height:1.3;font-weight:600;color:var(--text);overflow-wrap:anywhere}
        .sn-notification[data-unread="true"] .sn-notif-row-head strong{font-weight:700}
        .sn-notif-time{font-size:11.5px;color:var(--muted);white-space:nowrap;flex-shrink:0}
        .sn-body{margin:0;font-size:12.5px;line-height:1.45;color:var(--muted);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}
        .sn-notif-trail{display:flex;align-items:center;gap:4px;flex-shrink:0;margin-top:-2px}
        .sn-unread-dot{width:8px;height:8px;border-radius:999px;background:var(--primary);flex-shrink:0}
        .sn-more-btn{width:28px;height:28px;border-radius:999px;border:0;background:transparent;color:var(--muted);display:grid;place-items:center;cursor:pointer;font-size:1.05rem;line-height:1;padding:0}
        .sn-more-btn:hover{background:var(--soft);color:var(--text)}
        .sn-empty-state{display:grid;justify-items:center;text-align:center;gap:6px;padding:28px 14px;color:var(--muted)}
        .sn-empty-icon{width:46px;height:46px;border-radius:999px;background:var(--soft);color:var(--primary);display:grid;place-items:center;margin-bottom:4px}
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
        @media(max-width:760px){.sn-workspace{gap:10px}.sn-support-head-copy{display:none}.sn-support-create-btn{width:100%;justify-content:center}.sn-ticket-grid{grid-template-columns:minmax(0,1fr)}.sn-panel{padding:14px}.sn-panel-notif{padding:8px 0 !important;border:0 !important;background:transparent !important}.sn-notif-top,.sn-chip-row,.sn-group-title{padding-inline:4px}.sn-group-card{border-radius:12px}.sn-notification{padding:11px 6px 11px 9px;gap:8px}.sn-notif-avatar{width:34px;height:34px}.sn-tabs{width:100%}.sn-tabs>.btn{flex:1}.sn-panel h2{font-size:17px}}
        @media(hover:hover){.sn-ticket-option:hover{border-color:var(--primary)}.sn-open-notification:hover strong{text-decoration:underline}}
      `}</style>

      {tab === "notifications" ? (
        <section className="sn-panel sn-panel-notif" aria-label="Notifications" aria-busy={notificationLoading || notificationBusy}>
          <div className="sn-notif-top">
            <div className="sn-notif-title-wrap">
              <h2>Inbox</h2>
              <span className="sn-unread-pill">{unread > 0 ? `${unread} unread` : "All caught up"}</span>
            </div>
            <div className="sn-top-icons">
              <button
                type="button"
                className="sn-text-action"
                disabled={unread === 0 || notificationBusy || notificationLoading}
                onClick={() =>
                  void notificationAction(() =>
                    Promise.all(
                      (isApprovedSupplier ? (["customer", "supplier"] as const) : ([scope] as const)).map((s) =>
                        markNotificationsRead(s, { all: true }),
                      ),
                    ),
                  )
                }
              >
                Mark all read
              </button>
              <button
                type="button"
                className="sn-icon-btn"
                aria-label="Refresh notifications"
                title="Refresh"
                disabled={notificationLoading || notificationBusy}
                onClick={() => setNotificationAttempt((value) => value + 1)}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 12a9 9 0 1 1-2.64-6.36" />
                  <polyline points="21 3 21 9 15 9" />
                </svg>
              </button>
            </div>
          </div>

          <div className="sn-chip-row">
            <button
              type="button"
              className={`sn-pill${!unreadOnly ? " is-active" : ""}`}
              disabled={notificationBusy}
              aria-pressed={!unreadOnly}
              onClick={() => { setUnreadOnly(false); setNotificationPage(1); }}
            >
              All
            </button>
            <button
              type="button"
              className={`sn-pill${unreadOnly ? " is-active" : ""}`}
              disabled={notificationBusy}
              aria-pressed={unreadOnly}
              onClick={() => { setUnreadOnly(true); setNotificationPage(1); }}
            >
              Unread{unread > 0 ? ` (${unread})` : ""}
            </button>
          </div>

          {notificationError && <div className="sn-error" role="alert">{notificationError}{" "}
            <button type="button" className="btn btn-secondary" disabled={notificationLoading || notificationBusy}
              onClick={() => setNotificationAttempt((value) => value + 1)}>Retry</button>
          </div>}
          {notificationLoading ? <p className="sn-empty" role="status">Loading notifications…</p>
            : notificationError ? null : notifications.length === 0
              ? (
                <div className="sn-empty-state">
                  <span className="sn-empty-icon" aria-hidden="true">
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
                      <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                    </svg>
                  </span>
                  <strong style={{ color: "var(--text)", fontSize: "14px" }}>
                    {unreadOnly ? "You’re all caught up" : "No notifications yet"}
                  </strong>
                  <span style={{ fontSize: "12.5px" }}>
                    {unreadOnly ? "No unread notifications right now." : "Updates about your bookings, leads, and quotes will show here."}
                  </span>
                </div>
              )
              : Object.entries(grouped).map(([label, items]) => items.length > 0 && (
                <div className="sn-group" key={label}>
                  <h3 className="sn-group-title">{label}</h3>
                  <div className="sn-group-card">
                    {items.map((rawItem) => {
                      const item = rawItem as NotificationItem & { _scope: Scope };
                      const meta = getNotifMeta(item.title);
                      return (
                        <article key={`${item._scope}-${item.id}`} className="sn-notification" data-unread={!item.is_read}>
                          <span
                            className="sn-notif-avatar"
                            style={{ background: meta.bg, color: meta.color }}
                            aria-hidden="true"
                          >
                            {meta.icon}
                          </span>
                          <button type="button" className="sn-open-notification" disabled={notificationBusy}
                            onClick={() => void openNotification(item)}>
                            <span className="sn-notif-row-head">
                              <strong>{item.title}</strong>
                              <span className="sn-notif-time" title={dateLabel(item.created_at)}>
                                {formatShortTime(item.created_at)}
                              </span>
                            </span>
                            <span className="sn-body">{item.body}</span>
                          </button>
                          <div className="sn-notif-trail" style={{ position: "relative" }}>
                            {!item.is_read && <span className="sn-unread-dot" aria-label="Unread" />}
                            <button
                              type="button"
                              className="sn-more-btn"
                              aria-label={`Notification options for ${item.title}`}
                              aria-expanded={openNotifMenuId === item.id}
                              disabled={notificationBusy}
                              onClick={(e) => {
                                e.stopPropagation();
                                setOpenNotifMenuId(openNotifMenuId === item.id ? null : item.id);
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
                                  top: "2rem",
                                  right: 0,
                                  minWidth: "8.5rem",
                                  background: "var(--surface)",
                                  border: "1px solid var(--border)",
                                  borderRadius: "10px",
                                  boxShadow: "0 10px 24px rgba(0,0,0,0.14)",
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
                                      void notificationAction(() => markNotificationsRead(item._scope, { ids: [item.id] }));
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
                                    setConfirmState({
                                      title: "Delete notification?",
                                      message: "This notification will be permanently removed.",
                                      confirmLabel: "Delete",
                                      danger: true,
                                      onConfirm: () => {
                                        setConfirmState(null);
                                        void notificationAction(() => deleteNotifications(item._scope, { ids: [item.id] }));
                                      },
                                    });
                                  }}
                                >
                                  Delete
                                </button>
                              </div>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </div>
              ))}
          {!notificationError && <Pagination page={notificationPage} pages={notificationPages}
            disabled={notificationLoading || notificationBusy} onChange={setNotificationPage} />}
        </section>
      ) : (
        <>
          <div className="sn-toolbar">
            <div className="sn-support-head-copy">
              <h2 style={{ margin: 0, fontSize: 18 }}>Help &amp; support</h2>
              <p className="sn-muted" style={{ margin: "5px 0 0" }}>Create a ticket or continue an existing conversation.</p>
            </div>
            <button type="button" className="btn btn-primary sn-support-create-btn" disabled={ticketDisabled}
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
      <ConfirmModal
        open={Boolean(confirmState)}
        title={confirmState?.title ?? ""}
        message={confirmState?.message ?? ""}
        confirmLabel={confirmState?.confirmLabel ?? "Confirm"}
        danger={confirmState?.danger}
        onConfirm={() => confirmState?.onConfirm()}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
}

export default SupportNotificationsPanel;
