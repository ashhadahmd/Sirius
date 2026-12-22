import type { File } from 'expo-file-system';
import type { AdmitCard } from './types';
import { portalRequest } from './client';
import { PortalError } from './errors';
import { cachedPdf, safeName, writePdf } from '../../utils/pdfCache';

const isPdf = (base64: string) => base64.startsWith('JVBER'); // "%PDF"

// The id keeps two cards with the same exam title from overwriting each other.
const admitCardName = (card: AdmitCard) => `Admit card ${safeName(card.exam) || 'Exam'} ${safeName(card.id)}`.trim();
/** The name used before 2.2, so a card saved by an older version is still found. */
const legacyAdmitCardName = (card: AdmitCard) => `Admit card ${safeName(card.exam) || 'Exam'}`;

/** The card's PDF if it was downloaded before. */
export const cachedAdmitCard = (card: AdmitCard) => cachedPdf(admitCardName(card)) ?? cachedPdf(legacyAdmitCardName(card));

/** Downloads an admit card PDF into the cache and returns the file. */
export async function downloadAdmitCard(card: AdmitCard, signal?: AbortSignal): Promise<File> {
  const res = await portalRequest(card.downloadUrl, { binary: true, signal });
  if (!isPdf(res.html)) throw new PortalError("The portal didn't send your admit card. Its download period may have ended.");
  return writePdf(admitCardName(card), res.html);
}
