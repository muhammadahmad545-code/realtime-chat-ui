/** Something could not be loaded, with a way to try again. */
export default function Problem({
  text,
  onRetry,
}: {
  text: string;
  onRetry: () => void;
}) {
  return (
    <div role="alert" className="py-3">
      <p className="text-danger">{text}</p>
      <button className="link mt-1 py-1" onClick={onRetry}>
        Try again
      </button>
    </div>
  );
}
