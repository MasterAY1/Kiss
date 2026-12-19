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
  onQuickAdd: (id: VarietyId, packSize: PackSize) => void;
}

export function Hero3DStage({
  activeVariety,
  activePackSize,
  exploded = false,
  stageBridgeRef,
  onSelectVariety,
  onSelectPackSize,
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

  return (
    <section
      id="discover"
      data-testid="hero-3d-stage"
      data-active-variety={activeVariety}
      data-pack-size={activePackSize}
      data-pack-exploded={exploded ? 'true' : 'false'}
      className="relative flex min-h-[100svh] w-full flex-col justify-between overflow-hidden pt-16 select-none lg:block lg:h-screen lg:min-h-[720px] lg:max-h-[1080px] lg:pt-0"
      style={{
        background: `radial-gradient(ellipse 46% 62% at 22% 48%, rgba(114, 14, 34, 0.42) 0%, transparent 72%), radial-gradient(ellipse 48% 58% at 84% 52%, rgba(16, 46, 102, 0.44) 0%, transparent 72%), linear-gradient(115deg, #27050c 0%, #19050b 38%, #0d0d1d 72%, #071226 100%)`,
      }}
    >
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
              className="animate-hero-fade mt-1.5 text-[13px] leading-relaxed text-[#F5EFE6]/72 lg:max-w-[270px] lg:text-[14px]"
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
              className="inline-flex items-center gap-1 rounded-full border border-white/14 bg-[#14040a]/72 p-1 backdrop-blur-md"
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
                        : 'text-[#F5EFE6]/72 hover:text-white'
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
              className="group inline-flex min-h-[44px] items-center gap-3 rounded-full border border-[#E0C38A]/55 bg-[#19050b]/70 px-6 py-2.5 text-[11.5px] font-medium tracking-[0.16em] uppercase text-[#F8E7C2] backdrop-blur-md transition-all duration-300 hover:border-[#E0C38A] hover:bg-[#E0C38A] hover:text-[#1D0C05] cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#E0C38A]"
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

      {/* Subtle Editorial Legibility Vignettes */}
      <div
        aria-hidden="true"
        className="pointer-events-none hidden lg:block absolute inset-y-0 left-0 z-20 w-[32%] bg-gradient-to-r from-[#170309]/68 via-[#170309]/18 to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-20 bg-gradient-to-t from-[#080d1d]/75 via-[#080d1d]/22 to-transparent"
      />

      {/* Sleek Bottom-Right Glassmorphic Variety Switcher (No Numbers) */}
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
                    className={`min-h-[40px] rounded-xl border px-1.5 py-2 text-[9.5px] tracking-[0.06em] uppercase backdrop-blur-md transition-all duration-300 cursor-pointer whitespace-nowrap sm:min-h-[42px] sm:px-4 sm:text-[11px] sm:tracking-[0.13em] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E0C38A] ${
                      isActive
                        ? 'border-[#E0C38A]/75 bg-[#121629]/82 font-semibold text-[#F8E7C2] shadow-[0_0_24px_rgba(224,195,138,0.16)]'
                        : 'border-white/14 bg-[#0b1020]/58 font-medium text-[#F5EFE6]/70 hover:border-white/32 hover:text-white'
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
              onClick={handleToggleAudio}
              aria-label={audioOn ? 'Mute ambient sound' : 'Play ambient sound'}
              aria-pressed={audioOn}
              className="hidden sm:inline-flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-xl border border-white/14 bg-[#0b1020]/58 text-[#F5EFE6]/65 backdrop-blur-md transition-colors hover:border-white/30 hover:text-[#F6E4BE] cursor-pointer"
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
