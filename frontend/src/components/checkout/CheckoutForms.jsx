import { useRef, useState } from 'react';
import { Lock } from 'lucide-react';
import { Button, ChoiceGroup, ErrorSummary, TextField } from '../ui/index.js';
import AddressFields, { ADDRESS_FIELD_LABELS, addressFieldIds } from '../forms/AddressFields.jsx';
import FulfilmentPicker from '../cart/FulfilmentPicker.jsx';
import { useCartStore } from '../../store/cartStore.js';
import { useSiteStore } from '../../store/siteStore.js';
import { useCheckoutStore } from '../../store/checkoutStore.js';
import { findFulfilment, paymentMethodsFor, validateAddress, validateContact, validatePayment } from '../../services/checkoutService.js';
import { PAYMENT_GATEWAY } from '../../services/paymentService.js';
import { hasErrors } from '../../utils/validation.js';

/** Shows errors once a step was submitted, then re-checks as the shopper types. */
function useStepValidation(check) {
  const [submitted, setSubmitted] = useState(false);
  const summaryRef = useRef(null);
  const errors = submitted ? check() : {};
  function submit(onValid) {
    const found = check();
    setSubmitted(true);
    if (hasErrors(found)) {
      requestAnimationFrame(() => summaryRef.current?.focus());
      return;
    }
    onValid();
  }
  return { errors, submit, summaryRef };
}

const CONTACT_LABELS = { 'ck-name': 'Full name', 'ck-email': 'Email', 'ck-phone': 'Mobile number' };

export function ContactForm({ onDone }) {
  const contact = useCheckoutStore(state => state.contact);
  const setContact = useCheckoutStore(state => state.setContact);
  const { errors, submit, summaryRef } = useStepValidation(() => validateContact(contact));
  const ids = { name: 'ck-name', email: 'ck-email', phone: 'ck-phone' };
  const summaryErrors = Object.fromEntries(Object.entries(errors).map(([field, message]) => [ids[field], message]));

  return (
    <form className="ck-form" noValidate onSubmit={event => { event.preventDefault(); submit(onDone); }}>
      <ErrorSummary ref={summaryRef} errors={summaryErrors} labels={CONTACT_LABELS} />
      <TextField id="ck-name" label="Full name" autoComplete="name" value={contact.name} error={errors.name} maxLength={80}
        onChange={event => setContact('name', event.target.value)} />
      <div className="ck-form__row">
        <TextField id="ck-email" label="Email" type="email" autoComplete="email" inputMode="email" value={contact.email} error={errors.email}
          hint="So ZEEDAT can contact you about this order." onChange={event => setContact('email', event.target.value)} />
        <TextField id="ck-phone" label="Mobile number" type="tel" autoComplete="tel" inputMode="tel" value={contact.phone} error={errors.phone}
          hint="Sri Lankan number, e.g. 077 123 4567." onChange={event => setContact('phone', event.target.value)} />
      </div>
      <div className="ck-form__actions"><Button type="submit" size="lg">Continue to delivery</Button></div>
    </form>
  );
}

const ADDRESS_FIELDS = addressFieldIds('ck');
const ADDRESS_LABELS = Object.fromEntries(Object.entries(ADDRESS_FIELDS).map(([key, fieldId]) => [fieldId, ADDRESS_FIELD_LABELS[key]]));

export function FulfilmentForm({ onDone }) {
  const fulfilment = useCartStore(state => state.delivery);
  const address = useCheckoutStore(state => state.address);
  const contactName = useCheckoutStore(state => state.contact.name);
  const { setAddress, paymentMethod, setPaymentMethod, invalidate } = useCheckoutStore.getState();
  const needsAddress = findFulfilment(fulfilment)?.requiresAddress;
  // The recipient defaults to the contact name when left blank.
  const withRecipient = { ...address, recipient: address.recipient.trim() || contactName.trim() };
  const { errors, submit, summaryRef } = useStepValidation(() => (needsAddress ? validateAddress(withRecipient) : {}));
  const summaryErrors = Object.fromEntries(Object.entries(errors).map(([field, message]) => [ADDRESS_FIELDS[field], message]));

  function changed(next) {
    // A payment method that doesn't work with the new choice has to be chosen again.
    if (paymentMethod && !paymentMethodsFor(next).some(method => method.id === paymentMethod)) {
      setPaymentMethod(null);
      invalidate('payment');
    }
  }

  return (
    <form className="ck-form" noValidate onSubmit={event => {
      event.preventDefault();
      submit(() => {
        if (needsAddress && !address.recipient.trim()) setAddress('recipient', withRecipient.recipient);
        onDone();
      });
    }}>
      <ErrorSummary ref={summaryRef} errors={summaryErrors} labels={ADDRESS_LABELS} />
      <FulfilmentPicker onChange={changed} />
      {needsAddress ? (
        <fieldset className="ck-address">
          <legend className="ck-address__legend">Delivery address in Sri Lanka</legend>
          <AddressFields idPrefix="ck" values={address} errors={errors} include={['notes']} onChange={setAddress}
            recipientPlaceholder={contactName || undefined} recipientHint={contactName ? 'Leave blank to use your name.' : undefined} />
        </fieldset>
      ) : (
        <p className="ck-info">We’ll confirm the pickup store and when your order is ready. Bring your order reference when you collect.</p>
      )}
      <div className="ck-form__actions"><Button type="submit" size="lg">Continue to payment</Button></div>
    </form>
  );
}

export function PaymentForm({ onDone }) {
  const fulfilment = useCartStore(state => state.delivery);
  const paymentMethod = useCheckoutStore(state => state.paymentMethod);
  const setPaymentMethod = useCheckoutStore(state => state.setPaymentMethod);
  const isSample = useSiteStore(state => state.isSample);
  const methods = paymentMethodsFor(fulfilment);
  const { errors, submit, summaryRef } = useStepValidation(() => validatePayment(paymentMethod, fulfilment));
  const chosen = methods.find(method => method.id === paymentMethod);

  return (
    <form className="ck-form" noValidate onSubmit={event => { event.preventDefault(); submit(onDone); }}>
      <ErrorSummary ref={summaryRef} errors={errors.paymentMethod ? { 'ck-payment': errors.paymentMethod } : {}} labels={{ 'ck-payment': 'Payment method' }} />
      <div id="ck-payment" tabIndex={-1} className="ck-payment">
        <ChoiceGroup legend="How would you like to pay?" name="payment" value={paymentMethod} error={errors.paymentMethod}
          hint={isSample ? 'These payment options are samples until ZEEDAT confirms them.' : undefined}
          options={methods.map(method => ({ value: method.id, label: method.label, description: method.description}))}
          onChange={setPaymentMethod} />
      </div>
      {chosen?.kind === 'hosted' && (
        <div className="ck-hosted" role="note">
          <Lock size={18} aria-hidden="true" />
          <div>
            <p><strong>You’ll pay on a secure payment page.</strong> After you place the order you’ll go to {PAYMENT_GATEWAY.provider || 'our payment provider'}’s page to enter your card details. ZEEDAT never sees or stores your card number.</p>
            {PAYMENT_GATEWAY.mode === 'mock' && <p className="ck-muted">Preview: online payment isn’t connected yet, so no payment page opens and nothing is charged.</p>}
          </div>
        </div>
      )}
      <div className="ck-form__actions"><Button type="submit" size="lg">Review order</Button></div>
    </form>
  );
}
