import rows from "./data/senior-schools.json";
import aliases from "./data/senior-school-aliases.json";
import details from "./data/senior-school-details.json";
import newer from "./data/school-list-newer-combinations.json";
import catalogue from "./data/senior-combinations-2026.json";

export const SCHOOL_CLUSTERS = ["C1", "C2", "C3", "C4"] as const;
type Detail = { combinations: string[]; location: string; constituency: string; ward: string; postal: string; page: string };
type Row = { id: string; name: string; county: string; sub_county: string; cluster: string; gender: string; boarding: string; special: boolean; words: string };
/** Lower case, no marks, so "St. Mary's" and "st marys" find the same school. */
const plain = (s: string) => s.toLowerCase().replace(/['’.]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const DETAILS = details as Record<string, Detail>;
const SCHOOLS: Row[] = (rows as string[][]).map(([id, name, county, sub_county, cluster, gender, boarding, special]) => ({
  id, name, county, sub_county, cluster, gender, boarding, special: Boolean(special), words: ` ${plain(name)} ${plain(DETAILS[id]?.location ?? "")} ${id.startsWith("sz-") ? "" : id}`,
}));
const BY_ID = new Map(SCHOOLS.map((s) => [s.id, s]));
const SUBJECTS = new Map<string, string[]>([...catalogue.map((c) => [c.code, c.subjects] as [string, string[]]), ...Object.entries(newer as Record<string, string[]>)]);
const LIMIT = 40;

export type SchoolQuery = { cluster?: string; county?: string; sub_county?: string; q?: string; teaches?: string };
const brief = ({ words: _words, ...s }: Row) => ({ ...s, combinations: DETAILS[s.id]?.combinations.length || null });

export function searchSchools(query: SchoolQuery) {
  const terms = plain(query.q ?? "").split(" ").filter(Boolean);
  const found = SCHOOLS.filter((s) => (!query.cluster || s.cluster === query.cluster) && (!query.county || s.county === query.county) && (!query.sub_county || s.sub_county === query.sub_county)
    && terms.every((t) => s.words.includes(` ${t}`)) && (!query.teaches || DETAILS[s.id]?.combinations.includes(query.teaches)));
  const first = terms.join(" ");
  found.sort((a, b) => Number(b.words.startsWith(` ${first}`)) - Number(a.words.startsWith(` ${first}`)) || a.name.localeCompare(b.name));
  return { total: found.length, schools: found.slice(0, LIMIT).map(brief) };
}
/** Counties and sub-counties that have a school in each cluster, for the two filters. */
export function schoolPlaces() {
  const places: Record<string, Record<string, string[]>> = {};
  for (const s of SCHOOLS) {
    const subs = ((places[s.cluster] ??= {})[s.county] ??= []);
    if (s.sub_county && !subs.includes(s.sub_county)) subs.push(s.sub_county);
  }
  return { places, listed: Object.fromEntries(SCHOOL_CLUSTERS.map((c) => [c, SCHOOLS.filter((s) => s.cluster === c && DETAILS[s.id]?.combinations.length).length])) };
}
/** A few schools had a temporary id before the Ministry register gave their KNEC code; plans saved with it still work. */
export function schoolDetail(asked: string) {
  const id = (aliases as Record<string, string>)[asked] ?? asked;
  const school = BY_ID.get(id);
  if (!school) return null;
  const d = DETAILS[id];
  return {
    ...brief(school), knec_code: id.startsWith("sz-") ? null : id, location: d?.location || null, constituency: d?.constituency || null, ward: d?.ward || null, postal: d?.postal || null,
    offered: (d?.combinations ?? []).map((code) => ({ code, subjects: SUBJECTS.get(code) ?? [] })), page: d ? `https://shulezote.co.ke/school/${d.page}/` : null,
  };
}
export type SchoolDetail = NonNullable<ReturnType<typeof schoolDetail>>;
