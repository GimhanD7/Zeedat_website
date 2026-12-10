# Website CMS (Module 14)

Staff edit the website from **Website content** (`#/admin/content`) and **Campaigns and coupons** (`#/admin/promotions`). No one edits React source, and no field accepts HTML, scripts or a free link address.

## What can be edited

| Where | What |
|---|---|
| Content → Homepage | Order, visibility, background and content of every homepage section: main banner, featured products, new arrivals, promotional banners, special offers and the rest |
| Content → Menu and announcement | The bar above the header, extra menu links, the banners in the category menu |
| Content → Footer | Tagline, description, notice, link columns, legal links |
| Content → Contact and social media | Phone, email, WhatsApp, support hours, social profiles, stores |
| Content → Search engines | Page titles and descriptions |
| Content → Media library | Images: upload, description, where each is used, delete when unused |
| Promotions → Campaigns | A banner, announcement or offers that replace the normal ones between two dates |
| Promotions → Coupons | Codes: percentage or amount, minimum spend, dates, limits |
| Products → Categories (Module 12) | Category visibility: a hidden category leaves the menu, shop and homepage |

## One definition for every form

`config/content.js` describes each document as a list of typed fields. Three things read it, so they can't drift apart:

1. `admin/content/ContentFields.jsx` draws the form.
2. `utils/content.js` cleans and checks values (`cleanDocument`, `validateDocument`). Error keys are the ids of the controls, so a summary link can focus the field.
3. The PHP API reads the same rules from `backend/config/contracts.json`, written by `npm run contracts` (a test fails when the file is out of date).

To add a field, add it to `config/content.js` and read it in the storefront component. To add a homepage section type, add it to `SECTION_TYPES` and to `components/home/registry.js`.

**Safety rules**

- Text is plain text. React escapes it, and nothing uses `dangerouslySetInnerHTML`.
- Links are chosen from a list (`LINK_TARGETS`) and stored as `{ route, ... }`. `hrefFor` builds the address. A `javascript:` or outside link can't be stored.
- Social profiles must be `https://` addresses on that platform's own domain.
- Images come from the media library and need a description.
- Unknown fields are dropped when a document is saved.

## Draft, preview, publish

A document has a published version and, when someone has saved changes, a draft.

- **Save draft** keeps the work and changes nothing on the site. A draft may be incomplete.
- **Preview** shows the unsaved form in a frame (`#/admin/preview`), at desktop or phone width, with links turned off. The content is passed with `postMessage` and accepted from the same origin only.
- **Publish** checks everything, asks for confirmation and replaces the published version. It needs `content.publish`, which the proposed **Content editor** role does not have.
- **Discard draft** goes back to the published version.

Every save sends the document's `version`. If someone else saved first, the API answers 409 and the editor keeps the person's work on screen.

## Campaigns

A campaign is a draft, then scheduled. Its dates decide whether it is *Scheduled*, *Running* or *Ended*; nobody has to switch it on. Dates are Sri Lanka time. `withCampaigns()` places running campaigns over the published content. Two scheduled campaigns may not change the same part at the same time (`campaignClash`). A campaign never sets a price: promotional prices and their dates belong to the product.

## How the storefront reads content

`store/siteStore.js` starts from the files in `config/` and `content/` (`DEFAULT_DOCUMENTS`). `apply(documents, campaigns)` puts newer documents over them. Header, footer, homepage, contact pages and `hooks/useSeo.js` read that store, so the site still works when the CMS can't be reached. `GET /site` fills it at start-up, when someone leaves the admin, and when a visitor returns to a tab left open for 10 minutes.

Search engines mostly see the homepage's title and description while the site uses `#/` addresses. The per-page settings still apply to browser tabs and bookmarks.

## Tests

`tests/content.test.js` covers the schema, links, cleaning, validation, campaigns, coupons and the defaults. The browser check covers editing, pickers, preview, publish, campaigns, coupons and phone widths.

## To confirm with the owner

- Roles allowed to publish content and to manage promotions.
- Real contact details, hours, stores and social profiles. All are empty.
- Coupon rules: whether codes may be combined with promotional prices (proposed: yes, one code per order).
