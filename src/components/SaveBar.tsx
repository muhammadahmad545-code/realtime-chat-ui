/** The end of a form that keeps what was typed until it is saved or undone. */
export default function SaveBar({
  text,
  changed,
  busy,
  onUndo,
}: {
  text: string;
  changed: boolean;
  busy: boolean;
  onUndo: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <button className="button" disabled={busy || !changed}>
        {text}
      </button>
      {changed && !busy && (
        <>
          <button type="button" className="button-plain" onClick={onUndo}>
            Undo changes
          </button>
          <span role="status" className="text-soft text-sm">
            Not saved yet
          </span>
        </>
      )}
    </div>
  );
}
