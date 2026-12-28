/// Every backend path the app calls, relative to the API base. Ids are never
/// part of a path: they travel in the JSON body.
abstract final class ApiPaths {
  static const health = 'health/';

  // Accounts
  static const registerOtpSend = 'auth/register/otp/send/';
  static const registerOtpVerify = 'auth/register/otp/verify/';
  static const register = 'auth/register/';
  static const login = 'auth/login/';
  static const refresh = 'auth/token/refresh/';
  static const logout = 'auth/logout/';
  static const me = 'auth/me/';
  static const photoUpload = 'auth/me/photo/upload/';
  static const photoDelete = 'auth/me/photo/delete/';
  static const passwordChange = 'auth/password/change/';
  static const passwordForgot = 'auth/password/forgot/';
  static const passwordReset = 'auth/password/reset/';
  static const otpSend = 'auth/otp/send/';
  static const otpVerify = 'auth/otp/verify/';
  static const customerProfile = 'customer/profile/';

  // Catalog and browse
  static const categories = 'catalog/categories/';
  static const eventTypes = 'catalog/event-types/';
  static const venueTypes = 'catalog/venue-types/';
  static const states = 'catalog/states/';
  static const districts = 'catalog/districts/';
  static const talukas = 'catalog/talukas/';
  static const citiesByParent = 'catalog/cities/by-parent/';
  static const citySearch = 'catalog/cities/search/';
  static const pincodeLookup = 'catalog/pincodes/lookup/';
  static const locationSearch = 'catalog/locations/search/';
  static const browseCategories = 'browse/categories/';
  static const browseListings = 'browse/listings/search/';
  static const browseListing = 'browse/listings/detail/';
  static const browseReviews = 'browse/reviews/search/';
  static const publicPlans = 'pub/subscription/plans/';

  // Customer
  static const requests = 'customer/requests/search/';
  static const requestCreate = 'customer/requests/create/';
  static const requestDetail = 'customer/requests/detail/';
  static const requestUpdate = 'customer/requests/update/';
  static const requestDelete = 'customer/requests/delete/';
  static const requestSubmit = 'customer/requests/submit/';
  static const requestCancel = 'customer/requests/cancel/';
  static const requestConfirm = 'customer/requests/confirm/';
  static const requestDecision = 'customer/requests/lead-decision/';
  static const requestTimeline = 'customer/requests/timeline/';
  static const itemAdd = 'customer/requests/items/add/';
  static const itemUpdate = 'customer/requests/items/update/';
  static const itemRemove = 'customer/requests/items/remove/';
  static const customerReviews = 'customer/reviews/search/';
  static const customerReviewCreate = 'customer/reviews/create/';

  // Supplier
  static const supplierDashboard = 'supplier/dashboard/';
  static const supplierProfile = 'supplier/profile/';
  static const kycDocuments = 'supplier/kyc-documents/';
  static const kycUpload = 'supplier/kyc-documents/upload/';
  static const kycDelete = 'supplier/kyc-documents/delete/';
  static const verifyBank = 'supplier/kyc/verify-bank/';
  static const listings = 'supplier/listings/search/';
  static const listingCreate = 'supplier/listings/create/';
  static const listingDetail = 'supplier/listings/detail/';
  static const listingUpdate = 'supplier/listings/update/';
  static const listingDelete = 'supplier/listings/delete/';
  static const listingSubmit = 'supplier/listings/submit/';
  static const listingPause = 'supplier/listings/pause/';
  static const listingResume = 'supplier/listings/resume/';
  static const mediaUpload = 'supplier/listings/media/upload/';
  static const mediaDelete = 'supplier/listings/media/delete/';
  static const mediaCover = 'supplier/listings/media/set-cover/';
  static const mediaReorder = 'supplier/listings/media/reorder/';
  static const leads = 'supplier/leads/search/';
  static const leadDetail = 'supplier/leads/detail/';
  static const leadAccept = 'supplier/leads/accept/';
  static const leadQuote = 'supplier/leads/quote/';
  static const leadDecline = 'supplier/leads/decline/';
  static const leadDone = 'supplier/leads/mark-done/';
  static const plans = 'subscriptions/plans/';
  static const subscription = 'supplier/subscription/';
  static const subscriptionHistory = 'supplier/subscription/history/';
  static const paymentOrder = 'supplier/payments/create-order/';
  static const paymentVerify = 'supplier/payments/verify/';
  static const payments = 'supplier/payments/search/';
  static const invoice = 'supplier/payments/invoice/';
  static const supplierReviews = 'supplier/reviews/search/';
  static const supplierReviewReply = 'supplier/reviews/reply/';

