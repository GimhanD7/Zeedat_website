# ZEEDAT frontend design

## Direction

Premium industrial tech: a black and amber editorial hero, condensed headings, pearl browsing sections, restrained borders, yellow actions, and a dark footer. Barlow Condensed and Manrope are bundled locally. The original logo file is preserved; the small-screen header displays its symbol beside a text wordmark.

## Implemented frontend

- `src/components/Brand.jsx`: responsive brand lockup using the original logo symbol.
- `Header.jsx`: desktop links, search shortcut, mobile disclosure menu, Escape dismissal.
- `ProductCard.jsx` and `ProductDialog.jsx`: reusable catalog previews with native modal focus containment, Escape dismissal, and focus restoration.
- `Icon.jsx`: small, consistent SVG interface icons.
- `Footer.jsx`: collection and information navigation.
- `src/layouts/SiteLayout.jsx`: shared page layout and skip link.
- `src/pages/HomePage.jsx`: hero, categories, searchable collection, campaigns, care, FAQs.
- `src/services/catalog.js`: four illustrative records and category/text filtering.
- `src/styles/global.css`: desktop, tablet, mobile, focus, and reduced-motion styles.

The catalog uses concept names and imagery, not verified retail products. No prices, discounts, warranty promises, stock, branch addresses, or contact details are invented. There are no purchases, sign-ins, repair submissions, or database requests. Admin and checkout interfaces remain outside this phase.

## Assets

All image paths are project-local under `frontend/public`:

- `logo/zeedat-original.png`: original user-supplied image recovered from the referenced conversation, unchanged.
- `images/phone-hero.png`: generated cinematic smartphone concept.
- `images/laptop.png`: generated laptop concept.
- `images/audio.png`: generated headphone concept.
- `images/gaming.png`: generated controller concept.

The four concept images were created using the built-in image-generation tool. Originals were copied into the project without modification. These full-resolution PNGs are suitable for design review; create optimized production variants before deployment. Replace concept imagery with verified product assets when the catalog is supplied.

### Generation prompts

Hero: “Use case: product-mockup. Create one photorealistic cinematic image for ZEEDAT technology store homepage. Wide landscape 1536x1024. Two unbranded premium graphite smartphones, one showing rear with three precision camera lenses and one showing front screen with abstract flowing molten amber and orange light, leaning at dynamic slight angles on dark matte black architectural plinth. Phones fill the central-right 70% of frame, entire devices visible. Extremely dark charcoal background, subtle warm amber edge lighting, tactile brushed titanium metal, controlled studio shadows, exquisite luxury electronics advertising quality. Sparse composition, no dust, no sparks, no extra objects. No text, no lettering, no logos, no watermarks. This is illustrative concept hardware, not any real branded model. Color palette black #000000 carbon #141414 amber #F5B82E orange #F4512D. Image will occupy right side of split website hero with live text on left, so no text embedded.”

Catalog prompt template: “Use case: product-mockup. Asset type: ZEEDAT illustrative catalog image. Photorealistic luxury studio product photograph of SUBJECT. Square composition, entire product centered in frame with 18% generous breathing room, warm light gray seamless background #eeede8, subtle real contact shadow. Crisp tactile materials, soft large studio lighting, subtle warm amber edge highlight. No text, no logos, no watermark. Concept hardware only, no identifiable real product model.”

SUBJECT values:

- Laptop: “a single unbranded slim graphite laptop open at 110 degrees, three quarter view, screen displaying abstract amber waves”
- Audio: “a single pair of premium unbranded over-ear black headphones, three quarter view, sculptural padded earcups, brushed aluminum headband”
- Gaming: “a single premium unbranded graphite game controller, three quarter view, precise joystick and button details, no lettering”

## Verification

- Vite production build succeeds.
- Local preview serves the updated frontend successfully.
- Browser checked at desktop and mobile viewport settings.
- Category filters and mobile category navigation update results.
- Unknown search yields an empty state; reset restores four concepts.
- Product dialog opens and dismisses with Escape.
- FAQ disclosure opens its answer.
- Checked page had no broken images, no horizontal overflow, and no captured browser errors.

This is a design preview, not production acceptance testing. Real catalog integration, additional pages, image optimization, and broader accessibility/device testing remain future work. PHP and database functionality were not changed or tested in this frontend phase.
