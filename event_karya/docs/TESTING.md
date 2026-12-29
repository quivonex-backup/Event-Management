# Testing report

24 December 2026. Flutter 3.50.4, version 1.0.0+1. The backend was a local copy
of the Django project with its own demo data, on MariaDB.

## Results

| Check | Result |
|---|---|
| `dart format` | No changes needed |
| `flutter analyze` | No issues |
| Unit and widget tests | 20 of 20 pass |
| Tests against the running backend | 14 of 14 pass. In the last run 13 passed and the review test was skipped, because every demo job already had a review |
| Website API paths against the backend routes | All 99 exist |
| Flutter 3.47.0 (oldest supported) | No analyzer issues, debug run in a browser works |
| Android release APK | Builds, signed with the debug key |

## Tested against the backend

The tests use the app's own API code, not the screens.

- **Sign in:** sign up with email code, wrong code refused, sign in, photo upload
  and delete, change and reset password, sign out ends the session, expired token
  is renewed.
- **Roles:** customers and suppliers get 403 from admin APIs, customers get 403
  from supplier leads, and visitors get 401.
- **Customer and supplier together:** plan, change order, missing pincode
  refused, send, first supplier accepts, customer says no, second supplier is
  asked by itself and quotes, customer accepts, contacts appear, job done.
- **Listings:** draft, photos, cover, order, submit, reject, correct, approve,
  pause, resume, delete.
- **Supplier application:** apply, document upload and delete, reject, approve.
- **Payment:** order, forged signature refused, correct signature starts the
  plan, invoice. A local stand-in replaced Razorpay. **No real payment and no
  Razorpay window was opened.**
- **Reviews, tickets, notifications:** write, reply, hide, attach a file, assign,
  resolve, close, mark read, register and remove a device token.
- **Admin:** all lists, five reports, five exports, block and unblock, request
  notes and edits, plans, catalog, CSV import with row errors.

## Looked at on screen

About 50 pages were opened with real data in a browser build of the same code:
phone (412x900) in light for all three sides and in dark for customers, small
phone (360x640) for suppliers, and tablet width (1100x800) in dark for admins.
A few taps were also made: add to plan, answer a lead, open a supplier, new
category.

Found and fixed: a bottom bar that covered the listing and lead pages, a
missing pincode rule in the supplier form, the empty name after sign up, a
negative answer time, technical wording for missing records, and alignment.

In the browser a listing photo was also uploaded and an invoice PDF downloaded.

## Not tested

- The APK on a phone or emulator. None was available, so this is the first
  thing to do.
- The Razorpay payment window with test keys.
- Push notifications (needs Firebase) and a successful bank check (needs
  RazorpayX). Without RazorpayX the app shows the server's error.
- Choosing files with the camera or gallery, calling, emailing, sharing and
  printing on a device.
- Video upload, announcements, and connecting a supplier by hand as admin.
- iOS. It needs a Mac to build.
