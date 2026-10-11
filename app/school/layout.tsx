import type {Metadata} from 'next';
export const metadata:Metadata={title:{default:'ADIVAS School of Future Technologies',template:'%s · ADIVAS'},icons:{icon:"/favicon.svg"},description:'Practical education and guided career exploration for school students, college students and working professionals. In association with TCPS IT Education Pvt Ltd.',openGraph:{title:'ADIVAS School of Future Technologies',description:'Discover a direction. Build a skill. Show what you can do.'}};
export default function Layout({children}:{children:React.ReactNode}){return children;}
