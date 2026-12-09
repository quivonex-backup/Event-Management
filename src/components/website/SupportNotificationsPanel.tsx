import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";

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

const TICKET_CATEGORIES: TicketCategory[] = [
  "PAYMENT",
  "REQUEST",
  "DELIVERY",
  "LISTING",
  "ACCOUNT",
  "OTHER",
];

function groupNotificationsByDate(list: NotificationItem[]) {
  const now = new Date();
  const todayStr = now.toDateString();
  const yest = new Date(now);
  yest.setDate(now.getDate() - 1);
  const yestStr = yest.toDateString();

  const groups: Record<"Today" | "Yesterday" | "Earlier", NotificationItem[]> = {
    Today: [],
    Yesterday: [],
    Earlier: [],
  };

  for (const item of list) {
    const dStr = new Date(item.created_at).toDateString();
    if (dStr === todayStr) groups.Today.push(item);
    else if (dStr === yestStr) groups.Yesterday.push(item);
    else groups.Earlier.push(item);
  }
  return groups;
}

export function SupportNotificationsPanel({
  scope,
}: {
  scope: "customer" | "supplier";
}) {
  const navigate = useNavigate();
  const [subTab, setSubTab] = useState<"notifications" | "support">(
    "notifications",
  );

  // Notifications
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [filterUnreadOnly, setFilterUnreadOnly] = useState(false);
  const [loadingNotif, setLoadingNotif] = useState(true);
  const [notifError, setNotifError] = useState("");

  // Support tickets
  const [tickets, setTickets] = useState<SupportTicketSummary[]>([]);
  const [selectedTicket, setSelectedTicket] =
    useState<SupportTicketDetail | null>(null);
  const [loadingTickets, setLoadingTickets] = useState(false);
  const [ticketError, setTicketError] = useState("");
  const [ticketStatusFilter, setTicketStatusFilter] = useState("");

  // New ticket form
  const [subject, setSubject] = useState("");
  const [category, setCategory] = useState<TicketCategory>("OTHER");
  const [message, setMessage] = useState("");
  const [attachment, setAttachment] = useState<File | null>(null);
  const [creatingTicket, setCreatingTicket] = useState(false);

  // Reply form
  const [replyText, setReplyText] = useState("");
  const [replyAttachment, setReplyAttachment] = useState<File | null>(null);
  const [replying, setReplying] = useState(false);

  async function loadNotifications(unreadOnly = filterUnreadOnly) {
    setLoadingNotif(true);
    setNotifError("");
    try {
      const res = await searchNotifications(scope, {
        ...(unreadOnly ? { is_read: false } : {}),
        page: 1,
        page_size: 25,
      });
      setNotifications(res.results ?? []);
      setUnreadCount(res.unread_count ?? 0);
    } catch (err) {
      setNotifications([]);
      setUnreadCount(0);
      setNotifError(
        err instanceof Error ? err.message : "Could not load notifications.",
      );
    } finally {
      setLoadingNotif(false);
    }
  }

  async function loadTickets(status = ticketStatusFilter) {
    setLoadingTickets(true);
    setTicketError("");
    try {
      const res = await searchSupportTickets(scope, {
        ...(status ? { status } : {}),
        page: 1,
        page_size: 25,
      });
      setTickets(res.results ?? []);
    } catch (err) {
      setTicketError(
        err instanceof Error ? err.message : "Could not load support tickets.",
      );
    } finally {
      setLoadingTickets(false);
    }
  }

  useEffect(() => {
    void loadNotifications(filterUnreadOnly);
  }, [scope, filterUnreadOnly]);

  useEffect(() => {
    if (subTab === "support") {
      void loadTickets(ticketStatusFilter);
    }
  }, [subTab, scope, ticketStatusFilter]);

  function openNotificationTarget(item: NotificationItem) {
    const data = item.data ?? {};
    const requestId = data.request_id;
    const leadId = data.lead_id;
    const ticketId = data.ticket_id;

    if (!item.is_read) {
      void markNotificationsRead(scope, { ids: [item.id] }).catch(() => undefined);
      setNotifications((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, is_read: true } : n)),
      );
      setUnreadCount((c) => Math.max(0, c - 1));
    }

    if (item.kind.startsWith("ticket.") && typeof ticketId === "number") {
      setSubTab("support");
      void openTicketChat(ticketId);
      return;
    }

    if (scope === "customer") {
      if (item.kind === "review.request") navigate("/customer/reviews");
      else if (typeof requestId === "number") navigate(`/customer/requests/${requestId}`);
      else navigate("/customer/dashboard");
    } else {
      if (item.kind.startsWith("lead.") || typeof leadId === "number") navigate("/supplier/leads");
      else if (item.kind.startsWith("listing.")) navigate("/supplier/listings");
      else if (item.kind.startsWith("payment.") || item.kind.startsWith("subscription.")) navigate("/supplier/payments");
      else if (item.kind.startsWith("supplier.")) navigate("/supplier/profile");
    }
  }

  async function openTicketChat(id: number) {
    setTicketError("");
    try {
      setSelectedTicket(await getSupportTicketDetail(scope, id));
    } catch (err) {
      setTicketError(
        err instanceof Error ? err.message : "Could not open support ticket.",
      );
    }
  }

  async function handleCreateTicket(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreatingTicket(true);
    setTicketError("");
    try {
      const created = await createSupportTicket(scope, {
        subject: subject.trim(),
        category,
        message: message.trim(),
        attachment,
      });
      setSubject("");
      setMessage("");
      setAttachment(null);
      setSelectedTicket(created);
      await loadTickets(ticketStatusFilter);
    } catch (err) {
      setTicketError(
        err instanceof Error ? err.message : "Could not create support ticket.",
      );
    } finally {
      setCreatingTicket(false);
    }
  }

  async function handleReplyTicket(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedTicket || !replyText.trim()) return;
    setReplying(true);
    setTicketError("");
    try {
      const updated = await replySupportTicket(scope, {
        id: selectedTicket.id,
        message: replyText.trim(),
        attachment: replyAttachment,
      });
      setSelectedTicket(updated);
      setReplyText("");
      setReplyAttachment(null);
      await loadTickets(ticketStatusFilter);
    } catch (err) {
      setTicketError(
        err instanceof Error ? err.message : "Could not send reply.",
      );
    } finally {
      setReplying(false);
    }
  }

  const grouped = groupNotificationsByDate(
    filterUnreadOnly ? notifications.filter((n) => !n.is_read) : notifications,
  );

  return (
    <div style={{ display: "grid", gap: "1rem" }}>
      <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
        <button
          type="button"
          className={`btn btn-sm ${subTab === "notifications" ? "btn-primary" : "btn-secondary"}`}
          onClick={() => setSubTab("notifications")}
        >
          Notifications ({unreadCount} unread)
        </button>
        <button
          type="button"
          className={`btn btn-sm ${subTab === "support" ? "btn-primary" : "btn-secondary"}`}
          onClick={() => setSubTab("support")}
        >
          Help &amp; Support Tickets
        </button>
      </div>

      {subTab === "notifications" && (
        <section className="card" style={{ display: "grid", gap: "1rem" }}>
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: "0.65rem", alignItems: "center" }}>
            <h2 style={{ margin: 0, color: "var(--primary-dark)" }}>Notifications</h2>
            <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setFilterUnreadOnly((prev) => !prev)}
              >
                {filterUnreadOnly ? "Show All" : "Unread Only"}
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={unreadCount === 0}
                onClick={() => {
                  setNotifications((p) => p.map((n) => ({ ...n, is_read: true })));
                  setUnreadCount(0);
                  void markNotificationsRead(scope, { all: true }).catch(() => undefined);
                }}
              >
                Mark All as Read
              </button>
            </div>
          </div>

          {loadingNotif ? (
            <p className="text-muted">Loading notifications…</p>
          ) : notifError ? (
            <div className="alert alert-error" role="alert" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.75rem", flexWrap: "wrap" }}>
              <span>{notifError}</span>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => void loadNotifications(filterUnreadOnly)}>
                Retry
              </button>
            </div>
          ) : notifications.length === 0 ? (
            <p className="text-muted" style={{ margin: 0 }}>
              No notifications yet.
            </p>
          ) : (
            (["Today", "Yesterday", "Earlier"] as const).map((groupLabel) => {
              const items = grouped[groupLabel];
              if (items.length === 0) return null;
              return (
                <div key={groupLabel} style={{ display: "grid", gap: "0.55rem" }}>
                  <strong className="ek-caption text-muted" style={{ textTransform: "uppercase", letterSpacing: "0.08em" }}>
                    {groupLabel}
                  </strong>
                  {items.map((n) => (
                    <article
                      key={n.id}
                      className="card"
                      style={{
                        padding: "0.9rem",
                        background: n.is_read ? "var(--surface)" : "var(--soft)",
                        display: "flex",
                        justifyContent: "space-between",
                        gap: "0.75rem",
                        flexWrap: "wrap",
                        alignItems: "center",
                      }}
                    >
                      <div
                        style={{ display: "grid", gap: "0.25rem", cursor: "pointer", flex: "1 1 18rem" }}
                        onClick={() => openNotificationTarget(n)}
                      >
                        <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
                          <strong>{n.title}</strong>
                          {!n.is_read && <span className="badge">Unread</span>}
                        </div>
                        <p className="text-muted ek-small" style={{ margin: 0 }}>{n.body}</p>
                        <span className="text-muted ek-caption">
                          {new Date(n.created_at).toLocaleString()}
                        </span>
                      </div>

                      <div style={{ display: "flex", gap: "0.4rem" }}>
                        {!n.is_read && (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() =>
                              void markNotificationsRead(scope, { ids: [n.id] }).then(() =>
                                loadNotifications(),
                              )
                            }
                          >
                            Mark read
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() =>
                            void deleteNotifications(scope, { ids: [n.id] }).then(() =>
                              loadNotifications(),
                            )
                          }
                        >
                          Delete
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              );
            })
          )}
        </section>
      )}

      {subTab === "support" && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 20rem), 1fr))", gap: "1rem", alignItems: "start" }}>
          <section className="card" style={{ display: "grid", gap: "0.9rem" }}>
            <h2 style={{ margin: 0, color: "var(--primary-dark)" }}>Open Support Ticket</h2>
            {ticketError && <p className="alert alert-error">{ticketError}</p>}
            <form onSubmit={handleCreateTicket} style={{ display: "grid", gap: "0.8rem" }}>
              <div className="field">
                <label htmlFor="t-subj">Subject</label>
                <input id="t-subj" required maxLength={150} value={subject} onChange={(e) => setSubject(e.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="t-cat">Category</label>
                <select id="t-cat" value={category} onChange={(e) => setCategory(e.target.value as TicketCategory)}>
                  {TICKET_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="t-msg">Message</label>
                <textarea id="t-msg" rows={3} required maxLength={5000} value={message} onChange={(e) => setMessage(e.target.value)} />
              </div>
              <input type="file" accept=".pdf,image/jpeg,image/png,image/webp" onChange={(e) => setAttachment(e.target.files?.[0] ?? null)} />
              <button type="submit" className="btn btn-primary" disabled={creatingTicket}>
                {creatingTicket ? "Submitting…" : "Create Support Ticket"}
              </button>
            </form>

            <div style={{ borderTop: "1px solid var(--border)", paddingTop: "0.9rem", display: "grid", gap: "0.6rem" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <strong>My Tickets</strong>
                <select value={ticketStatusFilter} onChange={(e) => setTicketStatusFilter(e.target.value)} style={{ width: "auto" }}>
                  <option value="">All Statuses</option>
                  <option value="OPEN">OPEN</option>
                  <option value="RESOLVED">RESOLVED</option>
                  <option value="CLOSED">CLOSED</option>
                </select>
              </div>
              {loadingTickets ? (
                <p className="text-muted">Loading tickets…</p>
              ) : tickets.length === 0 ? (
                <p className="text-muted ek-small">No support tickets found.</p>
              ) : (
                tickets.map((t) => (
                  <button key={t.id} type="button" className="card" style={{ padding: "0.75rem", textAlign: "left", cursor: "pointer" }} onClick={() => void openTicketChat(t.id)}>
                    <div style={{ display: "flex", justifyContent: "space-between" }}>
                      <strong>#{t.id} {t.subject}</strong>
                      <span className="badge">{t.status_label || t.status}</span>
                    </div>
                  </button>
                ))
              )}
            </div>
          </section>

          <section className="card" style={{ display: "grid", gap: "0.9rem" }}>
            {!selectedTicket ? (
              <p className="text-muted" style={{ margin: 0 }}>
                Select a ticket to view support messages or open a new ticket on the left.
              </p>
            ) : (
              <>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <strong>#{selectedTicket.id} {selectedTicket.subject}</strong>
                  {selectedTicket.status !== "CLOSED" && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => void closeSupportTicket(scope, selectedTicket.id).then(setSelectedTicket)}
                    >
                      Close Ticket
                    </button>
                  )}
                </div>
                <div style={{ display: "grid", gap: "0.6rem" }}>
                  {selectedTicket.messages.map((m) => (
                    <div key={m.id} style={{ padding: "0.75rem", borderRadius: "10px", background: m.is_staff ? "var(--soft)" : "var(--surface)", border: "1px solid var(--border)" }}>
                      <strong className="ek-small">{m.author_name}</strong>
                      <p style={{ margin: "0.25rem 0 0" }}>{m.text}</p>
                    </div>
                  ))}
                </div>
                {selectedTicket.status !== "CLOSED" && (
                  <form onSubmit={handleReplyTicket} style={{ display: "grid", gap: "0.55rem" }}>
                    <textarea rows={2} required value={replyText} onChange={(e) => setReplyText(e.target.value)} placeholder="Write a reply..." />
                    <button type="submit" className="btn btn-primary btn-sm" disabled={replying}>
                      Send Reply
                    </button>
                  </form>
                )}
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

export default SupportNotificationsPanel;
