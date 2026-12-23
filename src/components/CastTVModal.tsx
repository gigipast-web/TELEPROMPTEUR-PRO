import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Cast,
  Check,
  Copy,
  ExternalLink,
  RefreshCw,
  Smartphone,
  Square,
  Tv,
  Wifi,
  X,
} from 'lucide-react';

interface CastTVModalProps {
  isOpen: boolean;
  roomId: string;
  tvCount: number;
  wsConnected: boolean;
  presentationConnected: boolean;
  canDirectCast: boolean;
  castError: string | null;
  onStartDirectCast: (tvUrl?: string) => Promise<boolean>;
  onStopDirectCast: () => void;
  onClose: () => void;
  onRegenerateRoom: () => void;
}

export const CastTVModal: React.FC<CastTVModalProps> = ({
  isOpen,
  roomId,
  tvCount,
  wsConnected,
  presentationConnected,
  canDirectCast,
  castError,
  onStartDirectCast,
  onStopDirectCast,
  onClose,
  onRegenerateRoom,
}) => {
  const [modalTab, setModalTab] = useState<'tv' | 'phone'>('tv');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [castingBusy, setCastingBusy] = useState(false);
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
          const isLocalhost =
            window.location.hostname === 'localhost' ||
            window.location.hostname === '127.0.0.1';
          if (isLocalhost) setUseLan(true);
        }
      })
      .catch(() => {
        // Static host fallback (e.g. Netlify)
      });
  }, [isOpen]);

  const baseUrl =
    useLan && lanAddresses.length > 0
      ? `http://${lanAddresses[0]}:${port}`
      : window.location.origin;

  const targetPath = modalTab === 'tv' ? '/tv' : '/remote';
  const activeUrl = `${baseUrl}${targetPath}?room=${encodeURIComponent(roomId)}`;
  const localTvPath = `/tv?room=${encodeURIComponent(roomId)}`;
  const localRemotePath = `/remote?room=${encodeURIComponent(roomId)}`;
  const totalConnected = tvCount + (presentationConnected ? 1 : 0);

  useEffect(() => {
    if (!isOpen) return;
    QRCode.toDataURL(activeUrl, {
      width: 220,
      margin: 2,
      color: {
        dark: '#0E0F12',
        light: '#FFFFFF',
      },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [isOpen, activeUrl]);

  if (!isOpen) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleDirectCastClick = async () => {
    setCastingBusy(true);
    try {
      await onStartDirectCast(`${baseUrl}/tv?room=${encodeURIComponent(roomId)}`);
    } finally {
      setCastingBusy(false);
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
            <h2 className="text-lg font-semibold text-white">TV & Télécommande mobile</h2>
            <p className="mt-1 flex items-center gap-2 text-xs text-[#A1A1AA]">
              <Wifi className="h-3.5 w-3.5 text-amber-400" />
              <span>
                {totalConnected > 0
                  ? `${totalConnected} appareil${totalConnected > 1 ? 's connectés' : ' connecté'} en direct`
                  : wsConnected
                    ? 'Code prêt pour votre télévision et votre smartphone'
                    : 'Cast direct Chrome / Edge et deuxième écran disponibles'}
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

        {/* Tab switch: TV vs Smartphone Remote */}
        <div className="px-6 pt-4">
          <div className="inline-flex items-center gap-1 rounded-lg border border-[#2C303B] bg-[#0E0F12] p-1">
            <button
              type="button"
              onClick={() => setModalTab('tv')}
              className={`inline-flex items-center gap-2 rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                modalTab === 'tv' ? 'bg-[#262932] text-white' : 'text-[#A1A1AA] hover:text-white'
              }`}
            >
              <Tv className="h-3.5 w-3.5" />
              <span>Diffuser sur TV</span>
            </button>
            <button
              type="button"
              onClick={() => setModalTab('phone')}
              className={`inline-flex items-center gap-2 rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                modalTab === 'phone'
                  ? 'bg-amber-500/20 text-amber-300'
                  : 'text-[#A1A1AA] hover:text-white'
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" />
              <span>Télécommande téléphone</span>
            </button>
          </div>
        </div>

        {modalTab === 'tv' ? (
          <>
            {/* Primary 1-Click Direct Cast Banner */}
            <div className="mt-4 border-y border-[#262932] bg-[#121419] px-6 py-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-semibold text-white">
                    Diffusion directe en 1 clic (Chromecast / Google TV / Android TV)
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#A1A1AA]">
                    Envoie uniquement le téléprompteur ou la partition sur votre TV pendant que vous gardez toutes les commandes ici.
                  </p>
                </div>

                {presentationConnected ? (
                  <button
                    type="button"
                    onClick={onStopDirectCast}
                    className="inline-flex items-center gap-2 rounded-lg border border-red-500/40 bg-red-500/15 px-4 py-2.5 text-sm font-semibold text-red-300 hover:bg-red-500/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Square className="h-3.5 w-3.5 fill-current" />
                    <span>Arrêter</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleDirectCastClick()}
                    disabled={castingBusy}
                    className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-5 py-2.5 text-sm font-semibold text-[#0E0F12] hover:bg-amber-400 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Cast className="h-4 w-4" />
                    <span>{castingBusy ? 'Recherche…' : 'Caster sur ma TV'}</span>
                  </button>
                )}
              </div>

              {!canDirectCast && (
                <p className="mt-2.5 text-xs text-amber-300">
                  Astuce : ouvrez dans Google Chrome ou Microsoft Edge pour activer « Caster sur ma TV ».
                </p>
              )}

              {castError && (
                <div className="mt-2.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3.5 py-2 text-xs leading-relaxed text-amber-200">
                  {castError}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 gap-6 p-6 md:grid-cols-[190px_1fr]">
              <div className="flex flex-col items-center">
                <div className="flex h-[180px] w-[180px] items-center justify-center overflow-hidden rounded-xl bg-white p-2">
                  {qrDataUrl ? (
                    <img src={qrDataUrl} alt={`QR code TV ${roomId}`} className="h-full w-full object-contain" />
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
                    className="rounded-md p-1 text-[#A1A1AA] hover:bg-[#262932] hover:text-white cursor-pointer"
                    title="Générer un nouveau code"
                    aria-label="Générer un nouveau code"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="flex flex-col justify-between space-y-4">
                <div>
                  <h3 className="text-sm font-semibold text-white">
                    Navigateur de la Smart TV (Wi-Fi)
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#A1A1AA]">
                    Ouvrez ce lien sur la TV (Samsung, LG, Android TV, tablette) pour synchroniser les paroles et partitions en Wi-Fi.
                  </p>
                  <div className="mt-2.5 flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={activeUrl}
                      className="min-w-0 flex-1 rounded-lg border border-[#2C303B] bg-[#0E0F12] px-3 py-2 font-mono text-xs text-[#E4E4E7] outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleCopy}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#343946] bg-[#1C1F26] px-3 py-2 text-xs font-medium text-white hover:bg-[#262A34] whitespace-nowrap shrink-0 cursor-pointer"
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
                      <span>Adresse Wi-Fi locale ({lanAddresses[0]})</span>
                    </label>
                  )}
                </div>

                <div className="border-t border-[#262932] pt-4">
                  <a
                    href={localTvPath}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[#343946] bg-[#1C1F26] px-4 py-2 text-sm font-medium text-white hover:bg-[#262A34] whitespace-nowrap"
                  >
                    <ExternalLink className="h-4 w-4 text-amber-400" />
                    <span>Ouvrir la fenêtre TV plein écran</span>
                  </a>
                </div>
              </div>
            </div>
          </>
        ) : (
          <div className="grid grid-cols-1 gap-6 p-6 md:grid-cols-[190px_1fr]">
            <div className="flex flex-col items-center">
              <div className="flex h-[180px] w-[180px] items-center justify-center overflow-hidden rounded-xl bg-white p-2">
                {qrDataUrl ? (
                  <img src={qrDataUrl} alt={`QR code mobile ${roomId}`} className="h-full w-full object-contain" />
                ) : (
                  <Smartphone className="h-10 w-10 text-zinc-400" />
                )}
              </div>
              <span className="mt-3 font-mono text-sm font-semibold tracking-wider text-amber-400">
                {roomId}
              </span>
            </div>

            <div className="flex flex-col justify-between space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-white">
                  Pilotez depuis votre smartphone
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#A1A1AA]">
                  Scannez ce QR code avec l’appareil photo de votre téléphone pour contrôler Lecture/Pause, la vitesse, les lignes/pages et les morceaux de votre Setlist à distance.
                </p>

                <div className="mt-3 flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={activeUrl}
                    className="min-w-0 flex-1 rounded-lg border border-[#2C303B] bg-[#0E0F12] px-3 py-2 font-mono text-xs text-[#E4E4E7] outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#343946] bg-[#1C1F26] px-3 py-2 text-xs font-medium text-white hover:bg-[#262A34] whitespace-nowrap shrink-0 cursor-pointer"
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
                    <span>Adresse Wi-Fi locale ({lanAddresses[0]})</span>
                  </label>
                )}
              </div>

              <a
                href={localRemotePath}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-semibold text-[#0E0F12] hover:bg-amber-400 whitespace-nowrap"
              >
                <ExternalLink className="h-4 w-4" />
                <span>Tester la télécommande mobile</span>
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
