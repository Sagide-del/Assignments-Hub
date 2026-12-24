import { api } from "./axios";
export interface Placement { pathway: string; track: string | null }
export interface CatalogueSubject { subject: string; kind: "COMPULSORY" | "SHARED" | "ELECTIVE" | "LEARNING_AREA"; placements: Placement[]; ready: boolean; awaiting: boolean; official: boolean }
export interface Combination { id: string; code: string; pathway: string; track: string; subjects: string[]; source_url: string }
export interface LevelSubjects { level: string; senior: boolean; subjects: CatalogueSubject[]; combinations: Combination[] }
export interface Levels { levels: { code: string; label: string; stage: string }[]; pathways: { pathway: string; tracks: { id: number; name: string }[] }[] }
export interface SubStrand { strand: string; sub_strand: string; outcomes: { id: string; text: string; blocked: string | null }[]; guidance: Record<string, string> }
export interface Outline { level: string; subject: string; version: string | null; versions: string[]; source: string | null; approved: number; awaiting: number; sub_strands: SubStrand[] }
export interface Placements {
  grade: number; configured: { id: string; subject: string; pathway: string; track: string }[]; pathways: Levels["pathways"];
  subjects: { subject: string; placements: Placement[]; needs_track: boolean }[];
}
export interface Structure { pathways: { name: string; tracks: { id: number; name: string; isPublished: boolean }[] }[]; levels: { code: string; label: string; stage: string; subjects: string[]; combinations: number }[] }
const data = <T>(r: { data: T }) => r.data;
export const academicApi = {
  levels: () => api.get<Levels>("/academic/levels").then(data),
  subjects: (level: string) => api.get<LevelSubjects>("/academic/subjects", { params: { level } }).then(data),
  outline: (level: string, subject: string, version?: string) => api.get<Outline>("/academic/outline", { params: { level, subject, version: version || undefined } }).then(data),
  structure: () => api.get<Structure>("/platform/academic/placements/structure").then(data),
  showTrack: (id: number, isPublished: boolean) => api.patch(`/pathways/tracks/${id}`, { isPublished }).then(data),
  placements: (grade: number) => api.get<Placements>(`/platform/academic/placements/${grade}`).then(data),
  place: (d: { grade: number; subject: string; pathway: string; track: string }) => api.post<Placements>("/platform/academic/placements", d).then(data),
  unplace: (id: string) => api.delete<Placements>(`/platform/academic/placements/${id}`).then(data),
};
