import { Copy, Download } from 'lucide-react';
import { saveFile } from '../lib/files';
import { useCopy } from '../lib/ui';

export default function RecoveryCode({
  code,
  username,
}: {
  code: string;
  username: string;
}) {
  const copy = useCopy();
  const download = () => {
    const text = `Realtime Chat\nUsername: ${username}\nRecovery code: ${code}\n\nWith this code you can choose a new password if you forget the old one. You can use it only one time.\n`;
    saveFile(
      'realtime-chat-recovery-code.txt',
      new Blob([text], { type: 'text/plain' }),
    );
  };
  return (
    <div>
      <p
        data-testid="recovery-code"
        className="bg-field rounded-xl px-4 py-4 text-center font-mono text-lg font-semibold tracking-wider wrap-anywhere select-all"
      >
        {code}
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          type="button"
          className="button-quiet"
          onClick={() => void copy(code, 'Code copied')}
        >
          <Copy size={18} aria-hidden="true" /> Copy
        </button>
        <button type="button" className="button-quiet" onClick={download}>
          <Download size={18} aria-hidden="true" /> Save as file
        </button>
      </div>
    </div>
  );
}
