/*
 * ZEEDAT Care settings (Module 09): the service workflow and the choices in
 * the booking form. Stages describe the order of work only. No prices,
 * turnaround times, opening hours or guarantees are stated anywhere.
 */

/** The service workflow, in order. Used by the care pages, tracking and the account's service history. */
export const REPAIR_STAGES = [
  { id: 'request-received', label: 'Request Received', description: 'Your request is logged with a repair reference number.' },
  { id: 'device-inspection', label: 'Device Inspection', description: 'A technician examines the device and looks for the cause of the problem.' },
  { id: 'quotation-pending', label: 'Quotation Pending', description: 'The findings are used to prepare a quotation for the work.' },
  { id: 'customer-approval', label: 'Customer Approval', description: 'You review the quotation and decide whether to go ahead.' },
  { id: 'repair-in-progress', label: 'Repair In Progress', description: 'The approved work is carried out.' },
  { id: 'ready-for-collection', label: 'Ready for Collection', description: 'The work is finished and the device is waiting for you.' },
  { id: 'completed', label: 'Completed', description: 'You have collected the device and the request is closed.' },
];

export const repairStageLabel = status => REPAIR_STAGES.find(stage => stage.id === status)?.label || (status === 'cancelled' ? 'Cancelled' : status);
export const isRepairOpen = status => !['completed', 'cancelled'].includes(status);

export const DEVICE_TYPES = [
  { value: 'mobile-phone', label: 'Mobile phone' },
  { value: 'laptop', label: 'Laptop' },
  { value: 'desktop', label: 'Desktop computer' },
];

/** `devices` limits a service to the device types it applies to. */
export const SERVICE_TYPES = [
  { value: 'repair', label: 'Repair or diagnosis', description: 'Something is broken or not working as it should.', devices: ['mobile-phone', 'laptop', 'desktop'] },
  { value: 'upgrade', label: 'Hardware upgrade', description: 'Add or replace a component such as memory or storage.', devices: ['laptop', 'desktop'] },
];

export const serviceTypesFor = deviceType => SERVICE_TYPES.filter(service => service.devices.includes(deviceType));

const NOT_SURE = { value: 'not-sure', label: 'Not sure / something else' };

/** What the customer needs help with, by service and device. */
const TOPICS = {
  repair: {
    'mobile-phone': [
      { value: 'screen', label: 'Screen or touch' }, { value: 'battery', label: 'Battery' }, { value: 'charging', label: 'Charging' },
      { value: 'camera', label: 'Camera' }, { value: 'audio', label: 'Speaker or microphone' }, { value: 'liquid', label: 'Contact with liquid' },
      { value: 'software', label: 'Software or start-up' }, NOT_SURE,
    ],
    laptop: [
      { value: 'screen', label: 'Screen or hinge' }, { value: 'keyboard', label: 'Keyboard or touchpad' }, { value: 'battery', label: 'Battery or charging' },
      { value: 'heat', label: 'Overheating or fan noise' }, { value: 'performance', label: 'Slow performance' }, { value: 'liquid', label: 'Contact with liquid' },
      { value: 'software', label: 'Software or start-up' }, NOT_SURE,
    ],
    desktop: [
      { value: 'power', label: 'Does not power on' }, { value: 'display', label: 'No picture on the display' }, { value: 'heat', label: 'Overheating or fan noise' },
      { value: 'performance', label: 'Slow performance or crashes' }, { value: 'storage', label: 'Storage drive' }, { value: 'software', label: 'Software or start-up' }, NOT_SURE,
    ],
  },
  upgrade: {
    laptop: [{ value: 'memory', label: 'Memory (RAM)' }, { value: 'storage', label: 'Storage' }, { value: 'battery', label: 'Battery replacement' }, NOT_SURE],
    desktop: [
      { value: 'memory', label: 'Memory (RAM)' }, { value: 'storage', label: 'Storage' }, { value: 'graphics', label: 'Graphics card' },
      { value: 'power-supply', label: 'Power supply' }, { value: 'cooling', label: 'Cooling' }, { value: 'processor', label: 'Processor or motherboard' }, NOT_SURE,
    ],
  },
};

export const topicsFor = (serviceType, deviceType) => TOPICS[serviceType]?.[deviceType] || [];

/** Preferences only. Opening days and hours are to be confirmed, so no clock times are offered. */
export const TIME_PREFERENCES = [
  { value: 'any', label: 'Any time' },
  { value: 'morning', label: 'Morning' },
  { value: 'afternoon', label: 'Afternoon' },
];

/** Select value for "my brand/model isn't in the list" (a text field then appears). */
export const OTHER = 'other';

export const DESCRIPTION_MIN = 20;
export const DESCRIPTION_MAX = 1000;

/** Technical limits of the image field, not a service policy. The server must enforce its own. */
export const ATTACHMENT_LIMITS = {
  maxFiles: 3,
  maxBytes: 5 * 1024 * 1024,
  types: { 'image/jpeg': 'JPG', 'image/png': 'PNG', 'image/webp': 'WebP' },
};
