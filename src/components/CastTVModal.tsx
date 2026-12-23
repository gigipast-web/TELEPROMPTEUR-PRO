import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, ExternalLink, RefreshCw, Tv, Wifi, X } from 'lucide-react';

interface CastTVModalProps {
  isOpen: boolean;
  roomId: string;
  tvCount: number;
  wsConnected: boolean;
  onClose: () => void;
  onRegenerateRoom: () => void;
}

export const CastTVModal: React.FC<CastTVModalProps> = ({
  isOpen,
  roomId,
  tvCount,
  wsConnected,
  onClose,
  onRegenerateRoom,
}) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [lanAddresses, setLanAddresses] = useState<string[]>([]);
  const [useLan, setUseLan] = useState(false);
  const [port, setPort] = useState<number>(3000);

  useEffect(() => {
    if (!isOpen) return;
    fetch('/api/network-info')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { lanAddresses?: string[]; port?: number } | null) => {
        if (data?.lanAddresses?.length) {
          setLanAddresses(data.lanAddresses);
          if (typeof data.port === 'number') setPort(data.port);
          // Prefer LAN IP when running on localhost so Smart TV on same Wi-Fi can reach it
          const isLocalhost =
            window.location.hostname === 'localhost' ||
            window.location.hostname === '127.0.0.1';
          if (isLocalhost) setUseLan(true);
        }
      })
      .catch(() => {
        // Fallback to current origin silently
      });
  }, [isOpen]);

  const baseUrl =
    useLan && lanAddresses.length > 0
      ? `http://${lanAddresses[0]}:${port}`
      : window.location.origin;

  const tvUrl = `${baseUrl}/tv?room=${encodeURIComponent(roomId)}`;
  const localTvPath = `/tv?room=${encodeURIComponent(roomId)}`;

  useEffect(() => {
    if (!isOpen) return;
    QRCode.toDataURL(tvUrl, {
      width: 240,
      margin: 2,
      color: {
        dark: '#0E0F12',
        light: '#FFFFFF',
      },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [isOpen, tvUrl]);

  if (!isOpen) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(tvUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-xl border border-[#262932] bg-[#16181D] text-[#F4F4F5] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between border-b border-[#262932] px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-white">Diffuser sur la télévision</h2>
            <p className="mt-1 flex items-center gap-2 text-xs text-[#A1A1AA]">
              <Wifi className="h-3.5 w-3.5 text-amber-400" />
              <span>
                {tvCount > 0
                  ? `${tvCount} écran${tvCount > 1 ? 's TV connectés' : ' TV connecté'} en direct`
                  : wsConnected
                    ? 'Prêt à connecter une Smart TV ou un deuxième écran'
                    : 'Synchronisation locale entre onglets active'}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#A1A1AA] hover:bg-[#262932] hover:text-white cursor-pointer"
            aria-label="Fermer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="grid grid-cols-1 gap-6 p-6 md:grid-cols-[210px_1fr]">
          {/* QR Code column */}
          <div className="flex flex-col items-center">
            <div className="flex h-[200px] w-[200px] items-center justify-center overflow-hidden rounded-xl bg-white p-2">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt={`QR code de connexion ${roomId}`}
                  className="h-full w-full object-contain"
                />
              ) : (
                <Tv className="h-10 w-10 text-zinc-400" />
              )}
            </div>
            <div className="mt-3 flex items-center gap-2">
              <span className="font-mono text-sm font-semibold tracking-wider text-amber-400">
                {roomId}
              </span>
              <button
                type="button"
                onClick={onRegenerateRoom}
                className="rounded-md p-1 text-[#A1A1AA] hover:bg-[#262932] hover:text-white transition-colors cursor-pointer"
                title="Générer un nouveau code TV"
                aria-label="Générer un nouveau code TV"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Connection options column */}
          <div className="flex flex-col justify-between space-y-5">
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-white">
                  1. Ouvrir sur une Smart TV en Wi-Fi
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#A1A1AA]">
                  Scannez le QR code ou saisissez l’adresse ci-dessous dans le navigateur de votre télévision connectée (LG, Samsung, Android TV, tablette…).
                </p>

                <div className="mt-2.5 flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={tvUrl}
                    className="min-w-0 flex-1 rounded-lg border border-[#2C303B] bg-[#0E0F12] px-3 py-2 font-mono text-xs text-[#E4E4E7] outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#343946] bg-[#1C1F26] px-3 py-2 text-xs font-medium text-white hover:bg-[#262A34] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copied ? 'Copié' : 'Copier'}</span>
                  </button>
                </div>

                {lanAddresses.length > 0 && (
                  <label className="mt-2 inline-flex items-center gap-2 text-xs text-[#A1A1AA] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={useLan}
                      onChange={(e) => setUseLan(e.target.checked)}
                      className="accent-amber-500"
                    />
                    <span>Utiliser l’adresse Wi-Fi locale ({lanAddresses[0]})</span>
                  </label>
                )}
              </div>

              <div className="border-t border-[#262932] pt-4">
                <h3 className="text-sm font-semibold text-white">
                  2. Deuxième écran / Miracast / HDMI / Cast
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#A1A1AA]">
                  Connectez votre ordinateur à la TV en écran étendu (Windows + P), ouvrez la fenêtre TV dédiée ci-dessous et glissez-la sur la télévision. Vous gardez toutes les commandes sur votre ordinateur.
                </p>

                <a
                  href={localTvPath}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-semibold text-[#0E0F12] hover:bg-amber-400 transition-colors whitespace-nowrap"
                >
                  <ExternalLink className="h-4 w-4" />
                  <span>Ouvrir l’écran TV (nouvelle fenêtre)</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
