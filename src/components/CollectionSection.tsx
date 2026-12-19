import { ArrowUpRight, Check, ShoppingBag } from 'lucide-react';
import { useState } from 'react';
import { PRODUCTS, type ProductVariety, type VarietyId } from '../data/products';
import { Reveal, SplitWords } from './Reveal';

interface CollectionSectionProps {
  activeVariety: VarietyId;
  onInspectIn3D: (id: VarietyId) => void;
  onAddToCart: (id: VarietyId, packSize: '3-pack' | '12-pack') => void;
}

export function CollectionSection({
  activeVariety,
  onInspectIn3D,
  onAddToCart,
}: CollectionSectionProps) {
  const [selectedPackSize, setSelectedPackSize] = useState<'3-pack' | '12-pack'>('3-pack');
  const [recentlyAddedId, setRecentlyAddedId] = useState<VarietyId | null>(null);

  const handleAdd = (product: ProductVariety) => {
    onAddToCart(product.id, selectedPackSize);
    setRecentlyAddedId(product.id);
    window.setTimeout(() => {
      setRecentlyAddedId((prev) => (prev === product.id ? null : prev));
    }, 1500);
  };

  return (
    <section
      id="collection"
      className="relative border-t border-white/[0.08] bg-[#160408] py-16 sm:py-24 lg:py-32"
    >
      <div className="mx-auto max-w-[1320px] px-5 sm:px-6 lg:px-12">
        {/* Section Header + Pack Size Toggle */}
        <div className="flex flex-col justify-between gap-6 border-b border-white/[0.08] pb-10 lg:flex-row lg:items-end lg:gap-8 lg:pb-12">
          <div className="max-w-2xl">
            <Reveal delayMs={0} distancePx={16}>
              <p className="text-xs font-medium tracking-[0.2em] uppercase text-[#E0C38A]">
                The Collection
              </p>
            </Reveal>
            <SplitWords
              text="Four ways to feel closer"
              as="h2"
              className="mt-3 font-serif text-[clamp(2rem,4vw,3.5rem)] font-normal leading-[1.08] text-[#FBF6F0]"
              baseDelayMs={70}
              staggerMs={55}
            />
            <Reveal delayMs={220} distancePx={18}>
              <p className="mt-3 text-[15px] leading-relaxed text-[#F5EFE6]/72">
                Every KISS condom is made from natural rubber latex, individually checked for safety,
                and packed in recyclable paper cartons.
              </p>
            </Reveal>
          </div>

          {/* Interactive segmented pack-size toggle */}
          <Reveal delayMs={240} distancePx={18} className="w-full sm:w-auto">
            <div
              role="group"
              aria-label="Select pack size"
              className="inline-flex w-full items-center gap-1 rounded-lg border border-white/12 bg-[#22070E] p-1 sm:w-auto"
            >
              <button
                type="button"
                onClick={() => setSelectedPackSize('3-pack')}
                className={`flex-1 rounded-md px-5 py-2.5 text-xs font-semibold tracking-[0.12em] uppercase transition-colors cursor-pointer whitespace-nowrap sm:flex-none ${
                  selectedPackSize === '3-pack'
                    ? 'bg-[#E0C38A] text-[#1D0D05]'
                    : 'text-[#F5EFE6]/72 hover:text-white'
                }`}
              >
                3-Pack
              </button>
              <button
                type="button"
                onClick={() => setSelectedPackSize('12-pack')}
                className={`flex-1 rounded-md px-5 py-2.5 text-xs font-semibold tracking-[0.12em] uppercase transition-colors cursor-pointer whitespace-nowrap sm:flex-none ${
                  selectedPackSize === '12-pack'
                    ? 'bg-[#E0C38A] text-[#1D0D05]'
                    : 'text-[#F5EFE6]/72 hover:text-white'
                }`}
              >
                12-Pack
              </button>
            </div>
          </Reveal>
        </div>

        {/* 4 Variety Editorial Grid */}
        <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:mt-12 lg:grid-cols-4">
          {PRODUCTS.map((product, idx) => {
            const isSelected = product.id === activeVariety;
            const price =
              selectedPackSize === '12-pack'
                ? product.price12Pack
                : product.price3Pack;
            const justAdded = recentlyAddedId === product.id;

            return (
              <Reveal key={product.id} delayMs={idx * 90} distancePx={28} className="flex">
                <article
                  className={`group flex w-full flex-col justify-between border transition-colors duration-300 ${
                    isSelected
                      ? 'border-[#E0C38A]/55 bg-[#240810]'
                      : 'border-white/10 bg-[#1D060C] hover:border-white/25'
                  }`}
                >
                {/* Sculptural Packaging Swatch Visual */}
                <div className="p-5 pb-0 sm:p-6 sm:pb-0">
                  <div
                    className="relative flex h-52 flex-col justify-between overflow-hidden p-5 sm:h-56"
                    style={{
                      background: `linear-gradient(145deg, ${product.palette.primaryHex} 0%, ${product.palette.secondaryHex} 100%)`,
                    }}
                  >
                    <div className="flex items-start justify-between">
                      <span
                        className={`font-sans text-lg font-extrabold tracking-tight ${
                          product.id === 'ultra-thin' ? 'text-[#4A3413]' : 'text-white'
                        }`}
                      >
                        dkt
                      </span>
                      <span
                        className={`text-[11px] font-medium tracking-[0.12em] uppercase ${
                          product.id === 'ultra-thin'
                            ? 'text-[#4A3413]/75'
                            : 'text-white/75'
                        }`}
                      >
                        {product.shortLabel}
                      </span>
                    </div>

                    <div className="my-auto text-center">
                      <span
                        className={`font-serif text-6xl italic font-semibold tracking-tight ${
                          product.id === 'ultra-thin'
                            ? 'text-[#5A3F15]'
                            : 'text-[#FCF8F4]'
                        }`}
                      >
                        kiss
                      </span>
                    </div>

                    <div
                      className={`flex items-center justify-between text-[11px] font-medium ${
                        product.id === 'ultra-thin'
                          ? 'text-[#4A3413]/85'
                          : 'text-white/85'
                      }`}
                    >
                      <span>{product.specs.thicknessMm}</span>
                      <span>{selectedPackSize === '12-pack' ? '12 Condoms' : '3 Condoms'}</span>
                    </div>
                  </div>
                </div>

                {/* Product Editorial Details */}
                <div className="flex flex-1 flex-col justify-between p-5 sm:p-6">
                  <div>
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="font-serif text-2xl font-medium text-[#FBF6F0]">
                        {product.name}
                      </h3>
                      <span className="font-mono text-base font-medium text-[#E0C38A] tabular-nums">
                        ${price.toFixed(2)}
                      </span>
                    </div>

                    <p className="mt-2 text-xs text-[#F5EFE6]/60">
                      {product.specs.texture} · {product.specs.aroma}
                    </p>

                    <p className="mt-4 text-sm leading-relaxed text-[#F5EFE6]/76">
                      {product.description}
                    </p>

                    <dl className="mt-5 space-y-2 border-t border-white/[0.08] pt-4 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-[#F5EFE6]/55">Thickness</dt>
                        <dd className="font-mono text-[#F5EFE6]/90 tabular-nums">
                          {product.specs.thicknessMm}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-[#F5EFE6]/55">Width</dt>
                        <dd className="font-mono text-[#F5EFE6]/90 tabular-nums">
                          {product.specs.nominalWidthMm}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-[#F5EFE6]/55">Lubricant</dt>
                        <dd className="text-right text-[#F5EFE6]/90">{product.specs.lubrication}</dd>
                      </div>
                    </dl>
                  </div>

                  {/* Actions */}
                  <div className="mt-6 flex flex-col gap-2.5 pt-2">
                    <button
                      type="button"
                      onClick={() => handleAdd(product)}
                      className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#E0C38A] px-4 py-2.5 text-xs font-semibold tracking-[0.12em] uppercase text-[#1F0F06] transition-colors hover:bg-[#EDD4A0] cursor-pointer whitespace-nowrap"
                    >
                      {justAdded ? (
                        <>
                          <Check className="h-4 w-4" />
                          <span>Added to Bag</span>
                        </>
                      ) : (
                        <>
                          <ShoppingBag className="h-3.5 w-3.5" />
                          <span>Add {selectedPackSize}</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => onInspectIn3D(product.id)}
                      className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg border border-white/14 bg-transparent px-4 py-2.5 text-xs font-medium tracking-[0.12em] uppercase text-[#F5EFE6]/82 transition-colors hover:border-[#E0C38A]/50 hover:text-[#F6E4BE] cursor-pointer whitespace-nowrap"
                    >
                      <span>View Pack</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                </article>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
