# Event Karya website integration

The React website uses the Django API under `/api/v1`. The backend contract was checked against [EVENT at a8fd54d](https://github.com/thegauravdhaybar/EVENT/tree/a8fd54d339a1f614283e2673bd4281f7ab29d624). The website and both portals share an account, with separate customer and supplier inboxes.

## Run

Install the locked dependencies with `npm ci`, then use `npm run dev` for local development and `npm run build` for a production bundle. Set `VITE_API_BASE_URL` to the deployed Django API base, including `/api/v1`, or use a same-origin proxy for `/api/v1`. Serve the built site's `index.html` for React routes such as `/venues` and `/customer/requests`.

## API map

Paths below are relative to the API base. The React request client sends request and listing IDs in the JSON payload where Django expects them.

| Area | Django API paths |
| --- | --- |
| Registration and access | `auth/register/otp/send/`, `auth/register/otp/verify/`, `auth/register/`, `auth/login/`, `auth/token/refresh/`, `auth/logout/` |
| Profile and security | `auth/me/`, `auth/me/photo/{upload,delete}/`, `auth/otp/{send,verify}/`, `auth/password/{forgot,reset,change}/` |
| Customer and supplier profiles | `customer/profile/`, `supplier/profile/`, `supplier/kyc-documents/`, `supplier/kyc-documents/{upload,delete}/` |
| Catalog and location | `catalog/{categories,event-types,venue-types,states,cities}/`, `catalog/cities/search/`, `catalog/pincodes/lookup/` |
| Public listing search and reviews | `browse/categories/`, `browse/listings/{search,detail}/`, `browse/reviews/search/` |
| Customer requests and services | `customer/requests/{search,detail,create,update,delete,submit,cancel,confirm,lead-decision,timeline}/`, `customer/requests/items/{add,update,remove}/` |
| Supplier listings and media | `supplier/listings/{search,detail,create,update,delete,submit,pause,resume}/`, `supplier/listings/media/{upload,delete,set-cover,reorder}/` |
| Supplier subscriptions and Razorpay | `subscriptions/plans/`, `supplier/subscription/`, `supplier/subscription/history/`, `supplier/payments/{create-order,verify,search,invoice}/` |
| Supplier workspace | `supplier/dashboard/`, `supplier/leads/{search,detail,accept,decline,quote,mark-done}/` |
| Reviews | `customer/reviews/{search,create}/`, `supplier/reviews/{search,reply}/` |
| Notifications and support | Both `customer/` and `supplier/` expose `notifications/{search,unread-count,mark-read,delete}/`, `notifications/devices/{register,unregister}/`, and `support/tickets/{search,create,detail,reply,close}/` |

## Backend constraints

- Public venues are ordinary listings categorized through the catalog. The website identifies venue categories by name and uses Django keyword search within the selected category. Django accepts one category per search. The venue-type master is available when preparing an event request. Listing capacity, room counts, structured amenities, availability, and dedicated venue meal prices are unavailable.
- Public listing rating and review counts come from Django. Search supports newest and price sorting. Rating filtering and sorting are unavailable.
- Event requests support drafts and preferred listings. Submission requires a future event date, venue pincode, and a preferred supplier for each service. Send ordered `preferred_listing_ids` on items and `acknowledge_sequential: true` on submission. Customers accept or reject pending replies through `lead-decision/`. Supplier contacts are displayed from the authorized connection payload after coordination. Customer confirmation is available after suppliers are contacted and at least one connection exists.
- Supplier checkout uses the amount and identifiers from the Django Razorpay order. Renewal dates come from the subscription API. Customer checkout and supplier payouts are outside the backend flow.

## Notification behaviour

The header polls unread counts every 30 seconds while the tab is visible. Approved suppliers see the combined customer and supplier total. The bell opens the current inbox unless only the other role has unread items. The website uses a count badge and retires known browser push registrations at sign-in. The customer and supplier inboxes link to each other. Billing opens separately at `/supplier/subscription`.

## Supplier bank verification

The supplier KYC screen sends account holder name, account number and IFSC to `supplier/kyc/verify-bank/` only on explicit submission. This can initiate a RazorpayX verification credit. The profile stores the verification flag, registered name, IFSC and final four digits for display. Supplier approval remains independent. Pending responses require a later profile check.

## Supplier document checks

Both website upload forms use `src/lib/kycFile.ts` before calling the existing upload endpoint. Run `node --experimental-strip-types --test tests/kyc-file.test.mjs` with Node 22.18 or later to check file rejection and PDF parsing. Images also use browser decoding and a basic contrast check. Duplicate detection is local to the mounted upload form.

The API returns a file record on upload. The existing supplier profile approval status still controls access. The Django service must independently validate every upload and verify identity and business ownership against a trusted source before approving an applicant. The website cannot enforce this for API or mobile clients. No external verification provider receives files from the website.

## Verification

- Production TypeScript and Vite build passed. Lint ran with existing warnings.
- The configured Django deployment responded to health, event type, venue type, state, category, and listing search checks. It returned HTTP 400 for the unsupported rating sort.
- Headless Chromium verified mobile home and drawer behavior, category selection and browser back, venue keyword URLs, guest portal access, and desktop guest notification access against the live public API.
- Isolated local browser fixtures verified customer confirmation with one connection across two service items, supplier restrictions without an active subscription or approval, and inbox read actions updating the header badge.
- Live authenticated write flows require appropriate test accounts. OTP delivery, real Razorpay payment and invoice completion, and browser push delivery were outside live verification.

## Website files changed in this pass

- Discovery and layout: `src/App.tsx`, `src/pages/website/HomePage.tsx`, `src/pages/website/ServicesPage.tsx`, `src/pages/website/ServiceDetailsPage.tsx`, `src/components/website/WebsiteHeader.tsx`
- Account and portals: `src/pages/website/LoginPage.tsx`, `src/pages/website/RegisterPage.tsx`, `src/pages/website/PackageBuilderPage.tsx`, `src/pages/website/CustomerPortalPage.tsx`, `src/pages/website/SupplierPortalPage.tsx`, `src/context/AuthContext.tsx`
- API and notifications: `src/api/auth.ts`, `src/api/client.ts`, `src/api/platform.ts`, `src/components/website/SupportNotificationsPanel.tsx`, `src/lib/webNotifications.ts`, `public/firebase-messaging-sw.js`
