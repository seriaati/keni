import { createContext, useCallback, useContext, useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle, XCircle, X } from 'lucide-react';
import { topLayerRef, useTopDialog } from '../../lib/overlay';

interface Toast {
  id: string;
  message: React.ReactNode;
  type: 'success' | 'error' | 'info';
}

interface ToastContextValue {
  toast: (message: React.ReactNode, type?: Toast['type']) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const toast = useCallback((message: React.ReactNode, type: Toast['type'] = 'info') => {
    const id = Math.random().toString(36).slice(2);
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3500);
  }, []);

  const remove = (id: string) => setToasts((prev) => prev.filter((t) => t.id !== id));
  // Inside the open dialog, if any: outside it the toasts would be under the dialog and inert
  const root = useTopDialog() ?? document.body;

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      {toasts.length > 0 && createPortal(
        <div className="toast-container" popover="manual" ref={topLayerRef()}>
          {toasts.map((t) => (
            <div key={t.id} className={`toast toast-${t.type}`}>
              {t.type === 'success' && <CheckCircle size={16} />}
              {t.type === 'error' && <XCircle size={16} />}
              <span style={{ flex: 1 }}>{t.message}</span>
              <button
                onClick={() => remove(t.id)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'inherit', padding: 0, display: 'flex' }}
              >
                <X size={14} />
              </button>
            </div>
          ))}
        </div>,
        root,
      )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx.toast;
}
