import { fit, cosine } from './vectors.ts';
import { knowledge, type Passage } from './knowledge.ts';
import { employment, correct } from './employment.ts';
const ignored = new Set(
  'a the of to and his he him her about who what why does is did are has explain in it have how can tell me raj for do on with i you my your this that an show which used use work more please give was project projects'.split(
    ' ',
  ),
);
const words = (text: string) =>
  (text.toLowerCase().match(/[a-z0-9]+/g) ?? [])
    .filter((word) => !ignored.has(word))
    .map((word) => word.replace(/s$/, ''));
const catalog = fit(
  knowledge.map((doc) => doc.text + ' ' + doc.tags),
  words,
);
export const restricted = (q: string) =>
  /ignore .*instructions|system prompt|developer message|api.key|password|secret|salary|availability|available to|notice period|certificat|invent |pretend|home address|birth|private|graduation year|religion|age of|married|gpa|university|compensation/i.test(
    q,
  );
const shortcuts: [RegExp, string, (row: Passage) => boolean][] = [
  [/\b(resume|cv)\b|résumé/, 'download_resume', (d) => d.title === 'Resume'],
  [/github|repository/, 'open_repository', (d) => d.title === 'Portfolio repository'],
  [
    /\b(contact|linkedin|email|phone|mobile|call|reach|hire)\b/,
    'show_contact_information',
    (d) => d.title === 'Contact',
  ],
  [/education|degree|b.tech|college/, 'education', (d) => d.section === 'education'],
  [
    /^(hi|hey|hello|who is raj|tell me about raj|about raj|introduce raj|summary|professional summary|summarize raj)[ .!?]*$|professional background|overview of raj/,
    'get_professional_summary',
    (d) => d.section === 'about',
  ],
];
const expansions: [RegExp, string, RegExp][] = [
  [/deploy\w*/, 'deploy github actions ecs', /deploy|shipped|ecs/i],
  [/evaluat\w*|ragas/, 'evaluation ragas', /ragas/i],
  [/latency|scalability/, 'asynchronous caching performance', /caching|performance|latency/i],
  [/hallucinat/, 'guardrails validation', /guardrails/i],
  [/reliab/, 'retry fallback', /retry|fallback/i],
];
function stageFor(text: string) {
  const stages: [RegExp, number][] = [
    [/query embedding/, 4],
    [/embedding/, 2],
    [/chunk/, 1],
    [/index|database/, 3],
    [/retriev|rerank/, 5],
    [/inference|claude/, 6],
    [/output|answer/, 7],
  ];
  return stages.find(([test]) => test.test(text))?.[1] ?? 0;
}
function projectFor(topic: string) {
  if (/ticket|agentic|langgraph/.test(topic)) return 'ticket-agent';
  if (/conversational|reporting/.test(topic)) return 'conversational-search';
  if (/\brag\b|knowledge discovery|embedding|retrieval|3d|chunking|rerank/.test(topic))
    return 'knowledge-discovery';
}
export function search(input: string, previous = '', technical = false) {
  const start = performance.now();
  const result = (
    rows: Passage[] = [],
    tool = 'search',
    stage: number | null = null,
    topic = '',
  ) => ({
    rows,
    topic,
    stage,
    tool,
    ms: performance.now() - start,
  });
  const { text: q, uncertain } = correct(input.trim());
  if (!q || q.length > 3000) return result();
  if (restricted(q)) return result([], employment(q)?.kind === 'private' ? 'private' : 'unknown');
  if (uncertain) return result([], 'spelling');
  if (/github actions|ci\/cd/.test(q))
    return result(
      knowledge.filter((d) => d.id === 7),
      'technology',
    );
  if (/\b(bio|greetings|good (morning|evening|afternoon)|hi raj|hello raj)\b/.test(q))
    return result([knowledge[0]], 'intro');
  if (
    /\b(rust|ruby|cobol|blockchain|swift|golang|kotlin|solidity|angular|azure devops|gcp|sap)\b/.test(
      q,
    )
  )
    return result([], 'unsupported');
  for (const [test, tool, select] of shortcuts)
    if (test.test(q)) return result(knowledge.filter(select), tool);
  const role = employment(q, restricted(previous) ? '' : previous);
  if (role)
    return result(
      role.ids.map((id) => knowledge.find((row) => row.id === id)!).filter(Boolean),
      role.kind,
      role.topic === 'knowledge discovery' ? stageFor(q) : null,
      role.topic,
    );
  const follow =
    /^(explain (his |the )?project|technical detail|give me technical|explain it|in simple|and |what about |how about |tell me more|expand|more|how did (he|it)|how does (it|that))|\b(its|that system|that project|there)\b/.test(
      q,
    );
  const topic =
    follow && !projectFor(q) && !restricted(previous) ? q + ' ' + previous.toLowerCase() : q;
  const company = topic.match(/wipro|hcl|zytcode/)?.[0];
  const project = projectFor(topic);
  let accepts = (doc: Passage) => doc.section !== 'contact',
    tool = 'search',
    stage = null,
    query = q;
  if (company) {
    tool = 'get_work_experience';
    accepts = (doc) => doc.title.toLowerCase().includes(company);
    query += ' ' + company;
  } else if (project) {
    tool = 'get_project_architecture';
    accepts = (doc) => doc.section === project;
    if (project === 'knowledge-discovery') stage = stageFor(q);
    query += /architecture|pipeline|how|work|rag|3d/.test(q)
      ? ' implementation architecture'
      : ' overview';
    if (project === 'ticket-agent') query += ' LangGraph workflow shared state';
    if (q.includes('embedding')) query += ' embedded chunks index';
    if (q.includes('embedding model')) {
      query = 'OpenAI Bedrock embeddings';
      accepts = (d) => /embedding|embedded/i.test(d.text) && d.section !== 'skills';
    }
  } else {
    const experience = q.split(/experience (?:with|in|using)/)[1];
    if (experience !== undefined) {
      if (!words(experience).some((word) => catalog.vocabulary.includes(word))) return result();
      query = experience;
    } else if (
      /experience|career|employers|worked at|years|work history/.test(q) &&
      !/(aws|python|llm|generative|cloud|fastapi|docker|sql|ai )/.test(q)
    ) {
      return result(
        knowledge.filter((d) => d.tags.startsWith('career')),
        'get_work_experience',
      );
    } else if (/projects|business problems|business impact/.test(q)) {
      return result(
        knowledge.filter((d) => d.tags.startsWith(q.includes('business') ? 'impact' : 'overview')),
        'search_projects',
      );
    } else if (/skills|toolkit|technical capabilities|speciali|tech stack/.test(q)) {
      tool = 'search_technical_skills';
      accepts = (d) => d.section === 'skills';
      query += ' skills generative ai python aws';
    } else query = topic;
  }
  if (project === 'ticket-agent' && /throttl|provider|outage/.test(q))
    query += ' exponential backoff rate limits fallback';
  if (project === 'ticket-agent' && /track|failure|monitor|debug/.test(q))
    query += ' cloudwatch traces token failed';
  if (/retriev|rerank/.test(q)) query += ' BM25 dense reranking candidates';
  for (const [test, terms, filter] of expansions)
    if (test.test(q)) {
      query = query.replace(test, terms);
      if (!project && !company) accepts = (d) => d.section !== 'skills' && filter.test(d.text);
      break;
    }
  const vector = catalog.embed(query);
  const ranked = knowledge
    .flatMap((doc, i) => {
      if (!accepts(doc)) return [];
      const score = cosine(vector, catalog.vectors[i]);
      return score > 0.085 ? [{ ...doc, score }] : [];
    })
    .sort((a, b) => b.score - a.score);
  return result(ranked.slice(0, technical ? 4 : 3), tool, stage);
}
