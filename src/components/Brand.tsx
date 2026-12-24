export default function Brand({ className = '' }: { className?: string }) {
  return (
    <span
      className={`font-display flex items-center gap-2.5 text-xl font-bold tracking-tight ${className}`}
    >
      <img src="/icon.svg" alt="" className="size-9" />
      Realtime Chat
    </span>
  );
}
