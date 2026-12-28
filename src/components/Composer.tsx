import {
  Bold,
  Brush,
  CalendarDays,
  ChartBarBig,
  Clock,
  Code,
  Contact,
  FileText,
  FileUp,
  Gamepad2,
  ImagePlus,
  Italic,
  ListChecks,
  MapPin,
  Mic,
  Pencil,
  Plus,
  ReceiptText,
  Reply,
  SendHorizontal,
  Smile,
  Square,
  Strikethrough,
  Trash2,
  X,
} from 'lucide-react';
import {
  lazy,
  Suspense,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { flushSync } from 'react-dom';
import { PARTS } from '../lib/lazy';
import { useChat, type Attachment, type NewMessage } from '../lib/chat';
import { useChoice } from '../lib/choices';
import { duration, inSentence } from '../lib/dates';
import { documentProblem, DOCUMENTS, fileSize } from '../lib/files';
import { EVERYONE, isBlank, mentionAt } from '../lib/messages';
import { preparePicture } from '../lib/picture';
import type {
  Member,
  Message,
  Picture,
  Quote,
  User,
  Voice,
} from '../lib/types';
import { useUi } from '../lib/ui';
import { useFileDrag } from '../lib/useFileDrag';
import { useMakeSticker } from '../lib/useMakeSticker';
import { useRecorder, type After } from '../lib/useRecorder';
import Avatar from './Avatar';
import BillDialog from './BillDialog';
import ChecklistDialog from './ChecklistDialog';
import ContactDialog from './ContactDialog';
import Dialog from './Dialog';
import DrawDialog from './DrawDialog';
import EmojiChoice from './EmojiChoice';
import EventDialog from './EventDialog';
import ErrorBoundary from './ErrorBoundary';
import GameDialog from './GameDialog';
import LaterDialog from './LaterDialog';
import LaterList from './LaterList';
import LocationDialog from './LocationDialog';
import Menu, { MenuItem, MenuLine } from './Menu';
import { QuoteText } from './MessageItem';
import PollDialog from './PollDialog';
import SwitchInput from './SwitchInput';
import VoicePlayer from './VoicePlayer';

const StickerPanel = lazy(PARTS.stickers);
const MAX_LENGTH = 2000;
/** The server takes ten messages in ten seconds. */
const MAX_FILES = 10;
const TOO_MANY = `You can send up to ${MAX_FILES} files at once.`;
const NONE: Picture[] = [];
const NO_DOCUMENTS: File[] = [];
const TYPING_EVERY_MS = 2500;
const now = () => performance.now();
const STYLES = [
  ['*', 'Bold', Bold],
  ['_', 'Italic', Italic],
  ['~', 'Crossed out', Strikethrough],
  ['`', 'Code', Code],
] as const;

/** Suggested to people who may call the whole group. */
const ALL: User = {
  username: EVERYONE,
  name: 'Everyone in the group',
  avatar: null,
  status: '',
};

const SEND =
  'button m-1.5 grid size-9 min-h-0 shrink-0 place-items-center p-0 disabled:opacity-35';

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
  const { send, drafts, attached, me, call, later } = chat;
  const { attempt } = useUi();
  /** A changed message that is not saved yet is kept too, for when they edit it again. */
  const draft = editing ? `edit ${editing._id}` : room;
  const [text, setText] = useState(
    () => drafts.get(draft) ?? editing?.content ?? '',
  );
  const [files, setFiles] = useState<Attachment>(
    () => (!editing && attached.get(room)) || {},
  );
  const { pictures = NONE, documents = NO_DOCUMENTS, voice } = files;
  const count = pictures.length + documents.length;
  /** Your notes to yourself have nobody to play with or to share a bill with. */
  const alone = other === me.username;
  const mayOnce = direct && !alone && pictures.length === 1 && count === 1;
  const once = mayOnce && !!files.once;
  const [error, setError] = useState('');
  const [emoji, setEmoji] = useState(false);
  const [enterSends] = useChoice('enterSends');
  const [tab, setTab] = useState<'emoji' | 'stickers'>('emoji');
  const { make: makeSticker } = useMakeSticker();
  /** Where the button is that opened the list of things to add. */
  const [adding, setAdding] = useState<DOMRect | null>(null);
  const [making, setMaking] = useState<
    'poll' | 'list' | 'location' | 'contact' | 'game' | 'bill' | null
  >(null);
  const stopMaking = () => setMaking(null);
  const [planning, setPlanning] = useState(plan);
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
  const input = useRef<HTMLTextAreaElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const paper = useRef<HTMLInputElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const typingSent = useRef(-Infinity);

  const wanted = query?.toLowerCase();
  const suggestions =
    wanted === undefined
      ? []
      : [...members.map(({ user }) => user), ...(mayCallAll ? [ALL] : [])]
          .filter(
            (user) =>
              user.username !== me.username &&
              (user.username.toLowerCase().includes(wanted) ||
                user.name.toLowerCase().includes(wanted)),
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

  useEffect(() => {
    if (!emoji) return;
    const close = (event: Event) => {
      // Drawing a sticker is not a click outside.
      if (document.querySelector('dialog[open]')) return;
      const outside =
        event instanceof KeyboardEvent
          ? event.key === 'Escape'
          : !panel.current?.contains(event.target as Node);
      if (!outside) return;
      // Escape closes one thing at a time.
      if (event instanceof KeyboardEvent) event.preventDefault();
      setEmoji(false);
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    // The back button of a phone, in browsers that let a page use it.
    const back = window.CloseWatcher && new window.CloseWatcher();
    if (back) back.onclose = () => setEmoji(false);
    return () => {
      back?.destroy();
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close);
    };
  }, [emoji]);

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

  /** Kept with the chat, so it is still here after looking at another chat. */
  const attach = (next: Attachment) => {
    setFiles(next);
    chat.attach(room, next);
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
    setError('');
    try {
      await recorder.start();
    } catch (problem) {
      setError((problem as Error).message);
    }
  };

  /** Without a place they come after the others. */
  const addPictures = async (added: File[], place?: Picture) => {
    const free = MAX_FILES - count + (place ? 1 : 0);
    if (added.length > free) setError(TOO_MANY);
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
      if (next.length > most) setError(TOO_MANY);
      for (const { preview } of next.slice(most)) URL.revokeObjectURL(preview);
      attach({ ...kept, pictures: next.slice(0, most) });
      if (place) URL.revokeObjectURL(place.preview);
      input.current?.focus();
    } catch (problem) {
      setError((problem as Error).message);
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
    if (problem) setError(problem);
    else if (good.length > free) setError(TOO_MANY);
    attach({ ...files, documents: [...documents, ...good.slice(0, free)] });
    input.current?.focus();
  };
  /** Pictures are shown in the chat; everything else goes as a document. */
  const addFiles = (added: File[]) => {
    const isPicture = ({ type }: File) =>
      type.startsWith('image/') && !type.includes('svg');
    const papers = added.filter((one) => !isPicture(one));
    const shown = added.filter(isPicture);
    setError('');
    if (shown.length) void addPictures(shown);
    if (papers.length) addDocuments(papers);
  };
  // A file dropped anywhere in the window, unless a dialog is open.
  const latestAdd = useRef(addFiles);
  useEffect(() => {
    latestAdd.current = addFiles;
  });
  const takesFiles = !editing && !recording && !voice;
  const dragging = useFileDrag(takesFiles);
  useEffect(() => {
    if (!takesFiles) return;
    const drop = (event: DragEvent) => {
      const dropped = [...(event.dataTransfer?.files ?? [])];
      if (!dropped.length || document.querySelector('dialog[open]')) return;
      latestAdd.current(dropped);
    };
    window.addEventListener('drop', drop);
    return () => window.removeEventListener('drop', drop);
  }, [takesFiles]);

  const ready =
    !isBlank(text) || count > 0 || !!editing?.image || !!editing?.file;
  const submit = async () => {
    if (voice) return sendVoice(voice);
    if (!ready || saving) return;
    if (editing) {
      setSaving(true);
      if (await onEdit(editing, text.trim())) {
        drafts.delete(draft);
        onEdited(editing);
      } else setSaving(false);
      return;
    }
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
      {dragging && (
        <div className="bg-canvas/85 pointer-events-none absolute inset-0 z-30 grid place-items-center p-4 backdrop-blur-sm">
          <div className="border-brand bg-raised shadow-float grid justify-items-center gap-2 rounded-3xl border-2 border-dashed px-10 py-9 text-center">
            <span className="bg-tint text-brand grid size-14 place-items-center rounded-full">
              <FileUp size={26} aria-hidden="true" />
            </span>
            <p className="font-display text-xl font-bold">
              Drop it here to add it to your message
            </p>
            <p className="text-soft">Pictures and documents, up to 10 MB</p>
          </div>
        </div>
      )}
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
        {error && (
          <p role="alert" className="text-danger pb-2 text-sm">
            {error}
          </p>
        )}
        {suggestions.length > 0 && (
          <ul
            id={listId}
            role="listbox"
            aria-label="People to mention"
            className="float absolute bottom-full left-3 z-20 mb-1 w-72 max-w-[calc(100vw-1.5rem)] rounded-xl border p-1 sm:left-5"
          >
            {suggestions.map((user) => (
              <li
                key={user.username}
                id={`${listId}-${user.username}`}
                role="option"
                aria-selected={user === suggestion}
                className={`flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 ${user === suggestion ? 'bg-tint' : 'hover:bg-field'}`}
                // Before the text box loses focus.
                onPointerDown={(event) => {
                  event.preventDefault();
                  mention(user);
                }}
              >
                <Avatar user={user} size={28} />
                <span className="truncate font-medium">{user.name}</span>
                <span className="text-soft truncate text-sm">
                  @{user.username}
                </span>
              </li>
            ))}
          </ul>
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
                    onClick={() => removePicture(picture)}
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
                      onClick={() => setDrawing({ on: picture })}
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
            <SwitchInput
              on={once}
              onChange={(on) => attach({ ...files, once: on })}
            />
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
                  onClick={() =>
                    attach({
                      ...files,
                      documents: documents.filter(
                        (other) => other !== document,
                      ),
                    })
                  }
                >
                  <X size={17} />
                </button>
              </li>
            ))}
          </ul>
        )}
        {selected && suggestions.length === 0 && (
          <div
            role="toolbar"
            aria-label="Text style"
            className="float absolute bottom-full left-3 z-20 mb-1 flex rounded-xl border p-1 sm:left-5"
          >
            {STYLES.map(([mark, name, Icon]) => (
              <button
                key={name}
                type="button"
                // The keyboard has Ctrl+B and Ctrl+I, or the signs themselves.
                tabIndex={-1}
                className="hover:bg-field grid size-10 place-items-center rounded-lg"
                aria-label={name}
                data-tip={`${name}: ${mark}text${mark}`}
                // The text must stay selected.
                onPointerDown={(event) => event.preventDefault()}
                onClick={() => setStyle(mark)}
              >
                <Icon size={18} />
              </button>
            ))}
          </div>
        )}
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
            <button className={SEND} aria-label="Send">
              <SendHorizontal size={19} />
            </button>
          </div>
        )}
        <div
          // The text stays as it is while there is a recording.
          hidden={recording || !!voice}
          className="write-box flex items-end [&[hidden]]:hidden"
        >
          <div ref={panel}>
            <button
              type="button"
              className="icon-button"
              aria-label={editing ? 'Add an emoji' : 'Emoji and stickers'}
              aria-expanded={emoji}
              onClick={() => setEmoji(!emoji)}
            >
              <Smile size={22} />
            </button>
            {emoji && (
              <div className="shadow-float absolute bottom-full left-3 z-20 mb-1 max-w-[calc(100vw-1.5rem)] rounded-lg sm:left-5">
                {!editing && (
                  <div className="bg-raised border-line flex gap-1 rounded-t-lg border border-b-0 p-1.5">
                    {(['emoji', 'stickers'] as const).map((name) => (
                      <button
                        key={name}
                        type="button"
                        aria-pressed={tab === name}
                        className={`min-h-9 flex-1 rounded-lg text-sm font-semibold capitalize ${tab === name ? 'bg-tint' : 'text-soft hover:bg-field'}`}
                        onClick={() => setTab(name)}
                      >
                        {name}
                      </button>
                    ))}
                  </div>
                )}
                {tab === 'stickers' && !editing ? (
                  <ErrorBoundary small="The stickers could not be loaded. Load the page again to try once more.">
                    <Suspense
                      fallback={<p className="bg-raised p-4">Loading…</p>}
                    >
                      <StickerPanel
                        onPick={sendSticker}
                        onDraw={() => setDrawing({ sticker: true })}
                      />
                    </Suspense>
                  </ErrorBoundary>
                ) : (
                  <EmojiChoice
                    onPick={(symbol) =>
                      insert(input.current!.selectionStart, symbol)
                    }
                  />
                )}
              </div>
            )}
          </div>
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
                <input
                  key={name}
                  ref={ref}
                  type="file"
                  accept={accept}
                  multiple
                  hidden
                  aria-label={name}
                  onChange={(event) => {
                    const added = [...(event.target.files ?? [])];
                    event.target.value = '';
                    if (added.length) addFiles(added);
                  }}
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
            <button
              className={SEND}
              disabled={!ready || saving}
              aria-label={editing ? 'Save' : 'Send'}
            >
              <SendHorizontal size={19} />
            </button>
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
          <Menu
            title="Add to your message"
            at={adding}
            shift={0}
            onClose={() => setAdding(null)}
          >
            <MenuItem Icon={FileText} onClick={() => paper.current?.click()}>
              Document
            </MenuItem>
            <MenuItem Icon={ImagePlus} onClick={() => file.current?.click()}>
              Pictures
            </MenuItem>
            <MenuItem Icon={Brush} onClick={() => setDrawing({})}>
              Drawing
            </MenuItem>
            <MenuLine />
            <MenuItem Icon={ListChecks} onClick={() => setMaking('list')}>
              Checklist
            </MenuItem>
            <MenuItem Icon={ChartBarBig} onClick={() => setMaking('poll')}>
              Poll
            </MenuItem>
            <MenuItem Icon={CalendarDays} onClick={() => setPlanning(true)}>
              Event
            </MenuItem>
            <MenuItem Icon={MapPin} onClick={() => setMaking('location')}>
              Location
            </MenuItem>
            <MenuItem Icon={Contact} onClick={() => setMaking('contact')}>
              Contact
            </MenuItem>
            {everyone.length > 1 && (
              <MenuItem Icon={ReceiptText} onClick={() => setMaking('bill')}>
                Split a bill
              </MenuItem>
            )}
            {!alone && (
              <MenuItem Icon={Gamepad2} onClick={() => setMaking('game')}>
                Game
              </MenuItem>
            )}
            <MenuLine />
            <MenuItem Icon={Clock} onClick={() => setTiming('new')}>
              Send later
            </MenuItem>
          </Menu>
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
      {planning && (
        <EventDialog
          title={title}
          direct={direct}
          onClose={() => {
            setPlanning(false);
            if (plan) onPlanned();
          }}
          onCreate={(content, event) => sendThis({ content, event })}
        />
      )}
      {making === 'poll' && (
        <PollDialog
          title={title}
          direct={direct}
          onClose={stopMaking}
          onCreate={(content, poll) => sendThis({ content, poll })}
        />
      )}
      {making === 'list' && (
        <ChecklistDialog
          title={title}
          direct={direct}
          onClose={stopMaking}
          onCreate={(content, list) => sendThis({ content, list })}
        />
      )}
      {making === 'game' && (
        <GameDialog
          title={title}
          direct={direct}
          onClose={stopMaking}
          onStart={(game) => sendThis({ game })}
        />
      )}
      {making === 'bill' && (
        <BillDialog
          people={everyone}
          me={me.username}
          onClose={stopMaking}
          onCreate={(content, bill) => sendThis({ content, bill })}
        />
      )}
      {making === 'location' && (
        <LocationDialog
          title={title}
          direct={direct}
          onClose={stopMaking}
          onSend={(location) => sendThis({ location })}
        />
      )}
      {making === 'contact' && (
        <ContactDialog
          title={title}
          except={other}
          onClose={stopMaking}
          onSend={(contact) => sendThis({ contact })}
        />
      )}
    </>
  );
}

