import {
  ChevronDown,
  Maximize2,
  Mic,
  MicOff,
  MonitorOff,
  MonitorUp,
  Phone,
  PhoneOff,
  SwitchCamera,
  Video,
  VideoOff,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { CallView } from '../lib/callEngine';
import { useCalls } from '../lib/calls';
import { duration } from '../lib/dates';
import { canShareScreen } from '../lib/media';
import Avatar from './Avatar';
import Dialog from './Dialog';

/** Whatever belongs to a call: above the page, over it, or as a window of its own. */
export default function CallLayer() {
  const { call, open, hushed } = useCalls();
  if (!call) return null;
  return (
    <>
      {/* The sound goes on while the window is small. */}
      {call.voice && <Sound stream={call.voice} />}
      {call.phase === 'incoming' && !hushed && <Incoming call={call} />}
      {open ? <CallWindow call={call} /> : null}
    </>
  );
}

function Sound({ stream }: { stream: MediaStream }) {
  const ref = useRef<HTMLAudioElement>(null);
  useEffect(() => {
    ref.current!.srcObject = stream;
  }, [stream]);
  return <audio ref={ref} autoPlay />;
}

function Picture({
  stream,
  label,
  className,
}: {
  stream: MediaStream;
  label: string;
  className: string;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    ref.current!.srcObject = stream;
  }, [stream]);
  // The sound comes from elsewhere.
  return (
    <video
      ref={ref}
      autoPlay
      playsInline
      muted
      aria-label={label}
      className={className}
    />
  );
}

const kindOf = ({ video }: CallView) => (video ? 'video call' : 'voice call');

/** What happens now, in a few words. The time counts up while you talk. */
function State({ call }: { call: CallView }) {
  const { phase, since, online, end } = call;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (phase !== 'talking') return;
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, [phase]);
  if (phase === 'talking' && since) {
    return (
      <span className="tabular-nums">
        <span className="sr-only">Talking for </span>
        {duration(Math.max(0, now - since) / 1000)}
      </span>
    );
  }
  return {
    incoming: `Incoming ${kindOf(call)}`,
    calling: online ? 'Ringing…' : 'Calling…',
    connecting: 'Connecting…',
    talking: '',
    interrupted: 'Bad connection. Trying again…',
    over: end,
  }[phase];
}

/** The face of the person, with waves around it while it rings. */
function Face({
  call,
  size,
  waves,
}: {
  call: CallView;
  size: number;
  waves: boolean;
}) {
  return (
    <span className={`relative grid ${waves ? 'waves' : ''}`}>
      <Avatar user={call.person} size={size} />
    </span>
  );
}

function RoundButton({
  Icon,
  label,
  look = 'plain',
  big,
  pressed,
  onClick,
}: {
  Icon: LucideIcon;
  label: string;
  look?: 'plain' | 'on' | 'yes' | 'no';
  big?: boolean;
  pressed?: boolean;
  onClick: () => unknown;
}) {
  return (
    <button
      className={`call-button call-${look} ${big ? 'size-16' : 'size-13'}`}
      aria-label={label}
      aria-pressed={pressed}
      data-tip={label}
      onClick={() => void onClick()}
    >
      <Icon size={big ? 26 : 22} aria-hidden="true" />
    </button>
  );
}

