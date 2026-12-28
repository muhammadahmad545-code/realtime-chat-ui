import { FileUp } from 'lucide-react';

/** Covers the chat while someone holds a file above it. */
export default function DropHere() {
  return (
    <div className="bg-canvas/85 pointer-events-none absolute inset-0 z-30 grid place-items-center p-4 backdrop-blur-sm">
      <div className="border-brand bg-raised shadow-float grid justify-items-center gap-2 rounded-3xl border-2 border-dashed px-10 py-9 text-center">
        <span className="bg-tint text-brand grid size-14 place-items-center rounded-full">
          <FileUp size={26} aria-hidden="true" />
        </span>
        <p className="font-display text-xl font-bold">
          Drop it here to add it to your message
        </p>
        <p className="text-soft">Pictures and documents, up to 10 MB</p>
      </div>
    </div>
  );
}
