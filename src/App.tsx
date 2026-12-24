import SupplierGuard from "./components/website/SupplierGuard";
import { lazy, Suspense, useEffect } from "react";
import {
  BrowserRouter,
  Link,
  Navigate,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";

import { AuthProvider } from "./context/AuthContext";
import { LanguageProvider } from "./context/LanguageContext";
import { ComparisonProvider } from "./context/ComparisonContext";
import { PackageProvider } from "./context/PackageContext";
import {
  applyDocumentTheme,
  getSavedTheme,
  subscribeThemeChanges,
} from "./lib/theme";
import WebsiteLayout from "./layouts/WebsiteLayout";

const ForgotPasswordPage = lazy(() => import("./components/website/ForgotPasswordPage"));
const ResetPasswordPage = lazy(() => import("./components/website/ResetPasswordPage"));
const AccountPage = lazy(() => import("./pages/website/AccountPage"));
const CustomerPortalPage = lazy(() => import("./pages/website/CustomerPortalPage"));
import HomePage from "./pages/website/HomePage";
const LoginPage = lazy(() => import("./pages/website/LoginPage"));
const ActivateAccountPage = lazy(() => import("./pages/website/ActivateAccountPage"));
const RegisterPage = lazy(() => import("./pages/website/RegisterPage"));
const ServiceDetailsPage = lazy(() => import("./pages/website/ServiceDetailsPage"));
const ServicesPage = lazy(() => import("./pages/website/ServicesPage"));
const SubscriptionPlansPage = lazy(() => import("./pages/website/SubscriptionPlansPage"));
const SupplierPortalPage = lazy(() => import("./pages/website/SupplierPortalPage"));
const VerifyEmailPage = lazy(() => import("./pages/website/VerifyEmailPage"));
const ComparePage = lazy(() => import("./components/website/PackageComparison"));
const WeddingIdeasPage = lazy(() => import("./pages/website/WeddingIdeasPage"));
const InvitationPage = lazy(() => import("./pages/website/InvitationPage"));
const LegalPage = lazy(() => import("./pages/website/LegalPage"));
const ContactPage = lazy(() => import("./pages/website/ContactPage"));
const AboutPage = lazy(() => import("./pages/website/AboutPage"));


function NotFoundPage() {
  return (
    <div
      className="container ek-page"
      style={{ maxWidth: "38rem", textAlign: "center" }}
    >
      <section className="card" style={{ display: "grid", gap: "1rem", justifyItems: "center" }}>
        <span className="badge">404</span>
        <h1 style={{ margin: 0, color: "var(--primary)" }}>Page not found</h1>
        <p className="text-muted" style={{ margin: 0 }}>
          The page you requested could not be found or has moved.
        </p>

        <Link className="btn btn-primary" to="/">
          Back to home
        </Link>
      </section>
    </div>
  );
}

function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    const html = document.documentElement;
    const prevBehavior = html.style.scrollBehavior;
    html.style.scrollBehavior = "auto";
    window.scrollTo(0, 0);
    html.scrollTop = 0;
    document.body.scrollTop = 0;
    const id = window.requestAnimationFrame(() => {
      html.style.scrollBehavior = prevBehavior;
    });
    return () => {
      window.cancelAnimationFrame(id);
      html.style.scrollBehavior = prevBehavior;
    };
  }, [pathname]);

  return null;
}

