# Realtime Chat

[![CI](https://github.com/muhammadahmad545-code/realtime-chat-ui/actions/workflows/ci.yml/badge.svg)](https://github.com/muhammadahmad545-code/realtime-chat-ui/actions/workflows/ci.yml)

A real-time group chat for the browser and the phone. This is the website, built with React, TypeScript, Socket.IO and Tailwind CSS. The server is [realtime-chat-api](https://github.com/muhammadahmad545-code/realtime-chat-api) (NestJS and MongoDB).

![A chat room with a picture, read receipts and someone typing](docs/screenshots/chat.png)

| Dark colours | Sign in |
|---|---|
| ![The same room in dark colours](docs/screenshots/chat-dark.png) | ![Sign-in page](docs/screenshots/sign-in.png) |

| Phone: a room | Phone: room list |
|---|---|
| ![A room on a phone](docs/screenshots/phone-chat.png) | ![The room list on a phone](docs/screenshots/phone-rooms.png) |

The people and messages in the screenshots are samples. The app itself starts empty.

## What it does

- **Accounts**: sign up with an optional picture, sign in, change or remove the picture later. Others see a new picture right away.
- **Rooms**: find a room or create one by typing its name. The list shows the last message, people online and unread messages, live.
- **Messages**: text, emoji, links and pictures. Older messages load as you scroll up. Right-to-left languages such as Urdu are shown correctly.
- **Live details**: who is online, who is typing, and who has seen your message.
- **Bad connections**: a message that could not be sent stays in place with "Try again", and is never sent twice. After a reconnect, anything you missed is loaded.
- **Comfort**: light and dark colours, half-written messages are kept while you look at another room, and unread messages are counted in the tab title.

Rooms are open to everyone with an account; there are no private messages.

## Run it

You need Node 20.19 or newer. Start the server first, in its own terminal. It uses a temporary in-memory database, so nothing else has to be installed:

```bash
git clone https://github.com/muhammadahmad545-code/realtime-chat-api.git
cd realtime-chat-api
npm install
npm run dev:memory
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

## How it works

- `src/lib/chat.tsx` holds the one live connection, the room list and the messages waiting to be sent.
- `src/lib/useRoom.ts` joins a room. It starts listening before it loads the history, so nothing sent in between is missed.
- Each message gets an id in the browser before it is sent. If the answer gets lost, trying again with the same id gives back the saved message instead of a second one.
- Pictures are made smaller in the browser before upload. This also removes hidden details such as where a photo was taken (animated GIFs are sent unchanged).
- "Seen" is only reported when the newest message is on screen in the window you are using.
- Emoji and default pictures are drawn on the device. Nothing is loaded from other websites.

The sign-in token is kept in the browser's local storage and lasts 12 hours by default.

## Tests

```bash
npm test                          # unit tests
npx playwright install chromium   # once
npm run e2e                       # browser tests
```

The browser tests start the real server, which must be in a folder next to this one (or set `API_DIR`). They cover two people chatting, pictures, history, unread counts, a dropped connection, expired sign-ins, a phone screen, and automatic accessibility checks in light and dark. GitHub Actions runs everything on each push.

## License

[MIT](LICENSE)
