import Avatar from './Avatar';

const PEOPLE = {
  sana: { username: 'sana', name: 'Sana', avatar: null },
  omar: { username: 'omar-k', name: 'Omar', avatar: null },
};

/** A drawing of what a room looks like, for people who have no account yet. */
export default function Conversation() {
  const delay = (step: number) => ({ animationDelay: `${step * 0.28}s` });
  return (
    <div
      aria-hidden="true"
      className="w-full max-w-md space-y-3 text-[0.98rem]"
    >
      <div className="say flex items-end gap-2.5" style={delay(0)}>
        <Avatar user={PEOPLE.sana} size={36} />
        <p className="rounded-2xl rounded-bl-md bg-white/12 px-4 py-2.5">
          Match starts at six. Who is bringing the bat?
        </p>
      </div>
      <div className="say flex justify-end" style={delay(1)}>
        <p className="bg-accent text-on-accent rounded-2xl rounded-br-md px-4 py-2.5 font-medium">
          Me, and two balls
        </p>
      </div>
      <div className="say flex items-end gap-2.5" style={delay(2)}>
        <Avatar user={PEOPLE.omar} size={36} />
        <div className="relative">
          <div className="rounded-2xl rounded-bl-md bg-white/12 px-4 py-2.5">
            <p className="mb-1.5 border-l-3 border-white/40 pl-2.5 text-sm opacity-80">
              Me, and two balls
            </p>
            We lost the last three, bring five
          </div>
          <span className="bg-deep absolute right-2 -bottom-3 rounded-full px-2 py-0.5 text-sm">
            😂 2
          </span>
        </div>
      </div>
      <div className="say flex items-center gap-2.5 pt-3" style={delay(3)}>
        <Avatar user={PEOPLE.sana} size={36} />
        <span className="flex gap-1.5 rounded-2xl rounded-bl-md bg-white/12 px-4 py-4">
          {[0, 0.15, 0.3].map((wait) => (
            <span
              key={wait}
              className="typing-dot size-2 rounded-full bg-white"
              style={{ animationDelay: `${wait}s` }}
            />
          ))}
        </span>
      </div>
    </div>
  );
}
