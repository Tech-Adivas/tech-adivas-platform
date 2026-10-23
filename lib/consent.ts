/** Version of the privacy notice each site showed when a person ticked the consent box. Change the value when the notice changes. */
export const SCHOOL_CONSENT_VERSION = '2026-10-23';
export const TCPS_CONSENT_VERSION = '2026-10-23-draft';
export const consentVersionFor = (site: string | null | undefined) => (site === 'tcps' ? TCPS_CONSENT_VERSION : SCHOOL_CONSENT_VERSION);
