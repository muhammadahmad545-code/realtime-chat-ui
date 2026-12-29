import { ArrowLeft } from 'lucide-react';
import { useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import Brand from '../components/Brand';

const PARTS: { title: string; text: string[] }[] = [
  {
    title: 'What we keep',
    text: [
      'Your username, your password and recovery code in a form that nobody can read, and what you add to your profile.',
      'Your messages, pictures, recordings and documents, so that they are there on all your devices.',
      'The browsers you are signed in with, and when you were last online.',
      'A code made from your network when you create an account. It stops one person from making hundreds of them.',
    ],
  },
  {
    title: 'Who can read your messages',
    text: [
      'The people in the chat. In a public group that is everyone who joins.',
      'Messages travel over a secure connection, but they are not end-to-end encrypted. Whoever runs this website could read them in the database. Do not send passwords or bank details.',
      'Calls go from one device to the other when they can, and are never recorded. The other person’s device then knows your internet address.',
      'When you report a person or a group, the owner of this website sees your name and what you wrote. Reports are deleted after 90 days.',
    ],
  },
  {
    title: 'What we do not do',
    text: [
      'There are no ads and nothing that follows you to other websites.',
      'We do not ask for your email address, phone number or real name.',
    ],
  },
  {
    title: 'How to delete things',
    text: [
      'You can delete a message for everyone, or let the messages of a chat disappear by themselves.',
      'You can delete your account in Settings, under Account. Your profile is gone at once. Messages you sent stay in the chats, without your name. Nobody can take your username afterwards.',
    ],
  },
];

/** In plain words, for people who think about making an account and for those who have one. */
export default function YourDataPage() {
  const { state } = useLocation() as { state: { back?: string } | null };
  const navigate = useNavigate();
  useEffect(() => {
    document.title = 'Your data · Realtime Chat';
  }, []);
  const back = (
    <>
      <ArrowLeft size={18} aria-hidden="true" className="shrink-0" />
      {state?.back ? `Back to ${state.back}` : 'Back to the home page'}
    </>
  );
  const look = 'button-plain -ml-3 mb-3';
  return (
    <main className="mx-auto min-h-dvh max-w-2xl px-5 py-8 sm:px-8 sm:py-12">
      <Brand className="mb-8" />
      {state?.back ? (
        <button className={look} onClick={() => navigate(-1)}>
          {back}
        </button>
      ) : (
        <Link to="/" className={look}>
          {back}
        </Link>
      )}
      <h1 className="text-4xl font-bold">What happens with your data</h1>
      {PARTS.map(({ title, text }) => (
        <section key={title} className="mt-9">
          <h2 className="text-2xl font-bold">{title}</h2>
          <ul className="text-soft mt-3 list-disc space-y-2 pl-5 text-lg">
            {text.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </section>
      ))}
    </main>
  );
}
