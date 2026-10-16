/** Editable starting points for trainer-created assignments and labs. No learner marks are assigned here. */
export function defaultAssignmentRubric(courseId: string): {criterion: string; weight: number}[] {
  return courseId === 'computer-basics' ? [
    {criterion: 'Completes the required computer tasks correctly', weight: 50},
    {criterion: 'Saves and organises the required files correctly', weight: 30},
    {criterion: 'Works independently and follows safe computer practices', weight: 20},
  ] : [
    {criterion: 'Accuracy of the completed task and final result', weight: 60},
    {criterion: 'Completeness of the work and required evidence', weight: 25},
    {criterion: 'Clear explanation of the steps and checks performed', weight: 15},
  ];
}
