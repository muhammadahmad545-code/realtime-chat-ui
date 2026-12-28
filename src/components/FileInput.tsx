import type { ComponentProps } from 'react';

/** Lets people choose files. The same file can be chosen twice in a row. */
export default function FileInput({
  onFiles,
  ...props
}: Omit<ComponentProps<'input'>, 'type' | 'onChange'> & {
  /** Never empty. */
  onFiles: (files: File[]) => void;
}) {
  return (
    <input
      accept="image/*"
      {...props}
      type="file"
      onChange={({ target }) => {
        const files = [...(target.files ?? [])];
        target.value = '';
        if (files.length) onFiles(files);
      }}
    />
  );
}
