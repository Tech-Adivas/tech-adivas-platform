import '../styles/for-workspace.css';
import {LearnFrame} from './learn-frame';
export const metadata = {title: {absolute: 'ADIVAS · Learner Workspace'}, robots: {index: false, follow: false}};
export default function Layout({children}: {children: React.ReactNode}) { return <LearnFrame>{children}</LearnFrame>; }
