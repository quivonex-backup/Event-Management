import { apiRequest } from "./client";
import type { AuthUser, SupplierApprovalStatus } from "./auth";

export type CategoryItem = {
  id: number;
  name: string;
  description?: string;
  icon?: string | null;
  image_url?: string | null;
  sort_order?: number;
  listing_count?: number;
};

export type EventTypeItem = {
  id: number;
  name: string;
  icon?: string | null;
  sort_order?: number;
};

/** Banquet hall, Lawn, Hotel... Admin-managed; the list is empty until admin adds some. */
export type VenueTypeItem = {
  id: number;
  name: string;
  icon?: string | null;
  image_url?: string | null;
  sort_order?: number;
};

export type StateItem = {
  id: number;
  name: string;
  code: string;
  gst_code?: string;
};

export type CityItem = {
  id: number;
  name: string;
  state: string;
  state_id: number;
  state_code: string;
};

export type PincodeLookupResult = {
  area_name: string;
  city_id: number;
  city: string;
  state_id: number;
  state: string;
  state_code: string;
};

export type MediaItem = {
  id: number;
  media_type?: "IMAGE" | "VIDEO";
  file?: string | null;
  file_url?: string | null;
  caption?: string;
  sort_order?: number;
  is_cover?: boolean;
};

export type PackageBusinessItem = {
  category: string;
  details?: string;
  price?: string | number;
  price_unit?: string;
};

export type PublicListingCard = {
  id: number;
  title: string;
  category: { id: number; name: string };
  price: string;
  price_unit:
    | "PER_EVENT"
    | "PER_DAY"
    | "PER_HOUR"
    | "PER_PLATE"
    | "PER_PACKAGE";
  business_name: string;
  supplier_city?: string | null;
  cover?: MediaItem | null;
  cover_photo_url?: string | null;
  city_name?: string | null;
  rating_average?: number | null;
  rating_count?: number;
  latitude?: number | null;
  longitude?: number | null;
  is_package?: boolean;
  package_businesses?: PackageBusinessItem[];
};

export type PublicListingDetail = PublicListingCard & {
  serves_all_cities?: boolean;
  description?: string;
  event_types?: EventTypeItem[];
  cities?: CityItem[];
  media?: MediaItem[];
  supplier?: {
    id: number;
    business_name: string;
    city?: string | null;
    state?: string | null;
    phone?: string | null;
    phone_number?: string | null;
    mobile?: string | null;
    whatsapp_number?: string | null;
    about?: string;
    photo?: string | null;
    photo_url?: string | null;
  };
  similar?: PublicListingCard[];
};

export type Paginated<T> = {
  count: number;
  page: number;
  page_size: number;
  total_pages: number;
  results: T[];
};

export type PublicReviewSummary = {
  average: number | null;
  count: number;
  stars: Record<string, number>;
};

export type PublicReviewItem = {
  id: number;
  rating: number;
  comment: string;
  customer_name: string;
  service: string;
  event_type: string;
  listing_id?: number;
  listing_title?: string;
  supplier_reply?: string | null;
  replied_at?: string | null;
  created_at: string;
};

export type SubscriptionPlan = {
  id: number;
  name: string;
  description?: string;
  duration_months: number;
  price: string;
  max_active_listings: number;
  is_featured?: boolean;
};

// ---------------- Price unit formatting ----------------

export function formatPriceUnit(unit?: string | null): string {
  switch (unit) {
    case "PER_EVENT":
      return "per event";
    case "PER_DAY":
      return "per day";
    case "PER_HOUR":
      return "per hour";
    case "PER_PLATE":
      return "per plate";
    case "PER_PACKAGE":
      return "per package";
    default:
      return unit ? unit.toLowerCase().replace(/_/g, " ") : "per event";
  }
}

