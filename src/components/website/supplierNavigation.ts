import type { PortalLink } from "./PortalWorkspace";

const pages: PortalLink[] = [
    { label: "Dashboard", to: "/supplier/dashboard", icon: "overview" },
    { label: "Leads & jobs", to: "/supplier/leads", icon: "leads" },
    { label: "My listings", to: "/supplier/listings", icon: "listings" },
    { label: "New listing", to: "/supplier/listings/create", icon: "add" },
    { label: "KYC verification", to: "/supplier/kyc", icon: "verify" },
    { label: "Subscription & billing", to: "/supplier/subscription", icon: "plan" },
    { label: "Reviews", to: "/supplier/reviews", icon: "reviews" },
    { label: "Business Profile", to: "/supplier/profile", icon: "account" },
    { label: "Notifications", to: "/supplier/notifications", icon: "alerts" },
    { label: "Help & support", to: "/supplier/support", icon: "leads" },
];

export function supplierNavigation(pathname: string, newLeads?: number): PortalLink[] {
  const path = pathname.replace(/\/$/, "");
  const destination = path === "/supplier/subscription/history" || path === "/supplier/payments" || path.startsWith("/supplier/payments/")
    ? "/supplier/subscription"
    : path.startsWith("/supplier/listings/") && path !== "/supplier/listings/create"
      ? "/supplier/listings"
      : path.startsWith("/supplier/leads/") ? "/supplier/leads"
      : path;
  return pages.map(page => ({
    ...page,
    active: page.to === destination,
    count: page.to === "/supplier/leads" ? newLeads : undefined,
  }));
}
