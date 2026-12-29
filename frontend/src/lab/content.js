export const stages = [
  [
    'Ingestion',
    'Ingest',
    'Accepts and normalizes the source documents. The sample knowledge base can be edited before each run.',
  ],
  [
    'Chunking',
    'Chunk',
    'Splits paragraphs into bounded text chunks. Each chunk is assigned a source ID for citation.',
  ],
  [
    'Embedding',
    'Embed',
    'Builds a vocabulary and calculates real TF-IDF numerical vectors. This is lexical, not neural, embedding.',
  ],
  [
    'Vector database',
    'Index',
    'Stores normalized document vectors in a browser-local in-memory index. No external database is used.',
  ],
  [
    'Query embedding',
    'Query',
    'Transforms the question into a vector using the same vocabulary and weighting as the documents.',
  ],
  [
    'Retrieval',
    'Retrieve',
    'Ranks indexed chunks by actual cosine similarity and selects the highest-scoring evidence.',
  ],
  [
    'LLM inference',
    'LLM',
    'Simulated generation stage: builds context and returns an extractive answer. No language model is connected.',
  ],
  [
    'Final output',
    'Output',
    'Displays the extracted evidence with citations, real similarity scores, and measured local compute time.',
  ],
];
export const sample =
  'Retrieval augmented generation (RAG) combines retrieval with language model generation. It finds relevant documents and provides their content to the model as context.\n\nA vector database stores numerical embeddings of documents and supports similarity search. In RAG, the database retrieves relevant passages that are close to the query vector.\n\nEmbeddings represent text as numerical vectors. Neural embedding models can encode semantic meaning; TF-IDF vectors instead represent weighted word frequency.\n\nCitations link generated or extracted claims to the source passages. When evidence is insufficient, a grounded system should decline to answer rather than invent information.\n\nA RAG pipeline typically includes document parsing, chunking, embedding, indexing, query retrieval, context construction, and response generation.';
