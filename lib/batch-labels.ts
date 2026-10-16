/** Display names for batch modes and room types, shared by every screen that shows a batch. */
export const MODE_LABEL: Record<string, string> = {offline: 'Classroom', online: 'Online', hybrid: 'Hybrid'};
export const MODE_HINT: Record<string, string> = {offline: 'Every class in a room or lab', online: 'Every class online', hybrid: 'Some classes in a room, some online'};
export const ROOM_LABEL: Record<string, string> = {classroom: 'Classroom', lab: 'Computer lab', both: 'Classroom and lab'};
export const STATUS_LABEL: Record<string, string> = {planned: 'Planned', open: 'Open for admission', running: 'Running', completed: 'Completed', cancelled: 'Cancelled'};
export const modeLabel = (m: string) => MODE_LABEL[m] || m;
export const roomLabel = (k: string) => ROOM_LABEL[k] || k;
