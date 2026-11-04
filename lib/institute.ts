/** Who issues invoices and receipts. The address and phone are the ones on the printed invoice template; the GST number is shown only once it is set. */
export const institute = {
  name: 'Adivas School of Future Technologies',
  tagline: 'Education & Training',
  addressLines: ['231, 1st floor, Church Road,', 'Anna Nagar, Madurai - 625020'],
  phone: '7904490016',
  city: 'Madurai',
  signatory: {name: 'Achappan Mahalingam', title: 'Authorised signatory'},
} as const;
export const instituteGstin = () => (process.env.INSTITUTE_GSTIN || '').trim();
