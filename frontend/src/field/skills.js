// Employer numbers match the timeline. Project IDs reference the public catalog.
// Entries without a project or employer link are documented skills only.
import { knowledge } from '../../../shared/knowledge.ts';
const outcomes = new Map([
  [26, 29],
  [35, 38],
  [44, 47],
]);
const records = new Map(knowledge.map((r) => [r.id, r]));
// Each group defines the label, discipline, usage, project records, role,
// children and optional lab stage. Child tuples omit discipline and children.
const groups = [
  [
    'Python',
    'Backend engineering',
    'I build Python APIs and services for document search, support automation and reporting.',
    [26, 35, 44],
    0,
    [
      [
        'Flask',
        'I built REST APIs during my internship and used Flask in the reporting assistant.',
        [44],
        2,
      ],
      ['Django', 'I developed backend modules and REST endpoints for web applications.', [], 2],
      [
        'AsyncIO',
        'I use async I/O in FastAPI inference endpoints to handle concurrent requests.',
        [],
        0,
      ],
      ['Celery', 'Celery workers run scheduled ingestion and refresh the search index.', [44], 1],
      [
        'Pydantic',
        'I validate structured agent outputs before the next tool runs. Failed checks trigger a retry.',
        [35],
        0,
      ],
      [
        'SQLAlchemy',
        'SQLAlchemy is in my Python toolkit for working with relational data. My case studies do not specify a deployment.',
      ],
    ],
  ],
  [
    'Generative AI',
    'Language model applications',
    'I build applications that retrieve evidence, generate grounded answers and validate model output.',
    [26, 35, 44],
    0,
    [
      [
        'LLMs',
        'Claude on Bedrock generates answers from selected enterprise documents.',
        [26],
        0,
        6,
      ],
      [
        'Prompt engineering',
        'I chained prompts to turn incident histories into consistent operational briefs.',
        [44],
        1,
      ],
      [
        'LangChain',
        'I use LangChain in enterprise retrieval and support automation workflows.',
        [26, 35],
        0,
      ],
      [
        'LlamaIndex',
        'I used LlamaIndex to build semantic search over engineering records.',
        [44],
        1,
      ],
      [
        'Bedrock',
        'I use Bedrock for inference and guardrails, with provider fallback in the ticket workflow.',
        [26, 35],
        0,
        6,
      ],
      [
        'OpenAI',
        'I worked with OpenAI embeddings for conversational search. This portfolio also uses the Responses API for generated replies.',
        [44],
        1,
      ],
      [
        'Hugging Face',
        'I helped prototype text classification and keyword extraction using pretrained models.',
        [],
        2,
      ],
    ],
    6,
  ],
  [
    'AWS',
    'Cloud infrastructure',
    'I use S3, Lambda and SQS to ingest documents and ECS Fargate and EKS to run containerized services.',
    [26, 35, 44],
    0,
    [
      ['Lambda', 'Lambda parses new documents and prepares chunks for indexing.', [26, 44], 0, 0],
      [
        'S3',
        'Document uploads to S3 start the knowledge assistant’s ingestion process.',
        [26],
        0,
        0,
      ],
      [
        'API Gateway',
        'I use API Gateway with asynchronous inference endpoints. It also fronts Raj AI’s Lambda API.',
        [],
        0,
      ],
      [
        'DynamoDB',
        'I stored conversation state so follow-up requests could use earlier context.',
        [44],
        1,
      ],
      [
        'ECS Fargate',
        'I deploy containerized Python workloads using Fargate and health checks.',
        [],
        0,
      ],
      [
        'CloudWatch',
        'I use trace data and token counts to locate failures in a graph run.',
        [35],
        0,
      ],
      ['IAM', 'I scope AWS access to the resources and actions each service needs.', [], 0],
      ['SQS', 'SQS helps coordinate the processing of files arriving in S3.', [26], 0, 0],
    ],
  ],
  [
    'RAG',
    'Retrieval-augmented generation',
    'I combine keyword and semantic retrieval, rerank passages and retain source metadata so readers can check answers.',
    [26],
    0,
    [
      ['Ingestion', 'I built an ingestion path from S3 through Lambda and SQS.', [26], 0, 0],
      [
        'Chunking',
        'I split parsed files into semantic chunks while keeping section and source metadata.',
        [26],
        0,
        1,
      ],
      [
        'Embeddings',
        'I indexed document vectors and used embeddings from OpenAI and Bedrock for search.',
        [44],
        1,
        2,
      ],
      [
        'Query vectors',
        'I use the meaning of a query to retrieve related passages alongside keyword matches.',
        [26],
        0,
        4,
      ],
      [
        'Hybrid retrieval',
        'I combine BM25 with dense search so exact terms and related meanings both contribute.',
        [26],
        0,
        5,
      ],
      [
        'Reranking',
        'I reorder candidate passages before sending the strongest evidence to the model.',
        [26],
        0,
        5,
      ],
      [
        'RAGAS',
        'I evaluate retrieval precision, recall and answer faithfulness against reference questions.',
        [26],
        0,
      ],
      [
        'Grounded answers',
        'I keep the source of each passage attached to the answer so readers can check it.',
        [26],
        0,
        7,
      ],
    ],
    0,
  ],
  [
    'Agentic AI',
    'Stateful agent workflows',
    'I build LangGraph workflows that classify support requests, retrieve context, call tools and validate each result.',
    [35],
    0,
    [
      [
        'LangGraph',
        'I use graph nodes to separate classification, retrieval and tool execution.',
        [35],
        0,
      ],
      ['Multi-agent', 'I coordinate specialized agents using shared ticket state.', [35], 0],
      [
        'Tool calling',
        'The ticket agent retrieves context and calls tools before proposing a resolution.',
        [35],
        0,
      ],
      [
        'Stateful workflows',
        'The graph preserves ticket context so a failed step can retry without restarting the workflow.',
        [35],
        0,
      ],
      [
        'Structured outputs',
        'I check output against a Pydantic schema and retry invalid steps.',
        [35],
        0,
      ],
    ],
  ],
  [
    'FastAPI',
    'API development',
    'I build asynchronous inference APIs with request validation, Redis caching and rate limits.',
    [26, 35, 44],
    0,
    [
      ['REST APIs', 'I built REST endpoints for web applications and data services.', [], 2],
      ['Async processing', 'I use asyncio to handle concurrent inference requests.', [], 0],
      [
        'Request validation',
        'I test request validation and error paths using FastAPI TestClient and Pytest.',
        [],
        0,
      ],
      ['Redis', 'I use Redis to cache repeated requests in backend services.', [35], 0],
      [
        'API documentation',
        'I document API contracts with Swagger. My profile lists this as an engineering practice.',
      ],
    ],
  ],
  [
    'Vector DBs',
    'Vector databases and search',
    'I index document embeddings with source metadata and retrieve relevant context for language models.',
    [26, 44],
    0,
    [
      [
        'FAISS',
        'I used FAISS for similarity search over engineering documents. Raj AI also uses FAISS for lexical vectors.',
        [44],
        1,
        3,
      ],
      ['Pinecone', 'I used Pinecone to index embeddings for conversational search.', [44], 1, 3],
      [
        'Qdrant',
        'Qdrant is in my vector search toolkit. My public project descriptions do not identify a specific Qdrant deployment.',
      ],
      ['PGVector', 'I use PGVector to store and retrieve embeddings in PostgreSQL.', [26], 0, 3],
      [
        'OpenSearch',
        'I use OpenSearch Serverless for hybrid search over indexed enterprise documents.',
        [26],
        0,
        3,
      ],
      [
        'Semantic search',
        'I used embeddings to find related records even when the wording differs.',
        [44],
        1,
        5,
      ],
    ],
    3,
  ],
  [
    'DevOps',
    'Delivery and infrastructure',
    'I deploy containerized services with GitHub Actions and define infrastructure with Terraform and AWS CDK.',
    [],
    0,
    [
      ['Docker', 'I package Python services in containers for deployment to ECS and EKS.', [], 0],
      [
        'GitHub Actions',
        'I automate checks and deployment for containerized services. This portfolio also uses Actions for AWS and Pages.',
        [],
        0,
      ],
      ['CI/CD', 'Automated tests and health checks help detect deployment problems early.', [], 0],
      ['Terraform', 'I use Terraform to define cloud infrastructure as code.', [], 0],
      ['AWS CDK', 'I use AWS CDK to describe repeatable infrastructure in code.', [], 0],
    ],
  ],
];
export const links = [
  [0, 1],
  [0, 5],
  [0, 2],
  [0, 4],
  [1, 3],
  [1, 4],
  [1, 6],
  [2, 7],
  [2, 3],
  [2, 5],
  [3, 6],
  [3, 4],
  [4, 5],
  [5, 7],
];
export const skills = groups.map(
  ([name, area, summary, projects, role, children, stage], index) => {
    function skill(name, summary, ids = [], role, stage) {
      return {
        name,
        summary,
        area,
        index,
        stage,
        role,
        employer: records.get([2, 8, 13][role])?.title,
        projects: ids.map((id) => records.get(id)),
        outcome: ids.length ? records.get(outcomes.get(ids[0])).text : null,
      };
    }
    return {
      ...skill(name, summary, projects, role, stage),
      children: children.map((row) => skill(...row)),
    };
  },
);
