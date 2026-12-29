import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import {
  fetchSubscriptionPlans,
  formatINR,
  getSupplierSubscription,
  type SubscriptionPlan,
  type SupplierSubscriptionStatus,
} from "../../api/platform";
import { Breadcrumbs, SkeletonCardGrid } from "../../components/ui/PlatformUI";
import { MotionSection, TiltCard } from "../../components/ui/MotionPrimitives";
import { useAuth } from "../../context/AuthContext";

export function SubscriptionPlansPage() {
  const { user, isApprovedSupplier } = useAuth();
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [subStatus, setSubStatus] = useState<SupplierSubscriptionStatus | null>(null);

  useEffect(() => {
    if (!isApprovedSupplier) {
      setSubStatus(null);
      return;
    }
    getSupplierSubscription()
      .then(setSubStatus)
      .catch(() => setSubStatus(null));
  }, [isApprovedSupplier]);

  async function loadPlans() {
    setLoading(true);
    setError("");
    try {
      const res = await fetchSubscriptionPlans();
      const list = Array.isArray(res)
        ? res
        : ((res as { results?: SubscriptionPlan[] })?.results ?? []);
      setPlans(list);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not load supplier subscription plans.",
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadPlans();
  }, []);

  return (
    <div className="container ek-page">
      <Breadcrumbs items={[{ label: "Home", to: "/" }, { label: "Supplier Plans" }]} />

      <header className="ek-page-header" style={{ marginBottom: "1.25rem" }}>
        <div>
          <span className="badge badge-gold" style={{ marginBottom: "0.35rem" }}>
            Live Supplier Plans
          </span>
          <h1>Choose Your Growth Plan</h1>
          <p className="text-muted" style={{ margin: "0.3rem 0 0" }}>
            Server-verified subscription pricing powered by Razorpay with automatic GST invoicing.
          </p>
        </div>
      </header>

      {error && (
        <div className="alert alert-error" role="alert" style={{ marginBottom: "1.5rem", display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.75rem", flexWrap: "wrap" }}>
          <span>{error}</span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => void loadPlans()}>
            Retry
          </button>
        </div>
      )}

      {subStatus?.has_active_plan && subStatus.current && !plans.some((plan) => plan.id === subStatus.current?.plan_id) && (
        <section
          className="card"
          role="status"
          style={{
            marginBottom: "1.25rem",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "1rem",
            flexWrap: "wrap",
            padding: "1.25rem 1.4rem",
            border: "1px solid color-mix(in srgb, var(--success) 32%, var(--border))",
            borderLeft: "5px solid var(--success)",
            borderRadius: "16px",
            background: "linear-gradient(110deg, color-mix(in srgb, var(--success) 8%, var(--surface)), var(--surface) 68%)",
          }}
        >
          <div style={{ display: "grid", gap: "0.4rem", minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: "0.65rem" }}>
              <span className="badge" style={{ background: "var(--success)", color: "#fff", fontWeight: 700 }}>Active</span>
              <h2 style={{ margin: 0, color: "var(--text)", fontSize: "1.12rem" }}>{subStatus.current.plan_name}</h2>
            </div>
            <p className="text-muted ek-small" style={{ margin: 0, lineHeight: 1.6 }}>
              Your current plan is active until <strong>{new Date(subStatus.current.expires_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</strong>. You can apply for a different plan while this one is active.
            </p>
          </div>
          <Link className="btn btn-primary btn-sm" to="/supplier/subscription">
            Manage Subscription &rarr;
          </Link>
        </section>
      )}

      {loading ? (
        <SkeletonCardGrid count={3} />
      ) : plans.length === 0 ? (
        <div className="card" style={{ textAlign: "center", padding: "3rem 1.5rem", marginBottom: "2rem" }}>
          <h3 style={{ marginTop: 0 }}>No subscription plans configured yet</h3>
          <p className="text-muted" style={{ marginBottom: 0 }}>
            Plans created in the Event Karya Admin Panel will appear here automatically.
          </p>
        </div>
      ) : (
        <>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 18rem), 1fr))", gap: "1.35rem", marginBottom: "2.5rem", alignItems: "stretch" }}>
            {[...plans].sort((a, b) => {
              const aActive = subStatus?.has_active_plan && subStatus.current?.plan_id === a.id ? 1 : 0;
              const bActive = subStatus?.has_active_plan && subStatus.current?.plan_id === b.id ? 1 : 0;
              return bActive - aActive;
            }).map((plan) => {
              const hasActivePlan = Boolean(subStatus?.has_active_plan);
              const isRecommended = Boolean(plan.is_featured);
              const isActivePlan = Boolean(
                hasActivePlan && subStatus?.current?.plan_id === plan.id,
              );
              const ctaPath = !user
                ? `/login?redirect=${encodeURIComponent("/supplier/subscription?plan_id=" + plan.id)}`
                : isApprovedSupplier
                  ? `/supplier/subscription?plan_id=${plan.id}`
                  : "/account/profile?apply=1";

              return (
                <TiltCard key={plan.id} maxTilt={3} style={{ height: "100%" }}>
                <article
                  className="card subscription-card"
                  style={{
                    height: "100%",
                    display: "grid",
                    gap: "0.9rem",
                    alignContent: "space-between",
                    border: isActivePlan
                      ? "2px solid var(--success)"
                      : isRecommended
                        ? "2px solid var(--accent)"
                        : undefined,
                    background: isActivePlan
                      ? "linear-gradient(180deg, color-mix(in srgb, var(--success) 9%, var(--surface)) 0%, var(--surface) 36%)"
                      : isRecommended
                      ? "linear-gradient(180deg, var(--soft-gold) 0%, var(--surface) 32%)"
                      : "var(--surface)",
                  }}
                >
                  <div style={{ display: "grid", gap: "0.6rem" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <h2 style={{ margin: 0, color: "var(--primary-dark)" }}>{plan.name}</h2>
                      {isActivePlan ? (
                        <span className="badge" style={{ background: "var(--success)", color: "#fff", fontWeight: 700 }}>Active</span>
                      ) : isRecommended ? <span className="badge badge-gold">Featured</span> : null}
                    </div>
                    {plan.description && (
                      <p className="text-muted ek-small" style={{ margin: 0 }}>{plan.description}</p>
                    )}
                    <div>
                      <strong style={{ fontSize: "2rem", color: "var(--primary)" }}>
                        {formatINR(plan.price)}
                      </strong>{" "}
                      <span className="text-muted ek-small">
                        / {plan.duration_months} {plan.duration_months === 1 ? "month" : "months"}
                      </span>
                    </div>
                    {isActivePlan && subStatus?.current && (
                      <p className="text-muted ek-small" style={{ margin: 0 }}>
                        Active until <strong>{new Date(subStatus.current.expires_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</strong>
                      </p>
                    )}
                    <ul style={{ margin: 0, paddingLeft: "1.1rem", display: "grid", gap: "0.4rem", color: "var(--muted)", fontSize: "0.88rem" }}>
                      <li>✓ Up to {plan.max_active_listings} active listings</li>
                      <li>✓ Photo &amp; video portfolio gallery</li>
                      <li>✓ Instant Razorpay payment &amp; GST invoice</li>
                      <li>✓ Lead management &amp; analytics dashboard</li>
                    </ul>
                  </div>
                  {isActivePlan ? (
                    <button type="button" className="btn btn-secondary" disabled aria-label={`${plan.name} is your active plan`}>
                      Active Plan
                    </button>
                  ) : hasActivePlan ? (
                    <button type="button" className="btn btn-secondary" disabled>
                      Current plan active
                    </button>
                  ) : (
                    <Link className={`btn ${isRecommended ? "btn-accent" : "btn-primary"}`} to={ctaPath}>
                      {isApprovedSupplier ? "Subscribe Now" : "Apply / Sign In to Subscribe"} &rarr;
                    </Link>
                  )}
                </article>
                </TiltCard>
              );
            })}
          </div>

          <MotionSection>
          <section className="card" style={{ marginBottom: "2rem", overflowX: "auto" }}>
            <h2 style={{ marginTop: 0, color: "var(--primary-dark)" }}>Plan Overview</h2>
            <table style={{ width: "100%", borderCollapse: "collapse", minWidth: "34rem" }}>
              <thead>
                <tr style={{ borderBottom: "2px solid var(--border)", textAlign: "left" }}>
                  <th style={{ padding: "0.75rem" }}>Plan</th>
                  <th style={{ padding: "0.75rem" }}>Duration</th>
                  <th style={{ padding: "0.75rem" }}>Max Active Listings</th>
                  <th style={{ padding: "0.75rem" }}>Server Price</th>
                </tr>
              </thead>
              <tbody>
                {plans.map((p) => (
                  <tr key={p.id} style={{ borderBottom: "1px solid var(--border)" }}>
                    <td style={{ padding: "0.75rem", fontWeight: 700, color: p.is_featured ? "var(--primary)" : undefined }}>
                      {p.name} {p.is_featured ? "★" : ""}
                    </td>
                    <td style={{ padding: "0.75rem" }}>{p.duration_months} month(s)</td>
                    <td style={{ padding: "0.75rem" }}>{p.max_active_listings} listings</td>
                    <td style={{ padding: "0.75rem", fontWeight: 700 }}>{formatINR(p.price)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
          </MotionSection>
        </>
      )}

      <MotionSection>
      <section className="card" style={{ display: "grid", gap: "0.75rem" }}>
        <h3 style={{ margin: 0 }}>Billing &amp; Plan FAQs</h3>
        {[
          { q: "Are GST invoices generated automatically?", a: "Every PAID Razorpay order generates an official tax invoice downloadable inside Supplier Panel → Subscription & Payments." },
          { q: "What happens if a plan expires?", a: "Approved listings pause from public customer search automatically until renewed, preserving all media and reviews." },
        ].map((f, idx) => (
          <div key={f.q} style={{ borderTop: "1px solid var(--border)", paddingTop: "0.65rem" }}>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              aria-expanded={openFaq === idx}
              style={{ width: "100%", justifyContent: "space-between", paddingInline: 0 }}
              onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
            >
              <strong>{f.q}</strong>
              <span aria-hidden="true">{openFaq === idx ? "−" : "+"}</span>
            </button>
            {openFaq === idx && <p className="text-muted ek-small" style={{ margin: "0.35rem 0 0" }}>{f.a}</p>}
          </div>
        ))}
      </section>
      </MotionSection>
    </div>
  );
}

export default SubscriptionPlansPage;
