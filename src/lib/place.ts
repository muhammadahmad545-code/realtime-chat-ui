import { splitLinks } from './messages';
import type { Location } from './types';

const MAP = 'https://www.google.com/maps/search/?api=1&query=';
const MAPS =
  /^(maps\.(google\.com|app\.goo\.gl|apple\.com)|(www\.)?openstreetmap\.org)$/;
const GOOGLE = /^(www\.)?google\.(com|[a-z]{2}|com?\.[a-z]{2})$/;
const CALLS =
  /^((.+\.)?zoom\.us|meet\.google\.com|teams\.(microsoft|live)\.com|meet\.jit\.si|(.+\.)?webex\.com)$/;

export interface PlaceLink {
  href: string;
  /** What it leads to: decides the words and the picture on its button. */
  kind: 'map' | 'call' | 'link';
  /** Whose website it is, such as "zoom.us". */
  host: string;
}

/** Google also has addresses that send you on to any other website. */
function isMap({ hostname, pathname }: URL): boolean {
  if (pathname.startsWith('/url')) return false;
  if (MAPS.test(hostname)) return true;
  const google = GOOGLE.test(hostname) || hostname === 'goo.gl';
  return google && /^\/maps(\/(?!url)|$)/.test(pathname);
}

function readLink(href: string): PlaceLink {
  const url = new URL(href);
  const kind = isMap(url) ? 'map' : CALLS.test(url.hostname) ? 'call' : 'link';
  return { href, host: url.hostname.replace(/^www\./, ''), kind };
}

/** Without signs that nobody can see, or that turn the text around. */
function clean(text: string): string {
  const seen = text
    .replace(/[\p{Cc}\s]+/gu, ' ')
    .replace(/[\u061c\u200b\u200e\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, '')
    .trim();
  return /[\p{L}\p{N}\p{S}\p{P}]/u.test(seen) ? seen : '';
}

/** Most links from a map have the name of the place in them. */
function nameIn({ href, kind, host }: PlaceLink): string {
  if (kind !== 'map') return host;
  const { pathname, searchParams } = new URL(href);
  const found = /\/maps\/place\/([^/@]+)/.exec(pathname)?.[1];
  let name = searchParams.get('q') ?? searchParams.get('query') ?? '';
  try {
    if (found) name = decodeURIComponent(found.replace(/\+/g, ' '));
  } catch {
    // Written in a way that cannot be read.
  }
  name = clean(name);
  return name && !name.includes('://') ? name : 'A place on the map';
}

/** Where an event is: words to read, and links to press instead of a long address. */
export function readPlace(place: string): { name: string; links: PlaceLink[] } {
  const parts = splitLinks(
    place.replace(/(?<=^|[\s(])www\.(?=[^\s.]+\.)/gi, 'https://www.'),
  );
  const links = parts.flatMap(({ href }) => (href ? [readLink(href)] : []));
  if (!links.length) {
    // Anything that is not a link is looked up on a map.
    const href = MAP + encodeURIComponent(place);
    const name = clean(place) || 'A place on the map';
    return { name, links: [{ href, kind: 'map', host: 'google.com' }] };
  }
  const words = clean(
    parts
      .filter(({ href }) => !href)
      .map(({ text }) => text)
      .join(' '),
  )
    // What stood around a link, or between it and the words.
    .replace(/\(\s*\)/g, '')
    .replace(/^[\s,;:)-]+|[\s,;:(-]+$/g, '')
    .replace(/^\(([^()]*)\)$/, '$1');
  return { name: words || nameIn(links[0]!), links };
}

/** Exact to about a metre. */
const round = (degrees: number) => Number(degrees.toFixed(5));

export const mapOf = ({ lat, lng }: Location) =>
  MAP + encodeURIComponent(`${round(lat)},${round(lng)}`);

/** "31.5204° north, 74.3587° east" */
export function position({ lat, lng }: Location): string {
  const part = (value: number, more: string, less: string) =>
    `${Math.abs(value).toFixed(4)}° ${value < 0 ? less : more}`;
  return `${part(lat, 'north', 'south')}, ${part(lng, 'east', 'west')}`;
}
