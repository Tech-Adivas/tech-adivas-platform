/** Which courses have a genuine, working skill preview, and which Future Lab demonstration it is. A course without an entry shows no preview at all (never a fake one). */
export const PREVIEW: Record<string, {tab: 'python' | 'data' | 'workflow' | 'ai'; title: string; text: string}> = {
  'python-foundation-programming-foundation-with-python': {tab: 'python', title: 'Try the kind of code you will write', text: 'A small Python example: change the inputs and run it.'},
  'data-analytics-power-bi': {tab: 'data', title: 'Try a small dashboard question', text: 'Switch the month and the branches and read the numbers, the way you will in the course.'},
  'advanced-excel-power-bi': {tab: 'data', title: 'Try a small reporting question', text: 'Switch the month and the branches and read the numbers.'},
  'generative-ai': {tab: 'ai', title: 'Try checking an AI answer', text: 'An AI-style answer makes four statements. Check each one against the data.'},
  'ai-machine-learning': {tab: 'ai', title: 'Try checking an AI answer', text: 'An AI-style answer makes four statements. Check each one against the data.'},
  'python-full-stack-genai': {tab: 'python', title: 'Try the kind of code you will write', text: 'A small Python example: change the inputs and run it.'},
};
