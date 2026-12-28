import type { NewEvent, OutgoingMessage } from './types';

/** The file of a message, and where it goes before the message itself. */
export function fileOf({ picture, voice, document }: OutgoingMessage) {
  if (picture) {
    return { path: '/chat/images', field: 'image', file: picture.blob };
  }
  if (voice) return { path: '/chat/voice', field: 'voice', file: voice.blob };
  if (document) return { path: '/chat/files', field: 'file', file: document };
  return null;
}

const minutesOf = ({ startsAt, endsAt }: NewEvent) =>
  endsAt
    ? Math.round((Date.parse(endsAt) - Date.parse(startsAt)) / 60_000)
    : undefined;

/** A message the way the server wants it. Its file has been sent before. */
export function bodyOf(item: OutgoingMessage) {
  const { picture, voice, document, poll, event, bill, location } = item;
  return {
    room: item.room,
    content: item.content,
    clientId: item.clientId,
    replyTo: item.replyTo?._id,
    ...(picture && {
      imageId: item.uploadId,
      imageWidth: picture.width,
      imageHeight: picture.height,
    }),
    ...(voice && { voiceId: item.uploadId, voiceSeconds: voice.seconds }),
    ...(document && { fileId: item.uploadId }),
    sticker: item.sticker,
    listItems: item.list,
    ...location,
    contact: item.contact?.username,
    game: item.game,
    once: item.once,
    ...(bill && {
      billAmount: bill.amount,
      billCurrency: bill.currency,
      billPeople: bill.people,
      billPaidBy: bill.paidBy,
    }),
    statusId: item.about?._id,
    ...(poll && {
      pollOptions: poll.options,
      pollMultiple: poll.multiple,
    }),
    ...(event && {
      eventAt: event.startsAt,
      eventPlace: event.place,
      eventMinutes: minutesOf(event),
    }),
  };
}
