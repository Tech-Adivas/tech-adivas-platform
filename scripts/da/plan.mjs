// The authoritative lesson plan for Data Analytics & Power BI (ADV-DA-201): 9 modules, 97 lessons, 12 weeks x 7.5 guided hours.
// Every lesson carries its kind (T = theory, P = practical/lab) and guided minutes. Weeks are DERIVED from running minutes, so the plan
// can only be saved when module hours, module theory/practical splits and every week's 450 minutes all reconcile (see check() below).
export const COURSE_ID = 'data-analytics-power-bi';
export const MODULES = [
  {id: 'M1', title: 'Data Analytics & Business Intelligence Fundamentals', hours: 6, theory: 3, practical: 3},
  {id: 'M2', title: 'Excel for Data Analysis', hours: 12, theory: 4, practical: 8},
  {id: 'M3', title: 'SQL for Business Analytics', hours: 12, theory: 4, practical: 8},
  {id: 'M4', title: 'Power BI Desktop & Power Query', hours: 14, theory: 4, practical: 10},
  {id: 'M5', title: 'Data Modelling & DAX', hours: 18, theory: 6, practical: 12},
  {id: 'M6', title: 'Interactive Dashboards & Data Storytelling', hours: 10, theory: 3, practical: 7},
  {id: 'M7', title: 'Power BI Service, Security & Performance', hours: 6, theory: 3, practical: 3},
  {id: 'M8', title: 'AI-Assisted Analytics & Business Reporting', hours: 4, theory: 1, practical: 3},
  {id: 'M9', title: 'Industry Capstone & Certification Assessment', hours: 8, theory: 2, practical: 6},
];
// [title, kind, minutes, lab code (the lab this lesson belongs to), ...]
const L = (title, kind, minutes, lab = '') => ({title, kind, minutes, lab});
export const PLAN = {
  M1: [
    L('Data, information and business insight', 'T', 30), L('Structured, semi-structured and unstructured data', 'T', 30),
    L('Transactional and analytical data', 'T', 30), L('Descriptive, diagnostic, predictive and prescriptive analytics', 'T', 30),
    L('Business intelligence and the analytics lifecycle', 'T', 30), L('Ethics and confidentiality in analytics', 'T', 30),
    L('From business need to requirement and KPI', 'P', 45), L('Revenue, cost, profit and margin', 'P', 45),
    L('Data quality: finding and validating problems', 'P', 45), L('Lab: audit a retail dataset and define six KPIs', 'P', 45, 'DA-L01'),
  ],
  M2: [
    L('Excel tables and structured references', 'T', 30), L('Relative and absolute references, IF and IFS', 'T', 60),
    L('SUMIF, SUMIFS, COUNTIF and COUNTIFS for business totals', 'P', 60), L('XLOOKUP and IFERROR', 'P', 60),
    L('Text and date functions', 'P', 45), L('Data validation, sorting and filtering', 'P', 45),
    L('Lab: sales performance formulas', 'P', 90, 'DA-L02'), L('Duplicates and missing values', 'T', 30),
    L('Conditional formatting', 'T', 30), L('Lab: clean a messy sales sheet', 'P', 90, 'DA-L03'),
    L('PivotTables and PivotCharts', 'T', 60), L('Slicers and PivotTable analysis lab', 'P', 60, 'DA-L04'),
    L('Business reporting and dashboard design principles', 'T', 30), L('Lab: build an Excel sales dashboard', 'P', 30, 'DA-L05'),
  ],
  M3: [
    L('Relational databases, PostgreSQL, keys and relationships', 'T', 45), L('Setting up the retail database', 'P', 45),
    L('SELECT, WHERE, DISTINCT, ORDER BY and LIMIT', 'P', 60), L('Aggregate functions, GROUP BY and HAVING', 'P', 60),
    L('Lab: SQL filtering and aggregation', 'P', 60, 'DA-L06'), L('INNER JOIN and LEFT JOIN', 'T', 45),
    L('Lab: SQL joins', 'P', 60, 'DA-L07'), L('CASE, NULL handling and date calculations', 'P', 60),
    L('Subqueries and common table expressions', 'T', 45), L('Introductory window functions', 'T', 45),
    L('Business reporting queries and query verification', 'T', 60), L('Lab: analytical SQL for branch and product performance', 'P', 90, 'DA-L08'),
    L('Branch performance report and verification', 'P', 45, 'DA-L08'),
  ],
  M4: [
    L('The Power BI ecosystem and Power BI Desktop', 'T', 45), L('Import, DirectQuery and DirectLake: choosing a storage mode', 'T', 45),
    L('Connecting to Excel, CSV, PostgreSQL and folders', 'P', 60), L('Power Query Editor, data profiling and Applied Steps', 'T', 60),
    L('Cleaning steps: types, duplicates, missing values, splitting and replacing', 'P', 75), L('Lab: import and profile the retail data', 'P', 75, 'DA-L09'),
    L('Merge Queries and Append Queries', 'P', 60), L('Pivot, Unpivot and Group By', 'P', 30),
    L('Query parameters and an introduction to Power Query M', 'T', 45), L('Query folding and data refresh fundamentals', 'T', 45),
    L('Lab: combine twelve months of sales into one reusable query', 'P', 120, 'DA-L10'), L('Validating and documenting the transformation', 'P', 90, 'DA-L10'),
    L('Power Query troubleshooting clinic', 'P', 90, 'DA-L10'),
  ],
  M5: [
    L('Fact tables, dimension tables and the star schema', 'T', 60), L('Keys, relationships, cardinality and filter direction', 'P', 45),
    L('Active and inactive relationships; hierarchies', 'P', 45), L('Date tables and model validation', 'P', 60),
    L('Lab: build the star-schema model', 'P', 90, 'DA-L11'), L('DAX fundamentals: measures, calculated columns and calculated tables', 'T', 60),
    L('Aggregations: SUM, AVERAGE, COUNTROWS, DISTINCTCOUNT and DIVIDE', 'P', 60), L('VAR, RETURN, IF, SWITCH and BLANK handling', 'P', 45),
    L('Lab: first business measures', 'P', 45, 'DA-L12'), L('Row context and filter context', 'T', 60),
    L('CALCULATE, FILTER, ALL and REMOVEFILTERS', 'T', 60), L('Context transition fundamentals', 'T', 60),
    L('Lab: advanced business measures', 'P', 75, 'DA-L13'), L('Time intelligence: year-to-date, previous period, month-over-month, year-over-year', 'T', 60),
    L('Lab: time intelligence measures', 'P', 90, 'DA-L14'), L('Rolling-period calculations', 'P', 45),
    L('DAX troubleshooting and common errors', 'P', 60), L('Validating model totals against source records', 'P', 60),
  ],
  M6: [
    L('Choosing visuals: KPI cards, bar, column, line and area charts', 'T', 45), L('Tables, matrices, scatter plots, waterfall charts and maps', 'T', 45),
    L('Lab: KPI and trend visuals', 'P', 60, 'DA-L15'), L('Slicers, visual interactions, drill-down and drill-through', 'P', 60),
    L('Tooltips, bookmarks, buttons and page navigation', 'P', 60), L('Conditional formatting, themes and colour consistency', 'P', 60),
    L('Accessibility and mobile layouts', 'T', 45), L('Data storytelling and executive reporting', 'T', 45),
    L('Lab: Executive Performance Dashboard', 'P', 60, 'DA-L15'), L('Lab: Sales & Customer Analytics', 'P', 60, 'DA-L15'),
    L('Lab: Product & Branch Profitability', 'P', 60, 'DA-L15'),
  ],
  M7: [
    L('Power BI Service: publishing, workspaces, reports and dashboards', 'T', 45), L('Apps, sharing and licensing considerations', 'T', 45),
    L('Scheduled refresh, gateways and refresh troubleshooting', 'T', 45), L('Lab: publish and share without a paid licence', 'P', 45, 'DA-L16'),
    L('Row-level security, workspace roles and data access', 'T', 45), L('Lab: design and test row-level security', 'P', 45, 'DA-L16'),
    L('Performance Analyzer and report optimisation', 'P', 45), L('Lab: model optimisation and performance tuning', 'P', 45, 'DA-L17'),
  ],
  M8: [
    L('AI in business analytics: uses, limits, hallucinations and confidentiality', 'T', 60), L('AI-assisted requirements, SQL explanations and Power Query drafts', 'P', 45),
    L('AI-assisted DAX and dashboard insights', 'P', 45), L('Lab: verify AI-assisted reporting', 'P', 90, 'DA-L18'),
  ],
  M9: [
    L('Capstone brief, datasets and rubric', 'T', 30), L('Capstone design: requirements, KPI plan and model sketch', 'T', 60),
    L('Capstone build I: import, clean and relate the data', 'P', 90, 'DA-CAP'), L('Capstone build II: measures and validation', 'P', 90, 'DA-CAP'),
    L('Capstone build III: three interactive report pages', 'P', 90, 'DA-CAP'), L('Documentation, recommendations and viva preparation', 'T', 30),
    L('Final submission, review and Power BI practical examination', 'P', 90, 'DA-CAP'),
  ],
};
// Labs and assessments. `component` is the weighted assessment component the lab's score counts towards ('' = formative, must still be accepted).
export const COMPONENTS = [
  {id: 'excel_sql', label: 'Excel and SQL practical assignments', weight: 20},
  {id: 'pq_model', label: 'Power Query and Data Modelling', weight: 20},
  {id: 'dax_dash', label: 'DAX and dashboard assessments', weight: 25},
  {id: 'capstone', label: 'Final portfolio project', weight: 25},
  {id: 'viva', label: 'Practical viva', weight: 10},
];
export const LABS = [
  {code: 'DA-L01', title: 'Retail data-quality audit and six KPIs', module: 'M1', difficulty: 'Beginner', component: ''},
  {code: 'DA-L02', title: 'Excel formulas for sales performance', module: 'M2', difficulty: 'Beginner', component: 'excel_sql'},
  {code: 'DA-L03', title: 'Cleaning a messy sales sheet', module: 'M2', difficulty: 'Beginner', component: 'excel_sql'},
  {code: 'DA-L04', title: 'PivotTable sales analysis', module: 'M2', difficulty: 'Beginner', component: 'excel_sql'},
  {code: 'DA-L05', title: 'Excel sales dashboard', module: 'M2', difficulty: 'Intermediate', component: 'excel_sql'},
  {code: 'DA-L06', title: 'SQL filtering and aggregation', module: 'M3', difficulty: 'Beginner', component: 'excel_sql'},
  {code: 'DA-L07', title: 'SQL joins', module: 'M3', difficulty: 'Intermediate', component: 'excel_sql'},
  {code: 'DA-L08', title: 'Analytical SQL for branch and product performance', module: 'M3', difficulty: 'Intermediate', component: 'excel_sql'},
  {code: 'DA-L09', title: 'Power BI data import and profiling', module: 'M4', difficulty: 'Beginner', component: 'pq_model'},
  {code: 'DA-L10', title: 'Power Query: twelve months into one reusable query', module: 'M4', difficulty: 'Intermediate', component: 'pq_model'},
  {code: 'DA-L11', title: 'Star-schema semantic model', module: 'M5', difficulty: 'Intermediate', component: 'pq_model'},
  {code: 'DA-L12', title: 'First business measures in DAX', module: 'M5', difficulty: 'Intermediate', component: 'dax_dash'},
  {code: 'DA-L13', title: 'Advanced business measures in DAX', module: 'M5', difficulty: 'Advanced', component: 'dax_dash'},
  {code: 'DA-L14', title: 'Time-intelligence measures', module: 'M5', difficulty: 'Advanced', component: 'dax_dash'},
  {code: 'DA-L15', title: 'Interactive dashboard: three report pages', module: 'M6', difficulty: 'Intermediate', component: 'dax_dash'},
  {code: 'DA-L16', title: 'Publishing, sharing and row-level security', module: 'M7', difficulty: 'Intermediate', component: ''},
  {code: 'DA-L17', title: 'Report and model performance tuning', module: 'M7', difficulty: 'Intermediate', component: ''},
  {code: 'DA-L18', title: 'AI-assisted reporting verification', module: 'M8', difficulty: 'Intermediate', component: ''},
];
// Assessments that are not labs. The Power BI practical examination also carries the 60 % gate.
export const ASSESSMENTS = [
  {code: 'DA-EXAM', title: 'Power BI practical examination', module: 'M9', component: 'dax_dash', week: 12, gate: 60},
  {code: 'DA-CAP', title: 'Final portfolio project: Multi-Branch Business Intelligence Dashboard', module: 'M9', component: 'capstone', week: 12},
  {code: 'DA-VIVA', title: 'Practical viva', module: 'M9', component: 'viva', week: 12},
];
export const PASS = {overall: 70, powerBiPractical: 60};

