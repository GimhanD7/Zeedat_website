/*
 * ZEEDAT Care page content (CMS-shaped, like content/homepage.js). Factual
 * and process-based copy only: never add prices, turnaround times, warranty
 * or data-recovery promises, opening hours or an address here until ZEEDAT
 * confirms them (tests/care.test.js checks the wording).
 *
 * book: what the "Request a service" link preselects in the booking form.
 */
export const careContent = {
  eyebrow: 'ZEEDAT Care',
  title: 'Repairs and upgrades, stage by stage',
  intro: 'Tell us about the device and the problem. You get a reference number, and you can follow the request from inspection to collection.',
  pendingNote: 'Repair pricing, turnaround times, service terms and the service location will be published once ZEEDAT confirms them.',
  services: [
    {
      slug: 'mobile-phones', title: 'Mobile phone repair', short: 'Mobile phones',
      summary: 'Screens, batteries, charging, cameras and sound.',
      intro: 'A phone that won’t charge, hold power or respond to touch can have more than one cause. The inspection comes first, so the quotation is based on what the technician finds.',
      image: '/images/phone-hero.png', alt: 'Concept image: two graphite smartphones on a dark plinth',
      book: { device: 'mobile-phone', service: 'repair' },
      problems: [
        { title: 'Screen and touch', text: 'Cracks, lines, dark areas, or touch that misses or repeats.' },
        { title: 'Battery and charging', text: 'Fast drain, sudden shutdowns, or a charger that has to be held in place.' },
        { title: 'Camera and sound', text: 'Blurred photos, a quiet speaker, or callers who can’t hear you.' },
        { title: 'Liquid and software', text: 'Contact with liquid, restarts, or a phone that stops at the logo.' },
      ],
      prepare: ['Back up photos, contacts and messages if the phone still works.', 'Remove the SIM and memory card.', 'Find the exact model under Settings, usually in “About phone”.', 'If the battery looks swollen or the phone got wet, stop charging it.'],
      faqs: ['cost', 'data', 'passcode'],
      related: { label: 'Shop mobile accessories', link: { route: 'category', slug: 'mobile-accessories' } },
    },
    {
      slug: 'laptops', title: 'Laptop repair', short: 'Laptops',
      summary: 'Displays, keyboards, power, heat and slow performance.',
      intro: 'Laptop faults often overlap: heat causes slowdowns, and a worn battery can look like a charger problem. Describe what you see and when it happens.',
      image: '/images/laptop.png', alt: 'Concept image: an open graphite laptop',
      book: { device: 'laptop', service: 'repair' },
      problems: [
        { title: 'Display and hinge', text: 'Flicker, lines, a dark picture, or a lid that is loose or stiff.' },
        { title: 'Keyboard and touchpad', text: 'Keys that stick or repeat, or a pointer that jumps.' },
        { title: 'Power and battery', text: 'No start, short battery life, or charging that comes and goes.' },
        { title: 'Heat and speed', text: 'Loud fans, sudden shutdowns, slow start-up or freezing.' },
      ],
      prepare: ['Back up your files if the laptop still starts.', 'Bring the charger: it may be part of the problem.', 'Note any error message, word for word.', 'Look for the model on the base or the original box.'],
      faqs: ['cost', 'time', 'data'],
      related: { label: 'Shop laptops', link: { route: 'category', slug: 'laptops' } },
    },
    {
      slug: 'desktop-computers', title: 'Desktop computer service', short: 'Desktop computers',
      summary: 'Start-up faults, crashes, noise, storage and displays.',
      intro: 'Desktops are built from separate parts, so finding the one at fault matters. List the components if you know them; if not, the inspection covers it.',
      image: null, alt: '',
      book: { device: 'desktop', service: 'repair' },
      problems: [
        { title: 'No power or no picture', text: 'Nothing happens at the power button, or the fans run with a blank display.' },
        { title: 'Crashes and restarts', text: 'Freezing, error screens, or shutdowns during heavy use.' },
        { title: 'Noise and heat', text: 'Loud or rattling fans, or a case that runs hot.' },
        { title: 'Storage and start-up', text: 'A missing drive, very slow loading, or a system that won’t start.' },
      ],
      prepare: ['Back up your files if the computer still starts.', 'List the main components if it is a custom build.', 'Unplug monitors and accessories before moving it.', 'Note any beeps, lights or error messages.'],
      faqs: ['cost', 'time', 'location'],
      related: { label: 'Shop desktop computers', link: { route: 'category', slug: 'desktop-computers' } },
    },
    {
      slug: 'hardware-upgrades', title: 'Hardware upgrades', short: 'Hardware upgrades',
      summary: 'Memory, storage, graphics, power and cooling.',
      intro: 'An upgrade only helps if the part fits and addresses the real limit. Tell us what feels slow or what you want to run, and compatibility is checked during the inspection.',
      image: null, alt: '',
      book: { service: 'upgrade' },
      problems: [
        { title: 'Memory (RAM)', text: 'For many open programs or browser tabs. Some laptops have memory that can’t be changed.' },
        { title: 'Storage', text: 'For more space or faster loading, such as replacing a hard drive with an SSD.' },
        { title: 'Graphics card', text: 'For games and creative work on a desktop. Case size and power supply both matter.' },
        { title: 'Power and cooling', text: 'To support new parts, or to bring down heat and noise.' },
      ],
      prepare: ['Back up your files before any storage work.', 'Write down what you want the computer to do better.', 'List the current parts if you know them.', 'Bring the original box or receipt for parts you already bought.'],
      faqs: ['cost', 'own-parts', 'data'],
      related: { label: 'Shop computer accessories', link: { route: 'category', slug: 'computer-accessories' } },
    },
  ],
  faqs: [
    { id: 'how', question: 'How do I request a repair or upgrade?', answer: 'Fill in the booking form with the device, the problem, a preferred date and your contact details. You get a repair reference number when you send it.' },
    { id: 'cost', question: 'How much will it cost?', answer: 'Repair pricing isn’t published yet. In the service workflow, a quotation follows the inspection, and the repair stage comes after your approval.' },
    { id: 'time', question: 'How long does a repair take?', answer: 'Turnaround times are to be confirmed. You can follow each stage of your request on the tracking page.' },
    { id: 'track', question: 'How do I check the status?', answer: 'Open “Track a repair” and enter your reference number with the phone number or email on the request. If you sign in before booking, the request also appears in your service history.' },
    { id: 'data', question: 'What should I do about my data?', answer: 'Back up anything important before handing over a device, if it still works. How customer data is handled during a repair is to be confirmed.' },
    { id: 'passcode', question: 'Should I include my password or PIN?', answer: 'No. Never put passwords, PINs or account details in the booking form or in photos.' },
    { id: 'own-parts', question: 'Can I bring my own parts?', answer: 'Whether parts bought elsewhere can be fitted is to be confirmed. Mention them in your request.' },
    { id: 'location', question: 'Where do I take the device?', answer: 'The service location and opening hours are to be confirmed. The date you choose in the form is a request, not a confirmed appointment.' },
    { id: 'guarantee', question: 'Is there a guarantee on repairs?', answer: 'Service terms, including any guarantee, are to be confirmed and will be published here.' },
  ],
};
