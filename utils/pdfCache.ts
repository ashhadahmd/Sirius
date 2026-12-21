import { Directory, File, Paths } from 'expo-file-system';

const PREFIXES = ['Fee bill', 'Admit card'];

/** A file name safe on every platform: letters, digits, spaces and dashes. */
export const safeName = (raw: string) => raw.replace(/[^\w -]/g, '').replace(/\s+/g, ' ').trim();

export const cacheFile = (name: string) => new File(Paths.cache, `${name}.pdf`);

/** The PDF if it was downloaded before and is still on the phone. */
export function cachedPdf(name: string): File | null {
  const file = cacheFile(name);
  return file.exists && (file.size ?? 0) > 0 ? file : null;
}

/** Saves base64 PDF data under `name`, replacing an older copy. */
export function writePdf(name: string, base64: string): File {
  const file = cacheFile(name);
  if (file.exists) file.delete();
  file.create();
  file.write(base64, { encoding: 'base64' });
  return file;
}

/** Removes every saved bill and admit card (on sign-out: they hold the student's details). */
export function clearCachedPdfs(): void {
  try {
    for (const entry of new Directory(Paths.cache).list()) {
      if (entry instanceof File && PREFIXES.some((p) => entry.name.startsWith(p))) entry.delete();
    }
  } catch {
    // Nothing to clear, or the cache is already gone.
  }
}
