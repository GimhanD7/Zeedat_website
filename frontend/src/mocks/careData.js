/*
 * ILLUSTRATIVE repair data for UI development (Module 09). Brands and models
 * are placeholders (the same "Brand A-H" names as the sample catalogue) and
 * do not describe which devices ZEEDAT services. The backend replaces this
 * with GET /api/care/devices.
 */

/** deviceType -> [{ value, label, models: [label] }] */
export const SAMPLE_DEVICES = {
  'mobile-phone': [
    { value: 'brand-a', label: 'Brand A', models: ['Sample phone A1', 'Sample phone A2', 'Sample phone A3'] },
    { value: 'brand-b', label: 'Brand B', models: ['Sample phone B1', 'Sample phone B2'] },
    { value: 'brand-c', label: 'Brand C', models: ['Sample phone C1', 'Sample phone C2'] },
  ],
  laptop: [
    { value: 'brand-a', label: 'Brand A', models: ['Sample laptop A14', 'Sample laptop A15'] },
    { value: 'brand-d', label: 'Brand D', models: ['Sample laptop D13', 'Sample laptop D16'] },
  ],
  desktop: [
    { value: 'brand-e', label: 'Brand E', models: ['Sample tower E1', 'Sample mini PC E2'] },
    { value: 'custom', label: 'Custom-built PC', models: ['Custom build'] },
  ],
};

/** Contact details on the sample requests below, so tracking can be tried without booking first. */
export const SAMPLE_REPAIR_CONTACT = { phone: '+94771234567', email: 'customer@example.com' };

/**
 * history: stages reached, oldest first; the last entry is the current one.
 * quote and collection details stay null: the business has not confirmed any.
 */
export const SAMPLE_REPAIRS = [
  {
    reference: 'REPAIR-SAMPLE-0142',
    createdAt: '2026-11-20T10:00:00+05:30',
    deviceType: 'mobile-phone', serviceType: 'repair', topic: 'screen',
    device: 'Brand A Sample phone A1',
    issue: 'Cracked screen; touch not responding in the lower half.',
    status: 'customer-approval',
    quote: null,
    history: [
      { status: 'request-received', at: '2026-11-20T10:00:00+05:30' },
      { status: 'device-inspection', at: '2026-11-21T10:30:00+05:30' },
      { status: 'quotation-pending', at: '2026-11-21T15:30:00+05:30' },
      { status: 'customer-approval', at: '2026-11-23T11:00:00+05:30', note: 'Sample record: quotation details are to be confirmed.' },
    ],
  },
  {
    reference: 'REPAIR-SAMPLE-0131',
    createdAt: '2026-09-14T09:40:00+05:30',
    deviceType: 'desktop', serviceType: 'upgrade', topic: 'storage',
    device: 'Custom-built PC',
    issue: 'Add a second storage drive.',
    status: 'cancelled',
    quote: null,
    history: [
      { status: 'request-received', at: '2026-09-14T09:40:00+05:30' },
      { status: 'cancelled', at: '2026-09-15T12:10:00+05:30', note: 'Cancelled at your request.' },
    ],
  },
  {
    reference: 'REPAIR-SAMPLE-0097',
    createdAt: '2026-07-05T09:15:00+05:30',
    deviceType: 'laptop', serviceType: 'repair', topic: 'battery',
    device: 'Brand D Sample laptop D16',
    issue: 'Battery drains quickly.',
    status: 'completed',
    quote: null,
    history: [
      { status: 'request-received', at: '2026-07-05T09:15:00+05:30' },
      { status: 'device-inspection', at: '2026-07-06T14:00:00+05:30' },
      { status: 'quotation-pending', at: '2026-07-06T16:20:00+05:30' },
      { status: 'customer-approval', at: '2026-07-08T10:00:00+05:30' },
      { status: 'repair-in-progress', at: '2026-07-09T16:00:00+05:30' },
      { status: 'ready-for-collection', at: '2026-07-13T12:00:00+05:30' },
      { status: 'completed', at: '2026-07-15T17:30:00+05:30' },
    ],
  },
];
