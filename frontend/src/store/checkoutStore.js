import { create } from 'zustand';

/*
 * Checkout draft: contact, address and payment choice while the shopper moves
 * through the steps. Held in memory ONLY (never localStorage or
 * sessionStorage), because it is personal data; a refresh starts the details
 * again while the cart itself is kept. The delivery/pickup choice lives in
 * the cart store, so the cart page and checkout share it.
 */
export const CHECKOUT_STEPS = [
  { id: 'contact', label: 'Contact' },
  { id: 'fulfilment', label: 'Delivery' },
  { id: 'payment', label: 'Payment' },
  { id: 'review', label: 'Review' },
];

const emptyDraft = () => ({
  step: 'contact',
  completed: [],
  contact: { name: '', email: '', phone: '' },
  address: { recipient: '', line1: '', line2: '', city: '', district: '', postalCode: '', notes: '' },
  paymentMethod: null,
  customerId: null,
});

export const useCheckoutStore = create((set, get) => ({
  ...emptyDraft(),
  setContact: (field, value) => set(state => ({ contact: { ...state.contact, [field]: value } })),
  setAddress: (field, value) => set(state => ({ address: { ...state.address, [field]: value } })),
  setPaymentMethod: paymentMethod => set({ paymentMethod }),
  /** Prefills from a signed-in customer (Module 08) without overwriting typed values. */
  prefill({ customerId = null, contact = {}, address = null } = {}) {
    const state = get();
    const keep = (current, incoming) => Object.fromEntries(Object.entries(current).map(([key, value]) => [key, value || incoming?.[key] || '']));
    set({ customerId, contact: keep(state.contact, contact), address: address ? keep(state.address, address) : state.address });
  },
  goTo: step => set({ step }),
  /** Marks `step` done and opens the next one. */
  complete(step) {
    const index = CHECKOUT_STEPS.findIndex(item => item.id === step);
    set(state => ({
      completed: state.completed.includes(step) ? state.completed : [...state.completed, step],
      step: CHECKOUT_STEPS[index + 1]?.id || step,
    }));
  },
  /** Forgets later steps when an earlier answer changes what they depend on. */
  invalidate(step) {
    set(state => ({ completed: state.completed.filter(id => id !== step) }));
  },
  reset: () => set(emptyDraft()),
}));
