export const FIELDS: readonly (readonly [value: string, en: string, ha: string])[] = [
  ["HEALTH", "Medicine and health", "Likitanci da lafiya"],
  ["ENGINEERING", "Engineering and building", "Injiniyanci da gini"],
  ["COMPUTING", "Computing", "Kwamfuta"],
  ["SCIENCE", "Science", "Kimiyya"],
  ["LAW", "Law", "Shari'a"],
  ["BUSINESS", "Business and finance", "Kasuwanci da kuɗi"],
  ["EDUCATION", "Teaching and education", "Koyarwa da ilimi"],
  ["AGRICULTURE", "Agriculture", "Noma"],
  ["ARTS", "Arts, languages and media", "Fasaha, harsuna da yaɗa labarai"],
  ["ISLAMIC", "Islamic studies", "Ilimin addinin Musulunci"],
  ["PUBLIC", "Public service", "Aikin gwamnati"],
  ["TRADES", "Trades and crafts", "Sana'o'in hannu"],
];
export const FIELD_VALUES = FIELDS.map(([v]) => v);
export const fieldLabel = (value: string, ha = false) => FIELDS.find(([v]) => v === value)?.[ha ? 2 : 1] ?? value;

type Candidate = { id: string; field: string; gender: string; capacity: number; active: number };

/** Mentors with room, best first: same field, then same gender, then the fewest students. */
export function rankMentors<M extends Candidate>(mentors: M[], request: { field: string; gender: string }) {
  const score = (m: M) => (m.field === request.field ? 0 : 2) + (m.gender === request.gender ? 0 : 1);
  return mentors.filter((m) => m.active < m.capacity).sort((a, b) => score(a) - score(b) || a.active - b.active);
}
