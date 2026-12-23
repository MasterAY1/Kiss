import { ArrowRight, Volume2, VolumeX } from 'lucide-react';
import { type MutableRefObject, useEffect, useRef, useState } from 'react';
import { PRODUCTS, type VarietyId } from '../data/products';
import { KissStageScene } from '../three/KissStageScene';
import { ambientAudio } from '../utils/ambientAudio';
import { getVarietyIndex, stepVariety, type PackSize } from '../utils/carouselLogic';

export interface HeroStageBridge {
  applyRemoteTilt: (
    pitchRad: number,
    rollRad: number,
    normX: number,
    normY: number,
  ) => void;
  applyRemoteDrag: (dx: number, dy: number) => void;
  recenterRemote: () => void;
}

interface Hero3DStageProps {
  activeVariety: VarietyId;
  activePackSize: PackSize;
  exploded?: boolean;
  stageBridgeRef?: MutableRefObject<HeroStageBridge | null>;
  onSelectVariety: (id: VarietyId) => void;
  onSelectPackSize: (packSize: PackSize) => void;
  onToggleExploded?: () => void;
  onQuickAdd: (id: VarietyId, packSize: PackSize) => void;
}

export function Hero3DStage({
  activeVariety,
  activePackSize,
  exploded = false,
  stageBridgeRef,
  onSelectVariety,
  onSelectPackSize,
  onToggleExploded,
  onQuickAdd,
}: Hero3DStageProps) {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<KissStageScene | null>(null);
  const selectCallbackRef = useRef(onSelectVariety);
  selectCallbackRef.current = onSelectVariety;
  const selectPackSizeCallbackRef = useRef(onSelectPackSize);
  selectPackSizeCallbackRef.current = onSelectPackSize;

  const [audioOn, setAudioOn] = useState(false);
  const [webglError, setWebglError] = useState(false);

  const activeProduct =
    PRODUCTS.find((p) => p.id === activeVariety) ?? PRODUCTS[0];
  const activePrice =
    activePackSize === '12-pack'
      ? activeProduct.price12Pack
      : activeProduct.price3Pack;

  // Mount Three.js WebGL stage once inside isolated ref container
  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    try {
      const stage = new KissStageScene(
        mountEl,
        {
          activeVariety,
          activePackSize,
          layoutMode: 'carousel',
          exploded,
          zoomed: false,
          resetCounter: 0,
        },
        {
          onSelectVariety: (id) => {
            selectCallbackRef.current(id);
          },
          onSelectPackSize: (size) => {
            selectPackSizeCallbackRef.current(size);
          },
        },
      );
      sceneRef.current = stage;
      if (stageBridgeRef) {
        stageBridgeRef.current = {
          applyRemoteTilt: (pitchRad, rollRad, normX, normY) => {
            stage.applyRemoteTilt(pitchRad, rollRad, normX, normY);
          },
          applyRemoteDrag: (dx, dy) => {
            stage.applyRemoteDrag(dx, dy);
          },
          recenterRemote: () => {
            stage.recenterRemote();
          },
        };
      }
    } catch {
      setWebglError(true);
    }

    return () => {
      if (stageBridgeRef) stageBridgeRef.current = null;
      sceneRef.current?.dispose();
      sceneRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Push active variety, pack size, and remote open/close transitions smoothly into the 3D engine
  useEffect(() => {
    sceneRef.current?.updateState({
      activeVariety,
      activePackSize,
      layoutMode: 'carousel',
      exploded,
      zoomed: false,
      resetCounter: 0,
    });
  }, [activeVariety, activePackSize, exploded]);

  useEffect(() => {
    ambientAudio.playVarietyChime(getVarietyIndex(activeVariety));
  }, [activeVariety]);

  // Subtle arrow-key variety switching
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key === 'ArrowRight') {
        selectCallbackRef.current(stepVariety(activeVariety, 1));
      } else if (e.key === 'ArrowLeft') {
        selectCallbackRef.current(stepVariety(activeVariety, -1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeVariety]);

  const handleToggleAudio = () => {
    const enabled = ambientAudio.toggle();
    setAudioOn(enabled);
  };

  const heroBackdrops: Record<VarietyId, { gradient: string; leftVignette: string; bottomVignette: string }> = {
    'classic-red': {
      gradient:
        'radial-gradient(ellipse 56% 68% at 24% 48%, rgba(146, 16, 40, 0.56) 0%, transparent 72%), radial-gradient(ellipse 50% 60% at 78% 50%, rgba(102, 14, 34, 0.44) 0%, transparent 74%), linear-gradient(120deg, #2d050e 0%, #1a0409 46%, #11030a 100%)',
      leftVignette: 'linear-gradient(90deg, rgba(24, 3, 9, 0.72) 0%, rgba(24, 3, 9, 0.18) 65%, transparent 100%)',
      bottomVignette: 'linear-gradient(0deg, rgba(16, 2, 6, 0.8) 0%, rgba(16, 2, 6, 0.22) 60%, transparent 100%)',
    },
    'ultra-thin': {
      gradient:
        'radial-gradient(ellipse 58% 68% at 28% 46%, rgba(168, 122, 42, 0.48) 0%, transparent 72%), radial-gradient(ellipse 52% 62% at 76% 48%, rgba(126, 86, 26, 0.42) 0%, transparent 74%), linear-gradient(120deg, #2a1c08 0%, #1a1105 48%, #100a03 100%)',
      leftVignette: 'linear-gradient(90deg, rgba(24, 15, 5, 0.72) 0%, rgba(24, 15, 5, 0.18) 65%, transparent 100%)',
      bottomVignette: 'linear-gradient(0deg, rgba(16, 10, 4, 0.8) 0%, rgba(16, 10, 4, 0.22) 60%, transparent 100%)',
    },
    ribbed: {
      gradient:
        'radial-gradient(ellipse 58% 70% at 26% 48%, rgba(26, 78, 178, 0.56) 0%, transparent 72%), radial-gradient(ellipse 52% 62% at 78% 50%, rgba(18, 52, 132, 0.48) 0%, transparent 74%), linear-gradient(120deg, #071538 0%, #06102b 48%, #04091b 100%)',
      leftVignette: 'linear-gradient(90deg, rgba(5, 11, 29, 0.74) 0%, rgba(5, 11, 29, 0.2) 65%, transparent 100%)',
      bottomVignette: 'linear-gradient(0deg, rgba(4, 9, 24, 0.82) 0%, rgba(4, 9, 24, 0.24) 60%, transparent 100%)',
    },
    scented: {
      gradient:
        'radial-gradient(ellipse 58% 70% at 26% 48%, rgba(154, 24, 112, 0.54) 0%, transparent 72%), radial-gradient(ellipse 52% 62% at 78% 50%, rgba(108, 16, 84, 0.46) 0%, transparent 74%), linear-gradient(120deg, #2b0622 0%, #1a0415 48%, #10030e 100%)',
      leftVignette: 'linear-gradient(90deg, rgba(22, 3, 18, 0.72) 0%, rgba(22, 3, 18, 0.2) 65%, transparent 100%)',
      bottomVignette: 'linear-gradient(0deg, rgba(16, 2, 14, 0.8) 0%, rgba(16, 2, 14, 0.22) 60%, transparent 100%)',
    },
  };

  const activeBackdrop = heroBackdrops[activeVariety];

  return (
    <section
      id="discover"
      data-testid="hero-3d-stage"
      data-active-variety={activeVariety}
      data-hero-theme={activeVariety}
      data-pack-size={activePackSize}
      data-pack-exploded={exploded ? 'true' : 'false'}
      className="relative flex min-h-[100svh] w-full flex-col justify-between overflow-hidden pt-16 select-none lg:block lg:h-screen lg:min-h-[720px] lg:max-h-[1080px] lg:pt-0"
      style={{
        backgroundColor: activeProduct.palette.bgTopHex,
        transition: 'background-color 700ms cubic-bezier(0.16, 1, 0.3, 1)',
      }}
    >
      {/* Smooth Per-Variety Studio Backdrop Crossfade Layers */}
      {PRODUCTS.map((product) => {
        const isCurrent = product.id === activeVariety;
        return (
          <div
            key={product.id}
            aria-hidden="true"
            data-testid={`hero-backdrop-${product.id}`}
            data-active={isCurrent ? 'true' : 'false'}
            className={`pointer-events-none absolute inset-0 z-0 transition-opacity duration-700 ease-out ${
              isCurrent ? 'opacity-100' : 'opacity-0'
            }`}
            style={{ background: heroBackdrops[product.id].gradient }}
          />
        );
      })}

      {/* Sculpted Glass KISS Wordmark + Clean Editorial Typography */}
      <div className="relative z-30 px-5 pt-5 pb-1 text-center lg:pointer-events-none lg:absolute lg:inset-y-0 lg:left-0 lg:flex lg:flex-col lg:justify-center lg:px-12 lg:pt-10 lg:pb-16 lg:text-left">
        <div className="mx-auto max-w-[340px] lg:mx-0 lg:max-w-[310px]">
          <h1
            className="glass-wordmark font-sans text-[clamp(3.4rem,13vw,5.75rem)] font-semibold leading-[0.94] tracking-[0.06em] uppercase"
            aria-label="KISS by dKT International"
          >
            KISS
          </h1>

          <div key={activeVariety} className="mt-3 lg:mt-4">
            <p
              className="animate-hero-fade font-sans text-[16.5px] font-normal leading-snug text-[#FBF6F0]/92 lg:text-[19.5px]"
              style={{ animationDelay: '60ms' }}
            >
              The Art of Smooth Pleasure.
            </p>
            <p
              className="animate-hero-fade mt-1.5 text-[13px] leading-relaxed text-[#F5EFE6]/76 lg:max-w-[270px] lg:text-[14px]"
              style={{ animationDelay: '160ms' }}
            >
              {activeProduct.name}. {activeProduct.subline}
            </p>
          </div>

          <div
            className="animate-hero-fade pointer-events-auto mt-5 flex flex-col items-center gap-3 lg:mt-7 lg:items-start"
            style={{ animationDelay: '240ms' }}
          >
            {/* Refined 3-Pack / 12-Pack Switcher */}
            <div
              role="radiogroup"
              aria-label="Hero pack size"
              className="inline-flex items-center gap-1 rounded-full border border-white/16 bg-black/45 p-1"
            >
              {(['3-pack', '12-pack'] as const).map((size) => {
                const selected = activePackSize === size;
                const label = size === '12-pack' ? '12-Pack' : '3-Pack';
                const price =
                  size === '12-pack'
                    ? activeProduct.price12Pack
                    : activeProduct.price3Pack;
                return (
                  <button
                    key={size}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => onSelectPackSize(size)}
                    className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3.5 text-[11px] font-medium tracking-[0.12em] uppercase transition-all duration-200 cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E0C38A] ${
                      selected
                        ? 'bg-[#E0C38A] font-semibold text-[#1D0B05]'
                        : 'text-[#F5EFE6]/74 hover:text-white'
                    }`}
                  >
                    <span>{label}</span>
                    <span className="font-mono text-[10.5px] opacity-80">
                      ${price.toFixed(2)}
                    </span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => onQuickAdd(activeVariety, activePackSize)}
              className="group inline-flex min-h-[44px] items-center gap-3 rounded-full border border-[#E0C38A]/58 bg-black/45 px-6 py-2.5 text-[11.5px] font-medium tracking-[0.16em] uppercase text-[#F8E7C2] transition-all duration-300 hover:border-[#E0C38A] hover:bg-[#E0C38A] hover:text-[#1D0C05] cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#E0C38A]"
            >
              <span>
                Shop {activeProduct.name} {activePackSize === '12-pack' ? '12-Pack' : '3-Pack'}
              </span>
              <span className="font-mono text-[11px] opacity-85">
                ${activePrice.toFixed(2)}
              </span>
              <ArrowRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-0.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Unobstructed Full-Bleed 3D Canvas Stage */}
      <div className="relative z-10 flex-1 min-h-[390px] w-full lg:absolute lg:inset-0 lg:min-h-0">
        <div
          ref={canvasMountRef}
          data-testid="webgl-canvas-mount"
          className="absolute inset-0 h-full w-full"
          aria-label={`KISS ${activeProduct.name} interactive 3D collection`}
        />

        {webglError && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#190409] px-6 text-center">
            <div className="max-w-md space-y-3 border border-white/10 bg-[#25070e] p-8">
              <p className="font-serif text-3xl text-[#F5EFE6]">KISS {activeProduct.name}</p>
              <p className="text-sm text-[#F5EFE6]/75">{activeProduct.subline}</p>
            </div>
          </div>
        )}
      </div>

      {/* Subtle Editorial Legibility Vignettes matching active variety */}
      <div
        aria-hidden="true"
        className="pointer-events-none hidden lg:block absolute inset-y-0 left-0 z-20 w-[32%]"
        style={{ background: activeBackdrop.leftVignette }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-20"
        style={{ background: activeBackdrop.bottomVignette }}
      />

      {/* Sleek Bottom-Right Variety Switcher (No Numbers) */}
      <div className="relative z-30 w-full px-3 pb-4 pt-2 lg:pointer-events-none lg:absolute lg:inset-x-0 lg:bottom-0 lg:px-12 lg:pb-8">
        <div className="mx-auto flex w-full max-w-[1340px] items-center justify-center lg:justify-end">
          <div className="pointer-events-auto flex w-full items-center justify-center gap-1.5 sm:w-auto sm:gap-2">
            <div
              role="tablist"
              aria-label="KISS product varieties"
              className="grid w-full grid-cols-4 gap-1.5 sm:flex sm:w-auto sm:items-center sm:gap-2"
            >
              {PRODUCTS.map((product) => {
                const isActive = product.id === activeVariety;
                const mobileCompactLabel =
                  product.id === 'ribbed' ? 'Ribbed' : product.shortLabel;
                return (
                  <button
                    key={product.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => onSelectVariety(product.id)}
                    className={`min-h-[40px] rounded-xl border px-1.5 py-2 text-[9.5px] tracking-[0.06em] uppercase transition-all duration-300 cursor-pointer whitespace-nowrap sm:min-h-[42px] sm:px-4 sm:text-[11px] sm:tracking-[0.13em] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E0C38A] ${
                      isActive
                        ? 'border-[#E0C38A]/80 bg-black/68 font-semibold text-[#F8E7C2] shadow-[0_0_24px_rgba(224,195,138,0.18)]'
                        : 'border-white/15 bg-black/42 font-medium text-[#F5EFE6]/72 hover:border-white/35 hover:text-white'
                    }`}
                  >
                    <span className="sm:hidden">{mobileCompactLabel}</span>
                    <span className="hidden sm:inline">{product.shortLabel}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              data-testid="hero-open-pack-toggle"
              onClick={onToggleExploded}
              aria-pressed={exploded}
              className={`inline-flex h-[40px] sm:h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-xl border px-3 text-[10px] sm:text-[11px] font-medium tracking-[0.12em] uppercase transition-colors cursor-pointer whitespace-nowrap ${
                exploded
                  ? 'border-[#E0C38A]/80 bg-[#E0C38A] font-semibold text-[#1D0B05]'
                  : 'border-white/15 bg-black/48 text-[#F6E4BE] hover:border-[#E0C38A]/60 hover:text-white'
              }`}
            >
              <span>{exploded ? 'Close Pack' : 'Open Pack'}</span>
            </button>

            <button
              type="button"
              onClick={handleToggleAudio}
              aria-label={audioOn ? 'Mute ambient sound' : 'Play ambient sound'}
              aria-pressed={audioOn}
              className="hidden sm:inline-flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-xl border border-white/14 bg-black/48 text-[#F5EFE6]/65 transition-colors hover:border-white/30 hover:text-[#F6E4BE] cursor-pointer"
            >
              {audioOn ? (
                <Volume2 className="h-4 w-4 text-[#E0C38A]" />
              ) : (
                <VolumeX className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
