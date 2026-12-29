import { hasJustSent, rememberSent } from '../lib/doublePress';
import { Clock, Mic, Pencil, Plus, Reply, Trash2, X } from 'lucide-react';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useChat } from '../lib/chat';
import { useChoice } from '../lib/choices';
import { inSentence } from '../lib/dates';
import { DOCUMENTS } from '../lib/files';
import { EVERYONE, isBlank, matches, mentionAt } from '../lib/messages';
import type {
  Member,
  Message,
  NewMessage,
  Picture,
  Quote,
  User,
  Voice,
} from '../lib/types';
import { useUi } from '../lib/ui';
import { useAttachments } from '../lib/useAttachments';
import { useFileDrop } from '../lib/useFileDrop';
import { useMakeSticker } from '../lib/useMakeSticker';
import { useRecorder, type After } from '../lib/useRecorder';
import AddMenu from './AddMenu';
import AttachedFiles from './AttachedFiles';
import Dialog from './Dialog';
import DrawDialog from './DrawDialog';
import DropHere from './DropHere';
import EmojiButton from './EmojiButton';
import FileInput from './FileInput';
import FormError from './FormError';
import LaterDialog from './LaterDialog';
import LaterList from './LaterList';
import MakeDialog, { type Made } from './MakeDialog';
import MentionList from './MentionList';
import { QuoteText } from './Quote';
import Recording from './Recording';
import SendButton from './SendButton';
import StyleBar from './StyleBar';
import VoicePlayer from './VoicePlayer';

const MAX_LENGTH = 2000;
const TYPING_EVERY_MS = 2500;
const now = () => performance.now();
/** Suggested to people who may call the whole group. */
const ALL: User = {
  username: EVERYONE,
  name: 'Everyone in the group',
  avatar: null,
  status: '',
};

