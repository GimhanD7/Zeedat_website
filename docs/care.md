# ZEEDAT Care (Module 09)

Repair and technical service pages, a booking form, status tracking and the account's service history. Since Module 17 requests, photos and tracking go through the PHP API ([integration.md](integration.md)); a sample build simulates them. No repair price, turnaround time, guarantee, opening hour or address is stated; each reads "to be confirmed".

## Routes

| Route | Page | Link helper |
|---|---|---|
| `#/repairs` | Overview: services, workflow, questions, tracking shortcut | `repairsHref()` |
| `#/repairs/mobile-phones`, `laptops`, `desktop-computers`, `hardware-upgrades` | Service pages | `careServiceHref(slug)` |
| `#/repairs/book?device=&service=` | Booking form; the query preselects answers | `repairBookingHref({ device, service })` |
| `#/repairs/requested/:reference` | Repair reference number and summary | `repairRequestedHref(ref)` |
| `#/repairs/track?reference=` | Status tracking | `repairTrackingHref(ref)` |
| `#/account/repairs` | Service history (signed in) | `accountHref('repairs')` |

The pages are lazy-loaded. Unknown services show the not-found page.

## Files

| Area | Files |
|---|---|
| Workflow and form options | `config/care.js` (the only place stages are defined; `config/account.js` re-exports them) |
| Page copy and questions | `content/care.js` (CMS-shaped; wording is tested) |
| Mock data | `mocks/careData.js` (placeholder brands and models, sample requests) |
| Service boundary | `services/careService.js` |
| Utilities | `utils/repairView.js`, `utils/dates.js` (Sri Lanka calendar dates), `utils/attachments.js`, `utils/whatsapp.js` (`whatsappSupportHref`) |
| Components | `components/care/CareParts.jsx`, `components/care/ImageAttachments.jsx` |
| Pages | `pages/care/CarePages.jsx`, `pages/care/RequestPages.jsx`, `RepairsPage` in `pages/account/OrderPages.jsx` |
| Styles | `styles/care.css` (`cr-` prefix) |

## Workflow

Request Received → Device Inspection → Quotation Pending → Customer Approval → Repair In Progress → Ready for Collection → Completed.

A cancelled request shows the stages it reached, then Cancelled. A sent quotation appears in tracking and in the service history. The customer answers by contacting ZEEDAT, and staff record the answer in the admin. There are no approve or decline buttons yet.

## Booking form

- **Device:** type, then brand and model. "Isn't listed" options open text fields. Changing the device clears the answers that depended on it.
- **Service:** repair or hardware upgrade. Upgrades are offered for laptops and desktops only.
- **Problem:** a topic list for the device and service, and a description of 20 to 1,000 characters.
- **Images:** optional, up to 3, JPG/PNG/WebP, 5 MB each. These are form limits, not policy. Files are previewed locally and can be removed. They are uploaded with the request, stored privately and visible to staff only.
- **Appointment request:** a preferred date, an optional second date and a time of day. No clock times are offered, because opening hours are unconfirmed. The 180-day range only catches typing mistakes.
- **Contact:** name, Sri Lankan phone number and email. Signed-in customers' details are filled in.

## Privacy

- Tracking needs the reference **and** the phone number or email on the request. Wrong details always give the same message.
- The contact detail is never put in the URL, and tracking results never repeat it.
- Form answers stay in component memory. The confirmation keeps a minimal copy in this tab's `sessionStorage` (`zeedat.repair-confirmations.v1`) without name, phone, email, description or images.
- WhatsApp links carry only the service name and reference.

## WhatsApp

`CareSupport` shows "Contact number to be confirmed" until `VITE_WHATSAPP_NUMBER` is set at build time. It then becomes a click-to-chat link.

## API

`GET /care/devices`, `POST /care/requests` (multipart with photos), `POST /care/track` and `GET /account/repairs`: see [api.md](api.md). The server validates every field again, creates the reference, checks real image types and sizes, and stores photos outside the web root. Photos keep their camera data (EXIF) for now.

## Sample build

- Track `REPAIR-SAMPLE-0142` with `customer@example.com`.
- Requests sent in the preview can be tracked until the page is reloaded.
- Requests sent while signed in also join the sample account's service history until reload.

## Tests

- `tests/care.test.js` (14 tests): workflow, sample data, copy rules, form options, validation, dates, images, request body, tracking, privacy, service history and links.
- Browser check (67 steps, headless Edge at 1280, 820, 390 and 360px).
