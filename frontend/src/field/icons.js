// Local vector glyphs, rendered upright even as the camera moves.
const paths = [
  'M12 2C7 2 7 3 7 6v2h7M7 8H5C1 8 1 16 5 16h2v-3q0-2 2-2h6q2 0 2-2V5q0-3-5-3M12 22q5 0 5-4v-2h-7m7 0h2c4 0 4-8 0-8h-2m-10 8v3q0 3 5 3M10 5h.2M14 19h.2',
  'M10 3Q9 11 2 12q7 1 8 9 1-8 8-9-7-1-8-9ZM19 2v6m-3-3h6m-3 12v4m-2-2h4',
  'M6 17a4 4 0 0 1-1-8 7 7 0 0 1 13-1 4.5 4.5 0 0 1 0 9ZM7 20q5 3 11 0',
  'M11 20H4V3h12v5M7 7h6M7 11h3M18 18l4 4M20 15a4.5 4.5 0 1 1-9 0 4.5 4.5 0 1 1 9 0Z',
  'M12 7v4M5 17l7-6 7 6M15 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM8 19a3 3 0 1 1-6 0 3 3 0 1 1 6 0Zm14 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
  'M14 2 4 14h7l-1 8 10-13h-7Z',
  'M4 6a8 3 0 1 0 16 0 8 3 0 1 0-16 0ZM4 6v12a8 3 0 0 0 16 0V6m-16 6a8 3 0 0 0 16 0',
  'M12 12C9 8 8 7 6 7a5 5 0 0 0 0 10c5 0 7-10 12-10a5 5 0 0 1 0 10c-2 0-3-1-6-5Z',
];
const service = {
  Flask: 'M8 3h8m-6 0v6L4 19q-1 2 2 2h12q3 0 2-2L14 9V3M7 14h10',
  Django: 'M13 3v15H9a5 5 0 0 1 0-10h4m5 0v9q0 3-3 4m3-18v1',
  AsyncIO: 'M3 9a9 9 0 0 1 16-3l2 3m0-5v5h-5M21 15a9 9 0 0 1-16 3l-2-3m0 5v-5h5',
  Celery: 'M19 6a9 9 0 1 0 0 12M6 12h12m-3-3 3 3-3 3',
  SQLAlchemy: paths[6],
  FAISS: paths[3],
  PGVector: paths[6],
  Pinecone: paths[6],
  OpenSearch: paths[3],
  'Tool calling': 'M8 5l-6 7 6 7M16 5l6 7-6 7M14 3l-4 18',
  'Multi-agent': paths[4],
  'Async processing': paths[7],
  'Request validation': 'M4 12l6 6L20 5',
  'Semantic search': paths[3],
  'Hybrid retrieval': paths[3],
  Dynamo: paths[6],
  'Grounded answers': 'M3 3h18v14H9l-6 5zM7 10l3 3 6-6',
  LLMs: paths[1],
  LangChain: 'M9 8l2-2a5 5 0 0 1 7 7l-2 2m-1 1-2 2a5 5 0 0 1-7-7l2-2m0 8 8-9',
  Lambda: 'M5 3h5l7 17h4M4 20l7-14',
  S3: paths[6],
  DynamoDB: paths[6],
  CloudWatch: 'M2 12h5l3-8 4 16 3-8h5',
  LangGraph: paths[4],
  Bedrock: paths[1],
  Redis: paths[6],
  Docker: 'M2 11h16l3-3m-18 3q2 17 15 0M6 7h2m3 0h2m-2-4h2',
  Chunking: 'M3 4h18v5H3zM3 15h7v5H3zm11 0h7v5h-7z',
  Ingestion: 'M12 2v13m-5-5 5 5 5-5M3 16v5h18v-5',
  Pydantic: 'M4 12l6 6L20 5',
};
export function icon(skill) {
  const d = service[skill.name] || (skill.children ? paths[skill.index] : null);
  const shape = d
    ? '<path d="' + d + '"/>'
    : '<text x="12" y="16" text-anchor="middle" stroke="none" fill="currentColor" font-size="11" font-weight="700">' +
      skill.name
        .split(' ')
        .map((w) => w[0])
        .join('')
        .slice(0, 3)
        .toUpperCase() +
      '</text>';
  return (
    '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">' +
    shape +
    '</svg>'
  );
}