function Incoming({ call }: { call: CallView }) {
  const { engine, hush } = useCalls();
  const name = useRef<HTMLHeadingElement>(null);
  // Not on a button: whoever is typing just now would answer or decline by accident.
  useEffect(() => name.current?.focus(), []);
  const { person, video } = call;
  return (
    <Dialog look="call" title={`${person.name} is calling`} onClose={hush}>
      <div className="flex flex-col items-center px-6 pt-10 pb-7 text-center">
        <Face call={call} size={104} waves />
        <h2
          ref={name}
          tabIndex={-1}
          className="mt-7 text-3xl font-bold wrap-anywhere outline-none"
        >
          {person.name}
        </h2>
        <p className="mt-1 text-white/80">
          <State call={call} />
        </p>
        <div className="mt-8 flex w-full max-w-72 items-start justify-around gap-3 text-sm font-medium">
          <Named text="Decline">
            <RoundButton
              big
              Icon={PhoneOff}
              look="no"
              label="Decline"
              onClick={() => engine.hangUp()}
            />
          </Named>
          {video && (
            <Named text="Voice only">
              <RoundButton
                big
                Icon={VideoOff}
                label="Answer without your camera"
                onClick={() => engine.answer(false)}
              />
            </Named>
          )}
          <Named text="Answer">
            <RoundButton
              big
              Icon={video ? Video : Phone}
              look="yes"
              label="Answer"
              onClick={() => engine.answer(video)}
            />
          </Named>
        </div>
      </div>
    </Dialog>
  );
}

const Named = ({ text, children }: { text: string; children: ReactNode }) => (
  <span className="grid justify-items-center gap-2">
    {children}
    <span aria-hidden="true">{text}</span>
  </span>
);

function CallWindow({ call }: { call: CallView }) {
  const { engine, setOpen } = useCalls();
  const { person, me, them, picture, theirs, phase, cameras } = call;
  const over = phase === 'over';
  const seen = (them.camera || them.screen) && !over && call.since !== null;
  return (
    <Dialog
      look="stage"
      title={`Call with ${person.name}`}
      onClose={() => setOpen(false)}
    >
      <div className="call-stage relative flex h-full flex-col">
        {seen && (
          <Picture
            stream={theirs}
            label={them.screen ? `Screen of ${person.name}` : person.name}
            className={`absolute inset-0 size-full bg-black ${them.screen ? 'object-contain' : 'object-cover'}`}
          />
        )}
        <header className="call-shade relative flex items-center gap-3 p-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
          <button
            className="grid size-11 shrink-0 place-items-center rounded-full bg-white/12 backdrop-blur-md transition-colors hover:bg-white/22"
            aria-label={over ? 'Close' : 'Make the call small'}
            data-tip={
              over ? 'Close' : 'Go back to your chats. The call continues.'
            }
            onClick={() => setOpen(false)}
          >
            <ChevronDown size={22} />
          </button>
          {seen && (
            <div className="min-w-0 leading-tight">
              <h2 className="truncate font-bold">{person.name}</h2>
              <p role="status" className="truncate text-sm text-white/85">
                <State call={call} />
              </p>
            </div>
          )}
          {!them.mic && !over && (
            <p className="ml-auto flex items-center gap-1.5 rounded-full bg-black/45 px-3 py-1.5 text-sm">
              <MicOff size={15} aria-hidden="true" /> Muted
            </p>
          )}
        </header>
        <div className="relative min-h-0 flex-1">
          {!seen && (
            <div className="flex h-full flex-col items-center justify-center px-6 text-center">
              <Face
                call={call}
                size={132}
                waves={phase === 'calling' || phase === 'connecting'}
              />
              <h2 className="mt-8 text-4xl font-bold wrap-anywhere">
                {person.name}
              </h2>
              <p role="status" className="mt-2 text-lg text-white/85">
                <State call={call} />
              </p>
              {phase === 'calling' && call.id && call.online === false && (
                <p className="mt-2 max-w-sm text-sm text-white/70">
                  They are not in the app right now. They will hear the call
                  only if their notifications are on.
                </p>
              )}
            </div>
          )}
          {picture && (
            <Picture
              stream={picture}
              label="Your camera"
              className={`shadow-float absolute right-4 bottom-2 h-36 w-26 rounded-2xl border border-white/25 bg-black object-cover sm:h-40 sm:w-60 ${call.front ? '-scale-x-100' : ''}`}
            />
          )}
        </div>
        {me.screen && (
          <p className="relative mx-auto mb-2 rounded-full bg-black/45 px-4 py-2 text-sm font-medium">
            {person.name} sees your screen
          </p>
        )}
        {!over && (
          <div className="relative flex justify-center px-3 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
            <div className="call-tools">
              <RoundButton
                Icon={me.mic ? Mic : MicOff}
                look={me.mic ? 'plain' : 'on'}
                label={me.mic ? 'Mute yourself' : 'Unmute yourself'}
                onClick={() => engine.toggleMic()}
              />
              <RoundButton
                Icon={me.camera ? Video : VideoOff}
                look={me.camera ? 'plain' : 'on'}
                label={me.camera ? 'Turn camera off' : 'Turn camera on'}
                onClick={engine.toggleCamera}
              />
              {me.camera && cameras > 1 && !me.screen && (
                <RoundButton
                  Icon={SwitchCamera}
                  label="Other camera"
                  onClick={engine.turnCamera}
                />
              )}
              {canShareScreen() && (
                <RoundButton
                  Icon={me.screen ? MonitorOff : MonitorUp}
                  look={me.screen ? 'on' : 'plain'}
                  label={
                    me.screen ? 'Stop sharing your screen' : 'Share your screen'
                  }
                  onClick={engine.toggleScreen}
                />
              )}
              <RoundButton
                Icon={PhoneOff}
                look="no"
                label="Hang up"
                onClick={() => engine.hangUp()}
              />
            </div>
          </div>
        )}
      </div>
    </Dialog>
  );
}

