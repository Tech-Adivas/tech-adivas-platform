// Skills and tools employers name in entry-level job descriptions, grouped by role family. Used by curriculum-terms.mjs and job-skills-count.mjs.
// Add a term when a real job description uses a word that is not here. `scope` picks the courses that should teach it (by course id).
export const AREAS = {
  'Accounting and GST (Junior Accountant, Accounts Assistant)': {
    scope: /tally|accounting|excel|business-acc|doas|das|dim|dmo|doa/,
    terms: ['tally prime', 'gst', 'gstr-1', 'gstr-3b', 'gst portal', 'e-way bill', 'eway', 'e-invoice', 'tds', 'bank reconciliation', 'purchase and sales', 'inventory', 'stock', 'payroll', 'income tax', 'itr', 'msme', 'balance sheet', 'trial balance', 'excel', 'vlookup', 'pivot', 'data entry', 'billing', 'invoice', 'ledger', 'voucher', 'mis report', 'audit', 'cost']},
  'Programming and web (Fresher Developer, Trainee)': {
    scope: /python|java|mern|full-stack|frontend|c-c|dsa|dse|dit|cs\b/,
    terms: ['python', 'django', 'flask', 'fastapi', 'rest api', 'sql', 'mysql', 'postgres', 'git', 'github', 'react', 'node', 'javascript', 'html', 'css', 'php', 'laravel', 'java', 'spring boot', 'hibernate', 'mongodb', 'docker', 'aws', 'linux', 'unit test', 'agile', 'oop', 'data structures', 'interview']},
  'Data and analytics (Data Analyst fresher)': {
    scope: /data|power-bi|excel|ai-ml|machine/,
    terms: ['sql', 'power bi', 'dax', 'power query', 'excel', 'pivot', 'tableau', 'python', 'pandas', 'visualisation', 'visualization', 'dashboard', 'statistics', 'data cleaning', 'storytelling', 'kpi', 'etl', 'machine learning']},
  'Hardware, networking and support (IT support, field engineer)': {
    scope: /dcht|dchnw|hardware|network|dit|cyber|linux|cloud/,
    terms: ['hardware', 'assembly', 'troubleshoot', 'bios', 'windows installation', 'router', 'switch', 'tcp/ip', 'subnet', 'lan', 'wifi', 'wi-fi', 'ccna', 'printer', 'cctv', 'fibre', 'fiber', 'ftth', 'crimp', 'cabling', 'firewall', 'help desk', 'ticket', 'remote support', 'laptop', 'network', 'linux', 'active directory', 'server']},
  'Cyber security and cloud': {scope: /cyber|cloud|linux|dcs|dit/, terms: ['ethical hacking', 'penetration', 'vulnerab', 'owasp', 'soc', 'siem', 'wireshark', 'nmap', 'kali', 'incident response', 'iso 27001', 'aws', 'azure', 'docker', 'kubernetes', 'ci/cd', 'terraform', 'linux']},
  'Office, design and general (Office Assistant, CAD Draftsman, Designer)': {scope: /doa|dmo|office|autocad|2d|design|dtp|ddtp|dcad|resume|soft-skills/, terms: ['ms word', 'excel', 'powerpoint', 'outlook', 'typing', 'mail merge', 'autocad', 'layers', 'dimension', 'plot', 'photoshop', 'coreldraw', 'illustrator', 'canva', 'communication', 'email', 'resume', 'interview', 'google workspace', 'digital payment', 'upi']},
};
