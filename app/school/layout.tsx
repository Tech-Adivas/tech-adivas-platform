import '../styles/for-school.css';
import type {Metadata} from 'next';
export const metadata:Metadata={title:{default:'ADIVAS School of Future Technologies',template:'%s · ADIVAS'},description:'Practical education and guided career exploration for school students, college students and working professionals. Authorized Study Centre of TCPS IT Education Pvt Ltd.',openGraph:{title:'ADIVAS School of Future Technologies',description:'Discover a direction. Build a skill. Show what you can do.'}};
export default function Layout({children}:{children:React.ReactNode}){return children;}
