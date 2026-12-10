/*
 * Policy pages: delivery, warranty, returns, privacy and terms.
 *
 * NO POLICY HAS BEEN WRITTEN. Each section says what it will cover
 * (`covers`) and stays "to be confirmed" until `body` holds approved text:
 *   body: ['First paragraph.', 'Second paragraph.']
 * When a document is approved, also set `effectiveDate` (YYYY-MM-DD).
 * Have the privacy policy, terms, returns and warranty reviewed by a lawyer
 * before publishing. Sections that already have a `body` only describe how
 * the site works today; where that differs between the PHP API and a sample
 * build, SAMPLE_MODE picks the text. Keep the privacy list in step with what
 * the browser stores.
 */
import { SAMPLE_MODE } from '../config/dataSource.js';

const now = (live, sample) => (SAMPLE_MODE ? sample : live);

export const policies = {
  delivery: {
    slug: 'delivery', effectiveDate: null,
    intro: 'How orders will reach you, by delivery or store pickup.',
    sections: [
      { id: 'today', title: 'What checkout offers', body: [now('At checkout you can choose home delivery to an address in Sri Lanka, or store pickup. ZEEDAT confirms the final amount before any payment.', 'The checkout preview lets you choose home delivery to an address in Sri Lanka, or store pickup. No order is sent yet.')] },
      { id: 'areas', title: 'Delivery areas', covers: 'The districts and towns ZEEDAT delivers to.' },
      { id: 'fees', title: 'Delivery fees', covers: 'What delivery costs and how it is worked out.' },
      { id: 'times', title: 'Delivery times', covers: 'When orders are dispatched and how long delivery takes.' },
      { id: 'receiving', title: 'Receiving your order', covers: 'Courier updates, missed deliveries and what to check when a parcel arrives.' },
      { id: 'pickup', title: 'Store pickup', covers: 'Where and when to collect, and what to bring.' },
    ],
    related: [{ label: 'Store locations', link: { route: 'info', slug: 'stores' } }, { label: 'Return and refund policy', link: { route: 'info', slug: 'returns' } }],
  },
  warranty: {
    slug: 'warranty', effectiveDate: null,
    intro: 'Warranty terms for products and for work done by ZEEDAT Care.',
    sections: [
      { id: 'products', title: 'Product warranty', covers: 'Which products have a warranty, who provides it and for how long.' },
      { id: 'coverage', title: 'What is and isn’t covered', covers: 'Faults that qualify, and damage or use that does not.' },
      { id: 'claims', title: 'Making a claim', covers: 'The proof of purchase needed, where to bring the product and what happens next.' },
      { id: 'care', title: 'ZEEDAT Care work', covers: 'Any terms that apply to repairs and upgrades.' },
    ],
    related: [{ label: 'ZEEDAT Care', link: { route: 'repairs' } }, { label: 'Return and refund policy', link: { route: 'info', slug: 'returns' } }],
  },
  returns: {
    slug: 'returns', effectiveDate: null,
    intro: 'What to do if something isn’t right with an order.',
    sections: [
      { id: 'eligible', title: 'What can be returned', covers: 'Products that qualify, the condition they must be in and any exceptions.' },
      { id: 'period', title: 'Return period', covers: 'How long you have to ask for a return.' },
      { id: 'how', title: 'How to return a product', covers: 'How to ask, where to send or bring the product, and who pays for transport.' },
      { id: 'refunds', title: 'Refunds and exchanges', covers: 'How refunds are paid, how long they take and when an exchange is possible.' },
      { id: 'damaged', title: 'Damaged, faulty or wrong items', covers: 'What to do when an order arrives damaged, faulty or different from what you chose.' },
    ],
    related: [{ label: 'Warranty information', link: { route: 'info', slug: 'warranty' } }, { label: 'Contact us', link: { route: 'info', slug: 'contact', topic: 'return' } }],
  },
  privacy: {
    slug: 'privacy', effectiveDate: null,
    intro: 'What this site stores today, and what the full policy will cover.',
    sections: [
      {
        id: 'device', title: 'What this site stores on your device',
        body: ['These stay in your browser so the site works between visits. You can remove them by clearing this site’s data in your browser settings.'],
        items: [
          'Your cart, wishlist and product comparison, as product references without prices.',
          'Products you viewed recently and your recent searches.',
          'Whether you closed the announcement bar.',
          ...now([
            'For the open tab only: a short copy of your order and repair confirmations, so the page survives a refresh.',
            'A session cookie that protects forms and keeps you signed in. Scripts can’t read it.',
            'While you are signed in: your account number and whether your cart or wishlist still has to be saved to your account.',
          ], ['For the open tab only: a short copy of sample order and repair confirmations, and which sample account is signed in.']),
        ],
      },
      { id: 'forms', title: 'What you send with forms', body: [now('What you enter at checkout, in your account and in a repair request, and any photo you add, is sent to ZEEDAT and stored. When you are signed in, your cart and wishlist are saved to your account. The contact form and newsletter are not connected yet, so they send nothing.', 'Checkout, account, repair and contact forms are simulated. What you type, and any photo you choose, is not sent to ZEEDAT.')] },
      { id: 'collect', title: 'Information ZEEDAT collects', covers: 'The personal information collected for orders, accounts, repairs and messages.' },
      { id: 'use', title: 'How it is used', covers: 'The purposes and legal grounds for using it.' },
      { id: 'share', title: 'Who it is shared with', covers: 'Service providers such as couriers, payment and hosting companies.' },
      { id: 'keep', title: 'How long it is kept', covers: 'Retention periods, including data on devices handed in for repair.' },
      { id: 'rights', title: 'Your choices and rights', covers: 'How to see, correct or delete your information and how to complain.' },
      { id: 'cookies', title: 'Cookies and third parties', covers: 'Any cookies, analytics, maps or social services used on the live site.' },
    ],
    related: [{ label: 'Ask about your data', link: { route: 'info', slug: 'contact', topic: 'privacy' } }, { label: 'Terms and conditions', link: { route: 'info', slug: 'terms' } }],
  },
  terms: {
    slug: 'terms', effectiveDate: null,
    intro: 'The terms for using this site and buying from ZEEDAT.',
    sections: [
      { id: 'preview', title: 'Sample products', body: [now('Products and prices marked as samples are placeholders. An order for a sample product is a test order: nothing is delivered and no payment is taken.', 'Products, prices, stock and account records on this site are samples. Orders and service requests made here are simulated and create no obligation.')] },
      { id: 'seller', title: 'Who you buy from', covers: 'The registered business name, registration number and address.' },
      { id: 'orders', title: 'Orders and acceptance', covers: 'When an order becomes binding, and when it can be changed or cancelled.' },
      { id: 'prices', title: 'Prices and payment', covers: 'Currency, taxes, accepted payment methods and pricing errors.' },
      { id: 'care', title: 'Repairs and upgrades', covers: 'Quotations, approval, data on devices and uncollected devices.' },
      { id: 'accounts', title: 'Your account', covers: 'Keeping an account secure and closing it.' },
      { id: 'liability', title: 'Responsibility', covers: 'What ZEEDAT is responsible for and the limits that apply.' },
      { id: 'law', title: 'Law and disputes', covers: 'The governing law and how disagreements are settled.' },
    ],
    related: [{ label: 'Privacy policy', link: { route: 'info', slug: 'privacy' } }, { label: 'Return and refund policy', link: { route: 'info', slug: 'returns' } }],
  },
};

export const findPolicy = slug => policies[slug] || null;
/** True once approved text covers every section. */
export const isPolicyComplete = policy => Boolean(policy.effectiveDate) && policy.sections.every(section => section.body?.length > 0);
