import { useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import { OverlayRootContext, isOutside, useModalDialog } from '../../lib/overlay';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  size?: 'sm' | 'md' | 'lg';
}

export function Modal({ open, ...props }: ModalProps) {
  return open ? <OpenModal {...props} /> : null;
}

function OpenModal({ onClose, title, children, footer, size = 'md' }: Omit<ModalProps, 'open'>) {
  const { t } = useTranslation();
  const titleId = useId();
  const [dialog, dialogRef] = useModalDialog();
  const pressedBackdrop = useRef(false);

  const onBackdrop = (e: React.PointerEvent<HTMLDialogElement>) =>
    e.target === e.currentTarget && isOutside(e, e.currentTarget);

  const maxWidths = { sm: '380px', md: '480px', lg: '600px' };

  return createPortal(
    <dialog
      ref={dialogRef}
      className="modal"
      style={{ maxWidth: maxWidths[size] }}
      aria-labelledby={title ? titleId : undefined}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      // Keeps page-level Escape shortcuts (such as clearing a selection) from also firing
      onKeyDown={(e) => { if (e.key === 'Escape') e.stopPropagation(); }}
      // Press and release both on the backdrop, so a drag that ends outside doesn't dismiss
      onPointerDown={(e) => { pressedBackdrop.current = onBackdrop(e); }}
      onPointerUp={(e) => { if (pressedBackdrop.current && onBackdrop(e)) onClose(); }}
    >
      {dialog && (
        <OverlayRootContext value={dialog}>
          {title && (
            <div className="modal-header">
              <h1 id={titleId} className="modal-title">{title}</h1>
              <button className="icon-btn" onClick={onClose} aria-label={t('common.close')}>
                <X size={18} />
              </button>
            </div>
          )}
          <div className="modal-body">{children}</div>
          {footer && <div className="modal-footer">{footer}</div>}
        </OverlayRootContext>
      )}
    </dialog>,
    document.body,
  );
}
