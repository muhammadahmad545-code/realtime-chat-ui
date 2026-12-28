import { useChat } from '../../lib/chat';
import QrCode from '../QrCode';
import ShareLink from '../ShareLink';

/** Your own link: whoever opens it can write to you, after making an account if needed. */
export default function InviteFriend() {
  const { me } = useChat();
  const link = `${location.origin}/u/${encodeURIComponent(me.username)}`;
  const text = `Write to me on Realtime Chat. It is free and needs no email address: ${link}`;
  return (
    <div className="mx-auto max-w-md">
      <ShareLink
        id="friend-link"
        label="Your link"
        link={link}
        title="Chat with me"
      />
      <a
        className="button mt-4 w-full"
        href={`https://wa.me/?text=${encodeURIComponent(text)}`}
        target="_blank"
        rel="noopener noreferrer"
      >
        Send it on WhatsApp
      </a>
      <div className="mt-8">
        <QrCode text={link} label="QR code of your link" />
        <p className="text-soft mt-3 text-center">
          Is your friend with you? Ask them to scan this code with their phone
          camera.
        </p>
      </div>
    </div>
  );
}
