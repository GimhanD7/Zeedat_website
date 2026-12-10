import { ArrowUp } from 'lucide-react';
import { Container, DiagonalAccent } from '../ui/index.js';
import Logo from '../navigation/Logo.jsx';
import { getContactChannels, getSocialLinks } from '../../services/companyService.js';
import { useSiteStore } from '../../store/siteStore.js';
import { hrefFor, infoHref } from '../../utils/routes.js';

function backToTop() {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.scrollTo({ top: 0, behavior: reduce ? 'instant' : 'smooth' });
  document.getElementById('main')?.focus({ preventScroll: true });
}

const external = { target: '_blank', rel: 'noopener noreferrer' };

/** Confirmed contact details and social profiles; one plain line while there are none. */
function FooterContact() {
  useSiteStore(state => state.business); // re-read when the details change
  const channels = getContactChannels().filter(channel => channel.href);
  const social = getSocialLinks();
  return (
    <div className="zd-footer__contact">
      {channels.length > 0
        ? <ul aria-label="Contact details">{channels.map(channel => <li key={channel.id}>{channel.label}: <a href={channel.href} {...(channel.external && external)}>{channel.value}</a></li>)}</ul>
        : <p>Phone, email and WhatsApp details are to be confirmed.</p>}
      {social.length > 0 && (
        <ul aria-label="Social media">
          {social.map(item => <li key={item.id}><a href={item.url} {...external}>{item.label}<span className="zd-visually-hidden"> (opens in a new tab)</span></a></li>)}
        </ul>
      )}
      <a className="zd-button zd-button--sm zd-button--outline" href={infoHref('contact')}>Contact us</a>
    </div>
  );
}

/** Site footer (black), the same on every page. Its links and text are a CMS document (defaults: config/footer.js). */
export default function SiteFooter() {
  const footer = useSiteStore(state => state.footer);
  const isSample = useSiteStore(state => state.isSample);
  return (
    <footer className="zd-footer zd-tone-dark">
      <DiagonalAccent className="zd-footer__slash" />
      <Container>
        <div className="zd-footer__top">
          <div className="zd-footer__brand">
            <Logo className="zd-footer__logo" />
            <p className="zd-footer__tagline">{footer.tagline}</p>
            <p className="zd-footer__statement">{footer.statement}</p>
            <FooterContact />
          </div>
          <div className="zd-footer__columns">
            {footer.columns.map(column => (
              <nav key={column.title} className="zd-footer__column" aria-label={`Footer: ${column.title}`}>
                <h2 className="zd-footer__heading">{column.title}</h2>
                <ul>
                  {column.links.map(item => <li key={item.label}><a href={hrefFor(item.link)}>{item.label}</a></li>)}
                </ul>
              </nav>
            ))}
          </div>
        </div>
        <div className="zd-footer__bottom">
          <p>© {new Date().getFullYear()} ZEEDAT</p>
          <ul className="zd-footer__legal" aria-label="Legal">{footer.legal.map(item => <li key={item.label}><a href={hrefFor(item.link)}>{item.label}</a></li>)}</ul>
          <p className="zd-footer__notice">{isSample && 'Store preview: products shown are illustrative samples. '}{footer.notice}</p>
          <button type="button" className="zd-footer__top-link" onClick={backToTop}>
            Back to top <ArrowUp size={16} aria-hidden="true" />
          </button>
        </div>
      </Container>
    </footer>
  );
}
