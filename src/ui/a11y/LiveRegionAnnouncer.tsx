/**
 * Screen-reader ARIA live region announcer for critical pursuit, ambush, and camera updates.
 */

interface LiveRegionAnnouncerProps {
  politeMessage?: string | null;
  assertiveMessage?: string | null;
}

export function LiveRegionAnnouncer({ politeMessage, assertiveMessage }: LiveRegionAnnouncerProps) {
  return (
    <>
      <div
        data-testid="aria-live-polite"
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      >
        {politeMessage ?? ''}
      </div>
      <div
        data-testid="aria-live-assertive"
        role="alert"
        aria-live="assertive"
        aria-atomic="true"
        className="sr-only"
      >
        {assertiveMessage ?? ''}
      </div>
    </>
  );
}
