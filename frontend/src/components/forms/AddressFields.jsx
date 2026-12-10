import { Select, TextArea, TextField } from '../ui/index.js';
import { DISTRICTS, provinceOf } from '../../config/sriLanka.js';

/** Field ids for an address form, so error summaries can link to them. */
export const addressFieldIds = prefix => ({
  label: `${prefix}-label`, recipient: `${prefix}-recipient`, phone: `${prefix}-phone`, line1: `${prefix}-line1`, line2: `${prefix}-line2`,
  city: `${prefix}-city`, district: `${prefix}-district`, postalCode: `${prefix}-postal`, notes: `${prefix}-notes`,
});

export const ADDRESS_FIELD_LABELS = {
  label: 'Address name', recipient: 'Recipient', phone: 'Phone', line1: 'Street address', line2: 'Apartment or landmark',
  city: 'City', district: 'District', postalCode: 'Postal code', notes: 'Delivery notes',
};

/**
 * Sri Lankan address fields: recipient, house number and street, optional
 * second line, city or town, district (the province follows from it),
 * optional 5-digit postal code, fixed country. Controlled: `values`,
 * `errors` and `onChange(field, value)`. `include` adds optional extras
 * ('label', 'phone', 'notes').
 */
export default function AddressFields({ values, errors = {}, onChange, idPrefix = 'address', include = [], recipientHint, recipientPlaceholder, section = 'shipping' }) {
  const ids = addressFieldIds(idPrefix);
  const province = provinceOf(values.district);
  const auto = token => `${section} ${token}`;
  const field = (key, props) => ({ id: ids[key], value: values[key] ?? '', error: errors[key], onChange: event => onChange(key, event.target.value), ...props });

  return (
    <div className="zd-address-fields">
      {include.includes('label') && <TextField {...field('label', { label: 'Address name', optional: true, maxLength: 30, hint: 'For example Home or Office.' })} />}
      <TextField {...field('recipient', { label: 'Recipient’s full name', autoComplete: auto('name'), maxLength: 80, hint: recipientHint, placeholder: recipientPlaceholder })} />
      {include.includes('phone') && <TextField {...field('phone', { label: 'Phone for delivery', optional: true, type: 'tel', inputMode: 'tel', autoComplete: auto('tel'), hint: 'Sri Lankan number, e.g. 077 123 4567.' })} />}
      <TextField {...field('line1', { label: 'House number and street', autoComplete: auto('address-line1'), maxLength: 120 })} />
      <TextField {...field('line2', { label: 'Apartment, building or landmark', optional: true, autoComplete: auto('address-line2'), maxLength: 120 })} />
      <div className="zd-address-fields__row">
        <TextField {...field('city', { label: 'City or town', autoComplete: auto('address-level2'), maxLength: 60 })} />
        <Select {...field('district', { label: 'District', placeholder: 'Choose a district', options: DISTRICTS, autoComplete: auto('address-level1') })} />
      </div>
      <div className="zd-address-fields__row">
        <div className="zd-address-fields__province">
          <p className="zd-label" id={`${idPrefix}-province-label`}>Province</p>
          <p className="zd-address-fields__province-value" aria-labelledby={`${idPrefix}-province-label`} aria-live="polite">{province || 'Set by the district'}</p>
        </div>
        <TextField {...field('postalCode', { label: 'Postal code', optional: true, inputMode: 'numeric', autoComplete: auto('postal-code'), maxLength: 5, hint: '5 digits, e.g. 10100.' })} />
      </div>
      <p className="zd-address-fields__country">Country: <strong>Sri Lanka</strong></p>
      {include.includes('notes') && <TextArea {...field('notes', { label: 'Delivery notes', optional: true, rows: 3, maxLength: 200, hint: 'Directions or a landmark for the courier.' })} />}
    </div>
  );
}
