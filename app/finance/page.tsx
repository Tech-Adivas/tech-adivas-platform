import FinanceClient from './finance-client';
export default function FinancePage(){
 const surface=process.env.APP_SURFACE||'education';
 return <FinanceClient surface={surface} schoolUrl={process.env.EDUCATION_URL||(surface==='finance'?'https://school.techadivas.com':'')}/>;
}
