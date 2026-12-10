import { useState } from 'react';
import { Navigate, useParams, useSearchParams } from 'react-router';
import { ArrowRight } from 'lucide-react';
import { Breadcrumbs, Button, Container, DiagonalAccent, Section, TextField } from '../../components/ui/index.js';
import { usePageTitle } from '../../components/account/AccountShell.jsx';
import ContactForm from '../../components/company/ContactForm.jsx';
import { BusinessHours, ContactChannels, Pending, SocialLinks, StoreCard } from '../../components/company/CompanyParts.jsx';
import { findInfoPage } from '../../config/footer.js';
import { navCategories } from '../../config/navigation.js';
import { aboutContent, supportContent } from '../../content/company.js';
import { faqGroups } from '../../content/faq.js';
import { findPolicy, isPolicyComplete } from '../../content/policies.js';
import { getStores } from '../../services/companyService.js';
import { formatCalendarDate } from '../../utils/dates.js';
import { searchFaq } from '../../utils/faqSearch.js';
import { categoryHref, homeHref, hrefFor, infoHref } from '../../utils/routes.js';
import PlaceholderPage from '../PlaceholderPage.jsx';
import '../../styles/company.css';

function PageHead({ title, crumb = title, children }) {
  return (
    <>
      <Breadcrumbs items={[{ label: 'Home', href: homeHref() }, { label: crumb }]} />
      <header className="co-head">
        <h1 className="zd-h1" id="page-title" tabIndex={-1}>{title}</h1>
        {children}
      </header>
    </>
  );
}

/* ---------- About ---------- */

function AboutPage() {
  const { title, intro, range, care, pending } = aboutContent;
  return (
    <div className="co-page">
      <section className="co-hero zd-tone-dark">
        <DiagonalAccent className="co-hero__slash" />
        <Container className="co-hero__copy">
          <h1 className="co-hero__label" id="page-title" tabIndex={-1}>About ZEEDAT</h1>
          <p className="zd-display">{title}</p>
          <p className="zd-lead">{intro}</p>
        </Container>
      </section>
      <Section aria-labelledby="about-range">
        <Container className="co-split">
          <div className="co-stack">
            <h2 className="zd-h2" id="about-range">{range.title}</h2>
            <p className="co-muted">{range.text}</p>
          </div>
          <ul className="co-range">{navCategories.map(category => <li key={category.slug}><a href={categoryHref(category.slug)}>{category.label}</a></li>)}</ul>
        </Container>
      </Section>
      <Section tone="pearl" aria-labelledby="about-care">
        <Container className="co-split">
          <h2 className="zd-h2" id="about-care">{care.title}</h2>
          <div className="co-stack">
            <p className="zd-lead">{care.text}</p>
            <Button href={hrefFor(care.link.link)} variant="secondary">{care.link.label}</Button>
          </div>
        </Container>
      </Section>
      <Section aria-labelledby="about-pending">
        <Container className="co-split">
          <div className="co-stack">
            <h2 className="zd-h2" id="about-pending">{pending.title}</h2>
            <p className="co-muted">{pending.text}</p>
          </div>
          <dl className="co-facts">{pending.items.map(item => <div key={item}><dt>{item}</dt><dd><Pending /></dd></div>)}</dl>
        </Container>
      </Section>
    </div>
  );
}

/* ---------- Contact and support ---------- */

function ContactAside() {
  return (
    <aside className="co-aside">
      <section aria-labelledby="channels-title"><h2 className="co-title" id="channels-title">Contact details</h2><ContactChannels /></section>
      <section aria-labelledby="hours-title"><h2 className="co-title" id="hours-title">Support hours</h2><BusinessHours /></section>
      <section aria-labelledby="social-title"><h2 className="co-title" id="social-title">Social media</h2><SocialLinks /></section>
      <section aria-labelledby="visit-title"><h2 className="co-title" id="visit-title">Visit a store</h2><a className="zd-link" href={infoHref('stores')}>Store locations</a></section>
    </aside>
  );
}

function ContactPage() {
  const [params] = useSearchParams();
  return (
    <div className="co-page co-page--pad">
      <Container>
        <PageHead title="Contact us"><p className="zd-lead">Ask about a product, an order or a service.</p></PageHead>
        <div className="co-contact">
          <ContactForm topic={params.get('topic')} />
          <ContactAside />
        </div>
      </Container>
    </div>
  );
}

function SupportPage() {
  const { intro, tasks, reading } = supportContent;
  return (
    <div className="co-page co-page--pad">
      <Container>
        <PageHead title="Customer support"><p className="zd-lead">{intro}</p></PageHead>
        <ul className="co-tasks" aria-label="Common tasks">
          {tasks.map(task => (
            <li key={task.title}>
              <h2 className="co-tasks__title"><a href={hrefFor(task.link)}>{task.title}</a></h2>
              <p>{task.text}</p>
              <ArrowRight size={20} aria-hidden="true" />
            </li>
          ))}
        </ul>
        <section className="co-split co-block" aria-labelledby="reading-title">
          <h2 className="zd-h3" id="reading-title">Help and policies</h2>
          <ul className="co-range">{reading.map(item => <li key={item.title}><a href={hrefFor(item.link)}>{item.title}</a></li>)}</ul>
        </section>
        <section className="co-block" aria-labelledby="message-title">
          <h2 className="zd-h3" id="message-title">Send a message</h2>
          <div className="co-contact">
            <ContactForm idPrefix="support" />
            <ContactAside />
          </div>
        </section>
      </Container>
    </div>
  );
}