  // Notifications and support exist once per role: customer, supplier, admin.
  static String unreadCount(String role) => '$role/notifications/unread-count/';
  static String notifications(String role) => '$role/notifications/search/';
  static String markRead(String role) => '$role/notifications/mark-read/';
  static String deleteNotifications(String role) =>
      '$role/notifications/delete/';
  static String registerDevice(String role) =>
      '$role/notifications/devices/register/';
  static String unregisterDevice(String role) =>
      '$role/notifications/devices/unregister/';
  static String tickets(String role) => '$role/support/tickets/search/';
  static String ticketCreate(String role) => '$role/support/tickets/create/';
  static String ticketDetail(String role) => '$role/support/tickets/detail/';
  static String ticketReply(String role) => '$role/support/tickets/reply/';
  static String ticketClose(String role) => '$role/support/tickets/close/';

  // Admin
  static const adminDashboard = 'admin/dashboard/';
  static const adminUsers = 'admin/users/search/';
  static const adminUser = 'admin/users/detail/';
  static const adminUserBlock = 'admin/users/block/';
  static const adminUserUnblock = 'admin/users/unblock/';
  static const adminSuppliers = 'admin/suppliers/search/';
  static const adminSupplier = 'admin/suppliers/detail/';
  static String adminSupplierAction(String action) =>
      'admin/suppliers/$action/';
  static const adminListings = 'admin/listings/search/';
  static const adminListing = 'admin/listings/detail/';
  static String adminListingAction(String action) => 'admin/listings/$action/';
  static const adminRequests = 'admin/requests/search/';
  static const adminRequestCounts = 'admin/requests/counts/';
  static const adminRequest = 'admin/requests/detail/';
  static const adminRequestAssign = 'admin/requests/assign/';
  static const adminRequestUpdate = 'admin/requests/update/';
  static const adminRequestStatus = 'admin/requests/change-status/';
  static const adminRequestNote = 'admin/requests/notes/add/';
  static const adminSuggest = 'admin/requests/suggest-suppliers/';
  static const adminSendLeads = 'admin/requests/send-to-suppliers/';
  static const adminConnect = 'admin/requests/connect/';
  static const adminPlans = 'admin/subscriptions/plans/';
  static const adminSubscriptions = 'admin/subscriptions/search/';
  static String adminSubscriptionAction(String action) =>
      'admin/subscriptions/$action/';
  static const adminPayments = 'admin/payments/search/';
  static const adminPayment = 'admin/payments/detail/';
  static const adminReviews = 'admin/reviews/search/';
  static const adminReviewHide = 'admin/reviews/hide/';
  static const adminTicketAssign = 'admin/support/tickets/assign/';
  static const adminTicketStatus = 'admin/support/tickets/change-status/';
  static const adminBroadcast = 'admin/notifications/broadcast/';
  static const adminAudit = 'admin/audit-logs/search/';
  static const adminReports = 'admin/reports/list/';

  /// Master data: categories, event-types, venue-types, states, districts,
  /// talukas, cities, pincodes.
  static String adminCatalog(String kind, [String? action]) =>
      action == null ? 'admin/catalog/$kind/' : 'admin/catalog/$kind/$action/';
}
