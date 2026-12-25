import { Globe, Lock } from 'lucide-react';
import { useId } from 'react';
import type { RoomInfo } from '../lib/types';

const CHOICES = [
  {
    value: 'public',
    Icon: Globe,
    title: 'Public group',
    text: 'Anyone with an account can find and join it.',
  },
  {
    value: 'private',
    Icon: Lock,
    title: 'Private group',
    text: 'Nobody else can find it. People need an invitation.',
  },
] as const;

export default function VisibilityPicker({
  value,
  onChange,
}: {
  value: RoomInfo['visibility'];
  onChange: (value: RoomInfo['visibility']) => void;
}) {
  const id = useId();
  return (
    <fieldset>
      <legend className="label">Who can join</legend>
      <div className="grid gap-2">
        {CHOICES.map(({ value: choice, Icon, title, text }) => (
          <label
            key={choice}
            className="border-line relative has-checked:border-brand has-checked:bg-tint/50 has-focus-visible:ring-brand flex cursor-pointer items-start gap-3 rounded-xl border-2 p-3 transition-colors has-focus-visible:ring-2"
          >
            <input
              type="radio"
              name={id}
              className="sr-only"
              checked={value === choice}
              onChange={() => onChange(choice)}
            />
            <Icon size={20} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>
              <span className="block font-semibold">{title}</span>
              <span className="text-soft block text-sm">{text}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
