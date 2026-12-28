import { useState, type FormEvent } from 'react';
import { useChat } from '../../lib/chat';
import { preparePicture } from '../../lib/picture';
import { useSession } from '../../lib/session';
import type { Profile } from '../../lib/types';
import { useUi } from '../../lib/ui';
import { useDraft } from '../../lib/useDraft';
import Avatar from '../Avatar';
import SaveBar from '../SaveBar';
import TextField from '../TextField';
import { formWith } from '../../lib/api';

export default function ProfileForm() {
  const { me, call } = useChat();
  const { session, setUser } = useSession();
  const { attempt } = useUi();
  const { values, changed, change, done, reset } = useDraft('profile', {
    // An empty field means "use my username".
    name: me.name === me.username ? '' : me.name,
    status: me.status,
    bio: me.bio,
  });
  const [busy, setBusy] = useState(false);

  const run = async (action: () => Promise<Profile>, done: string) => {
    setBusy(true);
    const { token } = session!;
    const worked = await attempt(
      async () => setUser(await action(), token),
      done,
    );
    setBusy(false);
    return worked;
  };
  const choose = (file: File) =>
    run(async () => {
      const picture = await preparePicture(file, { square: 256 });
      URL.revokeObjectURL(picture.preview);
      return call<Profile>('/users/me/avatar', {
        method: 'PUT',
        body: formWith('image', picture.blob, 'avatar'),
      });
    }, 'Picture changed');
  const save = async (event: FormEvent) => {
    event.preventDefault();
    const saved = await run(
      () =>
        call<Profile>('/users/me', {
          method: 'PATCH',
          body: values,
        }),
      'Profile saved',
    );
    if (saved) done(values);
  };

  return (
    <form onSubmit={save} className="space-y-5">
      <div className="flex flex-wrap items-center gap-4">
        <Avatar user={me} size={80} />
        <div className="flex flex-wrap gap-2">
          <label className="button-quiet relative focus-within:outline-brand cursor-pointer focus-within:outline-2">
            {me.avatar ? 'Change picture' : 'Add a picture'}
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              disabled={busy}
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = '';
                if (file) void choose(file);
              }}
            />
          </label>
          {me.avatar && (
            <button
              type="button"
              className="button-plain"
              disabled={busy}
              onClick={() =>
                void run(
                  () => call<Profile>('/users/me/avatar', { method: 'DELETE' }),
                  'Picture removed',
                )
              }
            >
              Remove
            </button>
          )}
        </div>
      </div>
      <p>
        Your username is <strong>@{me.username}</strong>. It cannot be changed.
      </p>
      <TextField
        label="Name"
        value={values.name}
        onChange={(name) => change({ name })}
        placeholder={me.username}
        maxLength={40}
        autoComplete="nickname"
      />
      <TextField
        label="Status"
        value={values.status}
        onChange={(status) => change({ status })}
        placeholder="What are you up to?"
        maxLength={60}
      />
      <div>
        <label className="label" htmlFor="bio">
          About you
        </label>
        <textarea
          id="bio"
          className="field"
          rows={3}
          value={values.bio}
          onChange={(event) => change({ bio: event.target.value })}
          maxLength={200}
        />
      </div>
      <SaveBar
        text="Save profile"
        changed={changed}
        busy={busy}
        onUndo={reset}
      />
    </form>
  );
}