/** Writes a new message, an answer, or a changed version of one (`editing`). */
export default function Composer({
  room,
  title,
  direct,
  other,
  members,
  everyone,
  mayCallAll,
  replyTo,
  editing,
  onCancel,
  onEdited,
  onEdit,
  onEditLast,
  onTyping,
  onSent,
  plan,
  onPlanned,
}: {
  room: string;
  /** What the group or person is called. */
  title: string;
  /** Is this a conversation with one person? */
  direct: boolean;
  /** Their username then. */
  other?: string;
  /** People who can be mentioned. */
  members: Member[];
  /** All people in the chat, you as well. */
  everyone: User[];
  /** May they write @everyone? */
  mayCallAll: boolean;
  replyTo: Quote | null;
  editing: Message | null;
  onCancel: () => void;
  /** The changed message is saved. */
  onEdited: (message: Message) => void;
  onEdit: (message: Message, content: string) => Promise<boolean>;
  onEditLast: () => void;
  onTyping: (typing: boolean) => void;
  onSent: () => void;
  /** Starts with the form for a new event. */
  plan: boolean;
  onPlanned: () => void;
}) {
  const chat = useChat();
  const { send, drafts, me, call, later } = chat;
  const { attempt } = useUi();
  /**
   * A changed message that is not saved yet is kept too, for when they edit it again. Not
   * when it was changed on another device since: that would bring back the old text.
   */
  const draft = editing ? `edit ${editing._id} ${editing.content}` : room;
  const [text, setText] = useState(
    () => drafts.get(draft) || editing?.content || '',
  );
  const [error, setError] = useState('');
  const input = useRef<HTMLTextAreaElement>(null);
  const {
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
  } = useAttachments(room, !!editing, setError, () => input.current?.focus());
  /** Your notes to yourself have nobody to play with or to share a bill with. */
  const alone = other === me.username;
  const mayOnce = direct && !alone && pictures.length === 1 && count === 1;
  const once = mayOnce && !!files.once;
  const [emoji, setEmoji] = useState(false);
  const [enterSends] = useChoice('enterSends');
  const { make: makeSticker } = useMakeSticker();
  /** Where the button is that opened the list of things to add. */
  const [adding, setAdding] = useState<DOMRect | null>(null);
  const [making, setMaking] = useState<Made | null>(plan ? 'event' : null);
  /** Drawing something new, on this picture, or a sticker. */
  const [drawing, setDrawing] = useState<{
    on?: Picture;
    sticker?: boolean;
  } | null>(null);
  /** Choosing a time for the message, or looking at those that wait. */
  const [timing, setTiming] = useState<'new' | 'list' | null>(null);
  const waiting = later.filter((item) => item.room.name === room);
  /** Some of the text is selected, so its style can be changed. */
  const [selected, setSelected] = useState(false);
  const [saving, setSaving] = useState(false);
  /** The "@name" being typed. */
  const [query, setQuery] = useState<string | null>(null);
  const [chosen, setChosen] = useState(0);
  const listId = useId();
  const file = useRef<HTMLInputElement>(null);
  const paper = useRef<HTMLInputElement>(null);
  const typingSent = useRef(-Infinity);

  const suggestions =
    query === null
      ? []
      : [...members.map(({ user }) => user), ...(mayCallAll ? [ALL] : [])]
          .filter(
            (user) =>
              user.username !== me.username &&
              matches(query, user.username, user.name),
          )
          .slice(0, 6);
  const suggestion = suggestions[Math.min(chosen, suggestions.length - 1)];

  // Grow with the text, up to about six lines.
  useLayoutEffect(() => {
    const area = input.current!;
    area.style.height = 'auto';
    area.style.height = `${Math.min(area.scrollHeight + 2, 168)}px`;
  }, [text]);

  // Only where there is a real keyboard: on a phone this would open the on-screen one.
  useEffect(() => {
    const area = input.current;
    if (replyTo || editing || matchMedia('(pointer: fine)').matches) {
      area?.focus();
      area?.setSelectionRange(area.value.length, area.value.length);
    }
  }, [replyTo, editing]);

  // Selected with the mouse, the keyboard or a finger.
  useEffect(() => {
    const check = () => {
      const area = input.current;
      if (!area || document.activeElement !== area) return;
      const { value, selectionStart, selectionEnd } = area;
      setSelected(!!value.slice(selectionStart, selectionEnd).trim());
    };
    document.addEventListener('selectionchange', check);
    return () => document.removeEventListener('selectionchange', check);
  }, []);

  const stopTyping = () => {
    if (typingSent.current < 0) return;
    typingSent.current = -Infinity;
    onTyping(false);
  };

  const change = (value: string, caret = value.length) => {
    setText(value);
    setQuery(mentionAt(value, caret));
    setChosen(0);
    drafts.set(draft, value);
    if (editing) return;
    if (!value.trim()) stopTyping();
    else if (now() - typingSent.current > TYPING_EVERY_MS) {
      typingSent.current = now();
      onTyping(true);
    }
  };

  /** Puts text in place of the characters from `start` to the end of the selection. */
  const insert = (start: number, added: string) => {
    const area = input.current!;
    const next = text.slice(0, start) + added + text.slice(area.selectionEnd);
    if (next.length > MAX_LENGTH) return;
    const caret = start + added.length;
    // At once, so that the next key already finds the cursor in its place.
    flushSync(() => change(next, caret));
    area.focus();
    area.setSelectionRange(caret, caret);
  };

  const mention = (user: User) => {
    const caret = input.current!.selectionStart;
    insert(caret - query!.length - 1, `@${user.username} `);
    setQuery(null);
  };

  /** Puts the signs for a style around the selected text, or takes them away. */
  const setStyle = (mark: string) => {
    const area = input.current!;
    const [from, to] = [area.selectionStart, area.selectionEnd];
    const chosen = text.slice(from, to);
    const words = chosen.trim();
    if (!words) return;
    const on =
      words.length > 2 && words.startsWith(mark) && words.endsWith(mark);
    const styled = on ? words.slice(1, -1) : mark + words + mark;
    const start = from + chosen.indexOf(words);
    const next =
      text.slice(0, start) + styled + text.slice(start + words.length);
    if (next.length > MAX_LENGTH) return;
    flushSync(() => {
      change(next);
      setQuery(null);
    });
    area.focus();
    area.setSelectionRange(start, start + styled.length);
  };

  /** Sends something of its own kind. The text in the box stays for later. */
  const sendThis = (parts: Partial<NewMessage>) => {
    rememberSent();
    send({ room, content: '', replyTo: replyTo ?? undefined, ...parts });
    onCancel();
    onSent();
  };
  const sendSticker = (sticker: string) => {
    sendThis({ sticker });
    setEmoji(false);
  };
  const sendVoice = (voice: Voice) => {
    sendThis({ voice });
    attach({});
  };
  const recorder = useRecorder((recorded: Voice, after: After) => {
    if (after === 'send') sendVoice(recorded);
    else attach({ voice: recorded });
  });
  const recording = recorder.starting || recorder.seconds !== null;
  const record = async () => {
    if (hasJustSent()) return;
    setError('');
    try {
      await recorder.start();
    } catch (problem) {
      setError((problem as Error).message);
    }
  };

  const dragging = useFileDrop(!editing && !recording && !voice, addFiles);

  const ready =
    !isBlank(text) || count > 0 || !!editing?.image || !!editing?.file;
  const submit = async () => {
    if (voice) return sendVoice(voice);
    if (!ready || saving) return;
    if (editing) {
      setSaving(true);
      if (await onEdit(editing, text.trim())) {
        rememberSent();
        drafts.delete(draft);
        onEdited(editing);
      } else setSaving(false);
      return;
    }
    rememberSent();
    // Each file is a message of its own; the text goes with the first.
    const [first, ...others] = [
      ...pictures.map((picture) => ({ picture })),
      ...documents.map((document) => ({ document })),
    ];
    send({
      room,
      content: text.trim(),
      ...first,
      once: once || undefined,
      replyTo: replyTo ?? undefined,
    });
    others.forEach((other) => send({ room, content: '', ...other }));
    setText('');
    drafts.delete(room);
    attach({});
    setError('');
    setEmoji(false);
    setSelected(false);
    setQuery(null);
    typingSent.current = -Infinity;
    onCancel();
    onSent();
    input.current?.focus();
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const { key } = event;
    // Safari says 229 for the Enter that ends a Japanese or Chinese word.
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    if (suggestion) {
      const move = key === 'ArrowDown' ? 1 : key === 'ArrowUp' ? -1 : 0;
      if (move) {
        event.preventDefault();
        const count = suggestions.length;
        setChosen((n) => (Math.min(n, count - 1) + move + count) % count);
        return;
      }
      if (key === 'Enter' || key === 'Tab') {
        event.preventDefault();
        mention(suggestion);
        return;
      }
      if (key === 'Escape') {
        event.preventDefault();
        setQuery(null);
        return;
      }
    }
    if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey) {
      const mark = { b: '*', i: '_' }[key.toLowerCase()];
      if (mark) {
        event.preventDefault();
        setStyle(mark);
        return;
      }
    }
    if (key === 'Escape' && (editing || replyTo)) {
      event.preventDefault();
      onCancel();
    }
    // With Alt it goes to the chat before this one, see Shell.
    if (key === 'ArrowUp' && !event.altKey && !text && !editing) {
      event.preventDefault();
      onEditLast();
    }
    const surely = event.ctrlKey || event.metaKey;
    if (key === 'Enter' && !event.shiftKey && (enterSends || surely)) {
      event.preventDefault();
      void submit();
    }
  };

  const label = editing ? 'Edit your message' : `Message ${title}`;
  return (
    <>
      {dragging && <DropHere />}
      <form
        className="relative px-3 pt-1 pb-3 sm:px-5 sm:pb-4"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        {waiting.length > 0 && !editing && (
          <button
            type="button"
            className="button-plain text-soft -mt-1 mb-1 max-w-full bg-(--behind-text) px-1 text-sm"
            onClick={() => setTiming('list')}
          >
            <Clock size={16} aria-hidden="true" className="shrink-0" />
            <span className="truncate">
              {waiting.some((item) => item.problem)
                ? 'A scheduled message was not sent'
                : waiting.length === 1
                  ? `One message will be sent ${inSentence(waiting[0]!.sendAt)}`
                  : `${waiting.length} messages wait to be sent`}
            </span>
          </button>
        )}
        <FormError text={error} className="pb-2 text-sm" />
        {suggestions.length > 0 && (
          <MentionList
            id={listId}
            people={suggestions}
            chosen={suggestion}
            onPick={mention}
          />
        )}
        {(editing || replyTo) && (
          <div className="border-brand mb-2 flex items-center gap-3 border-l-3 pl-3 text-sm">
            <span className="text-brand" aria-hidden="true">
              {editing ? <Pencil size={18} /> : <Reply size={18} />}
            </span>
            <div className="min-w-0 flex-1">
              {editing ? (
                <span className="font-semibold">Editing your message</span>
              ) : (
                <>
                  <span className="sr-only">Replying to </span>
                  <QuoteText quote={replyTo!} />
                </>
              )}
            </div>
            <button
              type="button"
              className="icon-button"
              onClick={onCancel}
              aria-label={editing ? 'Stop editing' : 'Do not reply'}
            >
              <X size={18} />
            </button>
          </div>
        )}
        <AttachedFiles
          title={title}
          pictures={pictures}
          documents={documents}
          mayOnce={mayOnce}
          once={once}
          onOnce={(on) => attach({ ...files, once: on })}
          onDraw={(picture) => setDrawing({ on: picture })}
          onRemovePicture={removePicture}
          onRemoveDocument={removeDocument}
        />
        {selected && !suggestions.length && <StyleBar onStyle={setStyle} />}
        {recording && (
          <Recording
            seconds={recorder.seconds}
            onDrop={() => recorder.stop('drop')}
            onStop={() => recorder.stop('keep')}
            onSend={() => recorder.stop('send')}
          />
        )}
        {!recording && voice && (
          <div className="write-box flex items-center gap-1">
            <button
              type="button"
              className="icon-button"
              aria-label="Delete recording"
              onClick={() => {
                URL.revokeObjectURL(voice.preview);
                attach({});
              }}
            >
              <Trash2 size={20} />
            </button>
            <div className="min-w-0 flex-1 py-1">
              <VoicePlayer
                src={voice.preview}
                seconds={voice.seconds}
                label="your recording"
              />
            </div>
            <SendButton aria-label="Send" />
          </div>
        )}
        <div
          // The text stays as it is while there is a recording.
          hidden={recording || !!voice}
          className="write-box flex items-end [&[hidden]]:hidden"
        >
          <EmojiButton
            open={emoji}
            withStickers={!editing}
            onOpen={setEmoji}
            onEmoji={(symbol) => insert(input.current!.selectionStart, symbol)}
            onSticker={sendSticker}
            onDraw={() => setDrawing({ sticker: true })}
          />
          {!editing && (
            <>
              <button
                type="button"
                className="icon-button"
                aria-label="Add a document, pictures, a poll and more"
                aria-haspopup="dialog"
                onClick={(event) =>
                  setAdding(event.currentTarget.getBoundingClientRect())
                }
              >
                <Plus size={24} />
              </button>
              {(
                [
                  [file, 'image/*', 'Picture'],
                  [paper, DOCUMENTS.join(','), 'Document'],
                ] as const
              ).map(([ref, accept, name]) => (
                <FileInput
                  key={name}
                  ref={ref}
                  accept={accept}
                  multiple
                  hidden
                  aria-label={name}
                  onFiles={addFiles}
                />
              ))}
            </>
          )}
          <textarea
            ref={input}
            rows={1}
            dir="auto"
            value={text}
            maxLength={MAX_LENGTH}
            enterKeyHint={enterSends ? 'send' : undefined}
            // A long name would be cut off in the middle.
            placeholder={label.length > 26 ? 'Message' : label}
            aria-label={label}
            aria-autocomplete="list"
            aria-controls={suggestion && listId}
            aria-activedescendant={
              suggestion && `${listId}-${suggestion.username}`
            }
            className="placeholder:text-soft placeholder:truncate min-h-11 min-w-0 flex-1 resize-none bg-transparent px-1 py-2.5 leading-6 outline-none"
            onChange={({ target }) =>
              change(target.value, target.selectionStart)
            }
            onSelect={({ currentTarget }) => {
              const { value, selectionStart } = currentTarget;

              setQuery((old) =>
                // Moving the cursor away closes the list; it only opens by typing.
                old === null ? null : mentionAt(value, selectionStart),
              );
            }}
            onBlur={() => {
              stopTyping();
              setQuery(null);
              setSelected(false);
            }}
            onPaste={(event) => {
              const pasted = [...event.clipboardData.files];
              // Excel and Word add a picture of what is really text.
              if (event.clipboardData.getData('text/plain').trim()) return;
              if (!pasted.length || editing) return;
              event.preventDefault();
              addFiles(pasted);
            }}
            onKeyDown={onKeyDown}
          />
          {ready || editing ? (
            <SendButton
              disabled={!ready || saving}
              aria-label={editing ? 'Save' : 'Send'}
            />
          ) : (
            <button
              type="button"
              className="icon-button"
              aria-label="Record a voice message"
              onClick={() => void record()}
            >
              <Mic size={22} />
            </button>
          )}
        </div>
        {text.length > MAX_LENGTH - 200 && (
          <p className="text-soft mt-1 text-right text-xs">
            {MAX_LENGTH - text.length} characters left
          </p>
        )}
        {adding && (
          <AddMenu
            at={adding}
            withBill={everyone.length > 1}
            withGame={!alone}
            onClose={() => setAdding(null)}
            onDocument={() => paper.current?.click()}
            onPictures={() => file.current?.click()}
            onDraw={() => setDrawing({})}
            onMake={setMaking}
            onLater={() => setTiming('new')}
          />
        )}
      </form>
      {/* Not inside the form above, because it is a form itself. */}
      {timing === 'new' && (
        <LaterDialog
          title={title}
          text={text.trim()}
          action="Send later"
          note={
            count
              ? 'Only text can be sent later. Your files stay in the message box.'
              : replyTo
                ? 'It will be sent as a new message, not as a reply.'
                : undefined
          }
          onClose={() => setTiming(null)}
          onSave={async (content, sendAt) => {
            const saved = await attempt(
              () =>
                call('/later', {
                  method: 'POST',
                  body: { room, content, sendAt },
                }),
              `Will be sent ${inSentence(sendAt)}`,
            );
            // The text moved there; files stay for the next message.
            if (saved) {
              change('');
              onCancel();
            }
            return saved;
          }}
        />
      )}
      {timing === 'list' && (
        <Dialog title="Messages to send later" onClose={() => setTiming(null)}>
          {waiting.length === 0 && (
            <p className="text-soft">There are no messages to send later.</p>
          )}
          <LaterList items={waiting} />
        </Dialog>
      )}
      {drawing && (
        <DrawDialog
          on={drawing.on}
          sticker={drawing.sticker}
          onClose={() => setDrawing(null)}
          onDone={(file) => {
            setError('');
            if (drawing.sticker) void makeSticker(file);
            else void addPictures([file], drawing.on);
          }}
        />
      )}
      {making && (
        <MakeDialog
          what={making}
          title={title}
          direct={direct}
          other={other}
          everyone={everyone}
          onClose={() => {
            setMaking(null);
            if (plan) onPlanned();
          }}
          onSend={sendThis}
        />
      )}
    </>
  );
}
