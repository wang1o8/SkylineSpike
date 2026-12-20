import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { AnimationLabTab } from './components/AnimationLabTab.tsx';
import { Arena25dTab } from './components/Arena25dTab.tsx';
import { ArtLabTab } from './components/ArtLabTab.tsx';
import { VfxStudioTab } from './components/VfxStudioTab';
import './index.css';
import { ALL_CHARACTERS } from './game/characters';
import { auditVfxRegistry } from './game/skillVfx';

// Run VFX registry audit automatically in DEV mode
if (import.meta.env.DEV) {
  const externalRanks = Object.fromEntries(
    ALL_CHARACTERS.map((c) => [c.id, c.rarity ?? 'C'])
  );
  const report = auditVfxRegistry(externalRanks);
  if (!report.ok) {
    console.error('[VFX AUDIT FAILED]', report.errors);
  }
}

// Suppress harmless ResizeObserver loop notifications
window.addEventListener('error', (e) => {
  if (e.message?.includes('ResizeObserver loop')) {
    e.stopImmediatePropagation();
    e.preventDefault();
  }
});

const devPreviewParam =
  import.meta.env.DEV && typeof window !== 'undefined'
    ? new URLSearchParams(window.location.search).get('devPreview')
    : null;

function DevStyleLabPreview() {
  const [selectedId, setSelectedId] = useState(ALL_CHARACTERS[0]?.id ?? 'nishikawa');
  const tunedChar = ALL_CHARACTERS.find((c) => c.id === selectedId) ?? ALL_CHARACTERS[0];
  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-white">
      <VfxStudioTab appearanceOverrides={{}}
        selectedId={selectedId}
        onSelectCharacter={setSelectedId}
        tunedChar={tunedChar}
      />
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  devPreviewParam === 'arena25d' ? (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-white">
      <Arena25dTab />
    </div>
  ) : devPreviewParam && /^(vfxlab|stylelab|basevfx|charvfx)/.test(devPreviewParam) ? (
    <DevStyleLabPreview />
  ) : devPreviewParam === 'artlab' ? (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-white">
      <ArtLabTab />
    </div>
  ) : devPreviewParam === 'anim_stage' ||
    devPreviewParam === 'anim_sheet1' ||
    devPreviewParam === 'anim_sheet2' ||
    devPreviewParam === 'anim_sheet3' ||
    devPreviewParam === 'anim_sheet4' ||
    devPreviewParam === 'anim_sheet5' ||
    devPreviewParam === 'anim_sheet6' ? (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-white">
      <AnimationLabTab
        initialBoardId={
          devPreviewParam === 'anim_sheet2'
            ? 'sheet02'
            : devPreviewParam === 'anim_sheet3'
              ? 'sheet03'
              : devPreviewParam === 'anim_sheet4'
                ? 'sheet04'
                : devPreviewParam === 'anim_sheet5'
                  ? 'sheet05'
                  : devPreviewParam === 'anim_sheet6'
                    ? 'sheet06'
                    : 'sheet01'
        }
        initialViewMode={devPreviewParam === 'anim_stage' ? 'stage' : 'sheet'}
      />
    </div>
  ) : (
    <App />
  )
);

// Register app-shell service worker so PWA install prompt works in both preview and production
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Ignore registration failure in restricted environments
    });
  });
}
