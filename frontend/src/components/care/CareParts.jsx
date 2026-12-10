import { ArrowRight, MessageCircle } from 'lucide-react';
import { Button } from '../ui/index.js';
import { ProgressTimeline } from '../account/AccountParts.jsx';
import { REPAIR_STAGES, TIME_PREFERENCES } from '../../config/care.js';
import { currentWhatsApp } from '../../services/companyService.js';
import { cx } from '../../utils/cx.js';
import { formatCalendarDate } from '../../utils/dates.js';
import { formatPrice } from '../../utils/formatPrice.js';
import { careServiceHref, repairBookingHref } from '../../utils/routes.js';
import { whatsappSupportHref } from '../../utils/whatsapp.js';

/** The four services as an index of large rows (one link per row). `exclude` hides the current service. */
export function ServiceIndex({ services, exclude, headingLevel = 3 }) {
  const Heading = `h${headingLevel}`;
  return (
    <ul className="cr-index">
      {services.filter(service => service.slug !== exclude).map(service => (
        <li key={service.slug}>
          <Heading className="cr-index__title"><a href={careServiceHref(service.slug)}>{service.title}</a></Heading>
          <p className="cr-index__text">{service.summary}</p>
          <ArrowRight className="cr-index__arrow" size={24} aria-hidden="true" />
        </li>
      ))}
    </ul>
  );
}

/** The seven-stage service workflow. `compact` shows stage names only. */
export function CareWorkflow({ compact = false }) {
  return (
    <ol className={cx('cr-flow', compact && 'cr-flow--compact')}>
      {REPAIR_STAGES.map((stage, index) => (
        <li key={stage.id}>
          <span className="cr-flow__number" aria-hidden="true">{index + 1}</span>
          <p className="cr-flow__label">{stage.label}</p>
          {!compact && <p className="cr-flow__text">{stage.description}</p>}
        </li>
      ))}
      {!compact && (
        <li className="cr-flow__action">
          <Button href={repairBookingHref()} variant="secondary">Request a service</Button>
        </li>
      )}
    </ol>
  );
}

/** Questions as native disclosures. */
export function CareFaq({ items }) {
  return (
    <div className="cr-faq">
      {items.map(item => (
        <details key={item.id}>
          <summary>{item.question}</summary>
          <p>{item.answer}</p>
        </details>
      ))}
    </div>
  );
}

/**
 * WhatsApp support. A placeholder until a WhatsApp number is set in the CMS or VITE_WHATSAPP_NUMBER
 * (config/contact.js); the link then opens a chat with the service name and
 * reference only.
 */
export function CareSupport({ service, reference }) {
  const href = whatsappSupportHref({ number: currentWhatsApp(), service, reference });
  return (
    <div className="cr-support">
      <MessageCircle size={22} aria-hidden="true" />
      <div>
        <p className="cr-support__title">WhatsApp support</p>
        {href
          ? <a className="zd-link" href={href} target="_blank" rel="noopener noreferrer">Ask ZEEDAT Care on WhatsApp<span className="zd-visually-hidden"> (opens WhatsApp)</span></a>
          : <p className="cr-support__text">Contact number to be confirmed.</p>}
      </div>
    </div>
  );
}

export function appointmentText({ date, alternativeDate, time }) {
  const when = TIME_PREFERENCES.find(item => item.value === time)?.label.toLowerCase();
  return `${formatCalendarDate(date)}, ${when}${alternativeDate ? ` (or ${formatCalendarDate(alternativeDate)})` : ''}`;
}

/** Details and progress of one request: used by tracking and the account's service history. */
export function RepairDetails({ repair }) {
  return (
    <>
      <dl className="cr-facts">
        <div><dt>Service</dt><dd>{repair.serviceLabel}{repair.topicLabel && `: ${repair.topicLabel}`}</dd></div>
        <div><dt>Reported problem</dt><dd>{repair.issue}</dd></div>
        {repair.appointment && <div><dt>Requested appointment</dt><dd>{appointmentText(repair.appointment)}. Not confirmed yet.</dd></div>}
        {repair.status !== 'cancelled' && !repair.quote?.items && <div><dt>Quotation</dt><dd>{repair.quote === null ? 'To be confirmed' : formatPrice(repair.quote, 'LKR')}</dd></div>}
      </dl>
      {repair.quote?.items && (
        <section className="cr-quote" aria-label={`Quotation for ${repair.reference}`}>
          <h3 className="cr-quote__title">Quotation</h3>
          <dl className="cr-facts">
            {repair.quote.items.map((item, index) => <div key={index}><dt>{item.description}</dt><dd>{formatPrice(item.amount, repair.quote.currency)}</dd></div>)}
            <div><dt><strong>Total</strong></dt><dd><strong>{formatPrice(repair.quote.total, repair.quote.currency)}</strong></dd></div>
          </dl>
          {repair.quote.note && <p className="cr-panel__text">{repair.quote.note}</p>}
          <p className="cr-panel__text">{{ approved: 'You approved this quotation.', declined: 'You declined this quotation.' }[repair.approval] || 'Contact ZEEDAT with your reference number to approve or decline it.'}</p>
        </section>
      )}
      <ProgressTimeline steps={repair.timeline} label={`Progress of request ${repair.reference}`} />
    </>
  );
}
