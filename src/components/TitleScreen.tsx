import React, { useState } from 'react';
import {
  Compass,
  FolderOpen,
  Maximize2,
  Play,
  Plus,
  RotateCcw,
  RotateCw,
  ScrollText,
  Settings,
  Trash2,
  X,
} from 'lucide-react';
import { BIOME_LABELS } from '../game/constants';
import { getText } from '../game/i18n';
import { GameLanguage, GraphicsQuality, WorldSaveMeta } from '../game/types';

interface TitleScreenProps {
  hasSave: boolean;
  savedWorlds: WorldSaveMeta[];
  graphics: GraphicsQuality;
  language: GameLanguage;
  isRotated: boolean;
  onStartNew: (name?: string) => void;
  onContinue: (slotId?: string) => void;
  onDeleteWorld: (slotId: string) => void;
  onOpenSettings: () => void;
  onChangeGraphics: (q: GraphicsQuality) => void;
  onToggleRotate: () => void;
  onFullscreenLandscape: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  hasSave,
  savedWorlds,
  graphics,
  language,
  isRotated,
  onStartNew,
  onContinue,
  onDeleteWorld,
  onOpenSettings,
  onChangeGraphics,
  onToggleRotate,
  onFullscreenLandscape,
}) => {
  const t = getText(language);
  const [drawer, setDrawer] = useState<'none' | 'worlds' | 'credits'>('none');
  const [newWorldName, setNewWorldName] = useState('');

  return (
    <div
      className="absolute inset-0 z-40 flex flex-col items-center justify-center p-4 sm:p-6 pointer-events-none"
      dir={language === 'ar' ? 'rtl' : 'ltr'}
    >
      {/* Atmospheric warm-dark vignette letting the live outpost world shine behind */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(20,15,10,0.32)_0%,rgba(10,12,16,0.82)_100%)]" />

      {/* Main Carved Emblem & Action Stack */}
      <div className="relative z-10 flex flex-col items-center text-center max-w-xl w-full pointer-events-auto wr-pop-in">
        {/* Brass Frontier Crest */}
        <div className="flex items-center gap-2.5 mb-2">
          <span className="h-[2px] w-8 bg-gradient-to-r from-transparent to-[#c69138]" />
          <Compass className="w-5 h-5 text-[#f0ca78] drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]" />
          <span className="text-[11px] font-bold tracking-[0.2em] uppercase text-[#f0ca78] drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]">
            {t.subtitle}
          </span>
          <span className="h-[2px] w-8 bg-gradient-to-l from-transparent to-[#c69138]" />
        </div>

        <h1
          className="font-display text-5xl sm:text-7xl font-extrabold tracking-tight text-[#f7ebd1]"
          style={{
            textShadow: '0 4px 0 #3b2611, 0 8px 26px rgba(0,0,0,0.85)',
          }}
        >
          WILDREACH
        </h1>

        <p className="mt-2 text-xs sm:text-sm text-[#e0d3ba]/90 max-w-md leading-relaxed drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]">
          {t.tagline}
        </p>

        {/* Primary Menu Buttons */}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          {hasSave ? (
            <>
              <button
                onClick={() => onContinue(savedWorlds[0]?.slotId)}
                className="wr-btn-brass flex items-center gap-2 px-7 py-2.5 text-sm cursor-pointer whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-current" />
                {t.continueWorld}
              </button>
              <button
                onClick={() => onStartNew()}
                className="wr-btn-iron flex items-center gap-2 px-5 py-2.5 text-sm font-semibold cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4" />
                {t.newWorld}
              </button>
            </>
          ) : (
            <button
              onClick={() => onStartNew()}
              className="wr-btn-brass flex items-center gap-2 px-9 py-3 text-sm cursor-pointer whitespace-nowrap"
            >
              <Play className="w-4 h-4 fill-current" />
              {t.play}
            </button>
          )}
        </div>

        {/* Secondary Wooden Command Strip */}
        <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
          <button
            onClick={() => setDrawer('worlds')}
            className="wr-btn-iron flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            <FolderOpen className="w-3.5 h-3.5 text-[#f0ca78]" />
            {t.worlds}
            {savedWorlds.length > 0 && (
              <span className="font-mono-num text-[10px] text-[#f0ca78]">({savedWorlds.length})</span>
            )}
          </button>
          <button
            onClick={onOpenSettings}
            className="wr-btn-iron flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            <Settings className="w-3.5 h-3.5 text-[#f0ca78]" />
            {t.settings}
          </button>
          <button
            onClick={() => setDrawer('credits')}
            className="wr-btn-iron flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            <ScrollText className="w-3.5 h-3.5 text-[#f0ca78]" />
            {t.credits}
          </button>
        </div>

        {/* Bottom Display / Orientation Strip */}
        <div className="mt-4 wr-panel-iron wr-rivets px-3 py-1.5 flex flex-wrap items-center justify-center gap-2 text-[11px]">
          <div className="flex items-center gap-1.5">
            <span className="text-[#a89a81] font-semibold">{t.graphics}</span>
            <div className="flex items-center gap-1">
              {(['low', 'medium', 'high'] as GraphicsQuality[]).map((q) => (
                <button
                  key={q}
                  onClick={() => onChangeGraphics(q)}
                  className={`px-2.5 py-1 font-semibold capitalize cursor-pointer whitespace-nowrap ${
                    graphics === q ? 'wr-tab-active' : 'wr-tab'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          <span className="hidden sm:inline text-[#4e3826]">|</span>

          <button
            onClick={onToggleRotate}
            className={`flex items-center gap-1 px-2.5 py-1 font-semibold cursor-pointer whitespace-nowrap ${
              isRotated ? 'wr-btn-brass text-[11px]' : 'wr-btn-iron text-[11px]'
            }`}
          >
            <RotateCw className="w-3 h-3" />
            {isRotated ? t.exitRotate : t.rotate}
          </button>

          <button
            onClick={onFullscreenLandscape}
            className="wr-btn-iron flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold cursor-pointer whitespace-nowrap"
          >
            <Maximize2 className="w-3 h-3" />
            {t.fullscreen}
          </button>
        </div>

        <p className="mt-3 text-[11px] text-[#d6c8ad]/80 drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]">
          {t.controlsHint}
        </p>
      </div>

      {/* Saved Worlds Drawer */}
      {drawer === 'worlds' && (
        <div className="absolute inset-0 z-20 flex items-center justify-center p-4 bg-black/60 pointer-events-auto">
          <div className="wr-panel wr-rivets w-full max-w-md max-h-[85%] flex flex-col wr-pop-in">
            <div className="flex items-center justify-between px-4 py-2.5 border-b-2 border-[#4e3826] bg-[#1a130e]/90">
              <h2 className="font-display text-base font-bold text-[#f4dfb1] flex items-center gap-2">
                <FolderOpen className="w-4 h-4 text-[#f0ca78]" />
                {t.worlds}
              </h2>
              <button
                onClick={() => setDrawer('none')}
                className="wr-btn-iron w-7 h-7 flex items-center justify-center cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 overflow-y-auto wr-scroll space-y-2">
              {savedWorlds.length === 0 ? (
                <p className="text-xs text-[#a89a81] text-center py-6">{t.noWorlds}</p>
              ) : (
                savedWorlds.map((w) => (
                  <div
                    key={w.slotId}
                    className="wr-panel-inset p-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#f4e8cd] truncate">{w.name}</p>
                      <p className="text-[10px] font-mono-num text-[#a89a81]">
                        {t.day} {w.day} · {BIOME_LABELS[w.biome] || w.biome} · {t.level} {w.level || 1}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => {
                          setDrawer('none');
                          onContinue(w.slotId);
                        }}
                        className="wr-btn-brass px-3 py-1 text-[11px] cursor-pointer"
                      >
                        {t.load}
                      </button>
                      <button
                        onClick={() => onDeleteWorld(w.slotId)}
                        className="wr-btn-danger w-7 h-7 flex items-center justify-center cursor-pointer"
                        title={t.delete}
                        aria-label={t.delete}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}

              <div className="pt-2 border-t border-[#4e3826]/70 flex items-center gap-2">
                <input
                  value={newWorldName}
                  onChange={(e) => setNewWorldName(e.target.value)}
                  placeholder={t.worldNamePlaceholder}
                  maxLength={28}
                  className="flex-1 wr-panel-inset px-2.5 py-1.5 text-xs text-[#f4e8cd] placeholder:text-[#7c6e58] focus:outline-none focus:border-[#c69138]"
                />
                <button
                  onClick={() => {
                    setDrawer('none');
                    onStartNew(newWorldName || undefined);
                    setNewWorldName('');
                  }}
                  className="wr-btn-brass flex items-center gap-1 px-3 py-1.5 text-[11px] cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {t.createWorld}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Credits Modal */}
      {drawer === 'credits' && (
        <div className="absolute inset-0 z-20 flex items-center justify-center p-4 bg-black/60 pointer-events-auto">
          <div className="wr-panel wr-rivets w-full max-w-sm wr-pop-in">
            <div className="flex items-center justify-between px-4 py-2.5 border-b-2 border-[#4e3826] bg-[#1a130e]/90">
              <h2 className="font-display text-base font-bold text-[#f4dfb1] flex items-center gap-2">
                <ScrollText className="w-4 h-4 text-[#f0ca78]" />
                {t.credits}
              </h2>
              <button
                onClick={() => setDrawer('none')}
                className="wr-btn-iron w-7 h-7 flex items-center justify-center cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-2.5 text-xs text-[#d6c8ad] text-center">
              <p className="font-display text-xl font-bold text-[#f0ca78]">WILDREACH</p>
              <p>A handcrafted 2D survival sandbox adventure featuring 5 biomes, procedural pixel-art terrain, skeletal animation, crafting, fortification building, and territory claims.</p>
              <div className="wr-panel-inset p-2.5 text-[11px] font-mono-num text-[#a89a81] space-y-1">
                <p>Engine: HTML5 Canvas 2D + TypeScript</p>
                <p>Audio: Procedural Web Audio Synth</p>
                <p>Saves: Local Device Storage</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
