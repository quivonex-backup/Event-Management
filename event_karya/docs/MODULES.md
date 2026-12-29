# Modules

## Done

**Sign in and account:** sign up with email code, sign in, forgot, reset and
change password, email verification, automatic token renewal, sign out, profile,
photo upload and delete, light and dark theme.

**Customer:** home, categories, event types, search by place, price and event
type, listing details with photos and video, reviews, shortlist and compare (on
the phone), three-step planner with several services and an order of preferred
suppliers, drafts, sending, event list, timeline, accepting or rejecting a
supplier, contact details after confirmation, cancelling, writing reviews,
wedding ideas, invitation cards, notifications, help tickets.

**Supplier:** application, dashboard, business profile, documents, bank check,
listings (create, edit, delete, photos, video, order, cover, submit, pause,
resume), leads (accept, quote, decline, mark done), plans, buying and renewing
with Razorpay, payments, invoice PDF, reviews with replies, notifications,
help tickets.

**Admin:** dashboard, supplier review, listing review, requests (assign, edit,
status, notes, suggestions, asking and connecting suppliers), users (block and
unblock), plans, subscriptions, payments, reviews, tickets, announcements,
activity log, five reports, CSV exports, categories, event types, venue types,
states, districts, talukas, cities, pincodes, CSV import.

## Needs something from the backend or its settings

| Feature | What is missing |
|---|---|
| Account deletion | No API. The app sends a help ticket. The app stores normally ask for a deletion route, so plan this before publishing |
| Shortlist and compare on every device | No API. They are kept on the phone |
| Venue capacity, amenities, free dates | No fields. The app keeps details in the description, in the format the website uses |
| Sort or filter by rating | The listing search does not support it |
| Online payment by customers | The backend takes payments only for supplier plans |
| Push notifications | A Firebase service account on the server and the `FIREBASE_*` values in the app |
| Bank check | `RAZORPAYX_KEY_ID`, `RAZORPAYX_KEY_SECRET` and `RAZORPAYX_ACCOUNT_NUMBER` on the server. They are not in the backend's `.env.example` |
| Marathi and Hindi | The website uses a Google Translate widget, which an app cannot. The app is in English |
| Long district and taluka lists | The API returns at most 200 rows |

## Backend points to check

They were found while reading the code. Nothing was changed.

1. `accounts/bank_verification.py` marks a bank account as verified when the
   check is "completed", even if the result says the account is invalid.
2. When a draft service gets another listing, the estimated total still uses the
   old one. The app avoids this by removing the service and adding it again.
