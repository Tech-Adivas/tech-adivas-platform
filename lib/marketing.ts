// Public, editorial starting points. These are not assessment results or eligibility decisions.
export const businessChallenges = [
  {id:'workflow',label:'Too much manual work',interest:'Workflow & automation',title:'Give your team a clearer way to work.',description:'When requests live across email, spreadsheets and disconnected tools, progress becomes difficult to follow.',goal:'Connect a manual business workflow and reduce repeated data entry.',points:['Map the task, handovers and exceptions','Identify the systems that need to connect','Define useful automation and human review'],question:'Which repeated task takes the most effort today?'},
  {id:'product',label:'A product to build',interest:'Software product development',title:'Move from a promising idea to a practical scope.',description:'A customer portal, a business application or a new digital product starts with understanding who needs it and why.',goal:'Scope and build a new business application or digital product.',points:['Clarify users and the essential first release','Review integrations, data and access needs','Agree a delivery approach your team can follow'],question:'What should your first users be able to do?'},
  {id:'modernise',label:'A system to improve',interest:'Application modernisation',title:'Improve the system your business already depends on.',description:'Slow releases, difficult integrations or an ageing application can hold back everyday operations.',goal:'Improve an existing application, its integrations or its delivery process.',points:['Understand the current architecture and constraints','Prioritise changes by business value and dependency','Plan a staged improvement with continuity in mind'],question:'What is the current system preventing you from doing?'},
  {id:'ai',label:'An AI opportunity',interest:'AI workflow assessment',title:'Find a useful place for AI in your business.',description:'Start with a specific task and approved information. Then decide whether AI adds enough value to justify the complexity.',goal:'Evaluate a practical AI workflow with clear validation and human review.',points:['Define the task and what a good result means','Review information quality, permissions and risks','Consider a bounded pilot and how to evaluate it'],question:'Where does your team repeatedly read, summarise or draft information?'}
] as const;

export const learningAudiences = [
  {id:'school',label:'School student'},
  {id:'college',label:'College student'},
  {id:'professional',label:'Working professional'}
] as const;

export const learningGoals = [
  {id:'foundations',label:'Build digital confidence',description:'Start with computers, files, the internet and everyday office tools.',courseIds:['computer-basics','complete-beginner-complete-beginner-office-programme']},
  {id:'software',label:'Learn to build software',description:'Explore a programming foundation before choosing a deeper development path.',courseIds:['python-foundation-programming-foundation-with-python','core-java-foundation']},
  {id:'ai',label:'Explore practical AI',description:'Discuss your current skills and the basics needed for useful AI and cloud learning.',courseIds:['generative-ai','cloud-devops']},
  {id:'data',label:'Work with data',description:'Explore spreadsheets, visual reporting and an introduction to data analysis.',courseIds:['advanced-excel-power-bi','data-analytics-power-bi']},
  {id:'accounts',label:'Build accounting skills',description:'Connect accounting concepts with practical software and reporting.',courseIds:['business-accounting','tally-prime-gst']},
  {id:'design',label:'Develop design skills',description:'Explore drafting, modelling and visual design tools with the institute.',courseIds:['autocad','2d-3d-design']}
] as const;

export function enquiryLink(surface:'engineering'|'education',details:{interest:string;goal?:string;audience?:string;source?:string}) {
  const query=new URLSearchParams();
  query.set('interest',details.interest);
  if(details.goal)query.set('goal',details.goal);
  if(details.audience)query.set('audience',details.audience);
  if(details.source)query.set('source',details.source);
  return (surface==='education'?'/school/contact':'/contact')+'?'+query.toString();
}
