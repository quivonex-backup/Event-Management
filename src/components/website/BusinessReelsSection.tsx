import { useEffect, useMemo, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { apiRequest } from "../../api/client";
import { searchBrowseListings, fetchBrowseListingDetail } from "../../api/platform";

export type BusinessReelItem = {
  id: string;
  mediaId: number;
  listingId: number;
  businessName: string;
  categoryName: string;
  title: string;
  caption: string;
  videoUrl: string;
  likesCount: number;
  commentsCount: number;
  sharesCount: number;
  isLiked: boolean;
};

type ReelComment = {
  id: number;
  user_name?: string;
  text: string;
  created_at?: string;
};

export function BusinessReelsSection() {
  const [reels, setReels] = useState<BusinessReelItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [viewerOpen, setViewerOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  // Comments drawer state
  const [commentsReelId, setCommentsReelId] = useState<number | null>(null);
  const [comments, setComments] = useState<ReelComment[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentText, setCommentText] = useState("");

  useEffect(() => {
    let active = true;
    async function loadReels() {
      try {
        const res = await searchBrowseListings({ page: 1, page_size: 20 });
        const listings = res.results ?? [];
        const details = await Promise.allSettled(
          listings.slice(0, 12).map((l) => fetchBrowseListingDetail({ id: l.id })),
        );
        if (!active) return;
        const collected: BusinessReelItem[] = [];
        details.forEach((d) => {
          if (d.status !== "fulfilled") return;
          const listing = d.value;
          const videos = (listing.media ?? []).filter(
            (m) => m.media_type === "VIDEO" && m.file_url,
          );
          videos.forEach((v) => {
            const vAny = v as unknown as Record<string, unknown>;
            collected.push({
              id: `${listing.id}-${v.id}`,
              mediaId: v.id,
              listingId: listing.id,
              businessName: listing.business_name,
              categoryName: listing.category?.name ?? "Service",
              title: listing.title,
              caption: v.caption || listing.title,
              videoUrl: v.file_url!,
              likesCount: Number(vAny.likes_count ?? 0),
              commentsCount: Number(vAny.comments_count ?? 0),
              sharesCount: Number(vAny.shares_count ?? 0),
              isLiked: Boolean(vAny.is_liked),
            });
          });
        });
        setReels(collected);
      } catch {
        // Leave empty state visible
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadReels();
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return reels;
    return reels.filter(
      (r) =>
        r.businessName.toLowerCase().includes(q) ||
        r.categoryName.toLowerCase().includes(q) ||
        r.title.toLowerCase().includes(q) ||
        r.caption.toLowerCase().includes(q),
    );
  }, [reels, query]);

  async function handleLike(reel: BusinessReelItem) {
    try {
      const res = await apiRequest<{ is_liked: boolean; likes_count: number }>(
        "browse/reels/like/",
        { method: "POST", body: { media_id: reel.mediaId } },
      );
      setReels((prev) =>
        prev.map((r) =>
          r.mediaId === reel.mediaId
            ? { ...r, isLiked: Boolean(res.is_liked), likesCount: Number(res.likes_count ?? r.likesCount) }
            : r,
        ),
      );
    } catch {
      // Ignore if unauthenticated or failed
    }
  }

  async function openComments(reel: BusinessReelItem) {
    setCommentsReelId(reel.mediaId);
    setComments([]);
    setCommentsLoading(true);
    try {
      const res = await apiRequest<{ results?: ReelComment[] } | ReelComment[]>(
        "browse/reels/comments/",
        { method: "POST", body: { media_id: reel.mediaId } },
      );
      setComments(Array.isArray(res) ? res : res.results ?? []);
    } catch {
      setComments([]);
    } finally {
      setCommentsLoading(false);
    }
  }

  async function submitComment(e: FormEvent) {
    e.preventDefault();
    if (!commentsReelId || !commentText.trim()) return;
    const text = commentText.trim();
    try {
      const created = await apiRequest<ReelComment>("browse/reels/comment/", {
        method: "POST",
        body: { media_id: commentsReelId, text },
      });
      setComments((prev) => [...prev, created]);
      setCommentText("");
      setReels((prev) =>
        prev.map((r) =>
          r.mediaId === commentsReelId ? { ...r, commentsCount: r.commentsCount + 1 } : r,
        ),
      );
    } catch {
      // Keep draft in input
    }
  }

  async function handleShare(reel: BusinessReelItem) {
    const shareUrl = `${window.location.origin}/services/${reel.listingId}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: reel.businessName, text: reel.caption, url: shareUrl });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl);
      }
    } catch {
      // User dismissed share sheet
    }
    try {
      const res = await apiRequest<{ shares_count?: number }>("browse/reels/share/", {
        method: "POST",
        body: { media_id: reel.mediaId },
      });
      setReels((prev) =>
        prev.map((r) =>
          r.mediaId === reel.mediaId
            ? { ...r, sharesCount: Number(res.shares_count ?? r.sharesCount + 1) }
            : r,
        ),
      );
    } catch {
      // Ignore counter error
    }
  }

  return (
    <section
      className="container"
      aria-labelledby="business-reels-heading"
      style={{ paddingBlock: "2rem" }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "0.75rem",
          marginBottom: "1rem",
        }}
      >
        <div>
          <h2 id="business-reels-heading" style={{ margin: 0, color: "var(--primary-dark)" }}>
            Business Reels
          </h2>
          <p className="ek-small text-muted" style={{ margin: "0.2rem 0 0" }}>
            Watch short videos from verified suppliers across India.
          </p>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search reels..."
            aria-label="Search business reels"
            style={{
              minWidth: "180px",
              padding: "0.45rem 0.75rem",
              borderRadius: "999px",
              border: "1px solid var(--border)",
              fontSize: "0.86rem",
            }}
          />
          {filtered.length > 0 && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                setActiveIndex(0);
                setViewerOpen(true);
              }}
            >
              Show all ({filtered.length}) →
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <p className="text-muted" role="status" style={{ margin: 0 }}>
          Loading business reels...
        </p>
      ) : reels.length === 0 ? (
        <p className="text-muted" style={{ margin: 0 }}>
          No business reels uploaded yet. Suppliers can upload `.mp4` reels from their listings.
        </p>
      ) : filtered.length === 0 ? (
        <p className="text-muted" style={{ margin: 0 }}>
          No reels match &ldquo;{query.trim()}&rdquo;.
        </p>
      ) : (
        <div
          style={{
            display: "flex",
            gap: "0.85rem",
            overflowX: "auto",
            scrollSnapType: "x proximity",
            paddingBottom: "0.35rem",
            scrollbarWidth: "none",
          }}
        >
          {filtered.slice(0, 10).map((reel, idx) => (
            <button
              key={reel.id}
              type="button"
              onClick={() => {
                setActiveIndex(idx);
                setViewerOpen(true);
              }}
              style={{
                flex: "0 0 min(210px, 60vw)",
                scrollSnapAlign: "start",
                padding: 0,
                border: "1px solid var(--border)",
                borderRadius: "16px",
                overflow: "hidden",
                background: "#0f172a",
                color: "#fff",
                position: "relative",
                aspectRatio: "9 / 16",
                cursor: "pointer",
                textAlign: "left",
              }}
            >
              <video
                src={reel.videoUrl}
                muted
                playsInline
                preload="metadata"
                style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
              />
              <div
                style={{
                  position: "absolute",
                  inset: "auto 0 0 0",
                  padding: "0.75rem",
                  background: "linear-gradient(transparent, rgba(0,0,0,0.82))",
                  display: "grid",
                  gap: "0.15rem",
                }}
              >
                <span style={{ fontSize: "0.7rem", opacity: 0.85 }}>{reel.categoryName}</span>
                <strong style={{ fontSize: "0.86rem", lineHeight: 1.25 }}>{reel.businessName}</strong>
                <span style={{ fontSize: "0.72rem", opacity: 0.9, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  {reel.caption}
                </span>
              </div>
              <span
                aria-hidden="true"
                style={{
                  position: "absolute",
                  top: "0.6rem",
                  right: "0.6rem",
                  width: "30px",
                  height: "30px",
                  borderRadius: "999px",
                  background: "rgba(0,0,0,0.5)",
                  display: "grid",
                  placeItems: "center",
                  fontSize: "0.85rem",
                }}
              >
                ▶
              </span>
            </button>
          ))}
        </div>
      )}

      {viewerOpen &&
        filtered.length > 0 &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Business Reels viewer"
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 10080,
              background: "#090b10",
              display: "flex",
              flexDirection: "column",
            }}
          >
            <div
              style={{
                position: "fixed",
                top: "0.75rem",
                left: "0.75rem",
                right: "0.75rem",
                zIndex: 15,
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "0.5rem",
              }}
            >
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search reels..."
                aria-label="Search reels in viewer"
                style={{
                  flex: "1 1 auto",
                  maxWidth: "300px",
                  padding: "0.45rem 0.9rem",
                  borderRadius: "999px",
                  border: "1px solid rgba(255,255,255,0.28)",
                  background: "rgba(15,23,42,0.72)",
                  backdropFilter: "blur(8px)",
                  color: "#fff",
                  fontSize: "0.86rem",
                }}
              />
              <button
                type="button"
                aria-label="Close reels viewer"
                onClick={() => {
                  setCommentsReelId(null);
                  setViewerOpen(false);
                }}
                style={{
                  width: "40px",
                  height: "40px",
                  borderRadius: "999px",
                  border: "1px solid rgba(255,255,255,0.32)",
                  background: "rgba(15,23,42,0.8)",
                  color: "#fff",
                  fontSize: "1.4rem",
                  cursor: "pointer",
                  display: "grid",
                  placeItems: "center",
                }}
              >
                ×
              </button>
            </div>

            <div
              style={{
                flex: 1,
                overflowY: "scroll",
                scrollSnapType: "y mandatory",
                WebkitOverflowScrolling: "touch",
              }}
            >
              {filtered.map((reel, idx) => (
                <div
                  key={reel.id}
                  style={{
                    height: "100dvh",
                    width: "100%",
                    scrollSnapAlign: "start",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    position: "relative",
                    background: "#090b10",
                  }}
                >
                  <div
                    style={{
                      position: "relative",
                      width: "min(430px, 100vw)",
                      height: "min(100dvh, 860px)",
                      borderRadius: "min(18px, 0px)",
                      overflow: "hidden",
                      background: "#000",
                      boxShadow: "0 20px 60px rgba(0,0,0,0.65)",
                    }}
                  >
                    <video
                      src={reel.videoUrl}
                      controls
                      playsInline
                      autoPlay={idx === activeIndex}
                      loop
                      style={{
                        width: "100%",
                        height: "100%",
                        objectFit: "cover",
                        display: "block",
                      }}
                    />

                    {/* Right-side Instagram-style action rail */}
                    <div
                      style={{
                        position: "absolute",
                        right: "0.75rem",
                        bottom: "6rem",
                        zIndex: 5,
                        display: "grid",
                        gap: "0.9rem",
                        justifyItems: "center",
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => void handleLike(reel)}
                        aria-label={`Like reel (${reel.likesCount})`}
                        style={{
                          display: "grid",
                          justifyItems: "center",
                          gap: "0.15rem",
                          background: "rgba(0,0,0,0.42)",
                          border: "1px solid rgba(255,255,255,0.22)",
                          borderRadius: "999px",
                          color: reel.isLiked ? "#ff3b6b" : "#fff",
                          width: "48px",
                          padding: "0.45rem 0",
                          cursor: "pointer",
                        }}
                      >
                        <span style={{ fontSize: "1.25rem", lineHeight: 1 }}>
                          {reel.isLiked ? "❤️" : "🤍"}
                        </span>
                        <small style={{ fontSize: "0.7rem", fontWeight: 700, color: "#fff" }}>
                          {reel.likesCount}
                        </small>
                      </button>

                      <button
                        type="button"
                        onClick={() => void openComments(reel)}
                        aria-label={`Comments (${reel.commentsCount})`}
                        style={{
                          display: "grid",
                          justifyItems: "center",
                          gap: "0.15rem",
                          background: "rgba(0,0,0,0.42)",
                          border: "1px solid rgba(255,255,255,0.22)",
                          borderRadius: "999px",
                          color: "#fff",
                          width: "48px",
                          padding: "0.45rem 0",
                          cursor: "pointer",
                        }}
                      >
                        <span style={{ fontSize: "1.2rem", lineHeight: 1 }}>💬</span>
                        <small style={{ fontSize: "0.7rem", fontWeight: 700 }}>
                          {reel.commentsCount}
                        </small>
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleShare(reel)}
                        aria-label={`Share reel (${reel.sharesCount})`}
                        style={{
                          display: "grid",
                          justifyItems: "center",
                          gap: "0.15rem",
                          background: "rgba(0,0,0,0.42)",
                          border: "1px solid rgba(255,255,255,0.22)",
                          borderRadius: "999px",
                          color: "#fff",
                          width: "48px",
                          padding: "0.45rem 0",
                          cursor: "pointer",
                        }}
                      >
                        <span style={{ fontSize: "1.15rem", lineHeight: 1 }}>↗</span>
                        <small style={{ fontSize: "0.7rem", fontWeight: 700 }}>
                          {reel.sharesCount}
                        </small>
                      </button>
                    </div>

                    {/* Bottom supplier info overlay */}
                    <div
                      style={{
                        position: "absolute",
                        left: "0.85rem",
                        right: "4.5rem",
                        bottom: "3.75rem",
                        color: "#fff",
                        textShadow: "0 2px 10px rgba(0,0,0,0.9)",
                        display: "grid",
                        gap: "0.25rem",
                        pointerEvents: "none",
                      }}
                    >
                      <span style={{ fontSize: "0.74rem", opacity: 0.9 }}>{reel.categoryName}</span>
                      <strong style={{ fontSize: "1rem" }}>{reel.businessName}</strong>
                      <span style={{ fontSize: "0.82rem", opacity: 0.95 }}>{reel.caption}</span>
                      <Link
                        to={`/services/${reel.listingId}`}
                        onClick={() => setViewerOpen(false)}
                        style={{
                          pointerEvents: "auto",
                          width: "fit-content",
                          marginTop: "0.25rem",
                          padding: "0.3rem 0.75rem",
                          borderRadius: "999px",
                          background: "var(--primary)",
                          color: "#fff",
                          fontSize: "0.76rem",
                          fontWeight: 600,
                          textDecoration: "none",
                        }}
                      >
                        View Supplier →
                      </Link>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Slide-up comments drawer */}
            {commentsReelId !== null && (
              <div
                role="dialog"
                aria-label="Reel comments"
                style={{
                  position: "fixed",
                  left: "50%",
                  bottom: 0,
                  transform: "translateX(-50%)",
                  width: "min(440px, 100vw)",
                  maxHeight: "62dvh",
                  background: "var(--surface, #fff)",
                  color: "var(--text, #111827)",
                  borderRadius: "18px 18px 0 0",
                  boxShadow: "0 -12px 40px rgba(0,0,0,0.45)",
                  zIndex: 20,
                  display: "flex",
                  flexDirection: "column",
                }}
              >
                <div
                  style={{
                    padding: "0.85rem 1rem",
                    borderBottom: "1px solid var(--border, #e5e7eb)",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <strong>Comments</strong>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setCommentsReelId(null)}
                  >
                    Close
                  </button>
                </div>
                <div style={{ flex: 1, overflowY: "auto", padding: "0.85rem 1rem", display: "grid", gap: "0.65rem" }}>
                  {commentsLoading ? (
                    <p className="text-muted" style={{ margin: 0 }}>Loading comments...</p>
                  ) : comments.length === 0 ? (
                    <p className="text-muted" style={{ margin: 0 }}>No comments yet. Be the first to comment!</p>
                  ) : (
                    comments.map((c) => (
                      <div key={c.id} style={{ fontSize: "0.86rem", borderBottom: "1px solid var(--border, #f1f5f9)", paddingBottom: "0.5rem" }}>
                        <strong>{c.user_name || "User"}</strong>
                        <p style={{ margin: "0.15rem 0 0", color: "var(--text)" }}>{c.text}</p>
                      </div>
                    ))
                  )}
                </div>
                <form
                  onSubmit={submitComment}
                  style={{
                    padding: "0.75rem 1rem",
                    borderTop: "1px solid var(--border, #e5e7eb)",
                    display: "flex",
                    gap: "0.5rem",
                  }}
                >
                  <input
                    type="text"
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    placeholder="Add a comment..."
                    style={{ flex: 1, borderRadius: "999px", padding: "0.45rem 0.85rem" }}
                  />
                  <button type="submit" className="btn btn-primary btn-sm">
                    Post
                  </button>
                </form>
              </div>
            )}
          </div>,
          document.body,
        )}
    </section>
  );
}
