import { useEffect } from 'react';
import { Check, AlertCircle, X } from 'lucide-react';

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'success' | 'error' | 'info';
}

interface ToastProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export function Toast({ toast, onDismiss }: ToastProps) {
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(onDismiss, 3600);
    return () => window.clearTimeout(timer);
  }, [toast, onDismiss]);

  if (!toast) return null;

  const isError = toast.tone === 'error';
  return (
    <div
      className="fixed bottom-5 right-5 z-50 max-w-sm bg-[#171717] text-white px-4 py-3 shadow-lg flex items-center gap-3 text-sm"
      role="status"
      aria-live="polite"
    >
      {isError ? (
        <AlertCircle className="w-4 h-4 text-red-300 shrink-0" />
      ) : (
        <Check className="w-4 h-4 text-emerald-300 shrink-0" />
      )}
      <span className="flex-1 leading-snug">{toast.text}</span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="text-white/60 hover:text-white cursor-pointer"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
