/** Campus photographs (public/campus, optimised, location data removed). Alt text states only what the picture shows. The school site uses only the ADIVAS pictures; the TCPS site only its own. */
export type CampusPhoto = {id: string; src: string; width: number; height: number; alt: string; /** Fixed crop shown on the page. */ ratio: '16/10' | '4/5'; focus: string};
export const CAMPUS = {
  'adivas-glass-cabins': {id: 'adivas-glass-cabins', src: '/campus/adivas-glass-cabins', width: 1600, height: 1200, alt: 'Glass-fronted cabins at our Anna Nagar centre, Madurai', ratio: '16/10', focus: '50% 62%'},
  'adivas-lab': {id: 'adivas-lab', src: '/campus/adivas-lab', width: 1200, height: 1600, alt: 'Computer lab at our Anna Nagar centre, Madurai', ratio: '4/5', focus: '50% 70%'},
  'tcps-lab-front': {id: 'tcps-lab-front', src: '/campus/tcps-lab-front', width: 1200, height: 1600, alt: 'Computer lab at the TCPS centre, Anna Nagar, Madurai', ratio: '4/5', focus: '50% 60%'},
  'tcps-entrance': {id: 'tcps-entrance', src: '/campus/tcps-entrance', width: 1200, height: 1600, alt: 'Entrance of the TCPS centre, Anna Nagar, Madurai', ratio: '4/5', focus: '50% 55%'},
  'tcps-lab-wall': {id: 'tcps-lab-wall', src: '/campus/tcps-lab-wall', width: 1200, height: 1600, alt: 'Computer lab at the TCPS centre, Anna Nagar, Madurai', ratio: '16/10', focus: '50% 55%'},
} satisfies Record<string, CampusPhoto>;
export type CampusId = keyof typeof CAMPUS;
