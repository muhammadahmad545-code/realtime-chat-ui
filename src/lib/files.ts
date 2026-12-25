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

export async function savePicture(url: string, name: string) {
  const response = await fetch(url);
  if (!response.ok) throw new Error('This picture is not there any more');
  const blob = await response.blob();
  saveFile(`${name}.${ENDINGS[blob.type] ?? 'png'}`, blob);
}
