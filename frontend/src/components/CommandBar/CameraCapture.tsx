import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { Check, X } from 'lucide-react';

interface CameraCaptureProps {
  onCapture: (file: File) => void;
  onClose: () => void;
  onError: (message: string) => void;
}

// Photos come from the live stream and stay in memory, so they never reach the gallery
// (a file input with `capture` hands off to the camera app, which may keep a copy).
export function CameraCapture({ onCapture, onClose, onError }: CameraCaptureProps) {
  const { t } = useTranslation();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);
  const [shots, setShots] = useState(0);
  const [flash, setFlash] = useState(false);

  const fail = useEffectEvent(() => {
    onError(t('commandBar.cameraDenied'));
    onClose();
  });

  useEffect(() => {
    let stream: MediaStream | null = null;
    let cancelled = false;
    navigator.mediaDevices
      .getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
        audio: false,
      })
      .then((s) => {
        if (cancelled) { s.getTracks().forEach((tr) => tr.stop()); return; }
        stream = s;
        if (videoRef.current) videoRef.current.srcObject = s;
      })
      .catch(() => {
        if (!cancelled) fail();
      });
    return () => {
      cancelled = true;
      stream?.getTracks().forEach((tr) => tr.stop());
    };
  }, []);

  const takePhoto = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0);
    canvas.toBlob((blob) => {
      if (!blob) return;
      onCapture(new File([blob], `camera-${Date.now()}.jpg`, { type: 'image/jpeg' }));
      setShots((n) => n + 1);
    }, 'image/jpeg', 0.92);
    setFlash(true);
    setTimeout(() => setFlash(false), 120);
  };

  return createPortal(
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 3000,
        background: 'black',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        onLoadedMetadata={() => setReady(true)}
        style={{ flex: 1, minHeight: 0, width: '100%', objectFit: 'contain', opacity: flash ? 0.3 : 1, transition: 'opacity 0.12s' }}
      />

      <button
        onClick={onClose}
        title={t('commandBar.cameraClose')}
        style={{
          position: 'absolute',
          top: 'calc(16px + env(safe-area-inset-top))',
          right: 16,
          background: 'oklch(18% 0.02 80 / 0.6)',
          border: 'none',
          borderRadius: '50%',
          width: 40,
          height: 40,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: 'pointer',
          color: 'white',
        }}
      >
        <X size={20} />
      </button>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr auto 1fr',
          alignItems: 'center',
          padding: '20px 24px calc(20px + env(safe-area-inset-bottom))',
        }}
      >
        <span />
        <button
          onClick={takePhoto}
          disabled={!ready}
          title={t('commandBar.cameraShutter')}
          style={{
            width: 72,
            height: 72,
            borderRadius: '50%',
            border: '4px solid white',
            background: 'transparent',
            padding: 4,
            cursor: ready ? 'pointer' : 'default',
            opacity: ready ? 1 : 0.4,
          }}
        >
          <span style={{ display: 'block', width: '100%', height: '100%', borderRadius: '50%', background: 'white' }} />
        </button>
        {shots > 0 && (
          <button
            className="btn btn-sm btn-secondary"
            onClick={onClose}
            style={{ justifySelf: 'end', border: 'none' }}
          >
            <Check size={14} />
            {t('commandBar.cameraDone', { count: shots })}
          </button>
        )}
      </div>
    </div>,
    document.body,
  );
}
