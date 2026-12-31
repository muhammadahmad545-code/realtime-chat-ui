# Realtime Chat

[![CI](https://github.com/muhammadahmad545-code/realtime-chat-ui/actions/workflows/ci.yml/badge.svg)](https://github.com/muhammadahmad545-code/realtime-chat-ui/actions/workflows/ci.yml)

A real-time chat for the browser and the phone. This is the website, built with React, TypeScript, Socket.IO and Tailwind CSS. The server is [realtime-chat-api](https://github.com/muhammadahmad545-code/realtime-chat-api) (NestJS and MongoDB).

**Try it: [the-realtime-chat.pages.dev](https://the-realtime-chat.pages.dev)**. No email address needed.

![A group with an event, a checklist and the group info](docs/screenshots/chat.png)

![The home page: what is new and what is planned next](docs/screenshots/home.png)

![A game and a shared bill between two people](docs/screenshots/play.png)

![Choosing colours, with a small chat that shows them at once](docs/screenshots/appearance.png)

| Dark colours                                                      | A direct message                                                                         | Find a group                                    |
| ----------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | ----------------------------------------------- |
| ![The same group in dark colours](docs/screenshots/chat-dark.png) | ![A conversation between two people, with the contact info](docs/screenshots/direct.png) | ![Public groups](docs/screenshots/discover.png) |

| Status                                                                | Stickers                                                              | Start page                                |
| --------------------------------------------------------------------- | --------------------------------------------------------------------- | ----------------------------------------- |
| ![Statuses of the people you write with](docs/screenshots/status.png) | ![Stickers, for everyone and your own](docs/screenshots/stickers.png) | ![Start page](docs/screenshots/start.png) |

| Phone: a call                                          | Phone: a group                                         | Phone: your chats                                          |
| ------------------------------------------------------ | ------------------------------------------------------ | ---------------------------------------------------------- |
| ![Someone is calling](docs/screenshots/phone-call.png) | ![A group on a phone](docs/screenshots/phone-chat.png) | ![Your chats on a phone](docs/screenshots/phone-chats.png) |

The people and messages in the screenshots are samples. The app itself starts empty.

## What it does

- **Groups**: public groups anyone can find and join, or private groups that only invited people know about. Each has a name, a picture or an emoji, and a description. Invite someone by username, with a link that you can replace, or by showing a QR code.
- **Direct messages**: search for a username, or choose from the people you know, and write to one person. Block someone you do not want to hear from.
- **Voice and video calls**: call the other person in a direct message. Turn the camera on and off, show your screen, and make the call small to go on writing. Missed calls are in the chat, with a button to call back.
- **Status**: a text on a colour or a picture that the people you write to see for 24 hours. You see who has looked at it, and they can answer.
- **Notes to yourself**: a chat that only you can see, for lists, links and files.
- **Home page**: what is new, what is planned next, and one click to write to someone, start or find a group, or invite a friend.
- **Your chats**: show all, the unread ones, your favourites, only groups, or lists of your own such as Work and Family. The menu with the three dots leads to a new group, your starred messages, events and the settings.
- **Messages**: text, pictures, documents, stickers, emoji, answers, reactions, editing, deleting and pins. Languages written from right to left, such as Urdu, are shown correctly.
- **Documents**: PDF, Word, Excel, PowerPoint, text and zip files up to 10 MB, several at once.
- **Stickers**: send one from the set that is there, make your own from a picture or a drawing, and keep the ones others send you.
- **Voice messages**: record up to five minutes, listen before you send, skip through and play faster.
- **Checklists**: things to bring or to buy, in the chat. Everyone ticks them off and adds more, and it shows who did what.
- **Location and contacts**: send where you are at this moment, or introduce two people to each other.
- **Polls**: ask a question with up to ten answers. Votes appear live, everyone can see who chose what, and you can end the poll.
- **Events**: plan a dinner or a match with a time, a length and a place. Everyone says if they come, the next event is on top of the chat, and all your events are on one page. One click opens Google Calendar with everything filled in, a file does the same for other calendars, and the place is a button that opens the map or the call. Those who come are reminded half an hour before.
- **Games**: play tic-tac-toe or four in a row right in the chat. In a group, whoever makes the first move plays against you and the others watch. You are told when it is your turn.
- **Split a bill**: write the amount, who paid it (you, someone else or nobody yet) and who shares it, and the app divides it. Everyone ticks off their part, and one page shows what you have to pay and what others have to pay you. It only keeps count: no money goes through the app. Where messages disappear, a bill stays until everyone has paid.
- **One-time pictures**: in a direct message, the other person can see the picture only one time. Then it is deleted. Their username is shown across it, so a screenshot tells who took it.
- **Reminders**: be told about a message again in an hour, tomorrow or at any time.
- **Pictures and drawings**: send up to ten pictures at once, draw on them or on empty paper, and look through all pictures of a chat on the whole screen.
- **Forward and star**: send a copy of a message to other chats, or star it to find it again on your private list.
- **Search everything**: one search for all your chats and the messages in them, or inside one chat. A result opens the chat at that message. Ctrl+K (Command+K on a Mac) starts it from any page. "Go to a day" shows what was written on any date.
- **Send later**: write a message now and choose when it goes out. Until then only you can see it, change it or send it at once.
- **Group info and contact info**: who is in it, what it is about, the pictures, documents, links, recordings and events shared there, your starred messages, and the groups you and a person have in common.
- **Mute**: silence a chat for eight hours, a week or always, and choose if mentions still reach you.
- **Disappearing messages**: new messages can be deleted for everyone after a day, a week or 30 days. In a group the admins choose, in a direct conversation either person.
- **Text styles**: `*bold*`, `_italic_`, `~crossed out~` and `` `code` ``, by typing the signs, with Ctrl+B and Ctrl+I, or with the buttons that appear when you select text.
- **Delete a message**: for everyone, or any message only for yourself.
- **Delete a chat**: from your own list, with all its messages, while everyone else keeps theirs. You stay in a group, and a chat comes back with the next message. The owner can also delete a group for everyone.
- **Your order**: keep the chats you use most at the top, mark a chat as unread to come back to it, and archive those you do not need now. They stay apart and quiet.
- **Save a chat**: everything you can read in it as a text file, made in your browser.
- **Live details**: who is online or was here last, who is typing, who has seen a message and who reacted to it.
- **Notifications**: an Activity page for mentions, answers, invitations and reports, unread counts, and notifications on your device if you want them, also while the website is closed. Notifications can hide what a message says. Pause them for an hour, eight hours or until the morning, or set quiet hours for every day.
- **Sounds**: ten sounds for new messages, one of its own for mentions and for each chat, ringtones for calls, and how loud it all is. They are made in the browser, so there is nothing to load.
- **Running a group**: call everybody with `@everyone`, let only admins write, make people admins, mute, remove or ban them, handle reported messages, set how many people fit in, or hand the group to someone else.
- **Looking after the website**: report a person or a group to the owner of the website. The owner has a page with these reports and some numbers, and can lock or delete accounts and delete groups.
- **Your account**: a username that nobody else has, with ideas when the one you want is taken, a picture, name, status and a few words about you. No email address: a recovery code gets you back in. See where you are signed in, sign out other devices, or delete your account. Nobody else can take the username of a deleted account. A page that everyone can open says what is kept and who can read it.
- **Privacy**: choose if others see when you are online and what you have read. It works both ways: what you do not show, you do not see of others.
- **Two-step sign-in**: ask for a code from a free authenticator app as well as your password.
- **Bad connections**: messages written offline go out by themselves later, in order and never twice. Every chat has its own queue, so a big file in one does not hold up the others, and a file on its way shows how far it is and can be stopped. Anything you missed is loaded.
- **Invite a friend**: a link and a QR code that lead to a chat with you, also for someone without an account.
- **Always current**: groups, people, reports and lists change on screen as they happen, without reloading.
- **Easy to move around**: every page has a way back to where you were. Panels and dialogs close with a click outside or Escape, one at a time.
- **Easy to understand**: every button with only a picture says what it does, when you point at it or reach it with the keyboard.
- **Undo**: take back archiving a chat, moving it to the top or removing a star.
- **Nothing typed is lost**: half-written messages (marked as a draft in your list), profile changes and group settings are kept while you look at something else, and a dialog asks before it throws text away.
- **Your look**: light, dark or black, thirteen colours or one you mix yourself, thirteen backgrounds or your own photo, twelve fonts, eight text sizes, the shape of messages and the space between them, and 12 or 24 hours. You see a small chat change while you choose. A chat can also have a colour and a background of its own, which only you see.
- **Your way**: choose what the Enter key does, the six emojis you react with, and what your chat list shows.
- **On your home screen**: it can be installed like an app, on a phone or a computer.
- **Made for fingers**: on a phone, pull a message to the right to answer it, and hold a message or a chat for its menu.
- **Comfort**: everything works with a keyboard, with shortcuts for the most used things (Ctrl+/ lists them).

### What it does not do

- Messages are not end-to-end encrypted. Other people cannot read a private group or a direct message, but whoever runs the server could.
- Calls are only for two people. Group calls need a media server that costs money to run.
- A call goes straight from one browser to the other, and some mobile and office networks do not allow that. Then the app says so. A relay (TURN server) solves it and can be set on the server, but it costs money to run.
- A location is one moment, not a live position, and has a button to a map instead of a picture of one, because maps in an app cost money too.
- Disappearing messages do not stop anyone from making a screenshot or a copy first.
- A one-time picture can still be photographed or saved with a screenshot.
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

- Every address must show `index.html`, or links to a group do not open. Cloudflare Pages does that by itself. Others have a setting for "single-page apps"; Netlify wants a file `_redirects` with the line `/* /index.html 200`.
- `public/_headers` stops other websites from showing the chat inside their own page. If your host does not read this file, set the same headers there.
- `public/sw.js` must not be kept by browsers for long; `_headers` says so.
- A free server may be asleep when somebody comes. The site wakes it at once and says that it is starting.
- Use `https` for both. Browsers only allow recording and notifications there.

The live website is on Cloudflare Pages. After every push to `main`, GitHub Actions builds it and sends it there, but only when all tests pass. In a copy of this repo, change the two addresses, the account and the project name at the end of [ci.yml](.github/workflows/ci.yml), and add the secret `CLOUDFLARE_API_TOKEN`, a token that may edit Cloudflare Pages.

## How it works

- In the code and in the server a group is called a room.
- `src/lib/chat.tsx` holds the one live connection, your chats and your activity. `src/lib/useOutbox.ts` sends your messages, one after the other in each chat, and keeps them while there is no connection.
- `src/components/RoomView.tsx` is an open chat. Where you are in it is in `src/lib/useMessageScroll.ts`, and what can be done with a message in `src/lib/useMessageActions.ts`.
- A conversation between two people is a room for two without an owner, so it works with the same code. `src/lib/useLoad.ts` loads everything else and keeps it current: on live events, after a lost connection, and when you come back to the tab.
- `src/lib/place.ts` turns the place of an event into a name and buttons. Only known addresses of maps and calls are called that; any other link shows where it leads.
- `src/components/Tooltips.tsx` is the one hint for all buttons. A button only needs an `aria-label` or `data-tip`.
- `src/lib/callEngine.ts` is one call, without anything on screen: it asks for the microphone, connects the two browsers (WebRTC), and connects them again when the network was away. Only the caller makes offers, so the two sides never get in each other's way. `src/lib/calls.tsx` gives it to the pages.
- A colour is a set of variables in `src/index.css`, chosen with `data-colour`. That works on the whole page, on one chat and on one status. Most are made from one hue with the same lightness, so text is easy to read in every colour.
- Everything that people choose for one device is listed in `src/lib/choices.ts` and stays in the browser. `public/theme.js` applies the look before the first paint.
- `src/lib/useRecorder.ts` records voice messages. Leaving the room while recording keeps what was said.
- `src/lib/useDraft.ts` keeps the unsaved changes of a form. The open side panel is part of the browser's history, so the back button of a phone closes it first.
- `src/lib/useRoom.ts` opens a room. It starts listening before it loads the history, so nothing sent in between is missed.
- Each message gets an id in the browser before it is sent. If the answer gets lost, sending it again with the same id gives back the saved message instead of a second one.
- Pictures are made smaller in the browser before upload. This also removes hidden details such as where a photo was taken (animated GIFs are sent unchanged).
- "Seen" is only reported when the newest message is on screen in the window you are using.
- `public/sw.js` shows notifications while the website is closed, and a page that says so when there is no connection. It keeps nothing else, so nobody sees an old version of the website.
- `src/lib/games.ts` only shows how a game stands. The server decides which moves count and who has won.
- `src/lib/money.ts` keeps amounts as whole hundredths, so nothing is lost by rounding.
- QR codes, drawings, calendar files and saved chats are made in the browser. Invitation links are not sent to any other service, unless you choose to share one there.
- Buttons you may not use are hidden, but the server checks every action again.
- The built page only runs its own scripts and only talks to its own server (a content security policy, set in `vite.config.ts`). Fonts, icons and emoji come with it; nothing is loaded from other websites.

The sign-in token is kept in the browser's local storage. It lasts 90 days by default and stops working as soon as you sign out.

## Tests

```bash
npm test                          # unit tests
npx playwright install chromium   # once
npm run e2e                       # browser tests
```

The browser tests start the real server, which must be in a folder next to this one (or set `API_DIR`). Several people in their own browser windows use every feature above. The calls in the tests are real ones too, with a camera and a microphone that the browser makes up. The tests also cover dropped connections, message order, screens from 320 to 1920 pixels wide, and automatic accessibility checks of every page in light and dark. GitHub Actions runs everything on each push.

## License

[MIT](LICENSE)
