import TextField from './TextField';

const MAX_MEMBERS = 500;

export default function CapacityField({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <TextField
      label="Most people allowed"
      className="w-28"
      type="number"
      inputMode="numeric"
      min={2}
      max={MAX_MEMBERS}
      value={value}
      onChange={onChange}
    />
  );
}
