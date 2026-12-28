import { Brush, FileText, X } from 'lucide-react';
import { fileSize } from '../lib/files';
import type { Picture } from '../lib/types';
import SwitchInput from './SwitchInput';

/** The pictures and documents that will be sent with the message. */
export default function AttachedFiles({
  title,
  pictures,
  documents,
  mayOnce,
  once,
  onOnce,
  onDraw,
  onRemovePicture,
  onRemoveDocument,
}: {
  /** Who gets them. */
  title: string;
  pictures: Picture[];
  documents: File[];
  /** Can the picture be sent as one to look at once? */
  mayOnce: boolean;
  once: boolean;
  onOnce: (on: boolean) => void;
  onDraw: (picture: Picture) => void;
  onRemovePicture: (picture: Picture) => void;
  onRemoveDocument: (document: File) => void;
}) {
  return (
    <>
      {pictures.length > 0 && (
        <ul
          aria-label="Pictures to send"
          className="mb-1 flex gap-3 overflow-x-auto pt-2 pr-2 pb-1"
        >
          {pictures.map((picture, i) => {
            const which = pictures.length > 1 ? ` ${i + 1}` : '';
            return (
              <li key={picture.preview} className="relative shrink-0">
                <img
                  src={picture.preview}
                  alt={`Picture to send${which}`}
                  className="border-line max-h-32 max-w-48 rounded-xl border"
                />
                <button
                  type="button"
                  className="bg-ink text-ground absolute -top-2 -right-2 grid size-7 place-items-center rounded-full"
                  aria-label={`Remove picture${which}`}
                  onClick={() => onRemovePicture(picture)}
                >
                  <X size={16} />
                </button>
                {/* Drawing on it would stop it moving. */}
                {picture.blob.type !== 'image/gif' && (
                  <button
                    type="button"
                    className="bg-ink text-ground absolute right-1.5 bottom-1.5 grid size-8 place-items-center rounded-full"
                    aria-label={`Draw on picture${which}`}
                    data-tip="Draw on it"
                    onClick={() => onDraw(picture)}
                  >
                    <Brush size={16} />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {mayOnce && (
        <label className="relative mb-2 flex w-fit cursor-pointer items-center gap-3 text-sm">
          <SwitchInput on={once} onChange={onOnce} />
          <span>
            <span className="block font-semibold">One-time picture</span>
            <span className="text-soft block">
              {once
                ? `${title} can see it only one time. Then it is deleted. They can still take a screenshot, but their username is on the picture.`
                : `Turn on to let ${title} see it only one time.`}
            </span>
          </span>
        </label>
      )}
      {documents.length > 0 && (
        <ul aria-label="Documents to send" className="mb-2 grid gap-1.5">
          {documents.map((document, i) => (
            <li
              key={`${document.name}-${i}`}
              className="bg-field flex items-center gap-2.5 rounded-xl py-1 pl-3"
            >
              <FileText size={19} aria-hidden="true" className="shrink-0" />
              <span dir="auto" className="min-w-0 truncate font-medium">
                {document.name}
              </span>
              <span className="text-soft shrink-0 text-sm">
                {fileSize(document.size)}
              </span>
              <button
                type="button"
                className="icon-button ml-auto"
                aria-label={`Remove ${document.name}`}
                onClick={() => onRemoveDocument(document)}
              >
                <X size={17} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
