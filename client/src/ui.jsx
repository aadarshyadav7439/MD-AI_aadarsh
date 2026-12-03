export const Loading = ({ children = 'Loading…' }) => (
  <p className="loading" role="status"><span className="spinner" aria-hidden="true" />{children}</p>
);

export const ErrorBox = ({ message, onRetry, retryLabel = 'Retry' }) => (
  <div className="error" role="alert">
    <p>{message}</p>
    {onRetry && <button type="button" onClick={onRetry}>{retryLabel}</button>}
  </div>
);
