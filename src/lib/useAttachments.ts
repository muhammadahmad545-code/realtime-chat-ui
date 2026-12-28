import { useState } from 'react';
import { useChat } from './chat';
import { documentProblem } from './files';
import { preparePicture } from './picture';
import type { Attachment, Picture } from './types';

/** The server takes ten messages in ten seconds. */
const MAX_FILES = 10;
const TOO_MANY = `You can send up to ${MAX_FILES} files at once.`;
const NONE: Picture[] = [];
const NO_DOCUMENTS: File[] = [];

/** The files and the recording that go with the next message of a chat. */
export function useAttachments(
  room: string,
  /** A message that is being changed takes no files. */
  editing: boolean,
  /** Without a text there is no problem any more. */
  onProblem: (text: string) => void,
  onAdded: () => void,
) {
  const chat = useChat();
  const { attached } = chat;
  const [files, setFiles] = useState<Attachment>(
    () => (!editing && attached.get(room)) || {},
  );
  const { pictures = NONE, documents = NO_DOCUMENTS, voice } = files;
  const count = pictures.length + documents.length;

  /** Kept with the chat, so it is still here after looking at another chat. */
  const attach = (next: Attachment) => {
    setFiles(next);
    chat.attach(room, next);
  };

  /** Without a place they come after the others. */
  const addPictures = async (added: File[], place?: Picture) => {
    const free = MAX_FILES - count + (place ? 1 : 0);
    if (added.length > free) onProblem(TOO_MANY);
    try {
      const ready = await Promise.all(
        added.slice(0, free).map((file) => preparePicture(file)),
      );
      // Not from the screen: this chat may be closed by now, or have got others.
      const kept = attached.get(room);
      const old = kept?.pictures ?? [];
      const next = place
        ? old.flatMap((picture) => (picture === place ? ready : picture))
        : [...old, ...ready];
      const most = MAX_FILES - (kept?.documents?.length ?? 0);
      // Documents that came with them took their place.
      if (next.length > most) onProblem(TOO_MANY);
      for (const { preview } of next.slice(most)) URL.revokeObjectURL(preview);
      attach({ ...kept, pictures: next.slice(0, most) });
      if (place) URL.revokeObjectURL(place.preview);
      onAdded();
    } catch (problem) {
      onProblem((problem as Error).message);
    }
  };
  const removePicture = (picture: Picture) => {
    URL.revokeObjectURL(picture.preview);
    attach({
      ...files,
      pictures: pictures.filter((other) => other !== picture),
    });
  };
  const addDocuments = (added: File[]) => {
    const good = added.filter((document) => !documentProblem(document));
    const free = MAX_FILES - count;
    const problem = added.map(documentProblem).find(Boolean);
    if (problem) onProblem(problem);
    else if (good.length > free) onProblem(TOO_MANY);
    attach({ ...files, documents: [...documents, ...good.slice(0, free)] });
    onAdded();
  };
  /** Pictures are shown in the chat; everything else goes as a document. */
  const addFiles = (added: File[]) => {
    const isPicture = ({ type }: File) =>
      type.startsWith('image/') && !type.includes('svg');
    const papers = added.filter((one) => !isPicture(one));
    const shown = added.filter(isPicture);
    onProblem('');
    if (shown.length) void addPictures(shown);
    if (papers.length) addDocuments(papers);
  };
  const removeDocument = (document: File) =>
    attach({
      ...files,
      documents: documents.filter((other) => other !== document),
    });

  return {
    files,
    pictures,
    documents,
    voice,
    count,
    attach,
    addFiles,
    addPictures,
    removePicture,
    removeDocument,
  };
}
