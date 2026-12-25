import qrcode from 'qrcode-generator';

/** A code that the camera of a phone can open. Made here, so the link goes nowhere else. */
export default function QrCode({
  text,
  label,
}: {
  text: string;
  label: string;
}) {
  const code = qrcode(0, 'M');
  code.addData(text);
  code.make();
  const size = code.getModuleCount();
  const quiet = 4;
  let dots = '';
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (code.isDark(y, x)) dots += `M${x + quiet} ${y + quiet}h1v1h-1z`;
    }
  }
  return (
    // Always dark on white: cameras need that.
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${size + 2 * quiet} ${size + 2 * quiet}`}
      shapeRendering="crispEdges"
      className="mx-auto block w-full max-w-64 rounded-xl"
    >
      <rect width="100%" height="100%" fill="#fff" />
      <path d={dots} fill="#000" />
    </svg>
  );
}