/* ---------- Stores ---------- */

function StoresPage() {
  return (
    <div className="co-page co-page--pad">
      <Container>
        <PageHead title="Store locations"><p className="zd-lead">Addresses, opening hours and directions.</p></PageHead>
        <div className="co-stores">{getStores().map(store => <StoreCard key={store.id} store={store} />)}</div>
        <p className="co-muted co-block">Before you travel, <a className="zd-link" href={infoHref('contact')}>contact us</a> to check that a store is open.</p>
      </Container>
    </div>
  );
}

/* ---------- Questions ---------- */

function FaqPage() {
  const [query, setQuery] = useState('');
  const groups = searchFaq(faqGroups, query);
  const total = groups.reduce((sum, group) => sum + group.items.length, 0);
  return (
    <div className="co-page co-page--pad">
      <Container>
        <PageHead title="Frequently asked questions" />
        <div className="co-filter">
          <TextField id="faq-search" type="search" label="Search questions" value={query} autoComplete="off" maxLength={80} onChange={event => setQuery(event.target.value)} />
          <p className="co-muted" role="status">{total} {total === 1 ? 'question' : 'questions'}</p>
        </div>
        {groups.map(group => (
          <section key={group.id} className="co-split co-faq" aria-labelledby={`faq-${group.id}`}>
            <h2 className="zd-h3" id={`faq-${group.id}`}>{group.title}</h2>
            <div>
              {group.items.map(item => (
                <details key={item.id}>
                  <summary>{item.question}</summary>
                  <p>{item.answer}{item.link && <> <a className="zd-link" href={hrefFor(item.link.link)}>{item.link.label}</a></>}</p>
                </details>
              ))}
            </div>
          </section>
        ))}
        {!total && <p className="co-result">No questions match “{query.trim()}”. Try another word, or <a className="zd-link" href={infoHref('contact')}>contact us</a>.</p>}
      </Container>
    </div>
  );
}

/* ---------- Policies ---------- */

/** In-page hash links would change the route, so the contents list scrolls and moves focus instead. */
function goToSection(id) {
  const heading = document.getElementById(id);
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  heading?.focus({ preventScroll: true });
  heading?.scrollIntoView({ block: 'start', behavior: reduce ? 'instant' : 'smooth' });
}

function PolicyPage({ policy, title }) {
  const complete = isPolicyComplete(policy);
  return (
    <div className="co-page co-page--pad">
      <Container>
        <PageHead title={title}>
          <p className="zd-lead">{policy.intro}</p>
          {complete
            ? <p className="co-muted">In effect from {formatCalendarDate(policy.effectiveDate)}.</p>
            : <p className="co-note">This is an outline, not a policy. Sections marked “To be confirmed” will be published once ZEEDAT approves them.</p>}
        </PageHead>
        <div className="co-policy">
          <nav className="co-toc" aria-label="On this page">
            <ul>{policy.sections.map(section => <li key={section.id}><button type="button" onClick={() => goToSection(`policy-${section.id}`)}>{section.title}</button></li>)}</ul>
          </nav>
          <div className="co-policy__body">
            {policy.sections.map(section => (
              <section key={section.id} aria-labelledby={`policy-${section.id}`}>
                <h2 className="co-policy__title" id={`policy-${section.id}`} tabIndex={-1}>{section.title}</h2>
                {section.body
                  ? section.body.map(paragraph => <p key={paragraph}>{paragraph}</p>)
                  : <><Pending /><p className="co-muted">Will cover: {section.covers}</p></>}
                {section.items && <ul>{section.items.map(item => <li key={item}>{item}</li>)}</ul>}
              </section>
            ))}
            <section className="co-policy__related" aria-labelledby="policy-related">
              <h2 className="co-title" id="policy-related">Related</h2>
              <ul>{policy.related.map(item => <li key={item.label}><a className="zd-link" href={hrefFor(item.link)}>{item.label}</a></li>)}</ul>
            </section>
          </div>
        </div>
      </Container>
    </div>
  );
}

/* ---------- Route ---------- */

const PAGES = { about: AboutPage, contact: ContactPage, support: SupportPage, stores: StoresPage, faq: FaqPage };
/** Earlier links used one combined page. */
const MOVED = { 'returns-warranty': 'returns' };

/** #/info/:slug (config/footer.js lists the pages). */
export function InfoPage() {
  const { slug } = useParams();
  if (MOVED[slug]) return <Navigate to={infoHref(MOVED[slug]).slice(1)} replace />;
  const page = findInfoPage(slug);
  if (!page) return <PlaceholderPage route={{ type: 'not-found' }} />;
  return <InfoView key={slug} page={page} />;
}

function InfoView({ page }) {
  usePageTitle(page.title, page.slug);
  const policy = findPolicy(page.slug);
  if (policy) return <PolicyPage policy={policy} title={page.title} />;
  const Page = PAGES[page.slug];
  return <Page />;
}