export const WEEK_MINUTES = 450, WEEKS = 12;
export const WEEK_TITLES = [
  'Analytics fundamentals and Excel introduction', 'Excel formulas, cleaning and PivotTables', 'Excel dashboard and SQL fundamentals', 'SQL joins, aggregations and business queries',
  'Power BI Desktop and Power Query', 'Advanced Power Query and data modelling', 'Star schema and DAX fundamentals', 'DAX evaluation context and time intelligence',
  'Advanced DAX and interactive visualisation', 'Dashboards, data storytelling and Power BI Service', 'Security, performance and AI-assisted analytics', 'Portfolio project and certification assessment',
];

/** Flatten the plan into lessons with ids, running minutes and weeks, and the segments each week spends in each module. */
export function build() {
  let t = 0; const lessons = [];
  for (const m of MODULES) PLAN[m.id].forEach((l, i) => {
    const week = Math.floor(t / WEEK_MINUTES) + 1, end = t + l.minutes;
    lessons.push({id: `${m.id}-L${String(i + 1).padStart(2, '0')}`, module: m.id, n: i + 1, ...l, start: t, end, week, straddles: Math.floor((end - 1) / WEEK_MINUTES) + 1 !== week});
    t = end;
  });
  const weeks = Array.from({length: WEEKS}, (_, i) => {
    const ls = lessons.filter(l => l.week === i + 1), segs = [];
    for (const l of ls) { let s = segs.find(x => x.module === l.module); if (!s) segs.push(s = {module: l.module, minutes: 0, theory: 0}); s.minutes += l.minutes; if (l.kind === 'T') s.theory += l.minutes; }
    return {n: i + 1, title: WEEK_TITLES[i], minutes: ls.reduce((a, l) => a + l.minutes, 0), segments: segs};
  });
  return {lessons, weeks, total: t};
}

