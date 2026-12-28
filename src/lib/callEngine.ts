import type { Socket } from 'socket.io-client';
import { countCameras, openMedia } from './media';
import type { CallResult, User } from './types';

/** What someone sends at the moment. */
export interface Sending {
  mic: boolean;
  camera: boolean;
  screen: boolean;
}
export interface CallView {
  id: string;
  room: string;
  person: User;
  /** It began as a video call. */
  video: boolean;
  /** You called. */
  mine: boolean;
  phase:
    'incoming' | 'calling' | 'connecting' | 'talking' | 'interrupted' | 'over';
  /** The server says that it rings where they have the website open. */
  online: boolean | null;
  /** Since when you hear each other. */
  since: number | null;
  me: Sending;
  them: Sending;
  /** Your own camera, to see yourself. */
  picture: MediaStream | null;
  /** The camera on the side of the screen, where you look like in a mirror. */
  front: boolean;
  /** How many cameras this device has. */
  cameras: number;
  /** The picture of the other person. */
  theirs: MediaStream;
  /**
   * Their sound, as soon as it comes. Apart from the picture, because a player with both
   * stays silent until there is a picture, and in a voice call there never is one.
   */
  voice: MediaStream | null;
  /** Why it is over. */
  end: string;
}

/** What the two browsers tell each other through the server. */
interface Signal {
  description?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
  sending?: Sending;
  /** Please try to connect again: only the caller begins that. */
  again?: true;
}
type Reply<T> = ({ ok: true } & T) | { ok: false; error: string };
type Known = Pick<CallView, 'room' | 'person' | 'video' | 'mine'> & {
  id?: string;
};
interface Ring {
  id: string;
  room: string;
  video: boolean;
  from: User;
}

/** Everything of one call that is not shown. */
interface Talk {
  servers: RTCIceServer[];
  peer?: RTCPeerConnection;
  sound?: RTCRtpSender;
  image?: RTCRtpSender;
  mic?: MediaStreamTrack;
  camera?: MediaStreamTrack;
  screen?: MediaStreamTrack;
  /** This page takes the call, not another one of yours. */
  answering?: boolean;
  /** Signals are worked through one after the other. */
  work: Promise<void>;
  /** The camera or screen is being changed. */
  busy?: boolean;
  retry: number;
  deadline: number;
}

const ASK_MS = 10_000;
/** A short gap in the network often ends by itself. */
const PATIENCE_MS = 3000;
const RETRY_MS = 7000;
const CONNECT_MS = 25_000;
const LOST_MS = 30_000;
const GOODBYE_MS = 2200;
const NOTHING: Sending = { mic: false, camera: false, screen: false };
const NO_WAY =
  'The call could not connect. One of you is on a network that blocks calls. Try another network, such as mobile data.';

const lens = (front: boolean): MediaTrackConstraints => ({
  facingMode: front ? 'user' : 'environment',
  width: { ideal: 1280 },
  height: { ideal: 720 },
});

/**
 * A call with one other person. Sound and picture go straight from browser to browser;
 * the server only introduces the two. Only the caller makes offers, so the two sides never
 * get in each other's way. Sound and picture both have a line from the start, so that
 * turning on the camera later only puts something on it.
 */
export class CallEngine {
  private view: CallView | null = null;
  private talk: Talk | null = null;
  private goodbye = 0;
  /** It rang while you were just calling someone yourself. */
  private meanwhile: Ring | null = null;
  private readonly listeners = new Set<() => void>();

  constructor(
    private readonly socket: Socket,
    /** Shows someone what went wrong. */
    private readonly problem: (text: string) => void,
  ) {}

