import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, formWith } from './api';
import { keepOutbox, keptFor } from './kept';
import { bodyOf, fileOf } from './outgoing';
import { useSession, type Session } from './session';
import { whoosh } from './sound';
import type { Call, Message, NewMessage, OutgoingMessage } from './types';
import { TOO_SLOW, upload } from './upload';
import { useWarnBeforeLeaving } from './useWarnBeforeLeaving';

const SEND_TIMEOUT_MS = 30_000;
/** A connection that breaks this often in the middle of a file will not get it there. */
const UPLOAD_TRIES = 3;
/** The server allows ten messages in ten seconds. */
const TOO_FAST_WAIT_MS = 2500;
const TOO_FAST_TRIES = 24;
const TRY_AGAIN_MS = 5000;
/** By then the chat has the copy that was saved. */
const SHOWN_MS = 3000;
const WAITING = 'It will be sent when you are back online.';

type SavedListener = (message: Message) => void;

/** Your messages on their way to the server. Nothing is lost while there is no connection. */
export function useOutbox(
  { token, user: { username } }: Session,
  call: Call,
  /** Goes up on every (re)connect. */
  connection: number,
) {
  const { sessionEnded } = useSession();
  const [outbox, setOutbox] = useState<OutgoingMessage[]>(() =>
    // What was still waiting when the last sign-in ended goes out now.
    keptFor(username)
      .outbox.filter((item) => !item.sent)
      .map((item) => ({ ...item, error: WAITING, offline: true })),
  );
  /** Copies of what still has to go out, first written first. */
  const toSend = useRef(outbox);
  /** Files on their way, so that they can be stopped. */
  const uploads = useRef(new Map<string, AbortController>());
  /** How often each of them broke off. */
  const cuts = useRef(new Map<string, number>());

  const listeners = useRef(new Set<SavedListener>());
  const onSaved: (listener: SavedListener) => () => void = useCallback(
    (listener) => {
      listeners.current.add(listener);
      return () => void listeners.current.delete(listener);
    },
    [],
  );

  /** After signing out, nothing more may leave in this person's name. */
  const open = useRef(true);
  useEffect(() => {
    open.current = true;
    return () => {
      open.current = false;
    };
  }, []);

  const change = useCallback(
    (which: (item: OutgoingMessage) => boolean, to: Partial<OutgoingMessage>) =>
      setOutbox((list) => list.map((o) => (which(o) ? { ...o, ...to } : o))),
    [],
  );

  /** Sends one message, with its file. */
  const post = useCallback(
    async (item: OutgoingMessage) => {
      const { clientId } = item;
      const sent = fileOf(item);
      if (sent && !item.uploadId) {
        const { path, field, file } = sent;
        const form = formWith(field, file, item.document?.name ?? 'file');
        const stop = new AbortController();
        uploads.current.set(clientId, stop);
        let progress = 0;
        const tell = (percent: number | undefined) =>
          change((o) => o.clientId === clientId, { progress: percent });
        try {
          const { id } = await upload<{ id: string }>(path, token, form, {
            signal: stop.signal,
            onProgress: (share) => {
              const percent = Math.floor(share * 100);
              if (percent !== progress) tell((progress = percent));
            },
          });
          item.uploadId = id;
        } catch (error) {
          const broke = error instanceof ApiError && !error.status && progress;
          if (broke && navigator.onLine) {
            const tries = (cuts.current.get(clientId) ?? 0) + 1;
            cuts.current.set(clientId, tries);
            // Trying for ever would hold up everything written after it.
            if (tries >= UPLOAD_TRIES) {
              cuts.current.delete(clientId);
              throw new ApiError(TOO_SLOW, 408);
            }
          }
          if (error instanceof ApiError && error.status === 401) {
            sessionEnded(token);
          }
          throw error;
        } finally {
          uploads.current.delete(clientId);
          tell(undefined);
        }
      }
      const message = await call<Message>('/chat/send', {
        method: 'POST',
        signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
        body: bodyOf(item),
      });
      listeners.current.forEach((listener) => listener(message));
    },
    [call, change, token, sessionEnded],
  );
  /** After writing a lot without a connection, the server asks for some patience. */
  const postSlowly = useCallback(
    async (item: OutgoingMessage) => {
      for (let tries = 1; ; tries++) {
        try {
          return await post(item);
        } catch (error) {
          const tooFast = error instanceof ApiError && error.status === 429;
          if (!tooFast || tries >= TOO_FAST_TRIES || !open.current) throw error;
          await new Promise((done) => setTimeout(done, TOO_FAST_WAIT_MS));
        }
      }
    },
    [post],
  );

  const sending = useRef(new Set<string>());
  const askedAgain = useRef(new Set<string>());
  /**
   * Sends what is waiting in one chat, strictly one after the other: without a connection
   * everything waits, so that a later message never overtakes an earlier one.
   */
  const deliverIn = useCallback(
    async (room: string) => {
      askedAgain.current.add(room);
      if (sending.current.has(room)) return;
      sending.current.add(room);
      const queue = () => toSend.current.filter((o) => o.room === room);
      const changeAll = (to: Partial<OutgoingMessage>) => {
        const waiting = new Set(queue().map((o) => o.clientId));
        change((o) => waiting.has(o.clientId), to);
      };
      while (askedAgain.current.delete(room)) {
        changeAll({ error: undefined, offline: false });
        // After signing out it stays with the things kept for the next sign-in.
        for (let item = queue()[0]; item && open.current; item = queue()[0]) {
          const { clientId, picture, voice } = item;
          const only = (o: OutgoingMessage) => o.clientId === clientId;
          const done = () => {
            toSend.current = toSend.current.filter((o) => !only(o));
          };
          try {
            await postSlowly(item);
            done();
            change(only, { sent: true });
            // The room shows the saved copy, which arrives live or with the history.
            setTimeout(() => {
              setOutbox((list) => list.filter((o) => !only(o)));
              const file = picture ?? voice;
              if (file) URL.revokeObjectURL(file.preview);
            }, SHOWN_MS);
          } catch (error) {
            // Cancelled while its file was on the way.
            if (!toSend.current.some(only)) continue;
            // 401: the sign-in has ended, and it goes out after the next one.
            if (
              error instanceof ApiError &&
              error.status &&
              error.status !== 401
            ) {
              done();
              // An upload is only kept for an hour; next time, upload it again.
              change(only, { error: error.message });
            } else {
              changeAll({ error: WAITING, offline: true });
              break;
            }
          }
        }
      }
      sending.current.delete(room);
    },
    [change, postSlowly],
  );
  /** Every chat has its own queue: a big file in one does not hold up the others. */
  const deliver = useCallback(
    () =>
      new Set(toSend.current.map((o) => o.room)).forEach(
        (room) => void deliverIn(room),
      ),
    [deliverIn],
  );

  // Closing the page would lose what has not been sent, so the browser asks first.
  const unsent = outbox.some((item) => !item.sent);
  useWarnBeforeLeaving(unsent);

  // Send what could not leave while there was no connection.
  useEffect(() => {
    keepOutbox(username, outbox);
  }, [outbox, username]);
  useEffect(() => {
    if (connection) deliver();
  }, [connection, deliver]);
  // The live connection may not have noticed that the network was away.
  const waiting = outbox.some((item) => item.offline);
  useEffect(() => {
    if (!waiting) return;
    const again = () => deliver();
    const timer = setInterval(() => {
      if (navigator.onLine) again();
    }, TRY_AGAIN_MS);
    window.addEventListener('online', again);
    return () => {
      clearInterval(timer);
      window.removeEventListener('online', again);
    };
  }, [waiting, deliver]);

  const send = useCallback(
    (message: NewMessage) => {
      const item: OutgoingMessage = {
        ...message,
        clientId: crypto.randomUUID(),
        createdAt: new Date().toISOString(),
      };
      setOutbox((list) => [...list, item]);
      toSend.current = [...toSend.current, { ...item }];
      deliver();
      whoosh();
    },
    [deliver],
  );

  const retry = useCallback(
    (clientId: string) => {
      const item = outbox.find((o) => o.clientId === clientId);
      if (!item) return;
      if (!toSend.current.some((o) => o.clientId === clientId)) {
        toSend.current = [...toSend.current, { ...item }];
      }
      const only = (o: OutgoingMessage) => o.clientId === clientId;
      change(only, { error: undefined, offline: false });
      deliver();
    },
    [outbox, change, deliver],
  );

  const discard = useCallback((clientId: string) => {
    toSend.current = toSend.current.filter((o) => o.clientId !== clientId);
    uploads.current.get(clientId)?.abort();
    setOutbox((list) => list.filter((o) => o.clientId !== clientId));
  }, []);

  /** Everything that waits in one chat. */
  const discardAll = useCallback((room: string) => {
    for (const item of toSend.current) {
      if (item.room === room) uploads.current.get(item.clientId)?.abort();
    }
    toSend.current = toSend.current.filter((item) => item.room !== room);
    setOutbox((list) => list.filter((item) => item.room !== room));
  }, []);

  return { outbox, send, retry, discard, discardAll, onSaved };
}
