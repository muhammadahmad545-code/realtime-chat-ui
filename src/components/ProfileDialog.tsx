import { useRef, useState } from 'react';
import { useChat } from '../lib/chat';
import { preparePicture } from '../lib/picture';
import { useSession } from '../lib/session';
import type { User } from '../lib/types';
import Avatar from './Avatar';
import Dialog from './Dialog';

export default function ProfileDialog({ onClose }: { onClose: () => void }) {
  const { me, call } = useChat();
  const { setUser } = useSession();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const input = useRef<HTMLInputElement>(null);

  const run = async (change: () => Promise<User>) => {
    setBusy(true);
    setError('');
    try {
      setUser(await change());
    } catch (problem) {
      setError((problem as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const upload = (file: File) =>
    run(async () => {
      const picture = await preparePicture(file, { square: 256 });
      URL.revokeObjectURL(picture.preview);
      const form = new FormData();
      form.append('image', picture.blob, 'avatar');
      return call<User>('/users/me/avatar', { method: 'PUT', body: form });
    });

  return (
    <Dialog title="Your profile" onClose={onClose}>
      <div className="flex flex-col items-center gap-3 pb-1 text-center">
        <Avatar user={me} size={112} />
        <p className="text-xl font-bold">{me.username}</p>
        {error && (
          <p role="alert" className="text-danger text-sm">
            {error}
          </p>
        )}
        <input
          ref={input}
          type="file"
          accept="image/*"
          hidden
          aria-label="Profile picture"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (file) void upload(file);
          }}
        />
        <button
          className="button w-full"
          disabled={busy}
          onClick={() => input.current?.click()}
        >
          {busy ? 'Saving…' : me.avatar ? 'Change picture' : 'Add a picture'}
        </button>
        {me.avatar && (
          <button
            className="button-plain w-full justify-center"
            disabled={busy}
            onClick={() =>
              run(() => call<User>('/users/me/avatar', { method: 'DELETE' }))
            }
          >
            Remove picture
          </button>
        )}
      </div>
    </Dialog>
  );
}
