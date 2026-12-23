import React, { useState } from 'react';
import { Download, Monitor, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={`inline-flex items-center gap-2 rounded-lg border border-[#343946] bg-[#1C1F26] text-[#E4E4E7] hover:bg-[#262A34] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          compact ? 'px-3 py-1.5 text-xs font-medium' : 'px-3.5 py-2 text-xs font-medium'
        }`}
        title="Installer Téléprompteur Pro sur votre ordinateur"
      >
        <Download className="w-3.5 h-3.5 text-amber-400" />
        <span>Installer sur PC</span>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className={`inline-flex items-center gap-2 rounded-lg border border-[#2C303B] bg-[#16181D] text-[#A1A1AA] hover:text-[#F4F4F5] hover:border-[#3A3F4D] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          compact ? 'px-2.5 py-1.5 text-xs font-medium' : 'px-3 py-2 text-xs font-medium'
        }`}
        title="Installer l’application sur votre ordinateur ou tablette"
      >
        <Monitor className="w-3.5 h-3.5" />
        <span>Application bureau</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-[#262932] bg-[#16181D] p-6 text-[#F4F4F5] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-lg font-semibold text-white">Installer Téléprompteur Pro</h3>
                <p className="mt-1 text-sm text-[#A1A1AA]">
                  Utilisez l’application hors ligne comme un logiciel natif sur votre ordinateur.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="rounded-lg p-1.5 text-[#A1A1AA] hover:bg-[#262932] hover:text-white cursor-pointer"
                aria-label="Fermer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <div className="mt-5 space-y-3 text-sm text-[#D4D4D8]">
                <div className="flex items-start gap-3">
                  <Share className="w-4 h-4 mt-0.5 text-amber-400 shrink-0" />
                  <p>1. Touchez le bouton <strong>Partager</strong> dans Safari.</p>
                </div>
                <p className="pl-7">2. Sélectionnez <strong>Sur l’écran d’accueil</strong>.</p>
              </div>
            ) : (
              <div className="mt-5 space-y-3 text-sm text-[#D4D4D8]">
                <p>
                  <strong className="text-white">Windows (Chrome ou Edge) :</strong> cliquez sur l’icône d’installation située à droite de la barre d’adresse, puis validez <strong>Installer</strong>.
                </p>
                <p>
                  <strong className="text-white">Avantage :</strong> lancement depuis le menu Démarrer, plein écran sans barre de navigateur et bibliothèque disponible même sans connexion.
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-6 w-full rounded-lg bg-[#F4F4F5] py-2.5 text-sm font-semibold text-[#0E0F12] hover:bg-white transition-colors cursor-pointer"
            >
              Compris
            </button>
          </div>
        </div>
      )}
    </>
  );
};
