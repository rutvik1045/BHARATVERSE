// DEV hard-fail surface (GDD §13.8 / §1.4 honesty clause). If content data is
// invalid, the game does not boot — it says exactly which row is wrong.
interface Props {
  errors: string[];
}

export function ContentErrorScreen({ errors }: Props) {
  return (
    <div className="screen screen--centered">
      <div className="panel content-error" role="alert">
        <p className="eyebrow">Boot stopped</p>
        <h1>Content validation failed</h1>
        <p className="muted">
          Data files are the source of truth in Bharatverse. This build refuses to start with
          broken references rather than shipping a quietly wrong world.
        </p>
        <ol>
          {errors.slice(0, 24).map((error) => (
            <li key={error}>{error}</li>
          ))}
        </ol>
        {errors.length > 24 && <p className="muted">…and {errors.length - 24} more.</p>}
        <button type="button" className="btn" onClick={() => window.location.reload()}>
          Re-check content
        </button>
      </div>
    </div>
  );
}