  readonly subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  };
  readonly current = () => this.view;

  /** Listens to the server until the returned function is called. */
  listen() {
    const events = {
      'call:incoming': this.incoming,
      'call:answered': this.answered,
      'call:signal': this.signalled,
      'call:ended': this.ended,
      ready: this.resume,
      disconnect: this.cut,
    };
    const names = Object.keys(events) as (keyof typeof events)[];
    for (const name of names) this.socket.on(name, events[name]);
    window.addEventListener('pagehide', this.leave);
    return () => {
      for (const name of names) this.socket.off(name, events[name]);
      window.removeEventListener('pagehide', this.leave);
      this.leave();
      this.meanwhile = null;
      this.release();
      this.show(null);
    };
  }

  async start(room: string, person: User, video: boolean) {
    if (this.talk) return this.problem('You are in a call already.');
    if (!this.socket.connected) {
      return this.problem('You are not connected. Try again in a moment.');
    }
    const talk = this.begin({ room, person, video, mine: true }, 'calling');
    try {
      await this.openOwn(talk, video);
    } catch (error) {
      if (this.isPast(talk)) return;
      this.problem((error as Error).message);
      return this.close();
    }
    if (this.isPast(talk)) return;
    const reply = await this.ask<{
      id: string;
      servers: RTCIceServer[];
      online: boolean | null;
    }>('call:start', { room, video });
    if (this.isPast(talk)) {
      // Hung up in the meantime.
      if (reply.ok) void this.ask('call:end', { id: reply.id });
      return;
    }
    if (!reply.ok) {
      // They were calling at the same time, and now it rings here instead.
      if (!this.meanwhile) this.problem(reply.error);
      return this.close();
    }
    talk.servers = reply.servers;
    this.change({ id: reply.id, online: reply.online });
  }

  async answer(video: boolean) {
    const { talk, view } = this;
    if (!talk || view?.phase !== 'incoming') return;
    this.change({ phase: 'connecting' });
    try {
      await this.openOwn(talk, video);
    } catch (error) {
      if (this.isPast(talk)) return;
      this.problem((error as Error).message);
      // It still rings, here and on their other devices.
      return this.change({ phase: 'incoming' });
    }
    if (this.isPast(talk)) return;
    talk.answering = true;
    // In the queue, because the first signals can be faster than this answer.
    this.next(talk, async () => {
      const reply = await this.ask<{ servers: RTCIceServer[] }>('call:answer', {
        id: view.id,
      });
      if (this.isPast(talk)) return;
      if (!reply.ok) return this.close(reply.error);
      talk.servers = reply.servers;
      this.connect(talk);
    });
  }

  /** Hanging up, or not taking a call. */
  hangUp() {
    if (!this.view || this.view.phase === 'over') return;
    const { id, phase } = this.view;
    if (id) void this.ask('call:end', { id });
    this.close(phase === 'incoming' ? '' : 'Call ended');
  }

  toggleMic() {
    const { talk, view } = this;
    if (!talk?.mic || !view) return;
    if (talk.mic.readyState === 'ended') return void this.newMic(talk, true);
    talk.mic.enabled = !view.me.mic;
    this.sending({ mic: talk.mic.enabled });
  }

  toggleCamera = () =>
    this.switching(async (talk, view) => {
      if (view.me.camera) {
        talk.camera?.stop();
        talk.camera = undefined;
      } else await this.openCamera(talk, view.front);
      await this.refreshPicture(talk);
    });

  /** From the camera on the side of the screen to the one on the back. */
  turnCamera = () =>
    this.switching(async (talk, view) => {
      // Most phones only open one at a time.
      talk.camera?.stop();
      await this.openCamera(talk, !view.front);
      if (this.talk === talk) this.change({ front: !view.front });
      await this.refreshPicture(talk);
    });

  toggleScreen = () =>
    this.switching(async (talk, view) => {
      if (view.me.screen) {
        talk.screen?.stop();
        talk.screen = undefined;
      } else {
        let screen: MediaStream;
        try {
          screen = await navigator.mediaDevices.getDisplayMedia({
            video: true,
          });
        } catch {
          // They closed the browser's question.
          return;
        }
        const track = screen.getVideoTracks()[0]!;
        if (this.isPast(talk)) return track.stop();
        track.contentHint = 'detail';
        // The browser has a button of its own for this.
        track.onended = () => {
          if (talk.screen !== track) return;
          talk.screen = undefined;
          void this.refreshPicture(talk);
        };
        talk.screen = track;
      }
      await this.refreshPicture(talk);
    });

  private async switching(
    action: (talk: Talk, view: CallView) => Promise<void>,
  ) {
    const { talk, view } = this;
    if (!talk || !view || talk.busy) return;
    talk.busy = true;
    try {
      await action(talk, view);
    } catch (error) {
      if (this.isPast(talk)) return;
      this.problem((error as Error).message);
      await this.refreshPicture(talk);
    } finally {
      talk.busy = false;
    }
  }

  /** Hung up while something else was still going on. */
  private isPast(talk: Talk) {
    return this.talk !== talk;
  }

  private begin(known: Known, phase: CallView['phase']): Talk {
    clearTimeout(this.goodbye);
    const talk: Talk = {
      servers: [],
      work: Promise.resolve(),
      retry: 0,
      deadline: 0,
    };
    this.talk = talk;
    this.show({
      id: '',
      ...known,
      phase,
      online: false,
      since: null,
      me: NOTHING,
      them: { ...NOTHING, mic: true },
      picture: null,
      front: true,
      cameras: 0,
      theirs: new MediaStream(),
      voice: null,
      end: '',
    });
    return talk;
  }

  /** The microphone, and the camera if there is one. */
  private async openOwn(talk: Talk, video: boolean) {
    let stream: MediaStream | null = null;
    if (video) {
      // Asks for both with one question.
      stream = await navigator.mediaDevices
        ?.getUserMedia({ audio: true, video: lens(true) })
        .catch(() => null);
    }
    const both = !!stream;
    stream ??= await openMedia({ audio: true });
    // Hung up while the browser was still asking.
    if (this.isPast(talk)) {
      return stream.getTracks().forEach((track) => track.stop());
    }
    this.useMic(talk, stream);
    const camera = stream.getVideoTracks()[0];
    if (camera) this.useCamera(talk, camera);
    if (video && !both) {
      this.problem('Your camera cannot be used, so only your voice is sent.');
    }
    this.sending({ mic: true });
    await this.refreshPicture(talk);
  }

  private useMic(talk: Talk, stream: MediaStream) {
    const track = stream.getAudioTracks()[0]!;
    talk.mic = track;
    // A headset was taken off: there may be another microphone.
    track.onended = () => {
      if (talk.mic === track) void this.newMic(talk, track.enabled);
    };
    return track;
  }

  private async newMic(talk: Talk, on: boolean) {
    const before = talk.mic;
    try {
      const stream = await openMedia({ audio: true });
      if (this.isPast(talk) || talk.mic !== before) {
        return stream.getTracks().forEach((track) => track.stop());
      }
      const mic = this.useMic(talk, stream);
      mic.enabled = on;
      await talk.sound?.replaceTrack(mic);
      this.sending({ mic: on });
    } catch (error) {
      if (this.isPast(talk)) return;
      this.sending({ mic: false });
      this.problem((error as Error).message);
    }
  }

  private async openCamera(talk: Talk, front: boolean) {
    const stream = await openMedia({ video: lens(front) });
    const track = stream.getVideoTracks()[0]!;
    if (this.isPast(talk)) return track.stop();
    this.useCamera(talk, track);
  }

  private useCamera(talk: Talk, track: MediaStreamTrack) {
    talk.camera = track;
    // It was unplugged.
    track.onended = () => {
      if (talk.camera !== track) return;
      talk.camera = undefined;
      void this.refreshPicture(talk);
    };
    void countCameras().then((cameras) => {
      if (this.talk === talk) this.change({ cameras });
    });
  }

  /** Puts on the line what is chosen now, and tells the other side. */
  private async refreshPicture(talk: Talk) {
    if (this.isPast(talk)) return;
    const { camera, screen } = talk;
    const live = camera?.readyState === 'live';
    this.change({
      picture: live && !screen ? new MediaStream([camera]) : null,
    });
    this.sending({ camera: live, screen: !!screen });
    await talk.image?.replaceTrack(screen ?? (live ? camera : null));
  }

  private sending(change: Partial<Sending>) {
    if (!this.view) return;
    this.change({ me: { ...this.view.me, ...change } });
    this.signal({ sending: this.view.me });
  }

  private connect(talk: Talk) {
    const { view } = this;
    if (!view) return;
    this.change({ phase: 'connecting' });
    this.giveUpAfter(talk, CONNECT_MS, NO_WAY);
    const peer = new RTCPeerConnection({ iceServers: talk.servers });
    talk.peer = peer;
    peer.ontrack = ({ track }) => {
      if (this.isPast(talk)) return;
      if (track.kind === 'video') view.theirs.addTrack(track);
      // A player that began without any sound does not notice when it comes.
      else this.change({ voice: new MediaStream([track]) });
    };
    peer.onicecandidate = ({ candidate }) => {
      if (candidate) this.signal({ candidate: candidate.toJSON() });
    };
    peer.onconnectionstatechange = () => this.checkLine(talk);
    if (!view.mine) return;
    talk.sound = peer.addTransceiver('audio').sender;
    talk.image = peer.addTransceiver('video').sender;
    this.next(talk, async () => {
      await this.fillLines(talk);
      await this.offer(peer);
    });
  }

  private async fillLines(talk: Talk) {
    await talk.sound?.replaceTrack(talk.mic ?? null);
    await this.refreshPicture(talk);
  }

  private async offer(peer: RTCPeerConnection) {
    await peer.setLocalDescription();
    this.signal({ description: peer.localDescription!.toJSON() });
  }

  /** After everything that came in before. */
  private next(talk: Talk, action: () => Promise<unknown>) {
    talk.work = talk.work.then(async () => {
      if (this.isPast(talk)) return;
      try {
        await action();
      } catch {
        // Closed in this moment, or an answer to an older offer: the line is checked anyway.
      }
    });
  }

  private readonly signalled = ({ id, data }: { id: string; data: Signal }) => {
    const { talk } = this;
    if (!talk || this.view?.id !== id) return;
    this.next(talk, () => this.take(talk, data));
  };

  private async take(talk: Talk, data: Signal) {
    const { description, candidate, sending, again } = data;
    if (sending) this.change({ them: sending });
    const { peer } = talk;
    if (!peer) return;
    if (description) {
      await peer.setRemoteDescription(description);
      if (description.type === 'offer') {
        if (!talk.sound) {
          const [sound, image] = peer.getTransceivers();
          for (const line of [sound!, image!]) line.direction = 'sendrecv';
          talk.sound = sound!.sender;
          talk.image = image!.sender;
          await this.fillLines(talk);
        }
        await peer.setLocalDescription();
        this.signal({ description: peer.localDescription!.toJSON() });
      }
    }
    if (candidate) await peer.addIceCandidate(candidate);
    if (again) this.connectAgain(talk);
  }

  private checkLine(talk: Talk) {
    if (this.isPast(talk) || !this.view) return;
    const state = talk.peer?.connectionState;
    if (state === 'connected') {
      clearTimeout(talk.retry);
      clearTimeout(talk.deadline);
      if (!this.view.since) {
        this.socket.emit('call:connected', { id: this.view.id });
      }
      this.change({
        phase: 'talking',
        since: this.view.since ?? Date.now(),
      });
    }
    if (state !== 'disconnected' && state !== 'failed') return;
    if (this.view.phase === 'talking') {
      this.change({ phase: 'interrupted' });
      this.giveUpAfter(talk, LOST_MS, 'The connection was lost');
    }
    clearTimeout(talk.retry);
    talk.retry = window.setTimeout(
      () => this.connectAgain(talk),
      state === 'failed' ? 0 : PATIENCE_MS,
    );
  }

  private connectAgain(talk: Talk) {
    const { peer } = talk;
    if (this.isPast(talk) || !peer || !this.view) return;
    clearTimeout(talk.retry);
    // On the way already, or not needed any more.
    if (peer.connectionState === 'connected' && this.view.mine) return;
    talk.retry = window.setTimeout(() => {
      if (peer.connectionState !== 'connected') this.connectAgain(talk);
    }, RETRY_MS);
    if (!this.view.mine) return this.signal({ again: true });
    this.next(talk, async () => {
      peer.restartIce();
      await this.offer(peer);
    });
  }

  private giveUpAfter(talk: Talk, ms: number, reason: string) {
    clearTimeout(talk.deadline);
    talk.deadline = window.setTimeout(() => {
      if (this.isPast(talk) || !this.view) return;
      void this.ask('call:end', { id: this.view.id });
      if (reason === NO_WAY) this.problem(NO_WAY);
      this.close(reason === NO_WAY ? 'Not connected' : reason);
    }, ms);
  }

  private readonly incoming = (ring: Ring) => {
    if (this.talk) this.meanwhile = ring;
    else this.ring(ring);
  };

  private ring({ from: person, ...known }: Ring) {
    this.begin({ ...known, person, mine: false }, 'incoming');
  }

  /** Taken or over, before it was even shown. */
  private forgetRing(id: string) {
    if (this.meanwhile?.id === id) this.meanwhile = null;
  }

  private readonly answered = ({ id }: { id: string }) => {
    this.forgetRing(id);
    const { talk, view } = this;
    if (!talk || view?.id !== id) return;
    if (view.mine) {
      if (!talk.peer) this.connect(talk);
    } else if (!talk.answering) this.close();
  };

  private readonly ended = ({
    id,
    result,
  }: {
    id: string;
    result: CallResult;
  }) => {
    this.forgetRing(id);
    if (!this.talk || !this.view || this.view.id !== id) return;
    const { mine, person, phase } = this.view;
    if (phase === 'incoming') return this.close();
    this.close(
      mine && result === 'declined'
        ? `${person.name} cannot talk now`
        : mine && result === 'missed'
          ? 'No answer'
          : 'Call ended',
    );
  };

  /** Back after the connection to the server was away. The sound may have gone on. */
  private readonly resume = async () => {
    const { talk, view } = this;
    if (!talk || !view?.id || view.phase === 'incoming') return;
    const reply = await this.ask<{ answered: boolean }>('call:resume', {
      id: view.id,
    });
    if (this.isPast(talk)) return;
    if (!reply.ok) return this.close('The connection was lost');
    if (!talk.peer) {
      if (reply.answered && view.mine) this.connect(talk);
      return;
    }
    this.sending({});
    if (talk.peer.connectionState !== 'connected') this.connectAgain(talk);
  };

  private readonly cut = () => {
    // The server says again that it rings, if it still does.
    this.meanwhile = null;
    if (this.view?.phase === 'incoming') this.close();
  };

  /** Without this the other side would wait for some seconds. */
  private readonly leave = () => {
    const { view, talk } = this;
    // Someone who has not taken it yet can still do that on another device.
    if (talk && view?.id && (view.mine || talk.answering)) {
      this.socket.emit('call:end', { id: view.id });
    }
  };

  /** With a reason it stays on screen for a moment. */
  private close(reason = '') {
    this.release();
    const ring = this.meanwhile;
    this.meanwhile = null;
    if (ring) return this.ring(ring);
    if (!reason || !this.view) return this.show(null);
    this.change({ phase: 'over', end: reason, picture: null });
    this.goodbye = window.setTimeout(() => this.show(null), GOODBYE_MS);
  }

  private release() {
    const { talk } = this;
    this.talk = null;
    clearTimeout(this.goodbye);
    if (!talk) return;
    clearTimeout(talk.retry);
    clearTimeout(talk.deadline);
    for (const track of [talk.mic, talk.camera, talk.screen]) track?.stop();
    talk.peer?.close();
  }

  private signal(data: Signal) {
    if (!this.talk?.peer || !this.view || !this.socket.connected) return;
    // What gets lost on the way is sent again after the next connection.
    void this.ask('call:signal', { id: this.view.id, data });
  }

  private async ask<T = unknown>(
    event: string,
    body: object,
  ): Promise<Reply<T>> {
    try {
      return (await this.socket
        .timeout(ASK_MS)
        .emitWithAck(event, body)) as Reply<T>;
    } catch {
      return { ok: false, error: 'The server did not answer. Try again.' };
    }
  }

  private change(next: Partial<CallView>) {
    if (this.view) this.show({ ...this.view, ...next });
  }

  private show(view: CallView | null) {
    this.view = view;
    this.listeners.forEach((listener) => listener());
  }
}
