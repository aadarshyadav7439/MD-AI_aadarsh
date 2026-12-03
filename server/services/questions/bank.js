// Representative MOCK dataset (synthetic). It stands in for MargdarshakAI's question generation,
// for which no documented API was available. Format: [text, category, difficulty, key points].
const raw = {
  React: [
    ['What is the difference between state and props in React?', 'Technical', 'Easy', ['props are passed from parent and read-only', 'state is owned by the component', 'state changes trigger re-render']],
    ['Why do we need a key when rendering a list in React?', 'Technical', 'Easy', ['identifies items between renders', 'helps reconciliation', 'index keys cause bugs on reorder']],
    ['Explain how the useEffect hook works, including its dependency array and cleanup.', 'Technical', 'Medium', ['runs after render', 'dependencies control re-running', 'cleanup runs before next effect and on unmount']],
    ['When would you use useMemo or useCallback, and when would you avoid them?', 'Technical', 'Medium', ['memoize values or function identity', 'useful for expensive work or memoized children', 'has overhead, measure first']],
    ['A React page with a large list has become slow. How would you find and fix the problem?', 'Technical', 'Hard', ['profile first', 'virtualization or pagination', 'avoid unnecessary re-renders']],
    ['How does React reconciliation decide what to update in the DOM?', 'Technical', 'Hard', ['compares element trees', 'different type remounts subtree', 'keys match list children']],
  ],
  'Node.js': [
    ['What is Node.js and why is it good for I/O heavy applications?', 'Technical', 'Easy', ['JavaScript runtime on V8', 'non-blocking I/O', 'event loop']],
    ['What is middleware in Express?', 'Technical', 'Easy', ['function with req, res, next', 'runs in order', 'used for auth, logging, parsing, errors']],
    ['Explain the Node.js event loop in your own words.', 'Technical', 'Medium', ['single JavaScript thread', 'callbacks queued in phases', 'microtasks run before the next callback']],
    ['How do you handle errors in asynchronous Express route handlers?', 'Technical', 'Medium', ['try catch or rejected promise handling', 'central error middleware', 'do not leak internal details']],
    ['How would you handle a CPU intensive task in a Node.js server?', 'Technical', 'Hard', ['it blocks the event loop', 'worker threads or child processes', 'job queue']],
    ['How would you make a payment API safe against duplicate requests?', 'Technical', 'Hard', ['idempotency key', 'database unique constraint', 'transaction and stored result']],
  ],
  DSA: [
    ['What is the difference between an array and a linked list?', 'Technical', 'Easy', ['contiguous memory and constant time index access', 'linked list insertion at known node is constant', 'linked list access is linear']],
    ['Explain how a stack and a queue differ, with one use of each.', 'Technical', 'Easy', ['stack is last in first out', 'queue is first in first out', 'valid use cases']],
    ['How does a hash map work, and what happens on a collision?', 'Technical', 'Medium', ['hash function picks bucket', 'chaining or open addressing', 'average constant, worst linear']],
    ['How would you detect a cycle in a linked list?', 'Technical', 'Medium', ['slow and fast pointers', 'they meet if there is a cycle', 'linear time and constant space']],
    ['How would you design an LRU cache with constant time operations?', 'Technical', 'Hard', ['hash map plus doubly linked list', 'move used item to front', 'evict from tail']],
    ['Compare breadth first search and depth first search. When do you choose each?', 'Technical', 'Hard', ['queue versus stack or recursion', 'BFS gives shortest path in unweighted graph', 'memory trade-offs']],
  ],
  'System Design': [
    ['What is the difference between vertical and horizontal scaling?', 'Technical', 'Easy', ['bigger machine versus more machines', 'horizontal needs load balancing', 'trade-offs in cost and complexity']],
    ['What is caching and where can you add it in a web application?', 'Technical', 'Easy', ['store results for faster reuse', 'browser, CDN, server, database layers', 'invalidation or expiry']],
    ['How does a load balancer work and why is statelessness helpful?', 'Technical', 'Medium', ['distributes requests', 'health checks', 'any server can serve any request']],
    ['How would you design a URL shortener?', 'Technical', 'Medium', ['unique short code generation', 'key value storage and redirect', 'caching for heavy reads']],
    ['Design a notification system that must not lose messages.', 'Technical', 'Hard', ['durable queue', 'retries with idempotent consumers', 'dead letter handling and monitoring']],
    ['How would you add rate limiting across several API servers?', 'Technical', 'Hard', ['token bucket or window algorithm', 'shared store such as Redis', 'atomic updates and failure behaviour']],
  ],
  SQL: [
    ['What is the difference between a primary key and a foreign key?', 'Technical', 'Easy', ['primary key uniquely identifies a row', 'foreign key references another table', 'referential integrity']],
    ['What is the difference between WHERE and HAVING?', 'Technical', 'Easy', ['WHERE filters rows before grouping', 'HAVING filters groups', 'HAVING can use aggregates']],
    ['Explain the difference between an inner join and a left join.', 'Technical', 'Medium', ['inner keeps matches only', 'left keeps all left rows', 'nulls for missing matches']],
    ['What is an index? What are its benefits and costs?', 'Technical', 'Medium', ['speeds up lookups, often B-tree', 'slower writes and extra storage', 'depends on query pattern']],
    ['What are transaction isolation levels and what problems do they prevent?', 'Technical', 'Hard', ['read committed, repeatable read, serializable', 'dirty and non-repeatable reads, phantoms', 'consistency versus concurrency']],
    ['A query has become slow in production. How do you investigate it?', 'Technical', 'Hard', ['EXPLAIN plan', 'indexes and scanned rows', 'measure before and after']],
  ],
  HR: [
    ['Tell me about yourself.', 'HR', 'Easy', ['relevant background', 'skills and projects', 'link to the role']],
    ['Why do you want this role?', 'HR', 'Easy', ['specific interest', 'fit with skills', 'what they want to learn']],
    ['What is one weakness you are working on?', 'HR', 'Medium', ['honest weakness', 'concrete actions', 'progress']],
    ['Where do you see yourself in three years?', 'HR', 'Medium', ['realistic goal', 'growth plan', 'relevance to role']],
    ['Why should we hire you over other candidates?', 'HR', 'Hard', ['specific strengths', 'evidence', 'value to the team']],
  ],
  Behavioral: [
    ['Describe a time you worked in a team to finish something.', 'Behavioral', 'Easy', ['situation and task', 'own actions', 'result']],
    ['Tell me about a time you missed a deadline or nearly missed one.', 'Behavioral', 'Medium', ['context', 'actions taken and communication', 'what was learned']],
    ['Describe a disagreement with a teammate and how you resolved it.', 'Behavioral', 'Medium', ['both viewpoints', 'constructive actions', 'outcome']],
    ['Tell me about a decision you made with incomplete information.', 'Behavioral', 'Hard', ['uncertainty and risk', 'reasoning', 'outcome and reflection']],
  ],
  Projects: [
    ['Walk me through a project you are proud of.', 'Projects', 'Easy', ['problem', 'own contribution', 'technology and outcome']],
    ['What was the hardest bug you fixed in a project?', 'Projects', 'Medium', ['symptom', 'debugging process', 'root cause and fix']],
    ['Explain one important technical decision in your project and its trade-offs.', 'Projects', 'Medium', ['options considered', 'reason for choice', 'trade-offs']],
    ['If your project suddenly had a hundred times more users, what would break first?', 'Projects', 'Hard', ['identify bottleneck', 'how to measure', 'proposed changes']],
  ],
};

export const TOPICS = Object.keys(raw);

export const QUESTION_BANK = Object.entries(raw).flatMap(([topic, list]) =>
  list.map(([text, category, difficulty, keyPoints]) => ({ topic, text, category, difficulty, keyPoints })));