export function check() {
  const {lessons, weeks, total} = build(), errs = [];
  for (const m of MODULES) {
    const ls = lessons.filter(l => l.module === m.id), min = ls.reduce((a, l) => a + l.minutes, 0), th = ls.filter(l => l.kind === 'T').reduce((a, l) => a + l.minutes, 0);
    if (m.theory + m.practical !== m.hours) errs.push(`${m.id}: declared theory+practical != hours`);
    if (min !== m.hours * 60) errs.push(`${m.id}: lessons add to ${min} min, module is ${m.hours * 60}`);
    if (th !== m.theory * 60) errs.push(`${m.id}: theory lessons ${th} min, module theory is ${m.theory * 60}`);
  }
  for (const l of lessons) if (l.straddles) errs.push(`${l.id} "${l.title}" runs across a week boundary (${l.start}-${l.end})`);
  for (const w of weeks) if (w.minutes !== WEEK_MINUTES) errs.push(`week ${w.n} has ${w.minutes} min, expected ${WEEK_MINUTES}`);
  if (total !== 5400) errs.push(`course total ${total} min, expected 5400`);
  if (MODULES.reduce((a, m) => a + m.theory, 0) !== 30 || MODULES.reduce((a, m) => a + m.practical, 0) !== 60) errs.push('theory/practical totals must be 30/60');
  return errs;
}
if (process.argv[2] === '--list') for (const l of build().lessons) console.log(`${l.id}  ${l.kind}  ${String(l.minutes).padStart(3)} min  week ${String(l.week).padStart(2)}  ${l.lab.padEnd(7)} ${l.title}`);
else if (process.argv[1]?.endsWith('plan.mjs')) { const e = check(); console.log(e.length ? e.join('\n') : `ok: ${build().lessons.length} lessons, ${build().total / 60} hours`); }
