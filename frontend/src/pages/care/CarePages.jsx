import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { Check } from 'lucide-react';
import { Breadcrumbs, Button, Container, DiagonalAccent, Eyebrow, ImagePlaceholder, ResponsiveImage, Section, TextField } from '../../components/ui/index.js';
import { usePageTitle } from '../../components/account/AccountShell.jsx';
import { CareFaq, CareSupport, CareWorkflow, ServiceIndex } from '../../components/care/CareParts.jsx';
import { findCareService, getCareContent } from '../../services/careService.js';
import { homeHref, hrefFor, repairBookingHref, repairTrackingHref, repairsHref } from '../../utils/routes.js';
import PlaceholderPage from '../PlaceholderPage.jsx';
import '../../styles/account.css';
import '../../styles/care.css';

/** Goes to the tracking page with the reference filled in; the contact check happens there. */
function TrackShortcut() {
  const navigate = useNavigate();
  const [reference, setReference] = useState('');
  return (
    <form className="cr-hero__track zd-tone-light" onSubmit={event => { event.preventDefault(); navigate(repairTrackingHref(reference.trim()).slice(1)); }}>
      <h2 className="cr-hero__track-title">Track a repair</h2>
      <TextField label="Repair reference number" value={reference} autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={40}
        onChange={event => setReference(event.target.value)} />
      <Button type="submit" variant="secondary" block>Check status</Button>
    </form>
  );
}

/** #/repairs: ZEEDAT Care overview. */
export function CareHomePage() {
  const content = getCareContent();
  usePageTitle('ZEEDAT Care: repairs and upgrades', 'repairs');
  return (
    <div className="cr-page">
      <section className="cr-hero zd-tone-dark">
        <DiagonalAccent className="cr-hero__slash" />
        <Container className="cr-hero__layout">
          <div className="cr-hero__copy">
            <Eyebrow>{content.eyebrow}</Eyebrow>
            <h1 className="zd-display" id="page-title" tabIndex={-1}>{content.title}</h1>
            <p className="zd-lead">{content.intro}</p>
            <Button href={repairBookingHref()} size="lg">Request a service</Button>
          </div>
          <TrackShortcut />
        </Container>
      </section>

      <Section aria-labelledby="care-services">
        <Container className="cr-split">
          <h2 className="zd-h2" id="care-services">Choose a service</h2>
          <ServiceIndex services={content.services} />
        </Container>
      </Section>

      <Section tone="pearl" aria-labelledby="care-workflow">
        <Container>
          <div className="cr-head">
            <h2 className="zd-h2" id="care-workflow">How a request moves</h2>
            <p>{content.pendingNote}</p>
          </div>
          <CareWorkflow />
        </Container>
      </Section>

      <Section aria-labelledby="care-faq">
        <Container className="cr-split">
          <div className="cr-split__side">
            <h2 className="zd-h2" id="care-faq">Frequently asked questions</h2>
            <CareSupport />
          </div>
          <CareFaq items={content.faqs} />
        </Container>
      </Section>
    </div>
  );
}

/** #/repairs/:service: one of the four service pages (content/care.js). */
export function CareServicePage() {
  const { service: slug } = useParams();
  const service = findCareService(slug);
  if (!service) return <PlaceholderPage route={{ type: 'not-found' }} />;
  return <ServiceView key={slug} service={service} />;
}

function ServiceView({ service }) {
  const content = getCareContent();
  usePageTitle(service.title);
  const faqs = service.faqs.map(id => content.faqs.find(item => item.id === id)).filter(Boolean);
  return (
    <div className="cr-page">
      <Container className="cr-service">
        <Breadcrumbs items={[{ label: 'Home', href: homeHref() }, { label: 'ZEEDAT Care', href: repairsHref() }, { label: service.short }]} />
        <div className="cr-service__hero">
          <div className="cr-service__copy">
            <h1 className="zd-h1" id="page-title" tabIndex={-1}>{service.title}</h1>
            <p className="zd-lead">{service.intro}</p>
            <div className="cr-actions">
              <Button href={repairBookingHref(service.book)} size="lg">Request this service</Button>
              <Button href={repairTrackingHref()} size="lg" variant="outline">Track a repair</Button>
            </div>
          </div>
          <div className="cr-service__media">
            {service.image
              ? <ResponsiveImage src={service.image} alt={service.alt} priority sizes="(min-width: 1024px) 42vw, 100vw" />
              : <ImagePlaceholder label="Service photo to come" />}
          </div>
        </div>
      </Container>

      <Section compact aria-labelledby="problems-title">
        <Container className="cr-service__body">
          <div>
            <h2 className="zd-h3" id="problems-title">What you can ask about</h2>
            <dl className="cr-problems">
              {service.problems.map(item => <div key={item.title}><dt>{item.title}</dt><dd>{item.text}</dd></div>)}
            </dl>
            <p className="cr-note">What can be done for your model is confirmed after the inspection.</p>
          </div>
          <div className="cr-prepare zd-tone-dark">
            <h2 className="zd-h3">Before you hand it over</h2>
            <ul>{service.prepare.map(item => <li key={item}><Check size={18} aria-hidden="true" />{item}</li>)}</ul>
          </div>
        </Container>
      </Section>

      <Section tone="pearl" compact aria-labelledby="stages-title">
        <Container>
          <div className="cr-head">
            <h2 className="zd-h3" id="stages-title">Stages of a request</h2>
            <p>{content.pendingNote}</p>
          </div>
          <CareWorkflow compact />
        </Container>
      </Section>

      <Section compact aria-labelledby="service-faq">
        <Container className="cr-split">
          <div className="cr-split__side">
            <h2 className="zd-h3" id="service-faq">Common questions</h2>
            <CareSupport service={service.title} />
            <a className="zd-link" href={hrefFor(service.related.link)}>{service.related.label}</a>
          </div>
          <CareFaq items={faqs} />
        </Container>
      </Section>

      <Section compact aria-labelledby="other-services">
        <Container>
          <h2 className="zd-h3 cr-other" id="other-services">Other ZEEDAT Care services</h2>
          <ServiceIndex services={content.services} exclude={service.slug} />
        </Container>
      </Section>
    </div>
  );
}
