import React, { useState, useRef } from 'react';
import toast from 'react-hot-toast';

export interface CupidAlertOptions {
  id?: string;
  title: string;
  message: string;
  url?: string;
  onClick?: () => void;
  duration?: number;
}

const alertQueue: CupidAlertOptions[] = [];
let isShowingAlert = false;
let activeToastId: string | null = null;
let activeAlertKey: string | null = null;
let activeWatchdogTimer: any = null;

function processNextAlert() {
  if (isShowingAlert) return;
  if (alertQueue.length === 0) return;

  isShowingAlert = true;
  const item = alertQueue.shift()!;

  const duration = item.duration || 4000;
  const toastId = item.id || `cupid-alert-${Date.now()}`;
  const alertKey = item.id || `${item.title}_${item.message}`;

  activeToastId = toastId;
  activeAlertKey = alertKey;

  let hasEnded = false;
  const cleanup = (tId?: string) => {
    if (hasEnded) return;
    hasEnded = true;
    if (activeWatchdogTimer) {
      clearTimeout(activeWatchdogTimer);
      activeWatchdogTimer = null;
    }
    if (tId) toast.dismiss(tId);
    activeToastId = null;
    activeAlertKey = null;
    setTimeout(() => {
      isShowingAlert = false;
      processNextAlert();
    }, 240);
  };

  toast.custom(
    (t) => (
      <SwipeableAlertCard
        toastId={t.id}
        visible={t.visible}
        item={item}
        onDone={() => cleanup(t.id)}
      />
    ),
    { id: toastId, duration }
  );

  activeWatchdogTimer = setTimeout(() => {
    cleanup(toastId);
  }, duration + 400);
}