/** Takes the place of the text box while the microphone is on. */
function Recording({
  seconds,
  onDrop,
  onStop,
  onSend,
}: {
  /** Null until the microphone is ready. */
  seconds: number | null;
  onDrop: () => void;
  onStop: () => void;
  onSend: () => void;
}) {
  return (
    <div className="write-box flex items-center gap-1">
      <button
        type="button"
        className="icon-button"
        aria-label="Delete recording"
        onClick={onDrop}
      >
        <Trash2 size={20} />
      </button>
      <p className="flex flex-1 items-center gap-2.5 px-1 font-medium">
        <span
          aria-hidden="true"
          className={`size-3 animate-pulse rounded-full ${seconds === null ? 'bg-soft' : 'bg-danger'}`}
        />
        <span role="status">
          {seconds === null ? 'Starting the microphone…' : 'Recording'}
        </span>
        {seconds !== null && (
          <span className="tabular-nums" aria-hidden="true">
            {duration(seconds)}
          </span>
        )}
      </p>
      {seconds !== null && (
        <>
          <button
            type="button"
            className="icon-button"
            aria-label="Stop and listen"
            // The button that started it is gone.
            autoFocus
            onClick={onStop}
          >
            <Square size={18} fill="currentColor" />
          </button>
          <button
            type="button"
            className={SEND}
            aria-label="Send recording"
            onClick={onSend}
          >
            <SendHorizontal size={19} />
          </button>
        </>
      )}
    </div>
  );
}
