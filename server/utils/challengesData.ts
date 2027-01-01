export interface CodingChallengeItem {
  id: string;
  title: string;
  skillName: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  language: string;
  prompt: string;
  codeSnippet: string;
  expectedKeywords: string[];
  modelSolution: string;
  explanation: string;
  points: number;
}

export const PRACTICAL_CHALLENGES: CodingChallengeItem[] = [
  {
    id: 'ch-js-event-loop',
    title: 'JavaScript Event Loop Output',
    skillName: 'JavaScript',
    difficulty: 'Medium',
    language: 'javascript',
    prompt: 'What exact sequence of numbers will be logged to the console when this snippet runs?',
    codeSnippet: `console.log(1);
setTimeout(() => console.log(2), 0);
Promise.resolve().then(() => console.log(3));
console.log(4);`,
    expectedKeywords: ['1', '4', '3', '2'],
    modelSolution: '1, 4, 3, 2',
    explanation:
      'Synchronous code runs first (1, 4). Then the microtask queue runs Promise.then (3), and finally the macrotask queue runs setTimeout (2).',
    points: 15,
  },
  {
    id: 'ch-react-stale-state',
    title: 'Debug React Batched State Update',
    skillName: 'React.js',
    difficulty: 'Medium',
    language: 'tsx',
    prompt: 'Clicking the button below only increments count by 1 instead of 2. Write the corrected line(s) to fix it.',
    codeSnippet: `const handleDouble = () => {
  setCount(count + 1);
  setCount(count + 1);
};`,
    expectedKeywords: ['prev', '=>', 'setCount'],
    modelSolution: `const handleDouble = () => {
  setCount(prev => prev + 1);
  setCount(prev => prev + 1);
};`,
    explanation:
      'React batches state updates within an event handler. Passing an updater function (prev => prev + 1) reads the latest queued state instead of the stale closure value.',
    points: 15,
  },
  {
    id: 'ch-sql-having',
    title: 'Fix Grouped SQL Query',
    skillName: 'SQL',
    difficulty: 'Easy',
    language: 'sql',
    prompt: 'This query tries to find departments with more than 5 employees, but fails with a SQL error. What keyword replaces WHERE?',
    codeSnippet: `SELECT department, COUNT(*) AS total
FROM employees
WHERE COUNT(*) > 5
GROUP BY department;`,
    expectedKeywords: ['having'],
    modelSolution: `SELECT department, COUNT(*) AS total
FROM employees
GROUP BY department
HAVING COUNT(*) > 5;`,
    explanation:
      'WHERE filters individual rows before grouping. Aggregate conditions like COUNT(*) > 5 must be placed in a HAVING clause after GROUP BY.',
    points: 10,
  },
  {
    id: 'ch-express-async-error',
    title: 'Fix Express Error Middleware Signature',
    skillName: 'Express.js',
    difficulty: 'Medium',
    language: 'javascript',
    prompt: 'This Express error handler never catches forwarded errors via next(err). Explain what is missing and fix the signature.',
    codeSnippet: `app.use((err, req, res) => {
  res.status(500).json({ error: err.message });
});`,
    expectedKeywords: ['next', '4', 'err, req, res, next'],
    modelSolution: `app.use((err, req, res, next) => {
  res.status(500).json({ error: err.message });
});`,
    explanation:
      'Express identifies error-handling middleware strictly by checking for 4 parameters: (err, req, res, next). Without next, Express treats it as normal middleware.',
    points: 15,
  },
  {
    id: 'ch-python-default-arg',
    title: 'Debug Python Mutable Default Argument',
    skillName: 'Python',
    difficulty: 'Hard',
    language: 'python',
    prompt: 'Calling add_item("a") then add_item("b") returns ["a", "b"] instead of ["b"]. Explain why and fix the function signature.',
    codeSnippet: `def add_item(item, bucket=[]):
    bucket.append(item)
    return bucket`,
    expectedKeywords: ['none', 'if bucket is none'],
    modelSolution: `def add_item(item, bucket=None):
    if bucket is None:
        bucket = []
    bucket.append(item)
    return bucket`,
    explanation:
      'Default argument values in Python are evaluated once at function definition time. Using None and instantiating a new list inside the function avoids shared mutation across calls.',
    points: 20,
  },
  {
    id: 'ch-mongo-projection',
    title: 'Secure Mongoose User Query',
    skillName: 'MongoDB',
    difficulty: 'Easy',
    language: 'javascript',
    prompt: 'Modify this Mongoose query so it never returns the passwordHash field in the API response.',
    codeSnippet: `const user = await UserModel.findById(userId);`,
    expectedKeywords: ['select', '-passwordhash'],
    modelSolution: `const user = await UserModel.findById(userId).select('-passwordHash');`,
    explanation:
      'Using .select("-passwordHash") excludes sensitive credential hashes at the database query layer before returning the document to application code.',
    points: 10,
  },
];
