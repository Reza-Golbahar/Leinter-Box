interface StatusBannerProps {
  variant: 'warning' | 'danger' | 'success';
  message: string;
  onDismiss?: () => void;
}

export function StatusBanner({ variant, message, onDismiss }: StatusBannerProps) {
  return (
    <div className={`status-banner status-banner-${variant}`} role="status">
      <span>{message}</span>
      {onDismiss && (
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={onDismiss}
          aria-label="Dismiss notice"
        >
          Dismiss
        </button>
      )}
    </div>
  );
}