const SMALL =
  'grid size-9 shrink-0 place-items-center rounded-full bg-white/15 transition-colors hover:bg-white/28 pointer-coarse:size-11';

/** Above every page while a call goes on and its window is not open. */
export function CallBar() {
  const { call, open, hushed, engine, setOpen } = useCalls();
  if (!call || open || call.phase === 'over') return null;
  const incoming = call.phase === 'incoming';
  if (incoming && !hushed) return null;
  const { person, me, them, theirs } = call;
  const seen = (them.camera || them.screen) && call.since !== null;
  return (
    <section
      aria-label="Your call"
      className="call-bar flex items-center gap-2.5 px-3 pt-[max(0.375rem,env(safe-area-inset-top))] pb-1.5 sm:px-4"
    >
      {seen ? (
        <Picture
          stream={theirs}
          label={person.name}
          className="h-10 w-16 shrink-0 rounded-lg bg-black object-cover"
        />
      ) : (
        <Avatar user={person} size={34} />
      )}
      <p role="status" className="min-w-0 flex-1 truncate font-semibold">
        {person.name}{' '}
        <span className="font-normal text-white/85">
          <State call={call} />
        </span>
      </p>
      {incoming ? (
        <button
          className={`${SMALL} call-yes`}
          aria-label="Answer"
          data-tip="Answer"
          onClick={() => {
            setOpen(true);
            void engine.answer(call.video);
          }}
        >
          <Phone size={18} />
        </button>
      ) : (
        <>
          <button
            className={SMALL}
            aria-label={me.mic ? 'Mute yourself' : 'Unmute yourself'}
            data-tip={me.mic ? 'Mute yourself' : 'Unmute yourself'}
            onClick={() => engine.toggleMic()}
          >
            {me.mic ? <Mic size={18} /> : <MicOff size={18} />}
          </button>
          <button
            className={SMALL}
            aria-label="Open the call"
            data-tip="Open the call"
            onClick={() => setOpen(true)}
          >
            <Maximize2 size={17} />
          </button>
        </>
      )}
      <button
        className={`${SMALL} call-no`}
        aria-label={incoming ? 'Decline' : 'Hang up'}
        data-tip={incoming ? 'Decline' : 'Hang up'}
        onClick={() => engine.hangUp()}
      >
        <PhoneOff size={18} />
      </button>
    </section>
  );
}
