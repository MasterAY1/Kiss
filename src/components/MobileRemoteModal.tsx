import {
  Check,
  Copy,
  ExternalLink,
  Smartphone,
  Unplug,
  X,
} from 'lucide-react';
import QRCode from 'qrcode';
import { useEffect, useState } from 'react';

interface MobileRemoteModalProps {
  open: boolean;
  roomId: string;
  socketStatus: 'idle' | 'connecting' | 'ready' | 'error';
  controllerConnected: boolean;
  lastGestureLabel: string;
  tiltPreview: { normX: number; normY: number };
  onClose: () => void;
  onDisconnect: () => void;
}

export function MobileRemoteModal({
  open,
  roomId,
  socketStatus,
  controllerConnected,
  lastGestureLabel,
  tiltPreview,
  onClose,
  onDisconnect,
}: MobileRemoteModalProps) {
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copied, setCopied] = useState(false);

  const pairUrl =
    typeof window !== 'undefined' && roomId
      ? `${window.location.origin}/?remote=${roomId}`
      : '';

  useEffect(() => {
    if (!open || !pairUrl) return;
    let active = true;
    QRCode.toDataURL(pairUrl, {
      width: 220,
      margin: 2,
      color: {
        dark: '#F6E4BE',
        light: '#1C050B',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });

    return () => {
      active = false;
    };
  }, [open, pairUrl]);

  if (!open) return null;

  const handleCopy = async () => {
    if (!pairUrl) return;
    try {
      await navigator.clipboard.writeText(pairUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked in restricted context
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pair Your Phone"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
    >
      <div className="relative w-full max-w-md overflow-hidden rounded-2xl border border-[#E0C38A]/30 bg-[#170409] text-[#F5EFE6] shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-white/10 px-6 py-5">
          <div>
            <p className="font-mono text-[10.5px] tracking-[0.22em] uppercase text-[#E0C38A]">
              Live Motion Sync
            </p>
            <h2 className="mt-1 font-serif text-2xl font-medium text-[#FBF6F0]">
              Control the Pack With Your Phone
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close phone pairing modal"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/12 text-[#F5EFE6]/75 transition-colors hover:border-[#E0C38A]/50 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="px-6 py-6">
          {controllerConnected ? (
            <div
              data-testid="phone-connected-state"
              className="flex flex-col items-center text-center"
            >
              {/* Live subtle velvet & gold tilt compass */}
              <div className="relative flex h-36 w-36 items-center justify-center rounded-full border border-[#E0C38A]/35 bg-[#22070F]">
                <div className="h-24 w-24 rounded-full border border-white/10" />
                <div
                  aria-hidden="true"
                  className="absolute h-4 w-4 rounded-full bg-[#E0C38A] shadow-[0_0_18px_rgba(224,195,138,0.85)] transition-transform duration-75"
                  style={{
                    transform: `translate(${tiltPreview.normX * 42}px, ${tiltPreview.normY * 42}px)`,
                  }}
                />
                <Smartphone className="pointer-events-none absolute h-5 w-5 text-[#F6E4BE]/35" />
              </div>

              <p className="mt-5 font-serif text-2xl text-[#FBF6F0]">
                Phone Connected
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-[#F5EFE6]/72">
                Tilt your phone to turn the 3D pack, swipe left or right to switch
                varieties, and slide the gold bar to add packs straight to your bag.
              </p>

              {lastGestureLabel && (
                <p className="mt-3 font-mono text-[11px] tracking-[0.14em] uppercase text-[#E0C38A]">
                  Last action: {lastGestureLabel}
                </p>
              )}

              <div className="mt-6 flex w-full flex-col gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="gold-cta-glow w-full rounded-full py-3 text-xs font-semibold tracking-[0.14em] uppercase text-[#201007] cursor-pointer"
                >
                  Return to 3D Stage
                </button>
                <button
                  type="button"
                  onClick={onDisconnect}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-white/14 py-2.5 text-xs font-medium tracking-[0.12em] uppercase text-[#F5EFE6]/75 hover:border-[#FF8C94]/50 hover:text-[#FF8C94] cursor-pointer"
                >
                  <Unplug className="h-3.5 w-3.5" />
                  <span>Disconnect Phone</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center text-center">
              <p className="text-xs leading-relaxed text-[#F5EFE6]/76">
                Scan this code with your phone camera to turn your mobile into a live
                motion controller. Tilt to rotate the packaging and swipe to explore
                each variety.
              </p>

              {/* Scannable QR Code */}
              <div className="mt-5 flex h-[196px] w-[196px] items-center justify-center rounded-xl border border-[#E0C38A]/35 bg-[#1C050B] p-3 shadow-inner">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt={`QR code to pair phone with code ${roomId}`}
                    className="h-full w-full rounded-md"
                  />
                ) : (
                  <span className="font-mono text-xs text-[#E0C38A]/60">
                    Preparing code...
                  </span>
                )}
              </div>

              {/* Manual Pairing Code */}
              <div className="mt-5 w-full rounded-lg border border-white/10 bg-[#22070E] px-4 py-3">
                <p className="text-[10px] tracking-[0.2em] uppercase text-[#F5EFE6]/55">
                  Pairing Code
                </p>
                <p
                  data-testid="remote-room-code"
                  className="mt-1 font-mono text-2xl font-semibold tracking-[0.32em] text-[#F6E4BE]"
                >
                  {roomId || '------'}
                </p>
              </div>

              {/* Actions: Copy Link or Open Controller */}
              <div className="mt-4 grid w-full grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleCopy}
                  disabled={!pairUrl}
                  className="inline-flex items-center justify-center gap-2 rounded-full border border-white/15 bg-white/[0.04] px-3 py-2.5 text-[11px] font-medium tracking-[0.12em] uppercase text-[#F5EFE6]/85 transition-colors hover:border-[#E0C38A]/50 hover:text-[#F6E4BE] cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#E0C38A]" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy Link</span>
                    </>
                  )}
                </button>

                <a
                  href={pairUrl || undefined}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-disabled={!pairUrl}
                  className={`inline-flex items-center justify-center gap-2 rounded-full border border-[#E0C38A]/45 bg-[#E0C38A]/12 px-3 py-2.5 text-[11px] font-medium tracking-[0.12em] uppercase text-[#F6E4BE] transition-colors hover:bg-[#E0C38A]/22 ${
                    !pairUrl ? 'pointer-events-none opacity-50' : ''
                  }`}
                >
                  <span>Open Remote</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>

              <p className="mt-4 text-[11px] text-[#F5EFE6]/55">
                {socketStatus === 'ready'
                  ? 'Ready to pair. Scan the code or tap Open Remote.'
                  : socketStatus === 'error'
                    ? 'Reconnecting live link automatically...'
                    : 'Preparing live pairing link...'}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
