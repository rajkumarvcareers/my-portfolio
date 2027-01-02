import { knowledge } from '../../../shared/knowledge.ts';
import { tenureAnswer } from '../../../shared/tenure.ts';
// Short, independently edited fact phrases keyed by stable evidence IDs.
// Combine selected facts at runtime. Never display the retrieval document.
export function academicAnswer(row) {
  const [, subject, college, years] = row.text.split(' · ');
  return `Raj earned a B.Tech in ${subject} at ${college} (${years}).`;
}
const work = {
  3: 'designs enterprise retrieval-augmented generation (RAG) pipelines that combine keyword search with vector matching',
  4: 'builds LangGraph multi-agent workflows to classify and resolve support tickets',
  5: 'checks outputs with Bedrock Guardrails and Pydantic and evaluates LLM retrieval quality with RAGAS',
  6: 'builds asynchronous Python microservices using FastAPI and Redis caching and deploys containers on ECS Fargate and EKS',
  7: 'maintains CI tests with GitHub Actions, applies least-privilege IAM, manages AWS infrastructure with Terraform and CDK, and monitors services with CloudWatch',
  9: 'built semantic search with LlamaIndex, OpenAI and Bedrock embeddings, FAISS and Pinecone',
  10: 'automated data ingestion and index refreshes with Pandas and AWS Lambda',
  11: 'implemented conversation memory and used multi-step prompts to summarize incidents',
  12: 'used CloudWatch and X-Ray to tune SQL queries and API performance',
  14: 'built Python REST APIs with Flask, Django and SQL',
  15: 'used Pandas and Boto3 to validate spreadsheets and upload them to S3',
  16: 'implemented JWT authentication and role-based permissions',
  17: 'helped prototype text classification and keyword extraction',
};
const facts = {
  1: 'Raj Kumar Vankudoth is a Bengaluru-based Python developer working on generative AI, search and AWS services.',
  26: 'His knowledge assistant helps teams find answers in enterprise documents and check the original sources.',
  27: 'The knowledge assistant addresses the time teams spend looking through technical files.',
  28: 'The assistant indexes documents automatically and combines keyword and semantic matches before reranking them.',
  29: 'Teams can check supporting passages and evaluate answer quality before release.',
  31: 'An S3 upload triggers Lambda and SQS processing so new files can be searched. Each chunk retains its source metadata.',
  32: 'BM25 finds keyword matches while dense vectors capture similar meanings in OpenSearch Serverless or PGVector. A reranker orders the candidates.',
  33: 'Claude on Bedrock uses the retrieved sources, with guardrails and Pydantic checking its output.',
  34: 'Raj uses RAGAS and reference questions to evaluate changes to prompts and retrieval.',
  35: 'His support agent classifies tickets, looks up context and checks tool results before proceeding.',
  36: 'The ticket workflow has to handle both invalid outputs and provider throttling.',
  37: 'LangGraph keeps ticket context across steps and supports retries when validation fails.',
  38: 'The support agent checks tool results before passing them on and helps teams trace failed ticket steps.',
  40: 'A LangGraph node classifies the ticket and passes its context to the lookup and tool steps.',
  41: 'A failed Pydantic check sends the affected step back for another attempt.',
  42: 'The ticket agent backs off and can switch between Bedrock and Azure OpenAI during rate limits.',
  43: 'CloudWatch traces and token counts help identify the failing graph node.',
  44: 'His conversational search assistant keeps context across questions and prepares operational reports.',
  45: 'Engineers needed a way to search logs and manuals while assembling incident histories.',
  46: 'The reporting assistant combines indexed search with conversation memory and scheduled updates.',
  47: 'Engineers can revisit an incident and produce a consistent brief from refreshed records.',
  49: 'Pandas and Lambda prepare documents for embedding and indexing in Pinecone or FAISS.',
  50: 'DynamoDB and RDS PostgreSQL retain context for later questions.',
  51: 'EventBridge, Step Functions and Celery coordinate ingestion and index updates.',
  52: 'Prompt chains turn incident histories into briefs. CloudWatch and X-Ray help diagnose bottlenecks.',
  53: 'Lambda splits S3 files into chunks. Each chunk is embedded and indexed with metadata pointing back to its source.',
  54: academicAnswer(knowledge.find((d) => d.id === 54)),
};
export function summarize(q, local) {
  const { rows, tool } = local;
  if (tool === 'tenure') return tenureAnswer(rows, q);
  if (tool === 'clarifyEmployer') return 'Which employer do you mean — HCL, Wipro or Zytcode?';
  if (tool === 'scope')
    return 'Raj’s roles, responsibilities, technical skills and projects are documented. I can’t confirm unpublished client details, precise business metrics or a guaranteed start date. I also keep private information out of the conversation.';
  if (tool === 'private')
    return 'I can share Raj’s public professional details, but I keep private information and credentials confidential.';
  if (tool === 'unknown')
    return 'That detail isn’t documented in Raj’s public profile. I can help with his verified roles or projects.';
  if (tool === 'unsupported') return 'I can’t verify that claim from Raj’s documented work.';
  if (tool === 'outside')
    return 'I focus on Raj’s professional background. You can ask about his projects, work experience or technical skills.';
  if (tool === 'spelling') return 'Could you clarify the employer or technology you meant?';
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
  if (tool === 'impact')
    return rows
      .map((r) => '• ' + r.title + ' — ' + (facts[r.id] || 'Raj ' + work[r.id] + '.'))
      .join('\n');
  if (tool.startsWith('tech_') || tool === 'technology') {
    const statements = [];
    const skill = tool.slice(5);
    const stacks = rows.filter((r) => r.tags.startsWith('stack'));
    if (stacks.length) {
      const term = stacks[0].text.split(', ').find((t) => t.toLowerCase() === skill);
      if (term)
        statements.push(
          term +
            ' is part of the stack for ' +
            stacks
              .filter((r) => r.text.includes(term))
              .map((r) => r.title)
              .join(' and ') +
            '.',
        );
    }
    for (const r of rows) {
      if (work[r.id]) statements.push('At ' + r.title + ', Raj ' + work[r.id] + '.');
      else if (facts[r.id]) statements.push(r.title + ' — ' + facts[r.id]);
    }
    if (skill === 'embedding')
      return statements.join(' ') + ' The exact embedding model version isn’t listed.';
    if (statements.length) return statements.slice(0, 4).join('\n\n');
  }
  if (tool === 'project') {
    const steps = rows.map((r) => facts[r.id]).filter(Boolean);
    const stack = rows.find((r) => r.tags.startsWith('stack'));
    if (stack)
      steps.unshift('The stack includes ' + stack.text.split(', ').slice(0, 5).join(', ') + '.');
    return (rows[0].title + ' — ' + steps.slice(0, 3).join(' ')).trim();
  }
  const roles = rows.filter((d) => d.tags.startsWith('career'));
  if (roles.length > 1 && tool === 'get_work_experience')
    return roles
      .map((r) => r.title + ' — ' + r.text.split(' · ').slice(0, 2).join(', '))
      .join('\n');
  const role = roles[0];
  const duties = rows.map((r) => work[r.id]).filter(Boolean);
  if (role && ['duties', 'projects', 'stack', 'get_work_experience'].includes(tool)) {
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
    if (tool === 'duties' && duties.length >= 3) {
      const roleName = name.split(' — ')[0];
      return (
        'Raj ' +
        (current ? 'works' : 'worked') +
        ' at ' +
        role.title +
        ' as ' +
        (/^[aeiou]/i.test(name) ? 'an ' : 'a ') +
        roleName +
        '.\n\n' +
        duties.map((d) => '• He ' + d + '.').join('\n')
      );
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
      if (r.tags.startsWith('career')) return;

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
    summaries
      .slice(0, tool === 'search_projects' || tool.startsWith('tech_') ? 3 : 2)
      .join('\n\n') || 'I couldn’t verify that detail in Raj’s profile.'
  );
}
