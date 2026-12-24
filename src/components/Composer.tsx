import {
  ImagePlus,
  Pencil,
  Reply,
  SendHorizontal,
  Smile,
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
import { useChat } from '../lib/chat';
import { mentionAt } from '../lib/messages';
import { preparePicture } from '../lib/picture';
import type { Member, Message, Picture, Quote } from '../lib/types';
import Avatar from './Avatar';
import { QuoteText } from './MessageItem';

const EmojiPanel = lazy(() => import('./EmojiPanel'));
const MAX_LENGTH = 2000;
const TYPING_EVERY_MS = 2500;
const now = () => performance.now();

/** Writes a new message, an answer, or a changed version of one (`editing`). */
export default function Composer({
  room,
  title,
  members,
  replyTo,
  editing,
  onCancel,
  onEdit,
  onEditLast,
  onTyping,
  onSent,
}: {
  room: string;
  /** What the room or person is called. */
  title: string;
  /** People who can be mentioned. */
  members: Member[];
  replyTo: Quote | null;
  editing: Message | null;
  onCancel: () => void;
  onEdit: (message: Message, content: string) => Promise<boolean>;
  onEditLast: () => void;
  onTyping: (typing: boolean) => void;
  onSent: () => void;
}) {
  const { send, drafts, me } = useChat();
  const [text, setText] = useState(editing?.content ?? drafts.get(room) ?? '');
  const [picture, setPicture] = useState<Picture | null>(null);
  const [error, setError] = useState('');
  const [emoji, setEmoji] = useState(false);
  const [saving, setSaving] = useState(false);
  /** The "@name" being typed. */
  const [query, setQuery] = useState<string | null>(null);
  const [chosen, setChosen] = useState(0);
  const listId = useId();
  const input = useRef<HTMLTextAreaElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const typingSent = useRef(-Infinity);

  const wanted = query?.toLowerCase();
  const suggestions =
    wanted === undefined
      ? []
      : members
          .filter(
            ({ user }) =>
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
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close);
    };
  }, [emoji]);

  const stopTyping = () => {
    if (typingSent.current < 0) return;
    typingSent.current = -Infinity;
    onTyping(false);
  };

  const change = (value: string, caret = value.length) => {
    setText(value);
    setQuery(mentionAt(value, caret));
    setChosen(0);
    if (editing) return;
    drafts.set(room, value);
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
    change(next, caret);
    requestAnimationFrame(() => {
      area.focus();
      area.setSelectionRange(caret, caret);
    });
  };

  const mention = ({ user }: Member) => {
    const caret = input.current!.selectionStart;
    insert(caret - query!.length - 1, `@${user.username} `);
    setQuery(null);
  };

  const addPicture = async (added: File) => {
    setError('');
    try {
      const next = await preparePicture(added);
      if (picture) URL.revokeObjectURL(picture.preview);
      setPicture(next);
      input.current?.focus();
    } catch (problem) {
      setError((problem as Error).message);
    }
  };

  const ready = !!text.trim() || !!picture || !!editing?.image;
  const submit = async () => {
    if (!ready || saving) return;
    if (editing) {
      setSaving(true);
      if (await onEdit(editing, text.trim())) onCancel();
      else setSaving(false);
      return;
    }
    send({
      room,
      content: text.trim(),
      picture: picture ?? undefined,
      replyTo: replyTo ?? undefined,
    });
    setText('');
    drafts.delete(room);
    setPicture(null);
    setError('');
    setEmoji(false);
    setQuery(null);
    typingSent.current = -Infinity;
    onCancel();
    onSent();
    input.current?.focus();
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const { key } = event;
    if (event.nativeEvent.isComposing) return;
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
    if (key === 'Escape' && (editing || replyTo)) {
      event.preventDefault();
      onCancel();
    }
    if (key === 'ArrowUp' && !text && !editing) {
      event.preventDefault();
      onEditLast();
    }
    // On a touch keyboard Enter makes a new line; the button sends.
    if (
      key === 'Enter' &&
      !event.shiftKey &&
      matchMedia('(pointer: fine)').matches
    ) {
      event.preventDefault();
      void submit();
    }
  };

  const label = editing ? 'Edit your message' : `Message ${title}`;
  return (
    <form
      className="relative px-3 pt-1 pb-3 sm:px-5 sm:pb-4"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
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
          className="bg-raised shadow-float border-line absolute bottom-full left-3 z-20 mb-1 w-72 max-w-[calc(100vw-1.5rem)] rounded-xl border p-1 sm:left-5"
        >
          {suggestions.map((member) => (
            <li
              key={member.user.username}
              id={`${listId}-${member.user.username}`}
              role="option"
              aria-selected={member === suggestion}
              className={`flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 ${member === suggestion ? 'bg-tint' : 'hover:bg-field'}`}
              // Before the text box loses focus.
              onPointerDown={(event) => {
                event.preventDefault();
                mention(member);
              }}
            >
              <Avatar user={member.user} size={28} />
              <span className="truncate font-medium">{member.user.name}</span>
              <span className="text-soft truncate text-sm">
                @{member.user.username}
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
                <span className="sr-only">Answering </span>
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
      {picture && (
        <div className="relative mb-2 w-fit">
          <img
            src={picture.preview}
            alt="Picture to send"
            className="border-line max-h-32 max-w-48 rounded-xl border"
          />
          <button
            type="button"
            className="bg-ink text-ground absolute -top-2 -right-2 grid size-7 place-items-center rounded-full"
            aria-label="Remove picture"
            onClick={() => {
              URL.revokeObjectURL(picture.preview);
              setPicture(null);
            }}
          >
            <X size={16} />
          </button>
        </div>
      )}
      <div className="bg-field focus-within:ring-brand flex items-end rounded-2xl focus-within:ring-2">
        <div ref={panel}>
          <button
            type="button"
            className="icon-button"
            aria-label="Add an emoji"
            aria-expanded={emoji}
            onClick={() => setEmoji(!emoji)}
          >
            <Smile size={22} />
          </button>
          {emoji && (
            <div className="shadow-float absolute bottom-full left-3 z-20 mb-1 max-w-[calc(100vw-1.5rem)] rounded-lg sm:left-5">
              <Suspense
                fallback={<p className="bg-raised rounded-xl p-4">Loading…</p>}
              >
                <EmojiPanel
                  onPick={(symbol) =>
                    insert(input.current!.selectionStart, symbol)
                  }
                />
              </Suspense>
            </div>
          )}
        </div>
        {!editing && (
          <>
            <button
              type="button"
              className="icon-button"
              aria-label="Add a picture"
              onClick={() => file.current?.click()}
            >
              <ImagePlus size={22} />
            </button>
            <input
              ref={file}
              type="file"
              accept="image/*"
              hidden
              aria-label="Picture"
              onChange={(event) => {
                const added = event.target.files?.[0];
                event.target.value = '';
                if (added) void addPicture(added);
              }}
            />
          </>
        )}
        <textarea
          ref={input}
          rows={1}
          dir="auto"
          value={text}
          maxLength={MAX_LENGTH}
          placeholder={label}
          aria-label={label}
          aria-autocomplete="list"
          aria-controls={suggestion && listId}
          aria-activedescendant={
            suggestion && `${listId}-${suggestion.user.username}`
          }
          className="placeholder:text-soft min-h-11 min-w-0 flex-1 resize-none bg-transparent px-1 py-2.5 leading-6 outline-none"
          onChange={({ target }) => change(target.value, target.selectionStart)}
          onSelect={({ currentTarget }) =>
            setQuery((old) =>
              // Moving the cursor away closes the list; it only opens by typing.
              old === null
                ? null
                : mentionAt(currentTarget.value, currentTarget.selectionStart),
            )
          }
          onBlur={() => {
            stopTyping();
            setQuery(null);
          }}
          onPaste={(event) => {
            const pasted = [...event.clipboardData.files].find((f) =>
              f.type.startsWith('image/'),
            );
            if (!pasted || editing) return;
            event.preventDefault();
            void addPicture(pasted);
          }}
          onKeyDown={onKeyDown}
        />
        <button
          className="bg-brand text-on-brand hover:bg-brand-strong m-1 grid size-9 shrink-0 place-items-center rounded-xl transition active:scale-95 disabled:opacity-35"
          disabled={!ready || saving}
          aria-label={editing ? 'Save' : 'Send'}
        >
          <SendHorizontal size={19} />
        </button>
      </div>
      {text.length > MAX_LENGTH - 200 && (
        <p className="text-soft mt-1 text-right text-xs">
          {MAX_LENGTH - text.length} characters left
        </p>
      )}
    </form>
  );
}
