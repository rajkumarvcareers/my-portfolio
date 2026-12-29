export const titles = [
  'Generative AI',
  'Backend',
  'AWS cloud',
  'Vector search',
  'DevOps',
  'Evaluation',
  'Data & NLP',
  'Engineering',
];
export const descriptions = [
  'LangGraph coordinates tool calls and shared state. Bedrock and Azure OpenAI provide model inference.',
  'FastAPI serves asynchronous requests. Pydantic validates outputs and Redis caches repeated queries.',
  'S3, Lambda and SQS automate document ingestion. ECS and EKS host containerized services.',
  'Hybrid retrieval combines BM25 with vector search. Reranking selects passages for the language model.',
  'GitHub Actions deploys Docker workloads. Terraform and AWS CDK describe cloud infrastructure.',
  'RAGAS checks retrieval precision, recall and answer faithfulness. Pytest covers API behavior and error paths.',
  'Pandas, PyMuPDF and Unstructured prepare tabular data and documents for indexing.',
  'Code reviews, prompt versions and runbooks help teams investigate and roll back production changes.',
];
export const colors = [
  '#b492ff',
  '#87c7ff',
  '#ffb672',
  '#6ee4dc',
  '#ff92c5',
  '#9fb1ff',
  '#89e3ab',
  '#ebd390',
];
export const coords = [
    [30, 18],
    [69, 18],
    [83, 41],
    [16, 42],
    [81, 71],
    [35, 83],
    [17, 66],
    [62, 84],
  ],
  pairs = [
    [0, 1],
    [0, 3],
    [0, 5],
    [1, 2],
    [1, 5],
    [2, 4],
    [2, 6],
    [3, 6],
    [3, 5],
    [4, 7],
    [5, 7],
  ];
export const hints = [
  [
    'Lambda parses files uploaded to S3.',
    'Semantic chunks retain their source and section metadata.',
    'OpenSearch or PGVector supplies candidates for reranking.',
    'Claude answers with supporting passages and Bedrock Guardrails.',
  ],
  [
    'LangGraph classifies the incoming request.',
    'Retrieve related knowledge for this ticket.',
    'Pass context and tool output through shared graph state.',
    'Pydantic checks the response and retries invalid steps.',
  ],
  [
    'Pandas and Lambda remove noise and duplicate records.',
    'Index OpenAI or Bedrock embeddings for semantic search.',
    'DynamoDB and PostgreSQL retain earlier questions.',
    'Prompt chains turn incident histories into operational briefs.',
  ],
];
