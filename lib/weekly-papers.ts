import {syllabusWeeklyPapers} from './weekly-paper-content';
import type {Definition} from './lms-bank';

type WeeklyContent={weeks:{n:number;title:string;theory:string[]}[]};
export function alignedWeeklyDefinition(courseId:string,week:number):Definition|null {
  const pack=syllabusWeeklyPapers[courseId];
  if(!pack)return null;
  if(!Number.isInteger(week)||week<1||week>pack.weeks.length)throw new RangeError('Choose a week in the current syllabus.');
  return structuredClone(pack.weeks[week-1]);
}
/** Fail closed when the teaching sequence has changed since these questions were reviewed. */
export function weeklySyllabusIssue(courseId:string,content:WeeklyContent|null,definition?:Definition,week?:number):string|null {
  const pack=syllabusWeeklyPapers[courseId];if(!pack)return null;
  if(!content||JSON.stringify(content.weeks.map(({n,title,theory})=>({n,title,theory})))!==JSON.stringify(pack.sourceWeeks))return 'The published weekly syllabus has changed. Review and realign the weekly questions before preparing or publishing papers.';
  if(definition){const a=definition.alignment,w=week||0,expected=pack.sourceWeeks[w-1];
    if(!expected||!a||a.courseId!==courseId||a.week!==w||a.weekTitle!==expected.title||JSON.stringify(a.topics)!==JSON.stringify(expected.theory))return 'Use the syllabus-aligned replacement draft for this course and week, then review it before publishing.';
  }
  return null;
}
