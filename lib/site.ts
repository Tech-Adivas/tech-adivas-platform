/** Public contact details, defined once. Internal accounts (administrator sign-ins, service accounts, database users) are NOT public and live elsewhere. */
export const CONTACT_EMAIL = 'contact@techadivas.com';
/** Where staff notifications about enquiries are delivered; override with CONTACT_INBOX in the environment. */
export const contactInbox = () => (process.env.CONTACT_INBOX || CONTACT_EMAIL).trim();
/** Registered office, shown in footers and on contact pages. */
export const OFFICE_ADDRESS = {line1: '231, 1st Floor, Church Road', line2: 'Anna Nagar, Madurai - 625020', line3: 'Tamil Nadu, India'};
/** The public address of the school site. Printed on certificates (QR code) and in emails, so it never depends on where the server happens to run. */
export const SCHOOL_SITE = 'https://school.techadivas.com';
/** Institute phone, already published on the site. WhatsApp uses the same number (confirmed by the institute, 2026-10-16). */
export const CONTACT_PHONE = '+917904490016';
export const CONTACT_PHONE_LABEL = '79044 90016';
export const WHATSAPP_NUMBER = '917904490016';
export const whatsappHref = (text = 'Hello ADIVAS, I would like to know about your courses.') => `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;
/** Directions to the office in Google Maps, from the published address. */
export const MAPS_HREF = 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(`${OFFICE_ADDRESS.line1}, ${OFFICE_ADDRESS.line2}, ${OFFICE_ADDRESS.line3}`);
/** Centre opening hours (confirmed by the institute, 2026-10-20). Used on pages and in structured data, so they never disagree. Closed on Sunday. */
export const OPENING_HOURS = [
  {days: 'Monday to Friday', schemaDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'], opens: '09:30', closes: '20:00', label: '9:30 AM – 8:00 PM'},
  {days: 'Saturday', schemaDays: ['Saturday'], opens: '09:30', closes: '18:00', label: '9:30 AM – 6:00 PM'},
] as const;
export const OPENING_HOURS_TEXT = 'Monday to Friday 9:30 AM – 8:00 PM · Saturday 9:30 AM – 6:00 PM · Closed on Sunday';
