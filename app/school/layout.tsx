import '../styles/for-school.css';
import type {Metadata} from 'next';
export const metadata:Metadata={title:{default:'ADIVAS School of Future Technologies',template:'%s · ADIVAS'},description:'Advanced AI and full-stack engineering programmes in Madurai, built around labs, checkpoints and portfolio projects.',openGraph:{title:'ADIVAS School of Future Technologies',description:'Advanced AI and full-stack engineering. Learn, practise, pass a checkpoint, build a portfolio project.'}};
export default function Layout({children}:{children:React.ReactNode}){return children;}
