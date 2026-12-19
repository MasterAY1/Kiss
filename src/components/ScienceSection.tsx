import { ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { SCIENCE_LAYERS } from '../data/products';
import { Reveal, SplitWords } from './Reveal';

export function ScienceSection() {
  const [activeLayerId, setActiveLayerId] = useState(SCIENCE_LAYERS[0].id);
  const activeLayer =
    SCIENCE_LAYERS.find((layer) => layer.id === activeLayerId) ?? SCIENCE_LAYERS[0];

  return (
    <section
      id="science"
      className="relative border-t border-white/[0.08] bg-[#120306] py-16 sm:py-24 lg:py-32"
    >
      <div className="mx-auto max-w-[1320px] px-5 sm:px-6 lg:px-12">
        <div className="max-w-2xl">
          <Reveal delayMs={0} distancePx={16}>
            <p className="text-xs font-medium tracking-[0.2em] uppercase text-[#E0C38A]">
              How It Is Made
            </p>
          </Reveal>
          <SplitWords
            text="Made for comfort, tested for peace of mind"
            as="h2"
            className="mt-3 font-serif text-[clamp(2rem,4vw,3.5rem)] font-normal leading-[1.08] text-[#FBF6F0]"
            baseDelayMs={70}
            staggerMs={48}
          />
          <Reveal delayMs={240} distancePx={18}>
            <p className="mt-3 text-[15px] leading-relaxed text-[#F5EFE6]/72">
              Intimacy feels better when you do not have to second-guess protection. Here is what
              goes into every pack before it ever reaches you.
            </p>
          </Reveal>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-8 lg:mt-14 lg:grid-cols-12 lg:items-stretch lg:gap-10">
          {/* Interactive Layer Selector Column */}
          <Reveal delayMs={120} distancePx={26} className="lg:col-span-5">
            <div className="flex h-full flex-col divide-y divide-white/[0.08] border-y border-white/[0.08]">
              {SCIENCE_LAYERS.map((layer) => {
                const isSelected = layer.id === activeLayer.id;
                return (
                  <button
                    key={layer.id}
                    type="button"
                    onClick={() => setActiveLayerId(layer.id)}
                    aria-pressed={isSelected}
                    className={`flex w-full items-start justify-between gap-4 px-4 py-5 text-left transition-colors cursor-pointer sm:py-6 focus-visible:outline-2 focus-visible:outline-[#E0C38A] ${
                      isSelected
                        ? 'bg-[#250810] text-[#FBF6F0]'
                        : 'bg-transparent text-[#F5EFE6]/65 hover:bg-white/[0.02] hover:text-[#F5EFE6]'
                    }`}
                  >
                    <div>
                      <span className="text-[11px] font-medium tracking-[0.14em] uppercase text-[#E0C38A]">
                        {layer.category}
                      </span>
                      <h3 className="mt-1 font-serif text-xl font-medium sm:text-2xl">
                        {layer.title}
                      </h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#F5EFE6]/65">
                        {layer.summary}
                      </p>
                    </div>
                    <span className="shrink-0 font-mono text-sm font-medium text-[#E0C38A] tabular-nums">
                      {layer.metric}
                    </span>
                  </button>
                );
              })}
            </div>
          </Reveal>

          {/* Detailed Readout */}
          <Reveal delayMs={220} distancePx={26} className="lg:col-span-7 flex">
            <div className="flex w-full flex-col justify-between border border-white/10 bg-[#1B050B] p-6 sm:p-8 lg:p-12">
              <div key={activeLayer.id} className="animate-hero-fade">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-5">
                  <span className="text-xs font-medium tracking-[0.16em] uppercase text-[#E0C38A]">
                    {activeLayer.category}
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-xs text-[#F5EFE6]/72">
                    <ShieldCheck className="h-4 w-4 text-[#E0C38A]" />
                    <span>Certified to ISO 4074</span>
                  </span>
                </div>

                <div className="mt-8 flex flex-wrap items-baseline gap-3 sm:mt-10 sm:gap-4">
                  <span className="font-serif text-[clamp(3rem,6vw,5.25rem)] font-normal leading-none text-[#F6E4BE] tabular-nums">
                    {activeLayer.metric}
                  </span>
                  <span className="font-mono text-xs tracking-[0.12em] uppercase text-[#F5EFE6]/75 sm:text-sm">
                    {activeLayer.unit}
                  </span>
                </div>

                <h3 className="mt-5 font-serif text-2xl font-medium text-[#FBF6F0] sm:mt-6 sm:text-3xl">
                  {activeLayer.title}
                </h3>

                <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-[#F5EFE6]/78 sm:mt-4">
                  {activeLayer.detail}
                </p>
              </div>

              {/* Verified Benchmark Row */}
              <div className="mt-8 grid grid-cols-1 gap-5 border-t border-white/[0.08] pt-6 sm:mt-10 sm:grid-cols-3 sm:gap-6 sm:pt-8">
                <div>
                  <p className="font-mono text-2xl font-medium text-[#FBF6F0] tabular-nums">
                    18.0 L+
                  </p>
                  <p className="mt-1 text-xs text-[#F5EFE6]/62">
                    Air-burst volume minimum per batch
                  </p>
                </div>
                <div>
                  <p className="font-mono text-2xl font-medium text-[#FBF6F0] tabular-nums">
                    100%
                  </p>
                  <p className="mt-1 text-xs text-[#F5EFE6]/62">
                    Electronic pinhole check on every condom
                  </p>
                </div>
                <div>
                  <p className="font-mono text-2xl font-medium text-[#FBF6F0] tabular-nums">
                    5 Years
                  </p>
                  <p className="mt-1 text-xs text-[#F5EFE6]/62">
                    Sealed freshness shelf life
                  </p>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
