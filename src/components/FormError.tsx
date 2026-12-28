/** What is wrong with a form, above its button. Nothing while all is well. */
export default function FormError({
  text,
  className = '',
}: {
  text: string;
  className?: string;
}) {
  if (!text) return null;
  return (
    <p role="alert" className={`text-danger ${className}`}>
      {text}
    </p>
  );
}
