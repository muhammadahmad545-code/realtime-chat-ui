import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from 'react';
import { useChat } from './chat';
import { dayName, idAt, inSentence } from './dates';
import { isNewSince } from './messages';
import type { HistoryPage } from './types';
import { useUi } from './ui';
import { useRoom } from './useRoom';

const NEAR_BOTTOM_PX = 80;
/** This close to the top, older messages are loaded. */
const NEAR_TOP_PX = 120;
const FOUND_MS = 2000;
export const NOT_LOADED = 'Could not load the messages. Please try again.';

/** Where you are in a conversation, and how you get somewhere else in it. */
export function useMessageScroll(
  name: string,
  chat: ReturnType<typeof useRoom>,
  /** True while the newest message stays in sight by itself. */
  stickRef: RefObject<boolean>,
) {
  const { messages, hasNewer, closed } = chat;
  const { loadOlder, loadNewer, loadNewest, loadAround } = chat;
  const { me, call, rooms, onSaved } = useChat();
  const { attempt, toast } = useUi();
  const scroller = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const [atBottom, setAtBottom] = useState(true);
  /** The newest message when you scrolled away from the bottom. */
  const [leftAt, setLeftAt] = useState('');
  /** A message on its way into sight, and then for a moment in another colour. */
  const [target, setTarget] = useState('');
  const [found, setFound] = useState('');

  const toBottom = useCallback((smooth = false) => {
    const box = scroller.current;
    box?.scrollTo({
      top: box.scrollHeight,
      behavior:
        smooth && document.documentElement.dataset.movement !== 'less'
          ? 'smooth'
          : 'instant',
    });
  }, []);

  // Stay at the bottom while pictures load, the keyboard opens or the box grows.
  useEffect(() => {
    // A chat that is closed to you has no messages on screen.
    if (closed) return;
    const observer = new ResizeObserver(() => stickRef.current && toBottom());
    observer.observe(content.current!);
    observer.observe(scroller.current!);
    return () => observer.disconnect();
  }, [toBottom, closed, stickRef]);

  // When older messages are added above, keep looking at the same message.
  const before = useRef({ firstId: '', height: 0 });
  /** On the way back from old messages to the newest. */
  const goingDown = useRef(false);
  useLayoutEffect(() => {
    const box = scroller.current;
    if (!box) return;
    const firstId = messages[0]?._id ?? '';
    const old = before.current;
    if (!stickRef.current && old.firstId && firstId < old.firstId) {
      box.scrollTop += box.scrollHeight - old.height;
    }
    if (goingDown.current && !hasNewer) {
      goingDown.current = false;
      stickRef.current = true;
    }
    if (stickRef.current) toBottom();
    before.current = { firstId, height: box.scrollHeight };
  }, [messages, hasNewer, toBottom, closed, stickRef]);

  // Show the message that was jumped to, before the page is drawn anywhere else.
  useLayoutEffect(() => {
    if (!target) return;
    const element = document.getElementById(`message-${target}`);
    if (!element) return;
    element.scrollIntoView({ block: 'center' });
    const frame = requestAnimationFrame(() => {
      setTarget('');
      setFound(target);
    });
    return () => cancelAnimationFrame(frame);
  }, [target, messages]);
  useEffect(() => {
    if (!found) return;
    const timer = setTimeout(() => setFound(''), FOUND_MS);
    return () => clearTimeout(timer);
  }, [found]);

  const onScroll = () => {
    const box = scroller.current!;
    const near =
      box.scrollHeight - box.scrollTop - box.clientHeight < NEAR_BOTTOM_PX;
    stickRef.current = near && !hasNewer;
    if (near !== atBottom) {
      setAtBottom(near);
      if (!near) setLeftAt(messages.at(-1)?._id ?? '');
    }
    before.current.height = box.scrollHeight;
    // Still on the way to a message: this is not someone scrolling.
    if (target || goingDown.current) return;
    if (box.scrollTop < NEAR_TOP_PX) void loadOlder();
    if (near && hasNewer) void loadNewer();
  };

  const goToNewest = async () => {
    if (hasNewer) {
      goingDown.current = true;
      const result = await loadNewest();
      if (result !== 'shown') {
        goingDown.current = false;
        if (result === 'failed') toast(NOT_LOADED, true);
        return;
      }
    } else {
      stickRef.current = true;
      toBottom(true);
    }
    setAtBottom(true);
  };

  // Sent when the connection came back, while you were reading old messages.
  useEffect(
    () =>
      onSaved((message) => {
        if (message.room === name && hasNewer && !goingDown.current) {
          toast('Your message was sent. It is at the end of the chat.');
        }
      }),
    [onSaved, name, hasNewer, toast],
  );

  /** Shows the first message of a day, or of the next day that has one. */
  const goToDay = (day: Date, begin: boolean) =>
    attempt(async () => {
      const { messages } = await call<HistoryPage>(
        `/chat/${name}?around=${idAt(day)}`,
      );
      const start = day.toISOString();
      const first =
        messages.find(({ createdAt }) => createdAt >= start) ?? messages.at(-1);
      if (!first) return toast('Nothing is written here yet');
      if (!begin && dayName(first.createdAt) !== dayName(start)) {
        toast(
          `There are no messages from that day. This is from ${inSentence(first.createdAt)}.`,
        );
      }
      await jump(first._id);
    });

  const jump = async (id: string) => {
    stickRef.current = false;
    goingDown.current = false;
    setTarget(id);
    if (messages.some((m) => m._id === id)) return;
    const result = await loadAround(id);
    // Another jump, or the way back to the newest, has taken over.
    if (result === 'shown' || result === 'late') return;
    setTarget('');
    toast(
      result === 'gone' ? 'This message is not here any more' : NOT_LOADED,
      true,
    );
  };

  /** New messages below what you see. */
  const missed = atBottom
    ? 0
    : hasNewer
      ? (rooms?.find((one) => one.name === name)?.unread ?? 0)
      : messages.filter((m) => isNewSince(m, leftAt, me.username)).length;

  return {
    scroller,
    content,
    onScroll,
    atBottom,
    missed,
    found,
    goToNewest,
    goToDay,
    jump,
  };
}
