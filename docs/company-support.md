# Company and support pages (Module 10)

Company, support, policy and brand pages, the contact form, store information and the shared footer. No business detail or policy is invented: unknown values show "To be confirmed".

## Publishing confirmed details

| What | Where |
|---|---|
| Email, phone, WhatsApp, support hours, social profiles, stores | Admin → Website content → Contact and social media ([cms.md](cms.md)) |
| The built-in version, used when the API can't be reached | `frontend/src/config/company.js` (all empty) and `VITE_WHATSAPP_NUMBER` |
| Map provider | `VITE_MAP_PROVIDER` (`openstreetmap` or `google`), plus `VITE_GOOGLE_MAPS_KEY` for Google |
| Policy text | `content/policies.js`: add `body` to each section, then set `effectiveDate` |
| Questions, about and support copy | `content/faq.js`, `content/company.js` |

- Files and `VITE_*` values need a rebuild, and everything in them is public. The admin needs none.
- Malformed values (a wrong phone format, a social link on another domain, incomplete hours) stay "To be confirmed" instead of becoming broken links.
- `tests/company.test.js` asserts that these values are empty. Update its first test when the first real detail goes in.
- Have the privacy policy, terms, returns and warranty reviewed by a lawyer before publishing.

## Routes

| Route | Page |
|---|---|
| `#/info/about`, `contact`, `stores`, `faq`, `support` | Company and support pages |
| `#/info/delivery`, `warranty`, `returns`, `privacy`, `terms` | Policy outlines |
| `#/info/contact?topic=` | Contact form with the topic chosen (`infoHref('contact', { topic })`) |
| `#/brands`, `#/brands/:slug` | Brand directory and brand pages |

`#/info/returns-warranty` (the earlier combined page) forwards to `returns`. Pages are lazy-loaded. `infoPages` in `config/footer.js` is the page list, and the footer is built from it.

## Files

| Area | Files |
|---|---|
| Pages | `pages/company/InfoPages.jsx`, `pages/company/BrandPages.jsx` |
| Components | `components/company/CompanyParts.jsx` (`ContactChannels`, `BusinessHours`, `SocialLinks`, `StoreCard`, `StoreMap`), `components/company/ContactForm.jsx` |
| Services | `services/companyService.js`, `contactService.js`, `brandService.js` |
| Utilities | `utils/maps.js`, `utils/faqSearch.js`, `utils/whatsapp.js` (`whatsappGeneralHref`) |
| Styles | `styles/company.css` (`co-` prefix), `styles/footer.css` |

## Behaviour

- **Contact form:** topic, name, email, optional phone, optional order or repair reference, message. It is not connected, so after a valid submit it says the message was not sent and keeps the text.
- **Policies:** each section is either factual text about how the site works or an outline of what it will cover. A page is labelled as an outline until every section has text and an effective date is set.
- **Privacy page:** lists what the site stores on the device. Update it whenever a module adds or changes browser storage.
- **Maps:** nothing loads from the provider until the visitor presses "Show map", which names the provider first. The frame is sandboxed. Without a provider, only a directions link is shown.
- **Social links:** plain text links, with no third-party icons or scripts.
- **Brands:** the directory lists the store's brands. While the records are samples, it says it does not confirm which brands ZEEDAT sells.
- **Footer:** rendered once by `MainLayout` on every page. Four link columns, contact details and social links once confirmed, and the legal row.

## Contact form contract (not built)

`POST /contact` with `{ topic, name, email, phone, reference, message }`:
- CSRF token, rate limiting and spam protection.
- Validate again on the server, and never put user input into mail headers.
- After connecting it, set `CONTACT_CONNECTED` and change the result message in `ContactForm`.

If the site adds a Content Security Policy, allow the chosen map host in `frame-src`.

## Tests

- `tests/company.test.js` (12 tests): no invented details, copy rules, configuration parsing, stores, maps, footer coverage, links, policies, question search, contact form and brands.
- Browser check (93 steps at 1280, 390 and 360px). It includes a second build with example contact details, stores and a map provider to prove the configured state.
