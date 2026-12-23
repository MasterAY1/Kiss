import { Globe2 } from 'lucide-react';
import { SUSTAINABILITY_PILLARS } from '../data/products';
import { Reveal, SplitWords } from './Reveal';

interface SustainabilitySectionProps {
  onOpenOrder: () => void;
}

export function SustainabilitySection({ onOpenOrder }: SustainabilitySectionProps) {
  return (
    <section
      id="sustainability"
      className="relative border-t border-white/[0.08] bg-[#160408] py-16 sm:py-24 lg:py-32"
    >
      <div className="mx-auto max-w-[1320px] px-5 sm:px-6 lg:px-12">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-end lg:gap-12">
          <div className="lg:col-span-8">
            <Reveal delayMs={0} distancePx={16}>
              <p className="text-xs font-medium tracking-[0.2em] uppercase text-[#E0C38A]">
                People &amp; Planet
              </p>
            </Reveal>
            <SplitWords
              text="Care that reaches far beyond the bedroom"
              as="h2"
              className="mt-3 font-serif text-[clamp(2rem,4vw,3.5rem)] font-normal leading-[1.08] text-[#FBF6F0]"
              baseDelayMs={70}
              staggerMs={50}
            />
            <Reveal delayMs={230} distancePx={18}>
              <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-[#F5EFE6]/74">
                KISS is created by dKT International, a nonprofit organization. Every box sold
                helps fund reproductive health education, ethical rubber farming, and safe
                contraception in more than 60 countries.
              </p>
            </Reveal>
          </div>

          <Reveal delayMs={250} distancePx={18} className="lg:col-span-4 lg:flex lg:justify-end">
            <div className="flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={onOpenOrder}
                className="gold-cta-glow inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full px-6 py-3 text-xs font-semibold tracking-[0.14em] uppercase text-[#201007] transition-all cursor-pointer whitespace-nowrap"
              >
                <span>Order Discreetly</span>
              </button>
            </div>
          </Reveal>
        </div>

        {/* 3 Pillars */}
        <div className="mt-12 grid grid-cols-1 gap-8 border-t border-white/[0.08] pt-10 md:grid-cols-3 lg:mt-16 lg:pt-12">
          {SUSTAINABILITY_PILLARS.map((pillar, idx) => (
            <Reveal key={pillar.id} delayMs={idx * 100} distancePx={24}>
              <div className="flex flex-col justify-between">
                <div>
                  <div className="border-b border-white/[0.08] pb-3.5">
                    <span className="text-xs font-medium tracking-[0.12em] uppercase text-[#E0C38A]">
                      {pillar.metric}
                    </span>
                  </div>
                  <h3 className="mt-4 font-serif text-2xl font-medium text-[#FBF6F0]">
                    {pillar.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-[#F5EFE6]/72">
                    {pillar.description}
                  </p>
                </div>
              </div>
            </Reveal>
          ))}
        </div>

        {/* Plain Packaging Delivery Note */}
        <Reveal delayMs={180} distancePx={24}>
          <div className="mt-12 flex flex-col items-start justify-between gap-5 border border-white/10 bg-[#1E060C] p-6 sm:p-8 md:flex-row md:items-center lg:mt-16 lg:p-10">
            <div className="flex items-start gap-4">
              <Globe2 className="mt-1 h-6 w-6 shrink-0 text-[#E0C38A]" />
              <div>
                <h3 className="font-serif text-2xl text-[#FBF6F0]">
                  Delivered in plain packaging
                </h3>
                <p className="mt-1.5 text-sm text-[#F5EFE6]/72">
                  Every online order ships in an unmarked recyclable kraft box with no brand names
                  on the outside. Free shipping on orders over $15.
                </p>
              </div>
            </div>
            <span className="font-mono text-xs tracking-[0.14em] uppercase text-[#E0C38A]">
              Unmarked Parcel · 48h Dispatch
            </span>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
