import { useEffect } from "react";

export default function ActionToast({
  message,
  onDismiss,
  className = "",
}) {
  useEffect(() => {
    if (!message) {
      return undefined;
    }

    const timeoutId = window.setTimeout(() => {
      onDismiss?.();
    }, 2800);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [message, onDismiss]);

  if (!message) {
    return null;
  }

  return (
    <div
      role="status"
      className={`pointer-events-none absolute right-4 top-4 z-30 max-w-sm rounded-md border border-[#d6deea] bg-white/96 px-4 py-3 text-sm text-[#31415f] shadow-[0_14px_30px_rgba(15,23,42,0.12)] backdrop-blur ${className}`}
    >
      {message}
    </div>
  );
}
