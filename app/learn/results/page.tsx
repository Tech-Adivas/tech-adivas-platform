import {redirect} from 'next/navigation';

/** One grades destination for learners: quiz results now live in the Gradebook. The old address keeps working for bookmarks and old emails. */
export default function Results() { redirect('/learn/gradebook'); }
