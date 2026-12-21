import * as Sharing from 'expo-sharing';
import type { File } from 'expo-file-system';

const PDF_TYPE = 'application/pdf';

export async function sharePdf(file: File, title: string): Promise<void> {
  if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(file.uri, { mimeType: PDF_TYPE, UTI: 'com.adobe.pdf', dialogTitle: title });
}

/** Opens the PDF in the system viewer, falling back to the share sheet. */
export async function openPdf(file: File, title: string): Promise<void> {
  try {
    await file.preview({ mimeType: PDF_TYPE, title });
  } catch {
    await sharePdf(file, title).catch(() => {});
  }
}
