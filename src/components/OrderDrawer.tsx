import {
  CheckCircle2,
  Gift,
  Lock,
  Minus,
  Plus,
  Shield,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { PRODUCTS, type VarietyId } from '../data/products';
import {
  computeCartSummary,
  GIFT_RIBBON_OPTIONS,
  getItemUnitPrice,
  LUXURY_GIFT_WRAP_FEE,
  MAX_GIFT_NOTE_LEN,
  MAX_GIFT_RECIPIENT_LEN,
  sanitizeGiftText,
  validateCheckoutForm,
  type CartItem,
  type CheckoutFormInput,
  type CheckoutValidationResult,
  type GiftWrapOptions,
} from '../utils/carouselLogic';

interface OrderDrawerProps {
  open: boolean;
  items: CartItem[];
  giftWrap: GiftWrapOptions;
  onUpdateGiftWrap: (next: GiftWrapOptions) => void;
  onClose: () => void;
  onAddItem: (varietyId: VarietyId, packSize: '3-pack' | '12-pack') => void;
  onUpdateQuantity: (
    varietyId: VarietyId,
    packSize: '3-pack' | '12-pack',
    delta: number,
  ) => void;
  onRemoveItem: (varietyId: VarietyId, packSize: '3-pack' | '12-pack') => void;
  onClearCart: () => void;
}

const NOTE_SUGGESTIONS = [
  'For a quiet evening together.',
  'Wrapped with care.',
  'All yours tonight.',
];

function EmbossedCardPreview({ giftWrap }: { giftWrap: GiftWrapOptions }) {
  const ribbon =
    GIFT_RIBBON_OPTIONS.find((r) => r.id === giftWrap.ribbonStyle) ??
    GIFT_RIBBON_OPTIONS[0];
  const notePreview =
    giftWrap.note.trim() || 'Your embossed gold note will appear here.';
  const isPlaceholder = giftWrap.note.trim().length === 0;

  return (
    <div
      data-testid="embossed-card-preview"
      className="relative overflow-hidden rounded-lg border border-[#E0C38A]/35 p-4 shadow-lg"
      style={{ backgroundColor: ribbon.cardBgHex }}
    >
      {/* Tactile vertical velvet/silk ribbon band */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-3.5 w-2.5 opacity-90 shadow-inner"
        style={{
          background: `linear-gradient(90deg, rgba(0,0,0,0.35), ${ribbon.ribbonHex} 45%, rgba(255,255,255,0.22) 70%, ${ribbon.ribbonHex})`,
        }}
      />

      {/* Double-hairline hot-foil inner border */}
      <div className="relative ml-4 rounded border border-[#E0C38A]/25 px-4 py-3.5 text-center">
        <p className="font-serif text-[11px] tracking-[0.28em] uppercase text-[#E0C38A]/70">
          dkt <span className="italic normal-case tracking-[0.06em]">kiss</span>
        </p>

        {giftWrap.recipient.trim().length > 0 && (
          <p className="mt-2 font-mono text-[10px] tracking-[0.22em] uppercase text-[#E0C38A]/75">
            For {giftWrap.recipient.trim()}
          </p>
        )}

        <p
          className={`mt-2.5 font-serif text-lg leading-snug italic ${
            isPlaceholder ? 'text-[#E0C38A]/45' : 'embossed-gold-text'
          }`}
        >
          &ldquo;{notePreview}&rdquo;
        </p>

        <div className="mt-3 flex items-center justify-center gap-1.5 text-[9px] tracking-[0.2em] uppercase text-[#E0C38A]/55">
          <Sparkles className="h-2.5 w-2.5" />
          <span>{ribbon.label} Foil Card</span>
        </div>
      </div>
    </div>
  );
}

export function OrderDrawer({
  open,
  items,
  giftWrap,
  onUpdateGiftWrap,
  onClose,
  onAddItem,
  onUpdateQuantity,
  onRemoveItem,
  onClearCart,
}: OrderDrawerProps) {
  const [step, setStep] = useState<'bag' | 'checkout' | 'confirmed'>('bag');
  const [orderRef, setOrderRef] = useState('');
  const [confirmedGift, setConfirmedGift] = useState<GiftWrapOptions | null>(null);
  const [form, setForm] = useState<CheckoutFormInput>({
    fullName: '',
    email: '',
    address: '',
    city: '',
    discreetPackaging: true,
  });
  const [errors, setErrors] = useState<CheckoutValidationResult['errors']>({});

  if (!open) return null;

  const summary = computeCartSummary(items, giftWrap.enabled);
  const selectedRibbon =
    GIFT_RIBBON_OPTIONS.find((r) => r.id === giftWrap.ribbonStyle) ??
    GIFT_RIBBON_OPTIONS[0];

  const handleSubmitCheckout = (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateCheckoutForm(form);
    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    setErrors({});
    const code = `DKT-${Math.floor(100000 + Math.random() * 900000)}`;
    setOrderRef(code);
    setConfirmedGift(giftWrap.enabled ? { ...giftWrap } : null);
    onClearCart();
    setStep('confirmed');
  };

  const handleClose = () => {
    if (step === 'confirmed') {
      setStep('bag');
    }
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Discreet Order Bag"
      className="fixed inset-0 z-50 flex justify-end bg-black/72"
    >
      <div className="flex h-full w-full max-w-md flex-col border-l border-white/12 bg-[#180509] text-[#F5EFE6] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-5">
          <div>
            <h2 className="font-serif text-2xl font-medium text-[#FBF6F0]">
              {step === 'bag' && 'Discreet Order Bag'}
              {step === 'checkout' && 'Discreet Delivery Details'}
              {step === 'confirmed' && 'Order Confirmed'}
            </h2>
            <p className="mt-0.5 text-xs text-[#F5EFE6]/60">
              Plain unbranded outer box · Free shipping over $25
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close order bag"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/12 text-[#F5EFE6]/80 transition-colors hover:border-[#E0C38A]/50 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-6">
          {step === 'confirmed' ? (
            <div className="flex flex-col items-center py-8 text-center">
              <CheckCircle2 className="h-12 w-12 text-[#E0C38A]" />
              <h3 className="mt-5 font-serif text-3xl text-[#FBF6F0]">
                Thank You, {form.fullName}
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-[#F5EFE6]/76">
                Your KISS collection order is being prepared in plain unbranded
                outer packaging for dispatch to {form.city}.
              </p>
              <div className="mt-6 w-full border border-white/10 bg-[#22070E] p-4 font-mono text-xs">
                <div className="flex justify-between">
                  <span className="text-[#F5EFE6]/60">Order Reference</span>
                  <span className="text-[#E0C38A]">{orderRef}</span>
                </div>
                <div className="mt-2 flex justify-between">
                  <span className="text-[#F5EFE6]/60">Confirmation Email</span>
                  <span className="text-[#F5EFE6]">{form.email}</span>
                </div>
                {confirmedGift && (
                  <div className="mt-2 flex justify-between border-t border-white/10 pt-2">
                    <span className="text-[#F5EFE6]/60">Gift Wrap</span>
                    <span className="text-[#E0C38A]">
                      {GIFT_RIBBON_OPTIONS.find(
                        (r) => r.id === confirmedGift.ribbonStyle,
                      )?.label ?? 'Luxury Velvet'}
                    </span>
                  </div>
                )}
              </div>

              {confirmedGift && (
                <div className="mt-5 w-full text-left">
                  <p className="mb-2 text-center font-mono text-[10px] tracking-[0.18em] uppercase text-[#E0C38A]/80">
                    Included Embossed Keepsake Card
                  </p>
                  <EmbossedCardPreview giftWrap={confirmedGift} />
                </div>
              )}

              <button
                type="button"
                onClick={handleClose}
                className="mt-8 w-full rounded-full bg-[#E0C38A] py-3 text-xs font-semibold tracking-[0.14em] uppercase text-[#1F0F06] cursor-pointer"
              >
                Back to Site
              </button>
            </div>
          ) : step === 'checkout' ? (
            <form
              id="kiss-checkout-form"
              onSubmit={handleSubmitCheckout}
              noValidate
              className="space-y-4"
            >
              <div>
                <label
                  htmlFor="checkout-name"
                  className="block text-xs font-medium tracking-[0.1em] uppercase text-[#F5EFE6]/80"
                >
                  Full Name
                </label>
                <input
                  id="checkout-name"
                  type="text"
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  placeholder="Amara Okafor"
                  className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#23070E] px-3.5 py-2.5 text-sm text-white placeholder:text-white/35 focus:border-[#E0C38A] focus:outline-none"
                />
                {errors.fullName && (
                  <p role="alert" className="mt-1 text-xs text-[#FF8C94]">
                    {errors.fullName}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="checkout-email"
                  className="block text-xs font-medium tracking-[0.1em] uppercase text-[#F5EFE6]/80"
                >
                  Email Address
                </label>
                <input
                  id="checkout-email"
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="amara@example.com"
                  className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#23070E] px-3.5 py-2.5 text-sm text-white placeholder:text-white/35 focus:border-[#E0C38A] focus:outline-none"
                />
                {errors.email && (
                  <p role="alert" className="mt-1 text-xs text-[#FF8C94]">
                    {errors.email}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="checkout-address"
                  className="block text-xs font-medium tracking-[0.1em] uppercase text-[#F5EFE6]/80"
                >
                  Street Address
                </label>
                <input
                  id="checkout-address"
                  type="text"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  placeholder="42 Victoria Island Crescent"
                  className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#23070E] px-3.5 py-2.5 text-sm text-white placeholder:text-white/35 focus:border-[#E0C38A] focus:outline-none"
                />
                {errors.address && (
                  <p role="alert" className="mt-1 text-xs text-[#FF8C94]">
                    {errors.address}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="checkout-city"
                  className="block text-xs font-medium tracking-[0.1em] uppercase text-[#F5EFE6]/80"
                >
                  City
                </label>
                <input
                  id="checkout-city"
                  type="text"
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  placeholder="Lagos"
                  className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#23070E] px-3.5 py-2.5 text-sm text-white placeholder:text-white/35 focus:border-[#E0C38A] focus:outline-none"
                />
                {errors.city && (
                  <p role="alert" className="mt-1 text-xs text-[#FF8C94]">
                    {errors.city}
                  </p>
                )}
              </div>

              {giftWrap.enabled && (
                <div className="rounded-lg border border-[#E0C38A]/30 bg-[#22070E] p-3.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-2 font-medium text-[#F6E4BE]">
                      <Gift className="h-3.5 w-3.5 text-[#E0C38A]" />
                      Luxury Gift Wrap ({selectedRibbon.label})
                    </span>
                    <span className="font-mono text-[#E0C38A]">
                      +${LUXURY_GIFT_WRAP_FEE.toFixed(2)}
                    </span>
                  </div>
                  {giftWrap.note.trim() && (
                    <p className="mt-1.5 font-serif text-sm italic text-[#F5EFE6]/78">
                      &ldquo;{giftWrap.note.trim()}&rdquo;
                    </p>
                  )}
                </div>
              )}

              <label className="flex items-start gap-3 border border-white/10 bg-[#22070E] p-3.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.discreetPackaging}
                  onChange={(e) =>
                    setForm({ ...form, discreetPackaging: e.target.checked })
                  }
                  className="mt-0.5 accent-[#E0C38A]"
                />
                <span className="text-xs leading-relaxed text-[#F5EFE6]/80">
                  Ship in plain, unbranded recyclable outer parcel with neutral sender label.
                </span>
              </label>

              <button
                type="button"
                onClick={() => setStep('bag')}
                className="text-xs font-medium tracking-[0.12em] uppercase text-[#E0C38A] hover:underline cursor-pointer"
              >
                ← Back to Bag ({summary.totalItems})
              </button>
            </form>
          ) : items.length === 0 ? (
            <div className="space-y-6 py-6">
              <div className="border border-white/10 bg-[#22070E] p-6 text-center">
                <p className="font-serif text-2xl text-[#FBF6F0]">
                  Your bag is currently empty
                </p>
                <p className="mt-2 text-xs text-[#F5EFE6]/68">
                  Select a KISS variety below to begin your discreet order.
                </p>
              </div>

              <div className="space-y-2.5">
                <p className="font-mono text-[11px] tracking-[0.16em] uppercase text-[#E0C38A]">
                  Quick Add 3-Pack
                </p>
                {PRODUCTS.map((product) => (
                  <div
                    key={product.id}
                    className="flex items-center justify-between border border-white/10 bg-[#20060D] px-4 py-3"
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className="h-4 w-4 rounded-sm"
                        style={{ backgroundColor: product.palette.primaryHex }}
                        aria-hidden="true"
                      />
                      <div>
                        <p className="text-sm font-medium text-[#FBF6F0]">
                          {product.name}
                        </p>
                        <p className="font-mono text-xs text-[#E0C38A] tabular-nums">
                          ${product.price3Pack.toFixed(2)}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onAddItem(product.id, '3-pack')}
                      className="rounded-md border border-[#E0C38A]/45 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.1em] text-[#F6E4BE] hover:bg-[#E0C38A]/15 cursor-pointer"
                    >
                      Add
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {items.map((item) => {
                const product = PRODUCTS.find((p) => p.id === item.varietyId);
                if (!product) return null;
                const unitPrice = getItemUnitPrice(item.varietyId, item.packSize);

                return (
                  <div
                    key={`${item.varietyId}-${item.packSize}`}
                    className="flex items-start justify-between gap-4 border border-white/10 bg-[#22070E] p-4"
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className="flex h-14 w-11 shrink-0 items-center justify-center font-serif text-sm italic text-white"
                        style={{ backgroundColor: product.palette.primaryHex }}
                      >
                        kiss
                      </div>
                      <div>
                        <p className="font-serif text-lg leading-tight text-[#FBF6F0]">
                          {product.name}
                        </p>
                        <p className="mt-0.5 text-xs text-[#F5EFE6]/62">
                          {item.packSize === '12-pack' ? '12-Pack' : '3-Pack'}
                        </p>
                        <div className="mt-3 inline-flex items-center gap-2 border border-white/12 bg-[#160408]">
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateQuantity(item.varietyId, item.packSize, -1)
                            }
                            aria-label={`Decrease quantity of ${product.name} ${item.packSize}`}
                            className="inline-flex h-7 w-7 items-center justify-center text-[#F5EFE6]/80 hover:text-white cursor-pointer"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="min-w-5 text-center font-mono text-xs tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateQuantity(item.varietyId, item.packSize, 1)
                            }
                            aria-label={`Increase quantity of ${product.name} ${item.packSize}`}
                            className="inline-flex h-7 w-7 items-center justify-center text-[#F5EFE6]/80 hover:text-white cursor-pointer"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col items-end justify-between self-stretch">
                      <span className="font-mono text-sm font-medium text-[#E0C38A] tabular-nums">
                        ${(unitPrice * item.quantity).toFixed(2)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.varietyId, item.packSize)}
                        aria-label={`Remove ${product.name} ${item.packSize}`}
                        className="text-[#F5EFE6]/45 hover:text-[#FF8C94] cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}

              {/* Luxury Gift-Wrapping & Custom Embossed Packaging Notes */}
              <div
                data-testid="luxury-gift-wrap-panel"
                className={`rounded-lg border transition-colors duration-300 ${
                  giftWrap.enabled
                    ? 'border-[#E0C38A]/45 bg-[#23070F]'
                    : 'border-white/10 bg-[#1E060C]'
                }`}
              >
                <div className="flex items-start justify-between gap-3 p-4">
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#E0C38A]/30 bg-[#E0C38A]/10 text-[#E0C38A]">
                      <Gift className="h-4 w-4" />
                    </span>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-serif text-lg leading-none text-[#FBF6F0]">
                          Luxury Gift Wrap
                        </p>
                        <span className="font-mono text-xs text-[#E0C38A]">
                          +${LUXURY_GIFT_WRAP_FEE.toFixed(2)}
                        </span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-[#F5EFE6]/65">
                        Hand-tied ribbon and a gold-embossed keepsake note tucked inside your plain outer parcel.
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={giftWrap.enabled}
                    aria-label="Toggle luxury gift wrapping"
                    onClick={() =>
                      onUpdateGiftWrap({
                        ...giftWrap,
                        enabled: !giftWrap.enabled,
                      })
                    }
                    className={`relative mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E0C38A] ${
                      giftWrap.enabled
                        ? 'border-[#E0C38A] bg-[#E0C38A]'
                        : 'border-white/20 bg-white/10'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full transition-transform duration-200 ${
                        giftWrap.enabled
                          ? 'translate-x-5 bg-[#1B0905]'
                          : 'translate-x-1 bg-[#F5EFE6]/75'
                      }`}
                    />
                  </button>
                </div>

                {giftWrap.enabled && (
                  <div className="space-y-4 border-t border-white/10 px-4 pb-4 pt-3.5">
                    {/* Ribbon Finish Selector */}
                    <div>
                      <p className="text-[11px] font-medium tracking-[0.14em] uppercase text-[#E0C38A]/85">
                        Ribbon Finish
                      </p>
                      <div
                        role="radiogroup"
                        aria-label="Gift ribbon finish"
                        className="mt-2 grid grid-cols-3 gap-2"
                      >
                        {GIFT_RIBBON_OPTIONS.map((option) => {
                          const active = giftWrap.ribbonStyle === option.id;
                          return (
                            <button
                              key={option.id}
                              type="button"
                              role="radio"
                              aria-checked={active}
                              onClick={() =>
                                onUpdateGiftWrap({
                                  ...giftWrap,
                                  ribbonStyle: option.id,
                                })
                              }
                              className={`flex flex-col items-start gap-1.5 rounded-md border px-2.5 py-2 text-left transition-colors cursor-pointer ${
                                active
                                  ? 'border-[#E0C38A] bg-[#E0C38A]/12 text-[#FBF6F0]'
                                  : 'border-white/12 bg-[#160408]/60 text-[#F5EFE6]/70 hover:border-white/28'
                              }`}
                            >
                              <span
                                className="h-2 w-6 rounded-full"
                                style={{ backgroundColor: option.ribbonHex }}
                                aria-hidden="true"
                              />
                              <span className="text-[11px] font-medium leading-tight">
                                {option.label}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Recipient & Custom Embossed Note */}
                    <div className="space-y-3">
                      <div>
                        <label
                          htmlFor="gift-recipient"
                          className="block text-[11px] font-medium tracking-[0.14em] uppercase text-[#E0C38A]/85"
                        >
                          Recipient Name (Optional)
                        </label>
                        <input
                          id="gift-recipient"
                          type="text"
                          value={giftWrap.recipient}
                          maxLength={MAX_GIFT_RECIPIENT_LEN}
                          onChange={(e) =>
                            onUpdateGiftWrap({
                              ...giftWrap,
                              recipient: sanitizeGiftText(
                                e.target.value,
                                MAX_GIFT_RECIPIENT_LEN,
                              ),
                            })
                          }
                          placeholder="Amara"
                          className="mt-1.5 w-full rounded-md border border-white/15 bg-[#160408] px-3 py-2 text-xs text-white placeholder:text-white/35 focus:border-[#E0C38A] focus:outline-none"
                        />
                      </div>

                      <div>
                        <div className="flex items-center justify-between">
                          <label
                            htmlFor="gift-embossed-note"
                            className="block text-[11px] font-medium tracking-[0.14em] uppercase text-[#E0C38A]/85"
                          >
                            Embossed Packaging Note
                          </label>
                          <span className="font-mono text-[10px] text-[#F5EFE6]/50 tabular-nums">
                            {giftWrap.note.length}/{MAX_GIFT_NOTE_LEN}
                          </span>
                        </div>
                        <textarea
                          id="gift-embossed-note"
                          rows={2}
                          value={giftWrap.note}
                          maxLength={MAX_GIFT_NOTE_LEN}
                          onChange={(e) =>
                            onUpdateGiftWrap({
                              ...giftWrap,
                              note: sanitizeGiftText(
                                e.target.value,
                                MAX_GIFT_NOTE_LEN,
                              ),
                            })
                          }
                          placeholder="Write a personal line to be gold-embossed on heavy velvet card..."
                          className="mt-1.5 w-full resize-none rounded-md border border-white/15 bg-[#160408] px-3 py-2 text-xs leading-relaxed text-white placeholder:text-white/35 focus:border-[#E0C38A] focus:outline-none"
                        />

                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {NOTE_SUGGESTIONS.map((line) => (
                            <button
                              key={line}
                              type="button"
                              onClick={() =>
                                onUpdateGiftWrap({
                                  ...giftWrap,
                                  note: line,
                                })
                              }
                              className="rounded border border-white/12 bg-white/[0.03] px-2 py-1 text-[10.5px] text-[#F5EFE6]/72 transition-colors hover:border-[#E0C38A]/45 hover:text-[#F6E4BE] cursor-pointer"
                            >
                              {line}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Live Foil-Embossed Keepsake Preview */}
                    <EmbossedCardPreview giftWrap={giftWrap} />
                  </div>
                )}
              </div>

              {/* Quick Add Complementary Variety */}
              <div className="border-t border-white/[0.08] pt-4">
                <p className="text-xs text-[#F5EFE6]/62">Add another variety (3-Pack):</p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {PRODUCTS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onAddItem(p.id, '3-pack')}
                      className="rounded-md border border-white/14 px-2.5 py-1.5 text-[11px] font-medium text-[#F5EFE6]/80 hover:border-[#E0C38A]/50 hover:text-[#F6E4BE] cursor-pointer"
                    >
                      + {p.name}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Totals & Primary Action */}
        {step !== 'confirmed' && items.length > 0 && (
          <div className="border-t border-white/10 bg-[#140307] px-6 py-5">
            <div className="space-y-2 text-xs">
              <div className="flex justify-between text-[#F5EFE6]/72">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">
                  ${summary.subtotal.toFixed(2)}
                </span>
              </div>
              {summary.giftWrapFee > 0 && (
                <div className="flex justify-between text-[#E0C38A]">
                  <span>Luxury Gift Wrap</span>
                  <span className="font-mono tabular-nums">
                    +${summary.giftWrapFee.toFixed(2)}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-[#F5EFE6]/72">
                <span>Discreet Shipping</span>
                <span className="font-mono tabular-nums">
                  {summary.qualifiesFreeShipping
                    ? 'Complimentary'
                    : `$${summary.shipping.toFixed(2)}`}
                </span>
              </div>
              <div className="flex justify-between border-t border-white/10 pt-2.5 text-sm font-semibold text-[#FBF6F0]">
                <span>Total</span>
                <span
                  data-testid="order-total"
                  className="font-mono text-[#E0C38A] tabular-nums"
                >
                  ${summary.total.toFixed(2)}
                </span>
              </div>
            </div>

            {step === 'bag' ? (
              <button
                type="button"
                onClick={() => setStep('checkout')}
                className="gold-cta-glow mt-4 flex w-full items-center justify-center gap-2 rounded-full py-3 text-xs font-semibold tracking-[0.14em] uppercase text-[#201007] cursor-pointer"
              >
                <Lock className="h-3.5 w-3.5" />
                <span>Proceed to Discreet Checkout</span>
              </button>
            ) : (
              <button
                type="submit"
                form="kiss-checkout-form"
                className="gold-cta-glow mt-4 flex w-full items-center justify-center gap-2 rounded-full py-3 text-xs font-semibold tracking-[0.14em] uppercase text-[#201007] cursor-pointer"
              >
                <Shield className="h-3.5 w-3.5" />
                <span>Confirm Discreet Order</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
