export function FieldError({
  message,
  className,
}: {
  message?: string | undefined;
  className?: string | undefined;
}) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className={
        className
          ? `text-xs font-medium text-destructive ${className}`
          : "mt-1 text-xs font-medium text-destructive"
      }
    >
      {message}
    </p>
  );
}
