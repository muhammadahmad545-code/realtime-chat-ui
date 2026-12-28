import type { Location } from './types';

const PATIENCE_MS = 20_000;

/** Asks the browser, which asks the person first. */
export const whereAmI = () =>
  new Promise<Location>((resolve, reject) => {
    if (!('geolocation' in navigator)) {
      return reject(new Error('This browser cannot tell where you are.'));
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ lat: coords.latitude, lng: coords.longitude }),
      ({ code }) =>
        reject(
          new Error(
            code === 1
              ? 'Your browser does not allow this site to know where you are. You can allow it next to the web address at the top.'
              : 'Your device could not find out where you are. Try again in a moment.',
          ),
        ),
      { enableHighAccuracy: true, timeout: PATIENCE_MS, maximumAge: 30_000 },
    );
  });
