import { expect, test } from 'vitest';
import { mapOf, position, readPlace } from './place';

const LONG =
  'https://www.google.com/maps/place/Gaddafi+Stadium/@31.5134,74.3333,17z/data=!3m1!4b1';

test('an address is looked up on a map', () => {
  const { name, links } = readPlace('12 Mall Road, Lahore');
  expect(name).toBe('12 Mall Road, Lahore');
  expect(links).toEqual([
    {
      href: 'https://www.google.com/maps/search/?api=1&query=12%20Mall%20Road%2C%20Lahore',
      kind: 'map',
      host: 'google.com',
    },
  ]);
});

test('a link from a map shows the name of the place', () => {
  const { name, links } = readPlace(LONG);
  expect(name).toBe('Gaddafi Stadium');
  expect(links).toEqual([{ href: LONG, kind: 'map', host: 'google.com' }]);
  const nameOf = (place: string) => readPlace(place).name;
  expect(nameOf('https://maps.app.goo.gl/abc')).toBe('A place on the map');
  expect(nameOf('https://www.google.com/maps?q=Eiffel+Tower')).toBe(
    'Eiffel Tower',
  );
  // A name that cannot be read is no reason to fail.
  expect(nameOf('https://google.com/maps/place/%E0%A4%A')).toBe(
    'A place on the map',
  );
});

test('signs nobody can see do not hide or turn a name around', () => {
  const nameOf = (name: string) =>
    readPlace(`https://google.com/maps/place/${name}`).name;
  expect(nameOf('%E2%80%8B')).toBe('A place on the map');
  expect(nameOf('Bank%E2%80%AEgnp')).toBe('Bankgnp');
  expect(nameOf('One%0ATwo')).toBe('One Two');
  expect(readPlace('\u202eabc').name).toBe('abc');
});

test('words next to a link stay, and the link becomes a button', () => {
  const { name, links } = readPlace(`At the stadium, ${LONG}`);
  expect(name).toBe('At the stadium');
  expect(links).toHaveLength(1);
  expect(readPlace('Online (https://zoom.us/j/1)').name).toBe('Online');
  expect(readPlace('https://x.example/a (Room 5)').name).toBe('Room 5');
  expect(readPlace('Hall (east) https://x.example/a').name).toBe('Hall (east)');
});

test('calls are told apart from other websites', () => {
  const kind = (place: string) => readPlace(place).links[0]!.kind;
  expect(kind('https://us02web.zoom.us/j/123')).toBe('call');
  expect(kind('https://meet.google.com/abc-defg-hij')).toBe('call');
  expect(kind('HTTPS://ZOOM.US/j/1')).toBe('call');
  expect(kind('www.zoom.us/j/123')).toBe('call');
  expect(kind('https://example.com/map')).toBe('link');
  expect(kind('https://www.google.com/search?q=x')).toBe('link');
});

test('nobody can dress up their website as a map or a call', () => {
  for (const place of [
    'https://google.com.evil.example/maps/place/Bank',
    'https://zoom.us.evil.example/j/1',
    'https://evil.example/maps/place/Bank',
    'https://notzoom.us/j/1',
    // They send you on to any website.
    'https://goo.gl/abc',
    'https://maps.google.com/url?q=https://evil.example',
    'https://google.com/maps/url?q=https://evil.example',
  ]) {
    const { name, links } = readPlace(place);
    expect(links[0]!.kind).toBe('link');
    expect(name).toBe(new URL(place).hostname);
  }
});

test('where someone is, in words and on a map', () => {
  const lahore = { lat: 31.520371, lng: 74.358749 };
  expect(position(lahore)).toBe('31.5204° north, 74.3587° east');
  expect(mapOf(lahore)).toMatch(/query=31\.52037%2C74\.35875$/);
  expect(position({ lat: -33.9, lng: -70.65 })).toBe(
    '33.9000° south, 70.6500° west',
  );
});
