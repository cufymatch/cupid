import toast from 'react-hot-toast';

interface CupidAlertOptions {
  title: string;
  message: string;
  url?: string;
  onClick?: () => void;
  duration?: number;
}

/**
 * Show a sleek, slim, premium alert popup card.
 * Auto-dismisses with smooth slide & fade animation.
 * Star icon removed as requested. Clicking it navigates to the target url.
 */
export function showCupidAlert({
  title,
  message,
  url,
  onClick,
  duration = 3800,
}: CupidAlertOptions) {
  return toast.custom(
    (t) => (
      <div
        onClick={() => {
          if (onClick) {
            onClick();
          } else if (url && typeof window !== 'undefined') {
            window.location.href = url;
          }
          toast.dismiss(t.id);
        }}
        style={{
          background: 'rgba(255, 255, 255, 0.98)',
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)',
          borderRadius: 16,
          padding: '10px 16px',
          boxShadow: '0 10px 30px -6px rgba(0, 0, 0, 0.12), 0 3px 10px -2px rgba(0, 0, 0, 0.04)',
          maxWidth: 360,
          width: '92vw',
          margin: '0 auto',
          display: 'flex',
          flexDirection: 'column',
          gap: 2,
          fontFamily: '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
          border: '1px solid rgba(0, 0, 0, 0.06)',
          pointerEvents: 'auto',
          cursor: (url || onClick) ? 'pointer' : 'default',
          opacity: t.visible ? 1 : 0,
          transform: t.visible ? 'translateY(0) scale(1)' : 'translateY(-12px) scale(0.97)',
          transition: 'all 0.25s cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        <h4
          style={{
            margin: 0,
            fontSize: 14,
            fontWeight: 750,
            color: '#111827',
            letterSpacing: '-0.015em',
            fontFamily: '"Plus Jakarta Sans", sans-serif',
            lineHeight: 1.3,
          }}
        >
          {title}
        </h4>
        <p
          style={{
            margin: 0,
            fontSize: 12.5,
            color: '#4B5563',
            lineHeight: 1.35,
            fontWeight: 500,
            letterSpacing: '-0.005em',
            fontFamily: '"Plus Jakarta Sans", sans-serif',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {message}
        </p>
      </div>
    ),
    { duration }
  );
}
