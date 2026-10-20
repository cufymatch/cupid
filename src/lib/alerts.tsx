import toast from 'react-hot-toast';

interface CupidAlertOptions {
  title: string;
  message: string;
  icon?: string | React.ReactNode;
  duration?: number;
}

/**
 * Show a premium, minimal Hinge-style alert popup card.
 * Auto-dismisses with smooth slide & fade animation.
 * No buttons, pure informational alert card.
 */
export function showCupidAlert({
  title,
  message,
  icon,
  duration = 3800,
}: CupidAlertOptions) {
  return toast.custom(
    (t) => (
      <div
        style={{
          background: '#FFFFFF',
          borderRadius: 24,
          padding: '20px 22px',
          boxShadow: '0 20px 48px -10px rgba(0, 0, 0, 0.15), 0 6px 18px -2px rgba(0, 0, 0, 0.05)',
          maxWidth: 380,
          width: '92vw',
          margin: '0 auto',
          display: 'flex',
          flexDirection: 'column',
          gap: 6,
          fontFamily: '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
          border: '1px solid rgba(0, 0, 0, 0.04)',
          pointerEvents: 'auto',
          opacity: t.visible ? 1 : 0,
          transform: t.visible ? 'translateY(0) scale(1)' : 'translateY(-14px) scale(0.96)',
          transition: 'all 0.28s cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <h4
            style={{
              margin: 0,
              fontSize: 17,
              fontWeight: 800,
              color: '#181716',
              letterSpacing: '-0.02em',
              fontFamily: '"Plus Jakarta Sans", sans-serif',
            }}
          >
            {title}
          </h4>
          {icon && (
            <span style={{ fontSize: 18, lineHeight: 1, flexShrink: 0 }}>
              {icon}
            </span>
          )}
        </div>
        <p
          style={{
            margin: 0,
            fontSize: 13.5,
            color: '#4B5563',
            lineHeight: 1.45,
            fontWeight: 500,
            letterSpacing: '-0.005em',
            fontFamily: '"Plus Jakarta Sans", sans-serif',
          }}
        >
          {message}
        </p>
      </div>
    ),
    { duration }
  );
}
