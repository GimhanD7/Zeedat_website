import { useState } from 'react';
import { Heart, Menu, RotateCcw, SearchX, ShoppingBag, SlidersHorizontal, WifiOff, ArrowRight } from 'lucide-react';
import {
  Container, Section, Grid, Col, Stack, Cluster, Heading, Eyebrow, Text, Button, IconButton,
  TextField, TextArea, Select, SearchField, Checkbox, ChoiceGroup, PasswordField, ErrorSummary, Badge, PromoTag, Price, ProductCard, Breadcrumbs,
  Modal, Drawer, Toaster, toast, Skeleton, SkeletonText, ProductCardSkeleton, LoadingRegion, EmptyState, ErrorState,
  ResponsiveImage, ImagePlaceholder, DiagonalAccent,
} from '../components/ui/index.js';
import { sampleProducts, priceFormattingFixtures, sampleBreadcrumbs, sampleCategoryOptions } from '../mocks/designSystemSamples.js';

const sections = [
  ['brand', 'Brand'], ['colour', 'Colour'], ['typography', 'Typography'], ['spacing', 'Spacing & shape'],
  ['grid', 'Grid'], ['buttons', 'Buttons'], ['forms', 'Forms'], ['badges', 'Badges'],
  ['product-cards', 'Product cards'], ['imagery', 'Imagery & accents'], ['breadcrumbs', 'Breadcrumbs'], ['overlays', 'Modal & drawer'],
  ['toasts', 'Toasts'], ['skeletons', 'Skeletons'], ['states', 'Empty & error'], ['focus', 'Focus'],
];

const palette = [
  ['Black', '--color-black', '#000000', 'Campaign backgrounds, logo field'],
  ['Carbon', '--color-carbon', '#141414', 'Body text, secondary buttons, toasts'],
  ['Yellow', '--color-yellow', '#F5DD35', 'Primary actions, highlights'],
  ['Amber', '--color-amber', '#F5B82E', 'Primary hover, supporting accent'],
  ['Orange', '--color-orange', '#F4512D', 'Promotions and focus rings only'],
  ['White', '--color-white', '#FFFFFF', 'Shopping surfaces'],
  ['Pearl', '--color-pearl', '#FAFAF5', 'Alternate light surface'],
  ['Silver', '--color-silver', '#B9BABD', 'Strong borders, muted text on dark'],
];

const support = [
  ['Stone 700', '--color-stone-700', 'Muted text on light'],
  ['Stone 300', '--color-stone-300', 'Default borders'],
  ['Stone 100', '--color-stone-100', 'Subtle fills, hover'],
  ['Graphite', '--color-graphite', 'Raised surface on black'],
  ['Orange ink', '--color-orange-ink', 'Errors, sale price text'],
];

const typeScale = [
  ['display', 'Display', 'Connecting you, always'],
  ['h1', 'Heading 1', 'Built for every day'],
  ['h2', 'Heading 2', 'Smartphones and computers'],
  ['h3', 'Heading 3', 'Gaming accessories'],
  ['h4', 'Heading 4', 'Repair services'],
];

const spaceScale = [1, 2, 3, 4, 6, 8, 12, 16, 24];

function ShowcaseBlock({ id, title, description, tone = 'light', children }) {
  return (
    <Section id={id} tone={tone} compact className="ds-block" aria-labelledby={`${id}-title`}>
      <Container>
        <div className="ds-block__head">
          <Heading as="h2" size="h3" id={`${id}-title`}>{title}</Heading>
          {description && <Text variant="small" className="ds-block__desc">{description}</Text>}
        </div>
        {children}
      </Container>
    </Section>
  );
}

function Specimen({ label, children, className }) {
  return (
    <figure className={`ds-specimen ${className || ''}`}>
      <div className="ds-specimen__stage">{children}</div>
      <figcaption className="zd-caption">{label}</figcaption>
    </figure>
  );
}

