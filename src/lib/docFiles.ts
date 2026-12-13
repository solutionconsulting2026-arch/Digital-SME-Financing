/**
 * In-memory store for the actual File objects picked on the Documents step.
 * The persisted draft keeps only metadata (localStorage is too small for files),
 * so the files are held here until they are uploaded to the CRM lead.
 */
const files = new Map<string, File>();

export const docFiles = {
  set: (id: string, file: File) => files.set(id, file),
  get: (id: string) => files.get(id),
  delete: (id: string) => files.delete(id),
};