export default function App() {
  useEffect(() => {
    applyDocumentTheme(getSavedTheme());
    return subscribeThemeChanges((next) => {
      applyDocumentTheme(next);
    });
  }, []);

  return (
    <LanguageProvider>
    <AuthProvider>
      <PackageProvider>
        <ComparisonProvider>
        <BrowserRouter>
          <ScrollToTop />
          <Suspense fallback={<div className="container ek-page" role="status">Loading page...</div>}>
          <Routes>
            <Route element={<WebsiteLayout />}>
              <Route path="/" element={<HomePage />} />
              <Route path="/compare" element={<ComparePage />} />
              <Route path="/services" element={<ServicesPage />} />
              <Route path="/venues" element={<ServicesPage venueOnly />} />
              <Route path="/services/:listingId" element={<ServiceDetailsPage />} />
              <Route path="/package-builder" element={<CustomerPortalPage section="packages" />} />
              <Route path="/subscription-plans" element={<SubscriptionPlansPage />} />
              <Route path="/privacy-policy" element={<LegalPage page="privacy" />} />
              <Route path="/terms-and-conditions" element={<LegalPage page="terms" />} />
              <Route path="/contact" element={<ContactPage />} />
              <Route path="/wedding-ideas" element={<WeddingIdeasPage />} />
              <Route path="/invitations" element={<InvitationPage />} />
              <Route path="/about" element={<AboutPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/activate-account" element={<ActivateAccountPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/verify-email" element={<VerifyEmailPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />

            <Route
              path="/register/customer"
              element={<Navigate to="/register" replace />}
            />
            <Route
              path="/register/supplier"
              element={<Navigate to="/register" replace />}
            />

            {/* Account */}
            <Route
              path="/account/profile"
              element={<AccountPage initialTab="profile" />}
            />
            <Route
              path="/account/settings"
              element={<AccountPage initialTab="password" />}
            />

            {/* Customer workspace */}
            <Route path="/customer" element={<Navigate replace to="/customer/dashboard" />} />
            <Route path="/supplier" element={<Navigate replace to="/supplier/dashboard" />} />
            <Route path="/customer/saved" element={<CustomerPortalPage section="saved" />} />
            <Route path="/customer/security" element={<Navigate replace to="/account/settings" />} />
            <Route path="/account/change-password" element={<Navigate replace to="/account/settings" />} />
            <Route
              path="/customer/dashboard"
              element={<CustomerPortalPage section="dashboard" />}
            />
            <Route
              path="/customer/profile"
              element={<CustomerPortalPage section="profile" />}
            />
            <Route
              path="/customer/requests"
              element={<CustomerPortalPage section="requests" />}
            />
            <Route
              path="/customer/requests/create"
              element={<CustomerPortalPage section="create" />}
            />
            <Route
              path="/customer/requests/:requestId"
              element={<CustomerPortalPage section="detail" />}
            />
            <Route
              path="/customer/requests/:requestId/edit"
              element={<CustomerPortalPage section="create" />}
            />
            <Route
              path="/customer/reviews"
              element={<CustomerPortalPage section="reviews" />}
            />
            <Route
              path="/customer/reviews/create"
              element={<CustomerPortalPage section="reviews" />}
            />
            <Route
              path="/customer/support"
              element={<CustomerPortalPage section="support" />}
            />
            <Route
              path="/customer/notifications"
              element={<CustomerPortalPage section="support" />}
            />

            <Route element={<SupplierGuard />}>
            <Route
              path="/supplier/dashboard"
              element={<SupplierPortalPage section="dashboard" />}
            />
            <Route
              path="/supplier/profile"
              element={<SupplierPortalPage section="profile" />}
            />
            <Route
              path="/supplier/kyc"
              element={<SupplierPortalPage section="kyc" />}
            />
            <Route
              path="/supplier/listings"
              element={<SupplierPortalPage section="listings" />}
            />
            <Route
              path="/supplier/listings/create"
              element={<SupplierPortalPage key="new-listing" section="create-listing" />}
            />
            <Route
              path="/supplier/listings/:listingId"
              element={<SupplierPortalPage section="listings" />}
            />
            <Route
              path="/supplier/listings/:listingId/edit"
              element={<SupplierPortalPage section="create-listing" />}
            />
            <Route
              path="/supplier/listings/:listingId/media"
              element={<SupplierPortalPage section="listings" />}
            />
            <Route
              path="/supplier/leads"
              element={<SupplierPortalPage section="leads" />}
            />
            <Route
              path="/supplier/leads/:leadId"
              element={<SupplierPortalPage section="leads" />}
            />
            <Route
              path="/supplier/subscription"
              element={<SupplierPortalPage section="subscription" />}
            />
            <Route
              path="/supplier/subscription/history"
              element={<SupplierPortalPage section="subscription" />}
            />
            <Route
              path="/supplier/payments"
              element={<SupplierPortalPage section="payments" />}
            />
            <Route
              path="/supplier/payments/checkout"
              element={<SupplierPortalPage section="subscription" />}
            />
            <Route
              path="/supplier/payments/:paymentId/invoice"
              element={<SupplierPortalPage section="payments" />}
            />
            <Route
              path="/supplier/reviews"
              element={<SupplierPortalPage section="reviews" />}
            />
            <Route
              path="/supplier/support"
              element={<SupplierPortalPage section="support" />}
            />
            <Route
              path="/supplier/notifications"
              element={<SupplierPortalPage section="support" />}
            />

            </Route>
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
          </Suspense>
      </BrowserRouter>
        </ComparisonProvider>
      </PackageProvider>
    </AuthProvider>
    </LanguageProvider>
  );
}
