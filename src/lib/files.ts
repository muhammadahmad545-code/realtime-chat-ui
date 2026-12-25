/** Puts a file into the downloads of this device. */
export function saveFile(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  // Some browsers start reading it a moment later.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

const ENDINGS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

/** Kinds of documents the server takes, see `src/images/document.ts` there. */
export const DOCUMENTS =
  '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.odt,.ods,.odp,.rtf,.txt,.csv,.md,.json,.ics,.epub,.pages,.numbers,.key,.zip'.split(
    ',',
  );
export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;

/** The last part of a name: "pdf". */
export const endingOf = (name: string) =>
  name.slice(name.lastIndexOf('.') + 1).toLowerCase();

/** Why a document cannot be sent, or nothing. The server looks inside it as well. */
export function documentProblem({ name, size }: File): string {
  if (!name.includes('.') || !DOCUMENTS.includes(`.${endingOf(name)}`)) {
    return `“${name}” cannot be sent. Documents can, such as PDF, Word, Excel, PowerPoint, text and ZIP files.`;
  }
  if (!size) return `“${name}” is empty.`;
  if (size > MAX_DOCUMENT_BYTES) {
    return `“${name}” is too big. A document can be up to 10 MB.`;
  }
  return '';
}

/** "340 KB" or "1.2 MB" */
export function fileSize(bytes: number): string {
  const kb = bytes / 1024;
  if (kb < 1) return `${bytes} ${bytes === 1 ? 'byte' : 'bytes'}`;
  // 1023.6 KB would be shown as 1024 KB.
  if (Math.round(kb) < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1).replace('.0', '')} MB`;
}

async function load(url: string, what: string) {
  const response = await fetch(url);
  if (response.status === 404) {
    throw new Error(`This ${what} is not there any more`);
  }
  if (!response.ok) {
    throw new Error(`Could not load the ${what}. Please try again.`);
  }
  return response.blob();
}

export async function saveDocument(url: string, name: string) {
  saveFile(name, await load(url, 'document'));
}

export async function savePicture(url: string, name: string) {
  const blob = await load(url, 'picture');
  saveFile(`${name}.${ENDINGS[blob.type] ?? 'png'}`, blob);
}
