/** Something that is on or off. It stands inside the label that says what. */
export default function SwitchInput({
  on,
  onChange,
}: {
  on: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <>
      <input
        type="checkbox"
        role="switch"
        className="peer sr-only"
        checked={on}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span aria-hidden="true" className="switch" />
    </>
  );
}
