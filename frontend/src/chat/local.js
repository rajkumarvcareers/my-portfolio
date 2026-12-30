// Short, independently edited fact phrases keyed by stable evidence IDs.
// Combine selected facts at runtime. Never display the retrieval document.
const work = {
  3: 'designs retrieval pipelines that combine keyword search with vector matching',
  4: 'builds LangGraph agents to classify and resolve support tickets',
  5: 'checks outputs with Bedrock Guardrails and Pydantic and uses RAGAS to evaluate retrieval',
  6: 'builds asynchronous FastAPI services with Redis caching and deploys containers on ECS Fargate and EKS',
  7: 'maintains tests, CI workflows and CloudWatch monitoring',
  9: 'built semantic search with LlamaIndex, FAISS and Pinecone',
  10: 'automated data ingestion and index refreshes with Pandas and AWS Lambda',
  11: 'implemented conversation memory and used multi-step prompts to summarize incidents',
  12: 'used CloudWatch and X-Ray to tune SQL queries and API performance',
  14: 'built Flask and Django APIs backed by SQL',
  15: 'automated spreadsheet validation and S3 uploads',
  16: 'implemented JWT authentication and role-based permissions',
  17: 'helped prototype text classification and keyword extraction',
};
const facts = {
  1: 'Raj Kumar Vankudoth is a Bengaluru-based Python developer working on generative AI, search and AWS services.',
  26: 'His knowledge assistant helps teams find answers in enterprise documents and check the original sources.',
  27: 'The knowledge assistant addresses the time teams spend looking through technical files.',
  28: 'The assistant indexes documents automatically and combines keyword and semantic matches before reranking them.',
  29: 'Teams can check supporting passages and evaluate answer quality before release.',
  31: 'An S3 upload triggers parsing through Lambda and SQS. Chunks keep their source metadata.',
  32: 'BM25 finds keyword matches while vector search captures similar meanings. A reranker orders the candidates.',
  33: 'Claude on Bedrock uses the retrieved sources, with guardrails and Pydantic checking its output.',
  34: 'Raj uses RAGAS and reference questions to evaluate changes to prompts and retrieval.',
  35: 'His support agent classifies tickets, looks up context and checks tool results before proceeding.',
  36: 'The ticket workflow has to handle both invalid outputs and provider throttling.',
  37: 'LangGraph keeps ticket context across steps and supports retries when validation fails.',
  38: 'The agent reduces handoffs and helps support teams locate failed steps.',
  40: 'A LangGraph node classifies the ticket and passes its context to the lookup and tool steps.',
  41: 'A failed Pydantic check sends the affected step back for another attempt.',
  42: 'The ticket agent backs off and can switch between Bedrock and Azure OpenAI during rate limits.',
  43: 'CloudWatch traces and token counts help identify the failing graph node.',
  44: 'His conversational search assistant keeps context across questions and prepares operational reports.',
  45: 'Engineers needed a way to search logs and manuals while assembling incident histories.',
  46: 'The reporting assistant combines indexed search with saved conversation state and scheduled updates.',
  47: 'Engineers can revisit an incident and produce a consistent brief from refreshed records.',
  49: 'Pandas and Lambda prepare documents for embedding and indexing in Pinecone or FAISS.',
  50: 'DynamoDB and PostgreSQL retain context for later questions.',
  51: 'EventBridge, Step Functions and Celery coordinate ingestion and index updates.',
  52: 'Prompt chains turn incident histories into briefs. CloudWatch and X-Ray help diagnose bottlenecks.',
  53: 'The pipeline splits uploaded files into chunks and keeps source metadata with each indexed vector.',
  54: 'Raj holds a B.Tech in Electronics and Communication Engineering.',
};
export function summarize(q, local) {
  const { rows, tool } = local;
  if (/^(hi|hello|hey)[.! ]*$/i.test(q))
    return 'Hi! What would you like to know about Raj’s experience or projects?';
  if (tool === 'clarify')
    return 'Which project do you mean — the knowledge assistant, ticket agent or reporting assistant?';
  if (!rows.length)
    return 'I can help with Raj’s work history, projects and skills. I couldn’t verify that detail in his public profile.';
  if (tool === 'download_resume') return 'You can download Raj’s résumé using the PDF link below.';
  if (tool === 'open_repository')
    return 'Open the GitHub link below to explore the portfolio source code.';
  if (tool === 'show_contact_information') {
    const fields = rows[0].text.split(' · ');
    const names = ['Email', 'Mobile', 'LinkedIn'];
    const selected = [/e-?mail/i, /phone|mobile|call|number/i, /linkedin/i].map((r) => r.test(q));
    return fields
      .map((v, i) => (selected[i] || !selected.some(Boolean) ? names[i] + ' — ' + v : ''))
      .filter(Boolean)
      .join('\n');
  }
  const roles = rows.filter((d) => d.tags.startsWith('career'));
  if (roles.length > 1)
    return roles
      .map((r) => r.title + ' — ' + r.text.split(' · ').slice(0, 2).join(', '))
      .join('\n');
  const role = roles[0];
  const duties = rows.map((r) => work[r.id]).filter(Boolean);
  if (role) {
    if (tool === 'stack' && duties.length)
      return 'At ' + role.title + ', Raj ' + duties.slice(0, 2).join('. He ') + '.';
    const [name, dates] = role.text.split(' · ');
    const current = dates.includes('Present');
    if (tool === 'projects') {
      const projects = rows.filter((d) => d.id !== role.id);
      return projects.length
        ? 'At ' +
            role.title +
            ', Raj ' +
            (current ? 'works' : 'worked') +
            ' on ' +
            projects.map((r) => r.title).join(' and ') +
            '. ' +
            projects.map((r) => facts[r.id]).join(' ')
        : 'The profile lists Raj’s role at ' + role.title + ' but doesn’t name a project there.';
    }
    const intro =
      'Raj ' +
      (current ? 'works' : 'worked') +
      ' at ' +
      role.title +
      ' as ' +
      (/^[aeiou]/i.test(name) ? 'an ' : 'a ') +
      name +
      ' (' +
      dates +
      ').';
    return intro + (duties.length ? ' He ' + duties.slice(0, 2).join(' and ') + '.' : '');
  }
  if (/embedding model/i.test(q))
    return 'Raj’s profile names OpenAI and Bedrock as embedding providers, without a specific model version.';
  const summaries = rows
    .map((r) => {
      if (work[r.id]) return 'At ' + r.title + ', Raj ' + work[r.id] + '.';
      if (facts[r.id]) return facts[r.id];
      if (r.section === 'skills' || r.tags.startsWith('stack')) {
        const terms = r.text
          .split(', ')
          .sort(
            (a, b) =>
              Number(q.toLowerCase().includes(b.toLowerCase())) -
              Number(q.toLowerCase().includes(a.toLowerCase())),
          );
        return r.title + ' — ' + terms.slice(0, 4).join(', ') + '.';
      }
    })
    .filter(Boolean);
  return (
    summaries.slice(0, tool === 'search_projects' ? 3 : 2).join('\n\n') ||
    'I couldn’t verify that detail in Raj’s profile.'
  );
}
