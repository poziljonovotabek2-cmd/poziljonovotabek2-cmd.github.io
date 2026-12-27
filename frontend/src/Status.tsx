/** Before the content arrives there is only a stem; if it never does, the stem is snapped. */
export function Loading() {
  return (
    <main className="status status--loading" aria-busy="true">
      <svg viewBox="0 0 120 160" width="120" height="160" aria-hidden="true">
        <path className="status__stem" pathLength={1} d="M60 158C60 120 60 100 60 70" />
        <path className="status__stem" pathLength={1} d="M57 158C57 120 57 104 34 62" />
        <path className="status__stem" pathLength={1} d="M63 158C63 120 63 104 88 50" />
      </svg>
      <p role="status">Loading the CV</p>
    </main>
  );
}

export function LoadFailed({ onRetry }: { onRetry: () => void }) {
  return (
    <main className="status">
      <svg viewBox="0 0 120 160" width="120" height="160" aria-hidden="true">
        <path className="status__stem" d="M60 158C60 130 60 112 60 92M57 158C57 130 57 114 56 95M63 158C63 130 63 112 64 88" />
        <path className="status__stem" d="M66 84C76 78 90 84 104 104M65 80C78 72 94 80 108 100M67 87C76 84 88 90 100 108" />
      </svg>
      <div role="alert">
        <h1>The CV didn’t load</h1>
        <p>The page is here, but the server holding its content didn’t answer. It may be restarting, or you may be offline.</p>
      </div>
      <button type="button" className="button" onClick={onRetry}>Try again</button>
    </main>
  );
}
