import content from "../.generated/catalog.json";

export interface ArchiveRecord {
  id: string;
  uid: string;
  readingMinutes: number;
  headings: { title: string; level: string }[];
  title: string;
  en: string;
  department: string;
  category: string;
  date: string;
  lead: string;
  clearance: string;
  abstract: string;
  findings: string[];
  source: string;
  route: string;
  kind: string;
  html: string;
  tags: string[];
  cover?: string;
  comments: boolean;
  searchText: string;
  trackId?: string;
}

export const records: ArchiveRecord[] = content.records;
export const categories = ["全部档案", ...content.categories];
// The loop and the HUD share the same ordered lanes. Keep record indices
// stable so bookmarks, URLs and a pending content fetch survive filtering.
export const archiveColumns = [...content.columns];
const all = records.map((_,i)=>i);
let lanes: number[][] = [];
export function arrange(indices = all) {
  const groups = content.columns.map(category=>({
    category, files:indices.filter(i=>records[i].category===category)
  })).filter(g=>g.files.length);
  if (!groups.length) return;
  archiveColumns.splice(0,archiveColumns.length,...groups.map(g=>g.category));
  lanes = groups.map(g=>g.files);
}
arrange();
export function columnFiles(lane: number) {
  return lanes[lane];
}
export function fileLocation(index: number) {
  const lane = archiveColumns.indexOf(records[index].category);
  const row = 12 + columnFiles(lane).indexOf(index);
  return { lane, row, slot: lane * 32 + row };
}
export function fileAtSlot(slot: number) {
  const files = columnFiles(Math.floor(slot / 32));
  return files[Math.max(0, Math.min(files.length - 1, (slot % 32) - 12))];
}
