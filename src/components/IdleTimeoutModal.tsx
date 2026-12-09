import { useEffect, useRef, useState } from 'react';
import { Clock } from 'lucide-react';
import { Button } from './Button';
import { SheetModal } from './SheetModal';

interface IdleTimeoutModalProps {
  idleMs?: number;
  countdownSeconds?: number;
  onTimeout: () => void;
  enabled?: boolean;
}

export function IdleTimeoutModal({
  idleMs = 15 * 60 * 1000,
  countdownSeconds = 60,
  onTimeout,
  enabled = true,
}: IdleTimeoutModalProps) {
  const [warnOpen, setWarnOpen] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(countdownSeconds);
  const idleTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!enabled) return;

    const resetIdleTimer = () => {
      if (warnOpen) return;
      if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
      idleTimerRef.current = window.setTimeout(() => {
        setSecondsLeft(countdownSeconds);
        setWarnOpen(true);
      }, idleMs);
    };

    const events = ['mousemove', 'keydown', 'click', 'touchstart', 'scroll'];
    events.forEach((evt) => window.addEventListener(evt, resetIdleTimer, { passive: true }));
    resetIdleTimer();

    return () => {
      if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
      events.forEach((evt) => window.removeEventListener(evt, resetIdleTimer));
    };
  }, [enabled, idleMs, countdownSeconds, warnOpen]);

  useEffect(() => {
    if (!warnOpen) return;
    const interval = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          setWarnOpen(false);
          onTimeout();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [warnOpen, onTimeout]);

  return (
    <SheetModal
      open={warnOpen}
      onClose={() => setWarnOpen(false)}
      title="Still there?"
      description="For your security, your session will save and sign out soon due to inactivity."
    >
      <div className="space-y-4">
        <div className="flex items-center gap-3 rounded-xl border border-warning/30 bg-warning-soft p-3.5 text-warning">
          <Clock className="h-5 w-5 shrink-0" aria-hidden="true" />
          <p className="text-14 font-medium">
            Saving and signing out in{' '}
            <span className="font-bold tabular-nums">{secondsLeft}s</span>
          </p>
        </div>
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
          <Button
            variant="outline"
            onClick={() => {
              setWarnOpen(false);
              onTimeout();
            }}
          >
            Save &amp; sign out now
          </Button>
          <Button onClick={() => setWarnOpen(false)}>Stay signed in</Button>
        </div>
      </div>
    </SheetModal>
  );
}
