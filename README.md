# Realtime Chat

[![CI](https://github.com/muhammadahmad545-code/realtime-chat-ui/actions/workflows/ci.yml/badge.svg)](https://github.com/muhammadahmad545-code/realtime-chat-ui/actions/workflows/ci.yml)

A real-time chat for the browser and the phone. This is the website, built with React, TypeScript, Socket.IO and Tailwind CSS. The server is [realtime-chat-api](https://github.com/muhammadahmad545-code/realtime-chat-api) (NestJS and MongoDB).

![A room with answers, reactions, a mention and the people in it](docs/screenshots/chat.png)

| Dark colours                                                     | A direct message                                                  | Find a room                                    |
| ---------------------------------------------------------------- | ----------------------------------------------------------------- | ---------------------------------------------- |
| ![The same room in dark colours](docs/screenshots/chat-dark.png) | ![A conversation between two people](docs/screenshots/direct.png) | ![Public rooms](docs/screenshots/discover.png) |

![A poll, a voice message and text styles](docs/screenshots/poll-voice.png)

| Start page                                | Phone: a room                                         | Phone: your rooms                                          |
| ----------------------------------------- | ----------------------------------------------------- | ---------------------------------------------------------- |
| ![Start page](docs/screenshots/start.png) | ![A room on a phone](docs/screenshots/phone-chat.png) | ![Your rooms on a phone](docs/screenshots/phone-rooms.png) |

The people and messages in the screenshots are samples. The app itself starts empty.

## What it does

- **Rooms**: public rooms anyone can find and join, or private rooms that only invited people know about. Invite someone by name, with a link that you can replace, or by showing a QR code.
- **Direct messages**: write to one person without a room, from their profile or by searching for their name. Hide a conversation, or block someone you do not want to hear from.
- **Messages**: text, pictures, emoji, answers, reactions, editing, deleting and pins. Languages written from right to left, such as Urdu, are shown correctly.
- **Voice messages**: record up to five minutes, listen before you send, skip through and play faster.
- **Polls**: ask a question with up to ten answers. Votes appear live, everyone can see who chose what, and you can end the poll.
- **Events**: plan a dinner or a match with a time and a place. Everyone says if they come, the next event is on top of the chat, and a file puts it into any calendar. Those who come are reminded half an hour before.
- **Reminders**: be told about a message again in an hour, tomorrow or at any time.
- **Pictures and drawings**: send up to ten pictures at once, draw on them or on empty paper, and look through all pictures of a chat on the whole screen.
- **Forward and save**: send a copy of a message to other chats, or keep it on a private list to find it again.
- **Search everything**: one search for all your chats and the messages in them, or inside one chat. A result opens the chat at that message. Ctrl+K (Command+K on a Mac) starts it from any page.
- **Send later**: write a message now and choose when it goes out. Until then only you can see it, change it or send it at once.
- **Shared things**: all pictures, links and recordings of a chat in one place.
- **Disappearing messages**: new messages can be deleted for everyone after a day, a week or 30 days. In a room the admins choose, in a direct conversation either person.
- **Text styles**: `*bold*`, `_italic_`, `~crossed out~` and `` `code` ``, by typing the signs, with Ctrl+B and Ctrl+I, or with the buttons that appear when you select text.
- **Your order**: keep the chats you use most at the top, and mark a chat as unread to come back to it.
- **Live details**: who is online, who is typing, who has seen a message and who reacted to it.
- **Notifications**: an inbox for mentions, answers, invitations and reports, unread counts, and notifications on your device if you want them, also while the website is closed. Pause them for an hour, eight hours or until the morning. For each room you choose every message, only mentions, or nothing.
- **Running a room**: call everybody with `@everyone`, make people admins, mute, remove or ban them, handle reported messages, set how many people fit in, or hand the room to someone else.
- **Your account**: picture, name, status and a few words about you. No email address: a recovery code gets you back in. See where you are signed in, sign out other devices, or delete your account.
- **Bad connections**: messages written offline go out by themselves later, in order and never twice. Anything you missed is loaded.
- **Always current**: rooms, people, reports and lists change on screen as they happen, without reloading.
- **Easy to move around**: every page has a way back to where you were. Panels and dialogs close with a click outside or Escape, one at a time.
- **Nothing typed is lost**: half-written messages, profile changes and room settings are kept while you look at something else, and a dialog asks before it throws text away.
- **Your look**: light or dark, six colours and five backgrounds for your chats.
- **On your home screen**: it can be installed like an app, on a phone or a computer.
- **Comfort**: everything works with a keyboard, with shortcuts for the most used things (Ctrl+/ lists them).

### What it does not do

- Messages are not end-to-end encrypted. Other people cannot read a private room or a direct message, but whoever runs the server could.
- No voice or video calls. Group calls need a media server and a relay that cost money to run reliably.
- Disappearing messages do not stop anyone from making a screenshot or a copy first.
- No previews of links, because fetching any address a user types is a security risk for the server.
- On an iPhone, notifications only work after you add the website to the home screen. That is a rule of Apple.

## Run it

You need Node 20.19 or newer. Start the server first, in its own terminal. It uses a temporary in-memory database, so nothing else has to be installed:

```bash
git clone https://github.com/muhammadahmad545-code/realtime-chat-api.git
cd realtime-chat-api
npm install
npm run dev:memory   # or dev:keep, to keep the accounts and messages
```

Then the website:

```bash
git clone https://github.com/muhammadahmad545-code/realtime-chat-ui.git
cd realtime-chat-ui
npm install
npm run dev
```

Open http://localhost:3001. To try a conversation, sign up a second person in a private window.

If the server runs somewhere else, copy `.env.example` to `.env` and set `VITE_API_URL`. The server must also allow the website's address with its `CLIENT_URL` setting.

### Going online

```bash
VITE_API_URL=https://your-chat-server npm run build
```

Put the `dist` folder on any host for static websites. The address of the server becomes part of the build, so build again when it changes. Without it the build stops.

- Every address must show `index.html`, or links to a room do not open. `public/_redirects` says so to hosts that read this file, such as Netlify and Cloudflare Pages. Others have a setting for "single-page apps".
- `public/_headers` stops other websites from showing the chat inside their own page. If your host does not read this file, set the same headers there.
- `public/sw.js` must not be kept by browsers for long; `_headers` says so.
- Use `https` for both. Browsers only allow recording and notifications there.

## How it works

- `src/lib/chat.tsx` holds the one live connection, your rooms, the inbox and the messages waiting to be sent.
- A conversation between two people is a room for two without an owner, so it works with the same code. `src/lib/useLoad.ts` loads everything else and keeps it current: on live events, after a lost connection, and when you come back to the tab.
- `src/lib/useRecorder.ts` records voice messages. Leaving the room while recording keeps what was said.
- `src/lib/useDraft.ts` keeps the unsaved changes of a form. The open side panel is part of the browser's history, so the back button of a phone closes it first.
- `src/lib/useRoom.ts` opens a room. It starts listening before it loads the history, so nothing sent in between is missed.
- Each message gets an id in the browser before it is sent. If the answer gets lost, sending it again with the same id gives back the saved message instead of a second one.
- Pictures are made smaller in the browser before upload. This also removes hidden details such as where a photo was taken (animated GIFs are sent unchanged).
- "Seen" is only reported when the newest message is on screen in the window you are using.
- `public/sw.js` shows notifications while the website is closed, and a page that says so when there is no connection. It keeps nothing else, so nobody sees an old version of the website.
- QR codes, drawings and calendar files are made in the browser. Invitation links are not sent to any other service.
- Buttons you may not use are hidden, but the server checks every action again.
- The built page only runs its own scripts and only talks to its own server (a content security policy, set in `vite.config.ts`). Fonts, icons and emoji come with it; nothing is loaded from other websites.

The sign-in token is kept in the browser's local storage. It lasts 7 days by default and stops working as soon as you sign out.

## Tests

```bash
npm test                          # unit tests
npx playwright install chromium   # once
npm run e2e                       # browser tests
```

The browser tests start the real server, which must be in a folder next to this one (or set `API_DIR`). Several people in their own browser windows use every feature above. The tests also cover dropped connections, message order, screens from 320 to 1920 pixels wide, and automatic accessibility checks of every page in light and dark. GitHub Actions runs everything on each push.

## License

[MIT](LICENSE)
