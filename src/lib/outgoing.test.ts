import { describe, expect, it } from 'vitest';
import { bodyOf, fileOf } from './outgoing';
import type { OutgoingMessage } from './types';

const item = (values: Partial<OutgoingMessage>): OutgoingMessage => ({
  clientId: 'c1',
  room: 'team',
  content: 'Hello',
  createdAt: '2030-01-01T10:00:00.000Z',
  ...values,
});
/** What arrives: JSON has no fields without a value. */
const sent = (values: Partial<OutgoingMessage>) =>
  JSON.parse(JSON.stringify(bodyOf(item(values)))) as object;
const text = { room: 'team', content: 'Hello', clientId: 'c1' };

describe('a message for the server', () => {
  it('is only text when there is nothing else', () => {
    expect(sent({})).toEqual(text);
  });

  it('names the picture that was sent before it, and its size', () => {
    const picture = {
      blob: new Blob(['x']),
      preview: 'blob:1',
      width: 40,
      height: 30,
    };
    expect(fileOf(item({ picture }))).toEqual({
      path: '/chat/images',
      field: 'image',
      file: picture.blob,
    });
    expect(sent({ picture, uploadId: 'u1', once: true })).toEqual({
      ...text,
      imageId: 'u1',
      imageWidth: 40,
      imageHeight: 30,
      once: true,
    });
  });

  it('says how long an event takes, if that is known', () => {
    const startsAt = '2030-01-01T10:00:00.000Z';
    const event = { startsAt, endsAt: null, place: 'Park' };
    const same = { ...text, eventAt: startsAt, eventPlace: 'Park' };
    expect(sent({ event })).toEqual(same);
    expect(
      sent({ event: { ...event, endsAt: '2030-01-01T11:30:00.000Z' } }),
    ).toEqual({ ...same, eventMinutes: 90 });
  });
});
