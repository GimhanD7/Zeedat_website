import { useState } from 'react';
import { ExternalLink, MapPin } from 'lucide-react';
import { Button } from '../ui/index.js';
import { getContactChannels, getSocialLinks, getSupportHours } from '../../services/companyService.js';
import { MAP_CONFIG, MAP_PROVIDERS, directionsHref, mapEmbedUrl } from '../../utils/maps.js';

const external = { target: '_blank', rel: 'noopener noreferrer' };

export const Pending = ({ children = 'To be confirmed' }) => <span className="co-pending">{children}</span>;

/** Phone, email and WhatsApp. Unconfirmed channels say so and are not links. */
export function ContactChannels({ channels = getContactChannels() }) {
  return (
    <dl className="co-facts">
      {channels.map(channel => (
        <div key={channel.id}>
          <dt>{channel.label}</dt>
          <dd>{channel.href ? <a className="zd-link" href={channel.href} {...(channel.external && external)}>{channel.value}</a> : <Pending />}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Opening hours rows ({ days, text }), or "to be confirmed". */
export function BusinessHours({ hours = getSupportHours() }) {
  if (!hours) return <Pending />;
  return <ul className="co-hours">{hours.map(row => <li key={row.days}><span>{row.days}</span><span>{row.text}</span></li>)}</ul>;
}

/** Confirmed social profiles as plain text links (no third-party logos or scripts). */
export function SocialLinks({ links = getSocialLinks() }) {
  if (!links.length) return <Pending>Accounts to be confirmed</Pending>;
  return (
    <ul className="co-social">
      {links.map(item => (
        <li key={item.id}><a href={item.url} {...external}>{item.label}<ExternalLink size={14} aria-hidden="true" /><span className="zd-visually-hidden"> (opens in a new tab)</span></a></li>
      ))}
    </ul>
  );
}

/**
 * Store map. The provider's page loads only after "Show map" is pressed, so
 * visiting this site sends nothing to it. Without coordinates it is a
 * labelled placeholder; without a provider it offers directions only.
 */
export function StoreMap({ name, location, config = MAP_CONFIG }) {
  const [shown, setShown] = useState(false);
  const embed = mapEmbedUrl(location, config);
  const directions = directionsHref(location, config);
  const provider = MAP_PROVIDERS[config.provider];

  return (
    <div className="co-map">
      {shown && embed
        ? <iframe title={`Map of ${name}`} src={embed} loading="lazy" referrerPolicy="strict-origin-when-cross-origin" sandbox="allow-scripts allow-same-origin allow-popups" />
        : (
          <div className="co-map__cover">
            <MapPin size={28} aria-hidden="true" />
            {!location && <p>The map will appear here once the address is confirmed.</p>}
            {embed && (
              <>
                <Button variant="secondary" onClick={() => setShown(true)}>Show map</Button>
                <p>Loads the map from {provider}, which will receive your IP address.</p>
              </>
            )}
            {location && !embed && <p>Open the location in your maps app for directions.</p>}
          </div>
        )}
      {directions && <a className="co-map__link zd-link" href={directions} {...external}>Get directions<span className="zd-visually-hidden"> to {name} (opens in a new tab)</span></a>}
    </div>
  );
}

/** One store: address, hours, phone, services and map. Unknown parts are marked. */
export function StoreCard({ store, config }) {
  const name = store.name || 'ZEEDAT store';
  return (
    <article className="co-store" aria-labelledby={`store-${store.id}`}>
      <div className="co-store__info">
        <h2 className="zd-h3" id={`store-${store.id}`}>{name}</h2>
        {!store.name && <p className="co-muted">Placeholder: the store’s name and location are to be confirmed.</p>}
        <dl className="co-facts">
          <div><dt>Address</dt><dd>{store.addressLines ? <address>{store.addressLines.map(line => <span key={line}>{line}</span>)}</address> : <Pending />}</dd></div>
          <div><dt>Opening hours</dt><dd><BusinessHours hours={store.hours} /></dd></div>
          <div><dt>Phone</dt><dd>{store.phone ? <a className="zd-link" href={store.phone.href}>{store.phone.value}</a> : <Pending />}</dd></div>
          {store.email && <div><dt>Email</dt><dd><a className="zd-link" href={store.email.href}>{store.email.value}</a></dd></div>}
          <div><dt>At this store</dt><dd>{store.services ? store.services.join(', ') : <Pending />}</dd></div>
        </dl>
      </div>
      <StoreMap name={name} location={store.location} config={config} />
    </article>
  );
}
