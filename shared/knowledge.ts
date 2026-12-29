import records from '../knowledge_base/portfolio.json' with { type: 'json' };
export interface Passage {
  id: number;
  title: string;
  text: string;
  tags: string;
  section: string;
  score?: number;
}
// IDs identify editorial chunks. Never renumber them at build time.
export function ingest(input: Passage[]) {
  const ids = new Set<number>();
  return input.map((record) => {
    const { id, text, tags, title, section } = record;
    if (
      !Number.isSafeInteger(id) ||
      id < 1 ||
      ids.has(id) ||
      !text?.trim() ||
      text.length > 1200 ||
      !title?.trim() ||
      !tags?.trim() ||
      !/^[-a-z0-9]+$/.test(section)
    )
      throw Error('Invalid portfolio record ' + id);
    ids.add(id);
    return { id, text: text.trim(), tags, title, section };
  });
}
export const knowledge = ingest(records);
