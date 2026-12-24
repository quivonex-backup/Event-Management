import { useEffect, useRef, useState, type ClipboardEvent, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";

export function Breadcrumbs({
  items,
}: {
  items: Array<{ label: string; to?: string }>;
}) {
  return (
    <nav className="ek-breadcrumbs" aria-label="Breadcrumb">
      {items.map((item, idx) => (
        <span
          key={`${item.label}-${idx}`}
          style={{ display: "inline-flex", alignItems: "center", gap: "0.45rem" }}
        >
          {idx > 0 && <span aria-hidden="true">/</span>}
          {item.to ? (
            <Link to={item.to}>{item.label}</Link>
          ) : (
            <span style={{ color: "var(--text)", fontWeight: 600 }}>
              {item.label}
            </span>
          )}
        </span>
      ))}
    </nav>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const upper = status.toUpperCase();
  let tone = "badge";
  if (
    ["APPROVED", "CONFIRMED", "COMPLETED", "PAID", "ACCEPTED", "CONNECTED", "WON"].includes(
      upper,
    )
  ) {
    tone = "badge badge-success";
  } else if (
    [
      "PENDING",
      "PENDING_APPROVAL",
      "SUBMITTED",
      "UNDER_REVIEW",
      "MATCHED",
      "SUPPLIERS_CONTACTED",
      "SENT",
      "VIEWED",
      "QUOTED",
      "WAITING_FOR_USER",
    ].includes(upper)
  ) {
    tone = "badge badge-warn";
  } else if (
    ["REJECTED", "BLOCKED", "CANCELLED", "DECLINED", "EXPIRED", "FAILED", "LOST"].includes(
      upper,
    )
  ) {
    tone = "badge badge-error";
  }
  return <span className={tone}>{upper.replace(/_/g, " ")}</span>;
}

export function Stepper({
  steps,
  currentStep,
  onSelectStep,
}: {
  steps: string[];
  currentStep: number;
  onSelectStep?: (idx: number) => void;
}) {
  return (
    <div className="ek-stepper" role="tablist" aria-label="Progress steps">
      {steps.map((label, idx) => {
        const done = idx < currentStep;
        const active = idx === currentStep;
        return (
          <button
            key={label}
            type="button"
            role="tab"
            aria-selected={active}
            className="ek-step-pill"
            data-active={active}
            data-done={done}
            onClick={() => onSelectStep?.(idx)}
            style={{
              cursor: onSelectStep ? "pointer" : "default",
              textAlign: "left",
            }}
          >
            <span className="ek-step-num">{done ? "✓" : idx + 1}</span>
            <span>{label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function OtpInputBoxes({
  value,
  onChange,
  length = 6,
  disabled = false,
  shake = false,
  autoFocus = false,
}: {
  value: string;
  onChange: (next: string) => void;
  length?: number;
  disabled?: boolean;
  shake?: boolean;
  autoFocus?: boolean;
}) {
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length }, (_, idx) => {
    const ch = value[idx];
    return ch && ch !== " " ? ch : "";
  });

  function emit(updated: string[]) {
    const raw = updated.map((d) => (d ? d : " ")).join("").replace(/\s+$/, "");
    onChange(raw.includes(" ") ? raw : raw.trim());
  }

  function handleChange(index: number, raw: string) {
    const clean = raw.replace(/\D/g, "");
    if (!clean) {
      const updated = [...digits];
      updated[index] = "";
      emit(updated);
      return;
    }

    const chars = clean.split("");
    const updated = [...digits];
    for (let offset = 0; offset < chars.length && index + offset < length; offset++) {
      updated[index + offset] = chars[offset];
    }
    emit(updated);

    const nextIdx = Math.min(length - 1, index + chars.length);
    inputRefs.current[nextIdx]?.focus();
  }

  function handleKeyDown(index: number, event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Backspace") {
      if (digits[index]) {
        event.preventDefault();
        const updated = [...digits];
        updated[index] = "";
        emit(updated);
      } else if (index > 0) {
        event.preventDefault();
        const updated = [...digits];
        updated[index - 1] = "";
        emit(updated);
        inputRefs.current[index - 1]?.focus();
      }
    } else if (event.key === "ArrowLeft" && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (event.key === "ArrowRight" && index < length - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  }

  function handlePaste(event: ClipboardEvent<HTMLInputElement>) {
    const pasted = event.clipboardData.getData("text").replace(/\D/g, "");
    if (!pasted) return;
    event.preventDefault();
    onChange(pasted.slice(0, length));
    const focusIdx = Math.min(length - 1, pasted.length - 1);
    inputRefs.current[focusIdx]?.focus();
  }

  return (
    <div
      className={shake ? "ek-shake" : undefined}
      style={{
        display: "grid",
        gridTemplateColumns: `repeat(${length}, minmax(0, 1fr))`,
        gap: "clamp(0.25rem, 1.5vw, 0.5rem)",
      }}
      role="group"
      aria-label={`${length}-digit verification code`}
    >
      {digits.map((digit, idx) => (
        <input
          key={idx}
          ref={(el) => {
            inputRefs.current[idx] = el;
          }}
          type="text"
          inputMode="numeric"
          maxLength={1}
          disabled={disabled}
          value={digit}
          autoFocus={autoFocus && idx === 0}
          aria-label={`Digit ${idx + 1}`}
          onChange={(e) => handleChange(idx, e.target.value)}
          onKeyDown={(e) => handleKeyDown(idx, e)}
          onPaste={handlePaste}
          style={{
            textAlign: "center",
            fontSize: "1.25rem",
            fontWeight: 700,
            padding: "0.5rem 0",
            borderColor: shake
              ? "var(--error)"
              : digit
                ? "var(--primary)"
                : undefined,
            background: digit ? "var(--soft)" : undefined,
          }}
        />
      ))}
    </div>
  );
}

export function MediaLightbox({
  items,
  initialIndex,
  onClose,
}: {
  items: Array<{ url: string; type?: "IMAGE" | "VIDEO"; caption?: string }>;
  initialIndex: number;
  onClose: () => void;
}) {
  const [index, setIndex] = useState(initialIndex);
  const touchStartX = useRef<number | null>(null);
  const current = items[index];

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKey(e: globalThis.KeyboardEvent) {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") setIndex(i => (i + 1) % items.length);
      if (e.key === "ArrowLeft") setIndex(i => (i - 1 + items.length) % items.length);
    }
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [items.length, onClose]);

  if (!current) return null;
  return (
    <div className="ek-modal-backdrop ek-media-lightbox" role="dialog" aria-modal="true"
      aria-label="Media preview lightbox" onClick={onClose}>
      <div className="ek-media-lightbox-dialog" onClick={e => e.stopPropagation()}
        onTouchStart={event => { touchStartX.current = event.touches[0]?.clientX ?? null; }}
        onTouchEnd={event => {
          if (touchStartX.current === null || items.length < 2) return;
          const delta = event.changedTouches[0].clientX - touchStartX.current;
          if (Math.abs(delta) > 45) setIndex(i => (i + (delta < 0 ? 1 : -1) + items.length) % items.length);
          touchStartX.current = null;
        }}>
        <button type="button" className="ek-media-close" onClick={onClose} aria-label="Close photo viewer">&times;</button>
        {items.length > 1 && <button type="button" className="ek-media-arrow ek-media-prev" aria-label="Previous photo"
          onClick={() => setIndex(i => (i - 1 + items.length) % items.length)}>&lsaquo;</button>}
        <div className="ek-media-stage">
          {current.type === "VIDEO"
            ? <video src={current.url} controls autoPlay />
            : <img src={current.url} alt={current.caption || "Gallery preview"} />}
        </div>
        {items.length > 1 && <button type="button" className="ek-media-arrow ek-media-next" aria-label="Next photo"
          onClick={() => setIndex(i => (i + 1) % items.length)}>&rsaquo;</button>}
        <div className="ek-media-caption">
          <span>{current.caption}</span>
          {items.length > 1 && <strong>{index + 1} / {items.length}</strong>}
        </div>

      </div>
    </div>
  );
}

export function SkeletonCardGrid({ count = 6 }: { count?: number }) {
  return (
    <div className="ek-grid">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="card" style={{ display: "grid", gap: "0.75rem" }}>
          <div className="ek-skeleton" style={{ height: "11rem" }} />
          <div className="ek-skeleton" style={{ height: "1.1rem", width: "45%" }} />
          <div className="ek-skeleton" style={{ height: "1.4rem", width: "85%" }} />
          <div className="ek-skeleton" style={{ height: "1rem", width: "60%" }} />
        </div>
      ))}
    </div>
  );
}

export function MiniTrendChart({
  data,
}: {
  data: Array<{ label: string; value: number; secondary?: number }>;
}) {
  const maxVal = Math.max(
    1,
    ...data.map((d) => Math.max(d.value, d.secondary ?? 0)),
  );

  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: `repeat(${Math.max(1, data.length)}, minmax(0, 1fr))`,
        gap: "0.6rem",
        alignItems: "end",
        height: "10.5rem",
        paddingTop: "1rem",
      }}
    >
      {data.map((row) => {
        const primaryH = Math.max(8, Math.round((row.value / maxVal) * 100));
        const secH =
          row.secondary !== undefined
            ? Math.max(8, Math.round((row.secondary / maxVal) * 100))
            : 0;
        return (
          <div
            key={row.label}
            style={{
              display: "grid",
              justifyItems: "center",
              gap: "0.35rem",
              height: "100%",
              alignContent: "end",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "flex-end",
                gap: "4px",
                height: "7.5rem",
              }}
              title={`${row.label}: ${row.value}${
                row.secondary !== undefined ? ` / ${row.secondary}` : ""
              }`}
            >
              <div
                style={{
                  width: row.secondary !== undefined ? "12px" : "18px",
                  height: `${primaryH}%`,
                  borderRadius: "6px 6px 2px 2px",
                  background: "var(--primary)",
                  transition: "height 240ms ease",
                }}
              />
              {row.secondary !== undefined && (
                <div
                  style={{
                    width: "12px",
                    height: `${secH}%`,
                    borderRadius: "6px 6px 2px 2px",
                    background: "var(--accent)",
                    transition: "height 240ms ease",
                  }}
                />
              )}
            </div>
            <span className="text-muted" style={{ fontSize: "0.72rem", fontWeight: 600 }}>
              {row.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export function LineTrendSvg({
  points,
  color = "var(--primary)",
}: {
  points: Array<{ label: string; value: number }>;
  color?: string;
}) {
  const max = Math.max(1, ...points.map((p) => p.value));
  const width = 320;
  const height = 110;
  const stepX = points.length > 1 ? width / (points.length - 1) : width;

  const coords = points.map((p, i) => ({
    x: Math.round(i * stepX),
    y: Math.round(height - 14 - (p.value / max) * (height - 28)),
    ...p,
  }));

  const pathD = coords
    .map((c, idx) => `${idx === 0 ? "M" : "L"}${c.x},${c.y}`)
    .join(" ");

  return (
    <div style={{ display: "grid", gap: "0.35rem" }}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: "100%", height: "7.5rem", overflow: "visible" }}
        aria-label="Trend line chart"
      >
        <path
          d={pathD}
          fill="none"
          stroke={color}
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {coords.map((c) => (
          <g key={c.label}>
            <circle cx={c.x} cy={c.y} r="4.5" fill="#fff" stroke={color} strokeWidth="2.5" />
          </g>
        ))}
      </svg>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.72rem" }} className="text-muted">
        {points.map((p) => (
          <span key={p.label}>{p.label}</span>
        ))}
      </div>
    </div>
  );
}

export function DonutBreakdownChart({
  slices,
  centerLabel,
  centerValue,
}: {
  slices: Array<{ label: string; value: number; color: string }>;
  centerLabel?: string;
  centerValue?: string;
}) {
  const total = Math.max(
    1,
    slices.reduce((sum, s) => sum + Math.max(0, s.value), 0),
  );
  const gradientStops = slices.reduce<{ stops: string[]; pct: number }>(
    (acc, slice) => {
      const span = (Math.max(0, slice.value) / total) * 100;
      const start = acc.pct;
      const end = start + span;
      return {
        stops: [...acc.stops, `${slice.color} ${start.toFixed(1)}% ${end.toFixed(1)}%`],
        pct: end,
      };
    },
    { stops: [], pct: 0 },
  ).stops;

  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: "1rem", alignItems: "center" }}>
      <div
        style={{
          width: "8.5rem",
          height: "8.5rem",
          borderRadius: "999px",
          background: `conic-gradient(${gradientStops.join(", ")})`,
          display: "grid",
          placeItems: "center",
          flexShrink: 0,
        }}
      >
        <div
          style={{
            width: "5.5rem",
            height: "5.5rem",
            borderRadius: "999px",
            background: "var(--surface)",
            display: "grid",
            placeItems: "center",
            textAlign: "center",
            padding: "0.25rem",
          }}
        >
          <div>
            {centerValue && (
              <div style={{ fontWeight: 800, fontSize: "0.92rem", color: "var(--primary)" }}>
                {centerValue}
              </div>
            )}
            {centerLabel && (
              <div className="text-muted" style={{ fontSize: "0.68rem" }}>
                {centerLabel}
              </div>
            )}
          </div>
        </div>
      </div>

      <div style={{ display: "grid", gap: "0.35rem", flex: "1 1 9rem" }}>
        {slices.map((s) => (
          <div
            key={s.label}
            style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "0.82rem", gap: "0.5rem" }}
          >
            <span style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem" }}>
              <span
                style={{
                  width: "10px",
                  height: "10px",
                  borderRadius: "999px",
                  background: s.color,
                  display: "inline-block",
                }}
              />
              <span>{s.label}</span>
            </span>
            <strong>{Math.round((s.value / total) * 100)}%</strong>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ConfirmModal({
  open,
  title,
  message,
  confirmLabel = "Confirm",
  danger = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!open) return null;
  return createPortal(
    <div className="ek-modal-backdrop" role="dialog" aria-modal="true" onClick={onCancel}>
      <div className="ek-modal-dialog" style={{ maxWidth: "28rem" }} onClick={(e) => e.stopPropagation()}>
        <h3 style={{ margin: "0 0 0.5rem" }}>{title}</h3>
        <p className="text-muted" style={{ margin: "0 0 1.25rem" }}>
          {message}
        </p>
        <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.6rem" }}>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onCancel}>
            Cancel
          </button>
          <button
            type="button"
            className={`btn btn-sm ${danger ? "btn-danger" : "btn-primary"}`}
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  , document.body);
}

export function BackToTopButton() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    function onScroll() {
      setVisible(window.scrollY > 360);
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  if (!visible) return null;

  return (
    <button
      type="button"
      className="btn btn-primary btn-sm ek-back-top"
      aria-label="Back to top"
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
    >
      ↑ Top
    </button>
  );
}
