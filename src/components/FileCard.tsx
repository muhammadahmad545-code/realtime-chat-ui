import { Download, FileText } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { imageUrl } from '../lib/api';
import { endingOf, fileSize, saveDocument } from '../lib/files';
import type { MessageFile } from '../lib/types';
import { useUi } from '../lib/ui';

/** What a document is: its kind, name and size. */
export function FileFacts({
  name,
  size,
  children,
}: {
  name: string;
  size: number;
  children?: ReactNode;
}) {
  return (
    <>
      <span
        aria-hidden="true"
        className="grid size-11 shrink-0 place-items-center rounded-lg bg-current/12"
      >
        <FileText size={22} />
      </span>
      <span className="min-w-0 flex-1 text-left">
        <span dir="auto" className="line-clamp-2 font-semibold wrap-anywhere">
          {name}
        </span>
        <span className="block text-sm opacity-80">
          {endingOf(name).toUpperCase()}, {fileSize(size)}
        </span>
      </span>
      {children}
    </>
  );
}

/** A document in a message. Pressing it saves it on this device. */
export default function FileCard({ file }: { file: MessageFile }) {
  const { attempt } = useUi();
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    await attempt(
      () => saveDocument(imageUrl(file.id), file.name),
      `${file.name} is in your downloads`,
    );
    setBusy(false);
  };
  return (
    <button
      className="flex w-72 max-w-full items-center gap-3 p-2.5 hover:underline disabled:opacity-70"
      aria-label={`Save ${file.name}, ${fileSize(file.size)}`}
      disabled={busy}
      onClick={() => void save()}
    >
      <FileFacts name={file.name} size={file.size}>
        <Download
          size={20}
          aria-hidden="true"
          className={`shrink-0 ${busy ? 'animate-pulse' : ''}`}
        />
      </FileFacts>
    </button>
  );
}
