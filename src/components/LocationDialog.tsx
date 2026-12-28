import { MapPin } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { Location } from '../lib/types';
import { whereAmI } from '../lib/whereAmI';
import Dialog from './Dialog';

/** Says who gets it before the browser is asked where this device is. */
export default function LocationDialog({
  title,
  direct,
  onClose,
  onSend,
}: {
  title: string;
  direct: boolean;
  onClose: () => void;
  onSend: (location: Location) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  /** Closed before the device knew where it is: then nothing is sent. */
  const open = useRef(true);
  useEffect(() => {
    open.current = true;
    return () => {
      open.current = false;
    };
  }, []);
  const send = async () => {
    setBusy(true);
    setError('');
    try {
      const location = await whereAmI();
      if (!open.current) return;
      onSend(location);
      onClose();
    } catch (problem) {
      setError((problem as Error).message);
      setBusy(false);
    }
  };
  return (
    <Dialog title="Send your location" onClose={onClose}>
      <p>
        {direct ? title : `Everyone in ${title}`} gets to see where you are at
        this moment. It is sent once and does not follow you around.
      </p>
      {error && (
        <p role="alert" className="text-danger mt-4">
          {error}
        </p>
      )}
      <button
        className="button mt-6 w-full"
        disabled={busy}
        onClick={() => void send()}
      >
        <MapPin size={18} aria-hidden="true" />
        {busy ? 'Finding out where you are…' : 'Send where I am now'}
      </button>
    </Dialog>
  );
}