export default function ShowcasePage() {
  const [modalOpen, setModalOpen] = useState(false);
  const [drawerSide, setDrawerSide] = useState(null);
  const [search, setSearch] = useState('');
  const [submitted, setSubmitted] = useState(null);
  const [category, setCategory] = useState('');
  const [fulfilment, setFulfilment] = useState('delivery');
  const [loadingCards, setLoadingCards] = useState(false);
  const [saving, setSaving] = useState(false);
  const [email, setEmail] = useState('');
  const [emailTouched, setEmailTouched] = useState(false);
  const emailError = emailTouched && !/^\S+@\S+\.\S+$/.test(email) ? 'Enter an email address like name@example.com.' : null;

  function simulateSave() {
    setSaving(true);
    setTimeout(() => { setSaving(false); toast.success('Saved', { message: 'Loading state finished.' }); }, 1500);
  }

  function showCardSkeletons() {
    setLoadingCards(true);
    setTimeout(() => setLoadingCards(false), 2000);
  }

  return (
    <>
      <a className="skip-link" href="#ds-main">Skip to content</a>
      <header className="ds-topbar zd-tone-dark">
        <Container className="ds-topbar__inner">
          <Cluster gap="var(--space-3)">
            <span className="ds-topbar__mark">ZEE<span>DAT</span></span>
            <Badge variant="neutral">Design system</Badge>
          </Cluster>
          <Badge variant="outline" className="ds-topbar__dev">Development only · not shipped</Badge>
        </Container>
      </header>

      <div className="ds-layout">
        <nav className="ds-nav" aria-label="Showcase sections">
          <ol>{sections.map(([id, label]) => <li key={id}><a href={`#${id}`}>{label}</a></li>)}</ol>
        </nav>

        <main id="ds-main" className="ds-main">
          <ShowcaseBlock id="brand" tone="dark" title="Brand" description="The original logo, displayed unmodified on its native black field. The diagonal strokes of its Z inform the angled cut used on promotional tags.">
            <Grid rowGap="var(--space-8)">
              <Col span={12} md={5} lg={4}>
                <div className="ds-logo-frame"><img src="/logo/zeedat-original.png" alt="ZEEDAT logo: Connecting you, always." width="2048" height="2048" /></div>
              </Col>
              <Col span={12} md={7} lg={8}>
                <Stack gap="var(--space-6)">
                  <Eyebrow className="zd-accent">Premium industrial tech</Eyebrow>
                  <Heading as="p" size="display">Connecting you, <span className="zd-accent">always.</span></Heading>
                  <Text variant="lead">Black for campaigns, white for shopping. Yellow marks the action; orange appears only for promotions.</Text>
                  <ul className="ds-rules">
                    <li>Keep the logo's proportions, colours and black background. Do not recolour, crop or add effects.</li>
                    <li>Radii 4–8px. Shadows only on floating layers (modal, drawer, toast).</li>
                  </ul>
                </Stack>
              </Col>
            </Grid>
          </ShowcaseBlock>

          <ShowcaseBlock id="colour" title="Colour" description="Brand palette from tokens.css. Support shades are derived for borders and accessible text; they never replace brand colours.">
            <div className="ds-swatches">
              {palette.map(([name, token, hex, role]) => (
                <div className="ds-swatch" key={token}>
                  <span className="ds-swatch__chip" style={{ background: `var(${token})` }} />
                  <strong>{name}</strong><code>{hex}</code><code>{token}</code><span className="zd-caption">{role}</span>
                </div>
              ))}
            </div>
            <Heading as="h3" size="h4" className="tw:mt-10 tw:mb-4">Support shades</Heading>
            <div className="ds-swatches ds-swatches--small">
              {support.map(([name, token, role]) => (
                <div className="ds-swatch" key={token}>
                  <span className="ds-swatch__chip" style={{ background: `var(${token})` }} />
                  <strong>{name}</strong><code>{token}</code><span className="zd-caption">{role}</span>
                </div>
              ))}
            </div>
          </ShowcaseBlock>

          <ShowcaseBlock id="typography" tone="pearl" title="Typography" description="Barlow Condensed for headings, Manrope for body. Heading sizes are fluid between 360px and 1280px. Visual size is independent of the semantic level.">
            <Stack gap="var(--space-6)">
              {typeScale.map(([size, label, sample]) => (
                <div className="ds-type-row" key={size}>
                  <code className="ds-type-row__label">{label}<br />--text-{size}</code>
                  <Heading as="p" size={size}>{sample}</Heading>
                </div>
              ))}
              <div className="ds-type-row"><code className="ds-type-row__label">Eyebrow</code><Eyebrow>New arrivals · Computers</Eyebrow></div>
              <div className="ds-type-row"><code className="ds-type-row__label">Lead 18px</code><Text variant="lead">Phones, laptops and the accessories that connect them, chosen for everyday use.</Text></div>
              <div className="ds-type-row"><code className="ds-type-row__label">Body 16px</code><Text>Body copy is set in Manrope at 16px with a 1.6 line height for comfortable reading on every screen.</Text></div>
              <div className="ds-type-row"><code className="ds-type-row__label">Small 14px</code><Text variant="small">Supporting copy, form labels and buttons.</Text></div>
              <div className="ds-type-row"><code className="ds-type-row__label">Caption 12px</code><Text variant="caption">Metadata, timestamps and image credits.</Text></div>
              <div className="ds-type-row"><code className="ds-type-row__label">Link</code><Text><a className="zd-link" href="#typography">Inline text link</a> within a sentence.</Text></div>
            </Stack>
          </ShowcaseBlock>

          <ShowcaseBlock id="spacing" title="Spacing & shape" description="4px base unit. Radii stay between 4px and 8px. Elevation is reserved for layers that float above the page.">
            <Grid rowGap="var(--space-10)">
              <Col span={12} lg={6}>
                <Heading as="h3" size="h4" className="tw:mb-4">Spacing scale</Heading>
                <Stack gap="var(--space-2)">
                  {spaceScale.map(step => (
                    <div className="ds-space-row" key={step}>
                      <code>--space-{step}</code>
                      <span className="ds-space-row__bar" style={{ width: `var(--space-${step})` }} />
                      <span className="zd-caption">{step * 4}px</span>
                    </div>
                  ))}
                </Stack>
              </Col>
              <Col span={12} lg={6}>
                <Heading as="h3" size="h4" className="tw:mb-4">Radius and elevation</Heading>
                <div className="ds-shapes">
                  {['sm', 'md', 'lg'].map(size => <Specimen key={size} label={`--radius-${size}`}><span className="ds-shape" style={{ borderRadius: `var(--radius-${size})` }} /></Specimen>)}
                  <Specimen label="--shadow-raised"><span className="ds-shape ds-shape--white" style={{ boxShadow: 'var(--shadow-raised)' }} /></Specimen>
                  <Specimen label="--shadow-overlay"><span className="ds-shape ds-shape--white" style={{ boxShadow: 'var(--shadow-overlay)' }} /></Specimen>
                </div>
              </Col>
            </Grid>
          </ShowcaseBlock>

          <ShowcaseBlock id="grid" tone="pearl" title="12-column grid" description="12 columns at every size. Gutters grow from 16px to 24px and page margins from 20px to 48px. Spans fall back from desktop to tablet to mobile.">
            <div className="ds-grid-demo" aria-hidden="true">
              <Grid>{Array.from({ length: 12 }, (_, index) => <Col key={index} span={1} className="ds-grid-demo__col">{index + 1}</Col>)}</Grid>
            </div>
            <Grid className="tw:mt-6">
              <Col span={12} md={8} lg={6} className="ds-grid-cell">span 12 · md 8 · lg 6</Col>
              <Col span={12} md={4} lg={6} className="ds-grid-cell">span 12 · md 4 · lg 6</Col>
              <Col span={6} md={4} lg={3} className="ds-grid-cell">6 · 4 · 3</Col>
              <Col span={6} md={4} lg={3} className="ds-grid-cell">6 · 4 · 3</Col>
              <Col span={12} md={4} lg={6} className="ds-grid-cell">12 · 4 · 6</Col>
              <Col span={12} md={6} startMd={4} lg={4} startLg={5} className="ds-grid-cell ds-grid-cell--offset">offset: md starts col 4 · lg starts col 5</Col>
            </Grid>
          </ShowcaseBlock>

          <ShowcaseBlock id="buttons" title="Buttons" description="One primary (yellow) action per view. Secondary for supporting actions, outline and ghost for low emphasis. Minimum height 44px except the compact size.">
            <Stack gap="var(--space-8)">
              <Cluster gap="var(--space-3)">
                <Button>Primary</Button>
                <Button variant="secondary">Secondary</Button>
                <Button variant="outline">Outline</Button>
                <Button variant="ghost">Ghost</Button>
              </Cluster>
              <Cluster gap="var(--space-3)">
                <Button size="sm">Small</Button>
                <Button>Medium</Button>
                <Button size="lg" iconEnd={<ArrowRight size={18} aria-hidden="true" />}>Large with icon</Button>
                <Button variant="outline" iconStart={<ShoppingBag size={18} aria-hidden="true" />}>Leading icon</Button>
              </Cluster>
              <Cluster gap="var(--space-3)">
                <Button disabled>Disabled</Button>
                <Button variant="secondary" loading={saving} onClick={simulateSave}>{saving ? 'Saving' : 'Click to load'}</Button>
                <Button href="#buttons" variant="outline">Link styled as button</Button>
                <IconButton label="Add to wishlist" icon={<Heart size={20} />} outline />
                <IconButton label="Open menu" icon={<Menu size={20} />} />
              </Cluster>
              <div className="tw:max-w-sm"><Button block>Full width</Button></div>
            </Stack>
          </ShowcaseBlock>

          <Section tone="dark" compact aria-label="Buttons on dark campaign surface">
            <Container>
              <Eyebrow className="zd-accent">On black</Eyebrow>
              <Cluster gap="var(--space-3)">
                <Button>Primary</Button>
                <Button variant="secondary">Secondary</Button>
                <Button variant="outline">Outline</Button>
                <Button variant="ghost">Ghost</Button>
                <IconButton label="Filters" icon={<SlidersHorizontal size={20} />} outline />
              </Cluster>
            </Container>
          </Section>

          <ShowcaseBlock id="forms" tone="pearl" title="Forms" description="Visible labels, hints and errors linked with aria-describedby. Inputs are 16px so phones do not zoom on focus. Selects are native for full keyboard and mobile support.">
            <Grid rowGap="var(--space-8)">
              <Col span={12} md={6}>
                <Stack gap="var(--space-6)">
                  <TextField label="Full name" autoComplete="name" placeholder="As shown on your ID" />
                  <TextField label="Email" type="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)}
                    onBlur={() => setEmailTouched(true)} hint="Leave the field to validate." error={emailError} />
                  <TextField label="Phone" type="tel" optional autoComplete="tel" />
                  <TextField label="Order reference" disabled value="Unavailable" readOnly />
                </Stack>
              </Col>
              <Col span={12} md={6}>
                <Stack gap="var(--space-6)">
                  <Select label="Category" placeholder="Choose a category" options={sampleCategoryOptions} value={category} onChange={event => setCategory(event.target.value)} />
                  <Select label="Sort by" options={['Featured', 'Newest', 'Name A–Z']} defaultValue="Featured" />
                  <SearchField label="Search products" value={search} onChange={setSearch} onSubmit={setSubmitted} size="lg" />
                  {submitted !== null && <Text variant="caption" role="status">Submitted search: “{submitted || '(empty)'}”</Text>}
                  <TextArea label="Describe the issue" optional hint="For repair enquiries. Do not include passwords." rows={4} />
                  <Checkbox label="Email me about new arrivals" />
                </Stack>
              </Col>
              <Col span={12} md={6}>
                <Stack gap="var(--space-6)">
                  <ChoiceGroup legend="How would you like to receive your order?" name="ds-fulfilment" value={fulfilment} onChange={setFulfilment}
                    options={[
                      { value: 'delivery', label: 'Home delivery', description: 'Delivered to an address in Sri Lanka.', meta: 'Fee to be confirmed' },
                      { value: 'pickup', label: 'Store pickup', description: 'Collect from a ZEEDAT store.' },
                      { value: 'locker', label: 'Parcel locker', description: 'Disabled option example.', disabled: true },
                    ]} />
                  <PasswordField label="Password" autoComplete="new-password" hint="At least 10 characters, with letters and numbers." />
                </Stack>
              </Col>
              <Col span={12} md={6}>
                <ErrorSummary title="Check the highlighted fields" labels={{ 'ds-email': 'Email' }}
                  errors={{ 'ds-email': 'Enter an email address like name@example.com.', 'ds-phone': 'Enter a Sri Lankan phone number, like 077 123 4567.' }} />
              </Col>
            </Grid>
          </ShowcaseBlock>

          <ShowcaseBlock id="badges" title="Badges & promotional labels" description="Yellow accent for highlights. Orange promo only for real, verified promotions; use at most one per view.">
            <Stack gap="var(--space-6)">
              <Cluster gap="var(--space-2)">
                <Badge>Neutral</Badge>
                <Badge variant="outline">Outline</Badge>
                <Badge variant="dark">Dark</Badge>
                <Badge variant="accent">New</Badge>
                <Badge variant="promo">Promo</Badge>
                <Badge variant="neutral" status>Status dot</Badge>
              </Cluster>
              <Cluster gap="var(--space-4)">
                <PromoTag>Campaign label</PromoTag>
                <Text variant="caption">Angled promo tag for campaign imagery and banners.</Text>
              </Cluster>
            </Stack>
          </ShowcaseBlock>

          <ShowcaseBlock id="product-cards" tone="pearl" title="Product cards" description="One tab stop per card: the title link covers the card while the action button stays separately focusable. Unknown prices show a neutral pending label.">
            <Cluster className="tw:mb-6"><Button variant="outline" size="sm" onClick={showCardSkeletons}>Simulate loading</Button></Cluster>
            <LoadingRegion loading={loadingCards} label="Loading products">
              <Grid rowGap="var(--space-8)">
                {sampleProducts.map(product => (
                  <Col key={product.id} span={6} md={6} lg={3}>
                    {loadingCards ? <ProductCardSkeleton /> : <ProductCard product={product}
                      action={<IconButton label={`Add ${product.name} to wishlist`} icon={<Heart size={18} />} outline
                        onClick={() => toast.success('Added to wishlist', { message: product.name })} />} />}
                  </Col>
                ))}
              </Grid>
            </LoadingRegion>
            <Heading as="h3" size="h4" className="tw:mt-12 tw:mb-2">Price formatting</Heading>
            <Text variant="caption" className="tw:mb-4">Formatting fixtures only. These numbers and the currency are arbitrary test values, not ZEEDAT prices.</Text>
            <div className="ds-price-table">
              {priceFormattingFixtures.map(fixture => (
                <div key={fixture.label} className="ds-price-table__row">
                  <span className="zd-caption">{fixture.label}</span>
                  <Price amount={fixture.amount} compareAt={fixture.compareAt} currency={fixture.currency} />
                </div>
              ))}
            </div>
          </ShowcaseBlock>

          <ShowcaseBlock id="imagery" title="Imagery & accents" description="ResponsiveImage serves the WebP variants generated by npm run images (srcset, lazy by default, priority for the first screen). Missing photography is never faked: ImagePlaceholder labels the gap. DiagonalAccent is the Z-inspired slash; keep it decorative and use one per section at most.">
            <Grid rowGap="var(--space-8)">
              <Col span={12} md={4}>
                <figure className="ds-figure">
                  <ResponsiveImage src="/images/laptop.png" alt="Concept image: graphite laptop" sizes="(min-width: 768px) 30vw, 100vw" className="ds-figure__media" />
                  <figcaption className="zd-caption">ResponsiveImage: concept render, WebP srcset</figcaption>
                </figure>
              </Col>
              <Col span={12} md={4}>
                <figure className="ds-figure">
                  <div className="ds-figure__media"><ImagePlaceholder label="Product image to come" /></div>
                  <figcaption className="zd-caption">ImagePlaceholder: photography not supplied yet</figcaption>
                </figure>
              </Col>
              <Col span={12} md={4}>
                <div className="zd-tone-dark ds-accent-stage ds-figure__media">
                  <DiagonalAccent className="ds-accent" />
                  <DiagonalAccent variant="solid" className="ds-accent" />
                  <DiagonalAccent animated className="ds-accent" />
                </div>
                <Text variant="caption" className="tw:mt-2">DiagonalAccent: outline, solid and animated (static under reduced motion)</Text>
              </Col>
            </Grid>
          </ShowcaseBlock>

          <ShowcaseBlock id="breadcrumbs" title="Breadcrumbs" description="Ordered list inside a labelled nav; the current page is marked with aria-current and not linked. Wraps on narrow screens.">
            <Stack gap="var(--space-6)">
              <Breadcrumbs items={sampleBreadcrumbs} />
              <div className="zd-tone-dark ds-inline-dark"><Breadcrumbs items={sampleBreadcrumbs.slice(0, 3)} /></div>
            </Stack>
          </ShowcaseBlock>

          <ShowcaseBlock id="overlays" tone="pearl" title="Modal & drawer" description="Native <dialog>: focus stays inside, Escape and the backdrop close it, background content is inert, and focus returns to the trigger. On phones the modal becomes a bottom sheet.">
            <Cluster gap="var(--space-3)">
              <Button variant="secondary" onClick={() => setModalOpen(true)}>Open modal</Button>
              <Button variant="outline" onClick={() => setDrawerSide('right')}>Open right drawer</Button>
              <Button variant="outline" onClick={() => setDrawerSide('left')}>Open left drawer</Button>
              <Button variant="outline" onClick={() => setDrawerSide('full')}>Open full-screen drawer</Button>
            </Cluster>
          </ShowcaseBlock>

          <ShowcaseBlock id="toasts" title="Toasts" description="Polite status for success and info; errors use role=alert and stay until dismissed. Timers pause on hover and focus. A maximum of three are shown.">
            <Cluster gap="var(--space-3)">
              <Button variant="outline" onClick={() => toast.success('Added to cart', { message: 'Concept laptop, carbon' })}>Success</Button>
              <Button variant="outline" onClick={() => toast.info('Sample data', { message: 'This showcase uses illustrative products.' })}>Info</Button>
              <Button variant="outline" onClick={() => toast.error('Could not load products', { message: 'Check your connection and try again.', action: { label: 'Retry', onClick: () => toast.success('Retried') } })}>Error with action</Button>
            </Cluster>
          </ShowcaseBlock>

          <ShowcaseBlock id="skeletons" tone="pearl" title="Skeleton loading" description="Decorative placeholders hidden from assistive tech; wrap the region in LoadingRegion so one status message is announced. Shimmer stops under reduced motion.">
            <Grid rowGap="var(--space-6)">
              <Col span={12} md={4}><ProductCardSkeleton /></Col>
              <Col span={12} md={8}>
                <Stack gap="var(--space-4)">
                  <Cluster gap="var(--space-3)"><Skeleton variant="circle" width="48px" height="48px" /><Skeleton variant="text" width="40%" height="1.25em" /></Cluster>
                  <SkeletonText lines={4} />
                  <Skeleton height="10rem" />
                </Stack>
              </Col>
            </Grid>
          </ShowcaseBlock>

          <ShowcaseBlock id="states" title="Empty & error states" description="Say what happened in plain words and offer one clear next step.">
            <Grid rowGap="var(--space-6)">
              <Col span={12} md={6}>
                <EmptyState icon={<SearchX size={28} />} title="No matching products" headingLevel={3}
                  actions={<Button variant="outline" onClick={() => setSearch('')}>Clear search</Button>}>
                  Try a shorter search term or browse a category instead.
                </EmptyState>
              </Col>
              <Col span={12} md={6}>
                <ErrorState icon={<WifiOff size={28} />} title="Products could not be loaded" headingLevel={3}
                  actions={<Button variant="secondary" iconStart={<RotateCcw size={16} aria-hidden="true" />}>Try again</Button>}>
                  Check your connection, then try again.
                </ErrorState>
              </Col>
              <Col span={12}>
                <EmptyState compact icon={<ShoppingBag size={28} />} title="Your cart is empty" headingLevel={3}
                  actions={<Button>Browse products</Button>} />
              </Col>
            </Grid>
          </ShowcaseBlock>

          <ShowcaseBlock id="focus" tone="pearl" title="Focus & interaction" description="Press Tab through this page. Every interactive element shows a 3px orange focus ring with an offset, visible on white, pearl, yellow and black.">
            <ul className="ds-rules ds-rules--light">
              <li>Focus ring: <code>--focus-width</code> 3px, <code>--focus-color</code> orange, offset 3px; inputs use an inset carbon + orange ring.</li>
              <li>Hover changes colour only, no movement; press nudges 1px. Durations 120–320ms; all motion stops under <code>prefers-reduced-motion</code>.</li>
              <li>Touch targets are at least 44×44px. Disabled controls stay visible at 45% opacity and are not focusable.</li>
              <li>Icon-only buttons require a label; decorative icons are hidden from screen readers.</li>
            </ul>
            <Cluster gap="var(--space-4)" className="tw:mt-6 ds-focus-demo">
              <Button>Tab to me</Button>
              <a className="zd-link" href="#focus">Text link</a>
              <TextField label="Input focus" hideLabel placeholder="Input focus" />
            </Cluster>
          </ShowcaseBlock>
        </main>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Check repair availability"
        description="Example modal content with a form."
        footer={<><Button variant="ghost" onClick={() => setModalOpen(false)}>Cancel</Button><Button onClick={() => { setModalOpen(false); toast.success('Request noted', { message: 'Demo only: nothing was sent.' }); }}>Continue</Button></>}>
        <Stack gap="var(--space-5)">
          <Select label="Device type" placeholder="Choose a device" options={['Smartphone', 'Laptop', 'Desktop', 'Console']} defaultValue="" />
          <TextArea label="What needs fixing?" rows={3} />
        </Stack>
      </Modal>

      <Drawer open={drawerSide !== null} side={drawerSide || 'right'} onClose={() => setDrawerSide(null)}
        title={{ left: 'Filters', full: 'Full-screen drawer' }[drawerSide] || 'Cart'}
        footer={drawerSide === 'full' ? null : <Button block onClick={() => setDrawerSide(null)}>{drawerSide === 'left' ? 'Show results' : 'Continue'}</Button>}>
        {drawerSide === 'left' && <Stack gap="var(--space-4)">{sampleCategoryOptions.map(option => <Checkbox key={option} label={option} />)}</Stack>}
        {drawerSide === 'right' && <EmptyState compact icon={<ShoppingBag size={28} />} title="Your cart is empty" headingLevel={3}>Cart behaviour arrives in a later module.</EmptyState>}
        {drawerSide === 'full' && <Text>Covers the whole viewport. Used for mobile search, where the keyboard and suggestions need all available space.</Text>}
      </Drawer>

      <Toaster />
    </>
  );
}
