// §8.12 / §8.2 — a failed Continue/Load must say why on the menu itself.
// Previously the reason only appeared inside the Load panel, so a damaged save
// looked like a dead button.
export function MenuError({
  status,
  message,
}: {
  status: 'idle' | 'saved' | 'error';
  message: string | null;
}) {
  if (status !== 'error' || !message) return null;
  return (
    <p className="menu__error" role="alert">
      {message}
    </p>
  );
}