export function formatINR(value: string | number | null | undefined): string {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num)) return String(value ?? "");
  return `₹${num.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
}

// ---------------- Public catalog & browse ----------------

export function fetchCatalogCategories(): Promise<CategoryItem[]> {
  return apiRequest<CategoryItem[]>("catalog/categories/");
}

export function fetchEventTypes(): Promise<EventTypeItem[]> {
  return apiRequest<EventTypeItem[]>("catalog/event-types/");
}

/** GET catalog/venue-types/ : active venue types only (public). */
export function fetchVenueTypes(): Promise<VenueTypeItem[]> {
  return apiRequest<VenueTypeItem[]>("catalog/venue-types/");
}

export function fetchStates(): Promise<StateItem[]> {
  return apiRequest<StateItem[]>("catalog/states/");
}

export function fetchCities(): Promise<CityItem[]> {
  return apiRequest<CityItem[]>("catalog/cities/");
}

export function searchCities(payload: {
  state_id?: number;
  search?: string;
  page?: number;
  page_size?: number;
}): Promise<Paginated<CityItem>> {
  return apiRequest<Paginated<CityItem>>("catalog/cities/search/", {
    method: "POST",
    body: { page: 1, page_size: 200, ...payload },
  });
}

export function lookupPincode(pincode: string): Promise<{
  pincode: string;
  found: boolean;
  results: PincodeLookupResult[];
}> {
  return apiRequest("catalog/pincodes/lookup/", {
    method: "POST",
    body: { pincode: pincode.trim() },
  });
}

const categoryRequests = new Map<string, Promise<CategoryItem[]>>();

export function fetchBrowseCategories(location?: {
  state_id?: number;
  city_id?: number;
}): Promise<CategoryItem[]> {
  const key = JSON.stringify([location?.state_id, location?.city_id]);
  const pending = categoryRequests.get(key);
  if (pending) return pending;
  const request = apiRequest<CategoryItem[]>("browse/categories/",
    location?.state_id || location?.city_id
      ? { method: "POST", body: { state_id: location.state_id, city_id: location.city_id } }
      : undefined
  ).finally(() => categoryRequests.delete(key));
  categoryRequests.set(key, request);
  return request;
}

export function searchBrowseListings(payload: {
  category_id?: number;
  state_id?: number;
  city_id?: number;
  event_type_id?: number;
  min_price?: string;
  max_price?: string;
  search?: string;
  sort?: "newest" | "price_low" | "price_high";
  is_package?: boolean;
  lat?: number;
  lng?: number;
  radius_km?: number;
  page?: number;
  page_size?: number;
}): Promise<Paginated<PublicListingCard>> {
  return apiRequest<Paginated<PublicListingCard>>("browse/listings/search/", {
    method: "POST",
    body: { page: 1, page_size: 12, ...payload },
  });
}

export function fetchBrowseListingDetail(payload: {
  id: number;
  state_id?: number;
  city_id?: number;
}): Promise<PublicListingDetail> {
  return apiRequest<PublicListingDetail>("browse/listings/detail/", {
    method: "POST",
    body: payload,
  });
}

export function searchBrowseReviews(payload: {
  listing_id?: number;
  supplier_id?: number;
  page?: number;
  page_size?: number;
}): Promise<Paginated<PublicReviewItem> & { summary: PublicReviewSummary }> {
  return apiRequest("browse/reviews/search/", {
    method: "POST",
    body: { page: 1, page_size: 10, ...payload },
  });
}

export function fetchSubscriptionPlans(): Promise<SubscriptionPlan[]> {
  return apiRequest<SubscriptionPlan[]>("pub/subscription/plans/");
}

// ---------------- Customer APIs (#C) ----------------

export type CustomerProfile = {
  id: number;
  email: string;
  phone: string;
  photo?: string | null;
  photo_url?: string | null;
  full_name: string;
  city: string;
  city_id: number | null;
  state: string;
  state_id: number | null;
  state_code: string;
  pincode: string;
  address: string;
  updated_at?: string;
};

export function getCustomerProfile(): Promise<CustomerProfile> {
  return apiRequest<CustomerProfile>("customer/profile/", { session: "user" });
}

export function updateCustomerProfile(patch: {
  full_name?: string;
  city_id?: number | null;
  address?: string;
  pincode?: string;
}): Promise<CustomerProfile> {
  return apiRequest<CustomerProfile>("customer/profile/", {
    method: "PATCH",
    session: "user",
    body: patch,
  });
}

export type CustomerRequestStatus =
  | "DRAFT"
  | "SUBMITTED"
  | "UNDER_REVIEW"
  | "SUPPLIERS_CONTACTED"
  | "CONFIRMED"
  | "COMPLETED"
  | "CANCELLED";

export type CustomerRequestItem = {
  id: number;
  category: { id: number; name: string };
  selection_status?: string;
  supplier_preferences?: Array<{ priority: number; status: string; business_name: string; listing: NonNullable<CustomerRequestItem["preferred_listing"]> }>;
  leads?: Array<{
    id: number;
    business_name: string;
    status: string;
    quoted_price: string | null;
    supplier_message: string;
    customer_decision_status: string;
    customer_decision_deadline: string | null;
    customer_rejection_reason: string;
  }>;
  preferred_listing: {
    id: number;
    title: string;
    price: string;
    price_unit: string;
  } | null;
  quantity: number;
  notes?: string;
};

export type CustomerConnection = {
  id: number;
  request_item_id: number;
  category: string;
  supplier: {
    id: number;
    business_name: string;
    owner_name?: string;
    city?: string;
    email?: string;
    phone?: string;
    photo_url?: string | null;
  };
  agreed_price?: string | null;
  connected_at?: string;
  job_done_at?: string | null;
};

export type CustomerRequestSummary = {
  id: number;
  event_type: { id: number; name: string };
  event_date: string;
  city: {
    id: number;
    name: string;
    state: string;
    state_id: number;
    state_code: string;
  };
  guest_count?: number | null;
  status: CustomerRequestStatus;
  item_count: number;
  created_at: string;
};

export type CustomerRequestDetail = CustomerRequestSummary & {
  venue_type?: { id: number; name: string } | null;
  venue?: string;
  venue_address?: string;
  landmark?: string;
  venue_pincode?: string;
  budget?: string | null;
  notes?: string;
  cancel_reason?: string;
  items: CustomerRequestItem[];
  estimated_total?: string;
  connections: CustomerConnection[];
  submitted_at?: string | null;
  confirmed_at?: string | null;
  completed_at?: string | null;
  cancelled_at?: string | null;
  updated_at?: string;
};

export type RequestTimelineEvent = {
  from_status: string;
  to_status: string;
  note?: string;
  created_at: string;
};

export function searchCustomerRequests(payload?: {
  status?: string;
  state_id?: number;
  city_id?: number;
  page?: number;
  page_size?: number;
}): Promise<Paginated<CustomerRequestSummary>> {
  return apiRequest<Paginated<CustomerRequestSummary>>(
    "customer/requests/search/",
    {
      method: "POST",
      session: "user",
      body: { page: 1, page_size: 20, ...payload },
    },
  );
}

export function createCustomerRequest(payload: {
  event_type_id: number;
  event_date: string;
  city_id: number;
  venue_type_id?: number | null;
  venue?: string;
  venue_address?: string;
  landmark?: string;
  venue_pincode?: string;
  guest_count?: number;
  budget?: string | null;
  notes?: string;
}): Promise<CustomerRequestDetail> {
  return apiRequest<CustomerRequestDetail>("customer/requests/create/", {
    method: "POST",
    session: "user",
    body: payload,
  });
}

export function getCustomerRequestDetail(
  id: number,
): Promise<CustomerRequestDetail> {
  return apiRequest<CustomerRequestDetail>("customer/requests/detail/", {
    method: "POST",
    session: "user",
    body: { id },
  });
}

export function updateCustomerRequest(payload: {
  id: number;
  event_type_id?: number;
  event_date?: string;
  city_id?: number;
  venue_type_id?: number | null; // null clears it (DRAFT only)
  venue?: string;
  venue_address?: string;
  landmark?: string;
  venue_pincode?: string;
  guest_count?: number;
  budget?: string | null;
  notes?: string;
}): Promise<CustomerRequestDetail> {
  return apiRequest<CustomerRequestDetail>("customer/requests/update/", {
    method: "POST",
    session: "user",
    body: payload,
  });
}

export function deleteCustomerRequest(id: number): Promise<{ message: string }> {
  return apiRequest("customer/requests/delete/", {
    method: "POST",
    session: "user",
    body: { id },
  });
}

export function addCustomerRequestItem(payload: {
  request_id: number;
  category_id: number;
  preferred_listing_ids?: number[];
  preferred_listing_id?: number;
  quantity?: number;
  notes?: string;
  selected_package_services?: PackageBusinessItem[];
}): Promise<CustomerRequestDetail> {
  return apiRequest<CustomerRequestDetail>("customer/requests/items/add/", {
    method: "POST",
    session: "user",
    body: payload,
  });
}

export function updateCustomerRequestItem(payload: {
  id: number;
  quantity?: number;
  notes?: string;
  preferred_listing_ids?: number[];
  preferred_listing_id?: number | null;
}): Promise<CustomerRequestDetail> {
  return apiRequest<CustomerRequestDetail>("customer/requests/items/update/", {
    method: "POST",
    session: "user",
    body: payload,
  });
}

export function removeCustomerRequestItem(
  id: number,
): Promise<CustomerRequestDetail> {
  return apiRequest<CustomerRequestDetail>("customer/requests/items/remove/", {
    method: "POST",
    session: "user",
    body: { id },
  });
}

export function decideCustomerLead(lead_id: number, decision: "ACCEPT" | "REJECT", reason = "") {
  return apiRequest<CustomerRequestDetail>("customer/requests/lead-decision/", {
    method: "POST",
    session: "user",
    body: { lead_id, decision, reason },
  });
}

export function submitCustomerRequest(
  id: number,
): Promise<CustomerRequestDetail> {
  return apiRequest<CustomerRequestDetail>("customer/requests/submit/", {
    method: "POST",
    session: "user",
    body: { id, acknowledge_sequential: true },
  });
}

export function confirmCustomerRequest(
  id: number,
): Promise<CustomerRequestDetail> {
  return apiRequest<CustomerRequestDetail>("customer/requests/confirm/", {
    method: "POST",
    session: "user",
    body: { id },
  });
}

export function cancelCustomerRequest(
  id: number,
  reason: string,
): Promise<CustomerRequestDetail> {
  return apiRequest<CustomerRequestDetail>("customer/requests/cancel/", {
    method: "POST",
    session: "user",
    body: { id, reason },
  });
}

export function getCustomerRequestTimeline(
  id: number,
): Promise<RequestTimelineEvent[]> {
  return apiRequest<RequestTimelineEvent[]>("customer/requests/timeline/", {
    method: "POST",
    session: "user",
    body: { id },
  });
}

// Customer Reviews
export type PendingReviewTarget = {
  connection_id: number;
  request_id: number;
  event_type: string;
  event_date: string;
  service: string;
  supplier_id: number;
  business_name: string;
  listing_id?: number | null;
  listing_title?: string | null;
};

export type CustomerReviewItem = {
  id: number;
  rating: number;
  comment: string;
  customer_name: string;
  service: string;
  event_type: string;
  listing_id?: number | null;
  listing_title?: string | null;
  supplier_id: number;
  business_name: string;
  request_id: number;
  connection_id: number;
  delivered: boolean;
  supplier_reply?: string | null;
  replied_at?: string | null;
  created_at: string;
};

export function searchCustomerReviews(
  page = 1,
  page_size = 20,
): Promise<
  Paginated<CustomerReviewItem> & { to_review: PendingReviewTarget[] }
> {
  return apiRequest("customer/reviews/search/", {
    method: "POST",
    session: "user",
    body: { page, page_size },
  });
}

export function createCustomerReview(payload: {
  connection_id: number;
  rating: number;
  comment?: string;
  delivered: boolean;
}): Promise<CustomerReviewItem & { ticket_id: number | null }> {
  return apiRequest("customer/reviews/create/", {
    method: "POST",
    session: "user",
    body: payload,
  });
}

// ---------------- Support & Notifications (shared shape) ----------------

export type TicketCategory =
  | "PAYMENT"
  | "REQUEST"
  | "DELIVERY"
  | "LISTING"
  | "ACCOUNT"
  | "OTHER";

export type SupportTicketSummary = {
  id: number;
  subject: string;
  category: TicketCategory;
  status: string;
  status_label?: string;
  priority?: string;
  request_id?: number | null;
  review_id?: number | null;
  last_message_at: string;
  created_at: string;
};

export type SupportMessage = {
  id: number;
  is_staff: boolean;
  author_name: string;
  text: string;
  attachment?: string | null;
  attachment_url?: string | null;
  attachment_name?: string | null;
  attachment_type?: string | null;
  created_at: string;
};

export type SupportTicketDetail = SupportTicketSummary & {
  resolved_at?: string | null;
  closed_at?: string | null;
  messages: SupportMessage[];
};

export type NotificationItem = {
  id: number;
  kind: string;
  title: string;
  body: string;
  data?: Record<string, unknown>;
  is_read: boolean;
  read_at?: string | null;
  created_at: string;
};

export function createSupportTicket(
  scope: "customer" | "supplier",
  payload: {
    subject: string;
    category: TicketCategory;
    message: string;
    request_id?: number;
    attachment?: File | null;
  },
): Promise<SupportTicketDetail> {
  const path = `${scope}/support/tickets/create/`;
  if (payload.attachment) {
    const form = new FormData();
    form.append("subject", payload.subject);
    form.append("category", payload.category);
    form.append("message", payload.message);
    if (payload.request_id) {
      form.append("request_id", String(payload.request_id));
    }
    form.append("attachment", payload.attachment);
    return apiRequest<SupportTicketDetail>(path, {
      method: "POST",
      session: "user",
      body: form,
    });
  }
  return apiRequest<SupportTicketDetail>(path, {
    method: "POST",
    session: "user",
    body: {
      subject: payload.subject,
      category: payload.category,
      message: payload.message,
      ...(payload.request_id ? { request_id: payload.request_id } : {}),
    },
  });
}

export function searchSupportTickets(
  scope: "customer" | "supplier",
  payload?: { status?: string; page?: number; page_size?: number },
): Promise<Paginated<SupportTicketSummary>> {
  return apiRequest<Paginated<SupportTicketSummary>>(
    `${scope}/support/tickets/search/`,
    {
      method: "POST",
      session: "user",
      body: { page: 1, page_size: 20, ...payload },
    },
  );
}

export function getSupportTicketDetail(
  scope: "customer" | "supplier",
  id: number,
): Promise<SupportTicketDetail> {
  return apiRequest<SupportTicketDetail>(`${scope}/support/tickets/detail/`, {
    method: "POST",
    session: "user",
    body: { id },
  });
}

export function replySupportTicket(
  scope: "customer" | "supplier",
  payload: { id: number; message: string; attachment?: File | null },
): Promise<SupportTicketDetail> {
  const path = `${scope}/support/tickets/reply/`;
  if (payload.attachment) {
    const form = new FormData();
    form.append("id", String(payload.id));
    form.append("message", payload.message);
    form.append("attachment", payload.attachment);
    return apiRequest<SupportTicketDetail>(path, {
      method: "POST",
      session: "user",
      body: form,
    });
  }
  return apiRequest<SupportTicketDetail>(path, {
    method: "POST",
    session: "user",
    body: { id: payload.id, message: payload.message },
  });
}

export function closeSupportTicket(
  scope: "customer" | "supplier",
  id: number,
): Promise<SupportTicketDetail> {
  return apiRequest<SupportTicketDetail>(`${scope}/support/tickets/close/`, {
    method: "POST",
    session: "user",
    body: { id },
  });
}

export function registerNotificationDevice(scope: "customer" | "supplier", token: string): Promise<unknown> {
  return apiRequest(`${scope}/notifications/devices/register/`, {
    method: "POST", session: "user", body: { token, platform: "WEB" },
  });
}

export function unregisterNotificationDevice(scope: "customer" | "supplier", token: string): Promise<unknown> {
  return apiRequest(`${scope}/notifications/devices/unregister/`, {
    method: "POST", session: "user", body: { token },
  });
}

export function getUnreadNotificationCount(
  scope: "customer" | "supplier",
): Promise<{ unread_count: number }> {
  return apiRequest<{ unread_count: number }>(
    `${scope}/notifications/unread-count/`,
    { session: "user" },
  );
}

export function searchNotifications(
  scope: "customer" | "supplier",
  payload?: {
    is_read?: boolean;
    kind?: string;
    page?: number;
    page_size?: number;
  },
): Promise<Paginated<NotificationItem> & { unread_count: number }> {
  return apiRequest(`${scope}/notifications/search/`, {
    method: "POST",
    session: "user",
    body: { page: 1, page_size: 20, ...payload },
  });
}

export function markNotificationsRead(
  scope: "customer" | "supplier",
  payload: { ids?: number[]; all?: boolean },
): Promise<{ marked: number; unread_count: number }> {
  return apiRequest(`${scope}/notifications/mark-read/`, {
    method: "POST",
    session: "user",
    body: payload,
  });
}

export function deleteNotifications(
  scope: "customer" | "supplier",
  payload: { ids?: number[]; all?: boolean },
): Promise<{ deleted: number; unread_count: number }> {
  return apiRequest(`${scope}/notifications/delete/`, {
    method: "POST",
    session: "user",
    body: payload,
  });
}

// ---------------- Supplier APIs (#S) ----------------

export type SupplierBank = {
  bank_verified: boolean;
  bank_registered_name: string;
  bank_ifsc: string;
  bank_last4: string;
};

export type BankVerificationResult = SupplierBank & {
  status: string | null;
  account_status: string | null;
  razorpay_validation_id: string;
};

export function verifySupplierBank(body: {
  account_number: string;
  account_holder_name: string;
  ifsc: string;
}) {
  return apiRequest<BankVerificationResult>("supplier/kyc/verify-bank/", {
    method: "POST", session: "user", body,
  });
}

export type SupplierProfile = Partial<SupplierBank> & {
  id: number;
  email: string;
  phone: string;
  photo?: string | null;
  photo_url?: string | null;
  business_name: string;
  owner_name: string;
  city: string;
  city_id: number | null;
  state: string;
  state_id: number | null;
  state_code: string;
  pincode: string;
  address: string;
  about: string;
  approval_status: Exclude<SupplierApprovalStatus, null>;
  status_reason?: string;
  aadhaar_number?: string;
  visiting_card_details?: string;
  shop_act_license_number?: string;
  business_details?: Array<{ category: string; details: string }>;
  is_package?: boolean;
  created_at?: string;
  updated_at?: string;
};

export function getSupplierProfile(): Promise<SupplierProfile> {
  return apiRequest<SupplierProfile>("supplier/profile/", { session: "user" });
}

export function applySupplierProfile(payload: {
  business_name: string;
  city_id: number;
  pincode: string;
  owner_name?: string;
  address?: string;
  about?: string;
  aadhaar_number?: string;
  visiting_card_details?: string;
  shop_act_license_number?: string;
  business_details?: Array<{ category: string; details: string }>;
  is_package?: boolean;
}): Promise<
  SupplierProfile & {
    user: AuthUser;
    tokens: { access: string; refresh: string };
  }
> {
  return apiRequest("supplier/profile/", {
    method: "POST",
    session: "user",
    body: payload,
  });
}

export function updateSupplierProfile(payload: {
  business_name?: string;
  city_id?: number;
  pincode?: string;
  owner_name?: string;
  address?: string;
  about?: string;
  aadhaar_number?: string;
  visiting_card_details?: string;
  shop_act_license_number?: string;
  business_details?: Array<{ category: string; details: string }>;
  is_package?: boolean;
}): Promise<SupplierProfile> {
  return apiRequest<SupplierProfile>("supplier/profile/", {
    method: "PATCH",
    session: "user",
    body: payload,
  });
}

export type KycDocumentType =
  | "AADHAAR_CARD"
  | "VISITING_CARD"
  | "SHOP_ACT_LICENSE"
  | "ID_PROOF"
  | "BUSINESS_PROOF"
  | "ADDRESS_PROOF"
  | "OTHER";

export type KycDocument = {
  id: number;
  document_type: KycDocumentType;
  original_name: string;
  content_type: string;
  size_bytes: number;
  file: string;
  file_url?: string | null;
  created_at: string;
};

export function getSupplierKycDocuments(): Promise<KycDocument[]> {
  return apiRequest<KycDocument[]>("supplier/kyc-documents/", {
    session: "user",
  });
}

export function uploadSupplierKycDocument(
  documentType: KycDocumentType,
  file: File,
): Promise<KycDocument> {
  const form = new FormData();
  form.append("document_type", documentType);
  form.append("file", file);
  return apiRequest<KycDocument>("supplier/kyc-documents/upload/", {
    method: "POST",
    session: "user",
    body: form,
  });
}

export function deleteSupplierKycDocument(
  id: number,
): Promise<{ message: string }> {
  return apiRequest("supplier/kyc-documents/delete/", {
    method: "POST",
    session: "user",
    body: { id },
  });
}

export type SupplierDashboard = {
  profile: {
    business_name: string;
    approval_status: Exclude<SupplierApprovalStatus, null>;
    business_details?: Array<{ category?: string; details?: string }>;
  };
  subscription: {
    has_active_plan: boolean;
    plan_name?: string | null;
    expires_at?: string | null;
    days_left?: number | null;
    listings_used: number;
    listings_limit: number;
  };
  cards: {
    new_leads: number;
    leads_this_month: number;
    won_this_month: number;
    answer_rate_percent_90_days: number;
    avg_response_hours_90_days: number | null;
    connections_this_month: number;
    upcoming_jobs: number;
    completed_jobs: number;
    rating_average: number | null;
    rating_count: number;
    live_listings: number;
    listings_waiting_approval: number;
    open_tickets: number;
  };
  upcoming_events: Array<{
    connection_id: number;
    lead_id: number;
    request_id: number;
    event_date: string;
    event_type: string;
    city: string;
    service: string;
  }>;
  trends: Array<{
    month: string;
    leads: number;
    won: number;
    connections: number;
  }>;
  by_listing: Array<{
    listing_id: number;
    title: string;
    status: string;
    is_live: boolean;
    leads: number;
    won: number;
    connections: number;
  }>;
};

export function getSupplierDashboard(): Promise<SupplierDashboard> {
  return apiRequest<SupplierDashboard>("supplier/dashboard/", {
    session: "user",
  });
}

export type SupplierListingStatus =
  | "DRAFT"
  | "PENDING_APPROVAL"
  | "APPROVED"
  | "REJECTED"
  | "PAUSED";

export type SupplierListingCard = {
  id: number;
  title: string;
  category: { id: number; name: string };
  price: string;
  price_unit: string;
  status: SupplierListingStatus;
  cover?: MediaItem | null;
  cover_photo_url?: string | null;
  city_name?: string | null;
  created_at: string;
};

export type SupplierListingDetail = SupplierListingCard & {
  serves_all_cities?: boolean;
  description?: string;
  event_types: EventTypeItem[];
  cities: CityItem[];
  media: MediaItem[];
  status_reason?: string;
  submitted_at?: string | null;
  reviewed_at?: string | null;
  updated_at?: string;
};

export function searchSupplierListings(payload?: {
  status?: SupplierListingStatus;
  page?: number;
  page_size?: number;
}): Promise<Paginated<SupplierListingCard>> {
  return apiRequest("supplier/listings/search/", {
    method: "POST",
    session: "user",
    body: { page: 1, page_size: 20, ...payload },
  });
}

async function requireListingAccess() {
  const [profile, subscription] = await Promise.all([getSupplierProfile(), getSupplierSubscription()]);
  if (profile.approval_status !== "APPROVED") throw new Error("Your business needs admin approval first.");
  if (subscription.has_active_plan !== true) throw new Error("Activate a subscription before posting a listing.");
}

export async function createSupplierListing(payload: {
  category_id: number;
  title: string;
  price: string;
  price_unit?: string;
  description?: string;
  event_type_ids?: number[];
  serves_all_cities?: boolean;
  city_ids?: number[];
  is_package?: boolean;
  package_businesses?: Array<{ category: string; details: string; price?: string; price_unit?: string }>;
}): Promise<SupplierListingDetail> {
  await requireListingAccess();
  return apiRequest("supplier/listings/create/", {
    method: "POST",
    session: "user",
    body: payload,
  });
}

export function getSupplierListingDetail(
  id: number,
): Promise<SupplierListingDetail> {
  return apiRequest("supplier/listings/detail/", {
    method: "POST",
    session: "user",
    body: { id },
  });
}

export async function updateSupplierListing(payload: {
  id: number;
  category_id?: number;
  title?: string;
  price?: string;
  price_unit?: string;
  description?: string;
  event_type_ids?: number[];
  serves_all_cities?: boolean;
  city_ids?: number[];
  is_package?: boolean;
  package_businesses?: Array<{ category: string; details: string; price?: string; price_unit?: string }>;
}): Promise<SupplierListingDetail> {
  await requireListingAccess();
  return apiRequest("supplier/listings/update/", {
    method: "POST",
    session: "user",
    body: payload,
  });
}

export function deleteSupplierListing(id: number): Promise<{ message: string }> {
  return apiRequest("supplier/listings/delete/", {
    method: "POST",
    session: "user",
    body: { id },
  });
}

export async function submitSupplierListing(
  id: number,
): Promise<SupplierListingDetail> {
  await requireListingAccess();
  return apiRequest("supplier/listings/submit/", {
    method: "POST",
    session: "user",
    body: { id },
  });
}

export function pauseSupplierListing(
  id: number,
): Promise<SupplierListingDetail> {
  return apiRequest("supplier/listings/pause/", {
    method: "POST",
    session: "user",
    body: { id },
  });
}

export async function resumeSupplierListing(
  id: number,
): Promise<SupplierListingDetail> {
  await requireListingAccess();
  return apiRequest("supplier/listings/resume/", {
    method: "POST",
    session: "user",
    body: { id },
  });
}

export async function uploadListingMedia(payload: {
  listing_id: number;
  file: File;
  caption?: string;
}): Promise<MediaItem> {
  await requireListingAccess();
  const form = new FormData();
  form.append("listing_id", String(payload.listing_id));
  form.append("file", payload.file);
  if (payload.caption) form.append("caption", payload.caption);
  return apiRequest("supplier/listings/media/upload/", {
    method: "POST",
    session: "user",
    body: form,
  });
}

export async function setListingCoverMedia(id: number): Promise<MediaItem> {
  await requireListingAccess();
  return apiRequest("supplier/listings/media/set-cover/", {
    method: "POST",
    session: "user",
    body: { id },
  });
}

export async function reorderListingMedia(
  listing_id: number,
  media_ids: number[],
): Promise<MediaItem[]> {
  await requireListingAccess();
  return apiRequest<MediaItem[]>("supplier/listings/media/reorder/", {
    method: "POST",
    session: "user",
    body: { listing_id, media_ids },
  });
}

export function deleteListingMedia(id: number): Promise<{ message: string }> {
  return apiRequest("supplier/listings/media/delete/", {
    method: "POST",
    session: "user",
    body: { id },
  });
}

export type SupplierLeadStatus =
  | "SENT"
  | "VIEWED"
  | "ACCEPTED"
  | "QUOTED"
  | "DECLINED"
  | "EXPIRED"
  | "CANCELLED";

export type SupplierLeadCard = {
  id: number;
  status: SupplierLeadStatus;
  category: string;
  event_type: string;
  event_date: string;
  city: string;
  city_id?: number;
  state: string;
  listing_title?: string | null;
  expires_at?: string | null;
  is_expired?: boolean;
  created_at: string;
};

export type SupplierLeadDetail = SupplierLeadCard & {
  customer_decision_status?: string;
  customer_decision_deadline?: string | null;
  request_id: number;
  venue_type: string | null;
  venue?: string;
  venue_pincode?: string;
  guest_count?: number | null;
  request_status?: string;
  quantity?: number;
  item_notes?: string;
  admin_message?: string;
  supplier_message?: string;
  quoted_price?: string | null;
  decline_reason?: string;
  connection?: {
    id: number;
    connected_at?: string;
    agreed_price?: string | null;
    job_done_at?: string | null;
    customer: {
      full_name: string;
      email: string;
      phone: string;
    };
    venue_address?: string;
    landmark?: string;
  } | null;
};

export function searchSupplierLeads(payload?: {
  status?: SupplierLeadStatus;
  state_id?: number;
  city_id?: number;
  page?: number;
  page_size?: number;
}): Promise<Paginated<SupplierLeadCard>> {
  return apiRequest("supplier/leads/search/", {
    method: "POST",
    session: "user",
    body: { page: 1, page_size: 20, ...payload },
  });
}

export function getSupplierLeadDetail(id: number): Promise<SupplierLeadDetail> {
  return apiRequest("supplier/leads/detail/", {
    method: "POST",
    session: "user",
    body: { id },
  });
}

export function acceptSupplierLead(
  id: number,
  message?: string,
): Promise<SupplierLeadDetail> {
  return apiRequest("supplier/leads/accept/", {
    method: "POST",
    session: "user",
    body: { id, ...(message ? { message } : {}) },
  });
}

export function quoteSupplierLead(
  id: number,
  quoted_price: string,
  message?: string,
): Promise<SupplierLeadDetail> {
  return apiRequest("supplier/leads/quote/", {
    method: "POST",
    session: "user",
    body: { id, quoted_price, ...(message ? { message } : {}) },
  });
}

export function declineSupplierLead(
  id: number,
  reason: string,
): Promise<SupplierLeadDetail> {
  return apiRequest("supplier/leads/decline/", {
    method: "POST",
    session: "user",
    body: { id, reason },
  });
}

export function markSupplierLeadDone(id: number): Promise<SupplierLeadDetail> {
  return apiRequest("supplier/leads/mark-done/", {
    method: "POST",
    session: "user",
    body: { id },
  });
}

export type SupplierSubscriptionRecord = {
  id: number;
  plan_id: number;
  plan_name: string;
  status: string;
  source?: string;
  starts_at: string;
  expires_at: string;
  price_paid: string;
  max_active_listings: number;
  created_at: string;
};

export type SupplierSubscriptionStatus = {
  has_active_plan: boolean;
  current: SupplierSubscriptionRecord | null;
  days_left: number;
  listings_used: number;
  listings_limit: number;
  upcoming: SupplierSubscriptionRecord[];
};

export function getSupplierSubscription(): Promise<SupplierSubscriptionStatus> {
  return apiRequest("supplier/subscription/", { session: "user" });
}

export function getSupplierSubscriptionHistory(): Promise<
  SupplierSubscriptionRecord[]
> {
  return apiRequest("supplier/subscription/history/", { session: "user" });
}

export type SupplierPaymentItem = {
  id: number;
  plan_name: string;
  duration_months: number;
  amount: string;
  currency: string;
  status: "CREATED" | "PAID" | "FAILED" | "EXPIRED";
  razorpay_order_id?: string;
  razorpay_payment_id?: string | null;
  invoice_number?: string | null;
  subscription_id?: number | null;
  failure_reason?: string | null;
  paid_at?: string | null;
  created_at: string;
};

export type CreateOrderResponse = {
  payment: SupplierPaymentItem;
  checkout: {
    key: string;
    order_id: string;
    amount: number;
    currency: string;
    name: string;
    description: string;
    prefill?: {
      name?: string;
      email?: string;
      contact?: string;
    };
  };
};

export function createPaymentOrder(
  plan_id: number,
): Promise<CreateOrderResponse> {
  return apiRequest("supplier/payments/create-order/", {
    method: "POST",
    session: "user",
    body: { plan_id },
  });
}

export function verifyPaymentOrder(payload: {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}): Promise<SupplierPaymentItem> {
  return apiRequest("supplier/payments/verify/", {
    method: "POST",
    session: "user",
    body: payload,
  });
}

export function searchSupplierPayments(payload?: {
  status?: "CREATED" | "PAID" | "FAILED" | "EXPIRED";
  page?: number;
  page_size?: number;
}): Promise<Paginated<SupplierPaymentItem>> {
  return apiRequest("supplier/payments/search/", {
    method: "POST",
    session: "user",
    body: { page: 1, page_size: 20, ...payload },
  });
}

export type SupplierInvoice = {
  invoice_number: string;
  invoice_date: string;
  seller: { name: string; address: string; gstin: string };
  buyer: {
    business_name: string;
    owner_name: string;
    address: string;
    city: string;
    email: string;
    phone: string;
  };
  item: {
    description: string;
    period_from: string;
    period_to: string;
  };
  amount: string;
  currency: string;
  note?: string;
  razorpay_payment_id?: string;
  paid_at?: string;
};

export function getPaymentInvoice(id: number): Promise<SupplierInvoice> {
  return apiRequest("supplier/payments/invoice/", {
    method: "POST",
    session: "user",
    body: { id },
  });
}

export type SupplierReviewItem = PublicReviewItem & {
  request_id: number;
  delivered: boolean;
  is_hidden: boolean;
};

export function searchSupplierReviews(payload?: {
  rating?: number;
  page?: number;
  page_size?: number;
}): Promise<Paginated<SupplierReviewItem> & { summary: PublicReviewSummary }> {
  return apiRequest("supplier/reviews/search/", {
    method: "POST",
    session: "user",
    body: { page: 1, page_size: 20, ...payload },
  });
}

export function replySupplierReview(
  id: number,
  reply: string,
): Promise<SupplierReviewItem> {
  return apiRequest("supplier/reviews/reply/", {
    method: "POST",
    session: "user",
    body: { id, reply },
  });
}

export type CatalogPlace = {
  id: number;
  name: string;
  pincode: string;
  state: { id: number; name: string };
  district?: { id: number; name: string } | null;
  taluka?: { id: number; name: string } | null;
  is_active?: boolean;
};

export type CatalogDistrict = { id: number; name: string; state_id: number; is_active?: boolean };

export type CatalogTaluka = {
  district_id?: number;
  id: number;
  name: string;
  state_id: number;
  district_name?: string;
  is_active?: boolean;
};

function parentOptions<T>(path: string, field: string) {
  const cache = new Map<number, Promise<T[]>>();
  return (id: number) => {
    const saved = cache.get(id);
    if (saved) return saved;
    const request = apiRequest<T[]>(path, { method: "POST", body: { [field]: id } })
      .catch(error => {
        cache.delete(id);
        throw error;
      });
    cache.set(id, request);
    return request;
  };
}

export const fetchDistricts = parentOptions<CatalogDistrict>("catalog/districts/", "state_id");
export const fetchTalukaCatalog = parentOptions<CatalogTaluka>("catalog/talukas/", "district_id");

export function fetchParentPlaces(parent: { taluka_id: number } | { district_id: number }) {
  return apiRequest<CatalogPlace[]>("catalog/cities/by-parent/", {
    method: "POST", body: parent,
  });
}

export async function fetchPincodePlaces(pincode: string) {
  const places: CatalogPlace[] = [];
  for (let page = 1; ; page++) {
    const data = await apiRequest<Paginated<CatalogPlace>>("catalog/locations/search/", {
      method: "POST", body: { pincode, page, page_size: 100 },
    });
    places.push(...data.results);
    if (!data.results.length || page >= data.total_pages) break;
  }
  if (places.length) return places;
  const legacy = await lookupPincode(pincode);
  return legacy.results.map(row => ({
    id: row.city_id, name: row.city, pincode, state: { id: row.state_id, name: row.state },
  } as CatalogPlace));
}

export function sendDeactivateAccountOtp(): Promise<{ detail?: string; message?: string }> {
  return apiRequest("account/deactivate/otp/send/", { method: "POST", body: {}, session: "user" });
}

export function confirmDeactivateAccount(otp: string): Promise<{ detail?: string; message?: string }> {
  return apiRequest("account/deactivate/confirm/", { method: "POST", body: { otp }, session: "user" });
}

export function sendDeleteAccountOtp(): Promise<{ detail?: string; message?: string }> {
  return apiRequest("account/delete/otp/send/", { method: "POST", body: {}, session: "user" });
}

export function confirmDeleteAccount(otp: string): Promise<{ detail?: string; message?: string; deletion_scheduled_at?: string }> {
  return apiRequest("account/delete/confirm/", { method: "POST", body: { otp }, session: "user" });
}

export function sendActivateAccountOtp(payload: {
  email: string;
  password: string;
}): Promise<{ detail?: string; message?: string }> {
  return apiRequest("account/activate/otp/send/", { method: "POST", body: payload });
}

export function activateAccount(payload: {
  email: string;
  password: string;
  otp: string;
}): Promise<{ access: string; refresh: string; user: AuthUser }> {
  return apiRequest("account/activate/", { method: "POST", body: payload });
}

export function createSubmissionFeeOrder(
  requestId: number,
): Promise<{ order_id: string; amount: number; currency: string; key_id: string }> {
  return apiRequest("customer/requests/fee/create-order/", {
    method: "POST",
    body: { id: requestId },
    session: "user",
  });
}

export function verifySubmissionFeePayment(payload: {
  id: number;
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}): Promise<{ is_fee_paid?: boolean; status?: string }> {
  return apiRequest("customer/requests/fee/verify/", {
    method: "POST",
    body: payload,
    session: "user",
  });
}