function SwipeableAlertCard({
  toastId,
  visible,
  item,
  onDone,
}: {
  toastId: string;
  visible: boolean;
  item: CupidAlertOptions;
  onDone: () => void;
}) {
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [isSwiping, setIsSwiping] = useState(false);
  const touchStartRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const hasDismissedRef = useRef(false);

  // React to react-hot-toast auto-dismiss
  React.useEffect(() => {
    if (!visible && !hasDismissedRef.current) {
      hasDismissedRef.current = true;
      const t = setTimeout(() => {
        onDone();
      }, 200);
      return () => clearTimeout(t);
    }
  }, [visible, onDone]);

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length > 0) {
      touchStartRef.current = {
        x: e.touches[0].clientX,
        y: e.touches[0].clientY,
      };
      setIsSwiping(true);
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!isSwiping || e.touches.length === 0) return;
    const currentX = e.touches[0].clientX;
    const currentY = e.touches[0].clientY;
    const diffX = currentX - touchStartRef.current.x;
    const diffY = currentY - touchStartRef.current.y;

    // Only allow swiping upwards or sideways (resist downwards dragging)
    const effectiveY = diffY < 0 ? diffY : diffY * 0.15;
    setDragOffset({ x: diffX, y: effectiveY });
  };

  const handleTouchEnd = () => {
    setIsSwiping(false);
    if (hasDismissedRef.current) return;

    // If swiped UP by 25px or swiped sideways by 45px -> dismiss immediately
    if (dragOffset.y < -25 || Math.abs(dragOffset.x) > 45) {
      hasDismissedRef.current = true;
      onDone();
    } else {
      // Snap back if threshold not met
      setDragOffset({ x: 0, y: 0 });
    }
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    touchStartRef.current = { x: e.clientX, y: e.clientY };
    setIsSwiping(true);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isSwiping) return;
    const diffX = e.clientX - touchStartRef.current.x;
    const diffY = e.clientY - touchStartRef.current.y;
    const effectiveY = diffY < 0 ? diffY : diffY * 0.15;
    setDragOffset({ x: diffX, y: effectiveY });
  };

  const handleMouseUp = () => {
    if (!isSwiping) return;
    handleTouchEnd();
  };

  const handleClick = (e: React.MouseEvent) => {
    // If dragged significantly, treat as swipe dismiss, not click navigation
    if (Math.abs(dragOffset.x) > 10 || Math.abs(dragOffset.y) > 10) {
      return;
    }
    if (hasDismissedRef.current) return;
    hasDismissedRef.current = true;
    if (item.onClick) {
      item.onClick();
    } else if (item.url && typeof window !== 'undefined') {
      window.location.href = item.url;
    }
    onDone();
  };

  const opacity = visible
    ? Math.max(0, 1 - Math.abs(dragOffset.x) / 180 - Math.abs(dragOffset.y) / 80)
    : 0;

  const transformStyle = visible
    ? `translate3d(${dragOffset.x}px, ${dragOffset.y}px, 0) scale(${isSwiping ? 0.98 : 1})`
    : 'translate3d(0, -18px, 0) scale(0.95)';

  return (
    <div
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      onClick={handleClick}
      role="button"
      tabIndex={0}
      style={{
        background: 'rgba(255, 255, 255, 0.98)',
        backdropFilter: 'blur(20px)',
        WebkitBackdropFilter: 'blur(20px)',
        borderRadius: 20,
        padding: '12px 18px',
        boxShadow:
          '0 14px 38px -6px rgba(0, 0, 0, 0.16), 0 3px 12px -2px rgba(0, 0, 0, 0.06)',
        maxWidth: 390,
        width: '92vw',
        margin: '0 auto',
        display: 'flex',
        flexDirection: 'column',
        gap: 3,
        fontFamily:
          '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        border: '1px solid rgba(0, 0, 0, 0.08)',
        pointerEvents: 'auto',
        cursor: 'pointer',
        opacity,
        transform: transformStyle,
        transition: isSwiping ? 'none' : 'all 0.26s cubic-bezier(0.16, 1, 0.3, 1)',
        userSelect: 'none',
        WebkitUserSelect: 'none',
        touchAction: 'pan-x pan-y',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <h4
          style={{
            margin: 0,
            fontSize: 14.5,
            fontWeight: 750,
            color: '#111827',
            letterSpacing: '-0.02em',
            lineHeight: 1.25,
            display: 'flex',
            alignItems: 'center',
            gap: 6,
          }}
        >
          <span
            style={{
              width: 7,
              height: 7,
              borderRadius: '50%',
              backgroundColor: '#FF5A36',
              display: 'inline-block',
              flexShrink: 0,
            }}
          />
          {item.title}
        </h4>
        <span
          style={{
            fontSize: 11,
            fontWeight: 500,
            color: '#9CA3AF',
            letterSpacing: '0.01em',
            flexShrink: 0,
          }}
        >
          Swipe to dismiss
        </span>
      </div>

      <p
        style={{
          margin: 0,
          fontSize: 13,
          color: '#374151',
          lineHeight: 1.45,
          fontWeight: 500,
          letterSpacing: '-0.01em',
          wordBreak: 'break-word',
          whiteSpace: 'pre-wrap',
          paddingTop: 1,
        }}
      >
        {item.message}
      </p>
    </div>
  );
}

/**
 * Show a sleek, single-queue alert popup card.
 * Queues notifications so multiple alerts show ONE BY ONE, never stacking on top of each other.
 * Supports swipe to dismiss (swipe up or sideways).
 * Displays full readable message text.
 */
export function showCupidAlert({
  id,
  title,
  message,
  url,
  onClick,
  duration = 3800,
}: CupidAlertOptions) {
  const alertKey = id || `${title}_${message}`;

  // If the same alert is currently visible on screen:
  // "ek hi ko doobara refresh karke dikhado" -> Refresh in-place without creating a duplicate!
  if (isShowingAlert && activeAlertKey === alertKey && activeToastId) {
    if (activeWatchdogTimer) clearTimeout(activeWatchdogTimer);

    const toastId = activeToastId;
    toast.custom(
      (t) => (
        <SwipeableAlertCard
          toastId={t.id}
          visible={t.visible}
          item={{ id, title, message, url, onClick, duration }}
          onDone={() => {
            if (activeToastId) toast.dismiss(activeToastId);
            activeToastId = null;
            activeAlertKey = null;
            isShowingAlert = false;
            processNextAlert();
          }}
        />
      ),
      { id: toastId, duration }
    );

    activeWatchdogTimer = setTimeout(() => {
      if (activeToastId) toast.dismiss(activeToastId);
      activeToastId = null;
      activeAlertKey = null;
      isShowingAlert = false;
      processNextAlert();
    }, duration + 400);
    return;
  }

  // Prevent exact duplicate notifications from queueing
  const isDuplicate = alertQueue.some(
    (a) => (a.id || `${a.title}_${a.message}`) === alertKey
  );
  if (isDuplicate) return;

  alertQueue.push({ id, title, message, url, onClick, duration });
  processNextAlert();
}
