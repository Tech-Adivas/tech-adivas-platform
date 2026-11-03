/** Display words only. Stored categories, status codes and audit records stay unchanged. */
const labels:Record<string,string>={
 receipt:'Money received',payment:'Money paid',transfer:'Between company accounts',funding:'Money from founders',loan:'Loan received',reversal:'Earlier entry cancelled',
 confirmed:'Confirmed',likely:'Likely',uncertain:'Not sure',open:'Still due',closed:'Closed',cancelled:'Cancelled',active:'Current',relieved:'Left the company',
 queued:'Waiting',working:'Preparing',complete:'Ready',failed:'Could not prepare',legacy:'Earlier app',native:'This app',
 manual:'Manual',automatic:'Automatic',auto:'Automatic',
 'report-settings':'Report details changed',post:'Money entry added','obligation-create':'Money due added','recurrence-create':'Repeat plan added','account-open':'Starting balance added','email-save':'Email entry saved','email-dismiss':'Email dismissed','obligation-edit':'Money due changed','obligation-cancel':'Unpaid amount cancelled','recurrence-edit':'Repeat plan changed','expected-date':'Expected date changed','generate-recurrence':'Repeat items added','export-request':'Spreadsheet requested',
 unknown:'Not recorded',other:'Other',net_banking:'Online banking',debit_card:'Debit card',card_settlement:'Card payment received',cheque:'Cleared cheque',autodebit:'Automatic debit',
 upi:'UPI',cash:'Cash',neft:'NEFT',rtgs:'RTGS',imps:'IMPS',bank_transfer:'Bank transfer',card:'Card',gateway:'Online payment service',wallet:'Wallet',cleared_cheque:'Cleared cheque',auto_debit:'Automatic debit',
};
export function financeLabel(value:string,fallback?:string){return labels[value]||fallback||value?.replaceAll('_',' ').replaceAll('-',' ')||'Not recorded';}
const categories:Record<string,string>={
 'Salaries (net pay)':'Salaries (take-home pay)','Staff reimbursements':'Staff expenses repaid','Reimbursement':'Expenses repaid',
 'Founder funding':'Money from founders','Accountant-confirmed statutory payment':'Taxes and required payments (checked by accountant)',
 'SaaS':'Software subscriptions','AI API usage':'AI usage charges','GPU cloud rental':'Rented GPU computing','Domains & SSL':'Website names & security certificates',
 'CA, audit & legal fees':'Accountant, audit & legal fees','CRM, HRMS & payroll software':'Customer, staff & salary software',
 'LMS & teaching software':'Learning & teaching software','AI / cloud credit top-ups':'AI & cloud prepaid credit',
 'Hardware repairs & AMC':'Computer repairs & service plans','Peripherals & networking':'Computer accessories & networks',
 'TDS remittance':'TDS payment','EPF remittance':'Employee provident fund payment','ESI remittance':'Employee insurance payment',
 'Founder equity':'Money invested by founders','Loan principal repaid':'Loan amount repaid','Asset sale / deposit returned':'Equipment sold or deposit returned',
 'Other authorised financing payment':'Other approved funding payment','Internal transfer':'Between company accounts',
};
export function categoryLabel(value:string){return categories[value]||value;}
