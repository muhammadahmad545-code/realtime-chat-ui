import { Map, MapPin } from 'lucide-react';
import { mapOf, position } from '../lib/place';
import type { Location } from '../lib/types';

/** A place, with a button to a real map. There is no map in here: it would cost money. */
export default function LocationCard({
  location,
  title,
}: {
  location: Location;
  title: string;
}) {
  return (
    <div className="w-72 max-w-full p-1.5">
      <div aria-hidden="true" className="place">
        <span className="place-pin">
          <MapPin size={24} />
        </span>
      </div>
      <div className="px-2 pt-2.5 pb-2">
        <p className="leading-snug font-semibold wrap-anywhere">{title}</p>
        <p className="mt-0.5 text-sm">{position(location)}</p>
        <a
          href={mapOf(location)}
          target="_blank"
          rel="noopener noreferrer"
          data-tip="Opens google.com in a new tab"
          className="card-button mt-2.5 w-full"
        >
          <Map size={16} aria-hidden="true" /> Open in Google Maps
        </a>
      </div>
    </div>
  );
}
