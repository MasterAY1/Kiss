import { Menu, ShoppingBag, Smartphone, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

interface NavbarProps {
  activeSection: string;
  cartCount: number;
  phoneConnected: boolean;
  onNavigate: (sectionId: string) => void;
  onOpenOrder: () => void;
  onOpenPhoneRemote: () => void;
}

const NAV_ITEMS = [
  { id: 'discover', label: 'Discover' },
  { id: 'collection', label: 'Collection' },
  { id: 'science', label: 'How It Is Made' },
  { id: 'sustainability', label: 'Our Impact' },
];

export function Navbar({
  activeSection,
  cartCount,
  phoneConnected,
  onNavigate,
  onOpenOrder,
  onOpenPhoneRemote,
}: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const progressBarRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let rafId = 0;
    const updateProgress = () => {
      rafId = 0;
      const bar = progressBarRef.current;
      if (!bar) return;
      const maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight,
      );
      const ratio = Math.min(1, Math.max(0, window.scrollY / maxScroll));
      bar.style.transform = `scaleX(${ratio})`;
    };

    const onScroll = () => {
      if (!rafId) rafId = requestAnimationFrame(updateProgress);
    };

    updateProgress();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    e.preventDefault();
    setMobileOpen(false);
    onNavigate(id);
  };

  return (
    <header className="fixed top-0 left-0 right-0 z-40 border-b border-white/[0.06] bg-[#140307]/90">
      <div
        ref={progressBarRef}
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 left-0 h-[1.5px] w-full origin-left bg-gradient-to-r from-[#8E121E] via-[#E0C38A] to-[#F6E4BE]"
        style={{ transform: 'scaleX(0)' }}
      />
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-6 px-4 py-3 sm:px-6 lg:gap-8 lg:px-12 lg:py-4">
        {/* Zone 1: Single brand wordmark link */}
        <a
          href="#discover"
          onClick={(e) => handleLinkClick(e, 'discover')}
          className="inline-flex flex-col leading-none whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#E0C38A]"
          aria-label="dKT International KISS Home"
        >
          <span className="font-sans text-[24px] font-extrabold tracking-tight text-white sm:text-[28px]">
            dkt
          </span>
          <span className="mt-0.5 text-[7px] font-semibold tracking-[0.26em] text-[#E6DDD4]/80 sm:text-[7.5px]">
            INTERNATIONAL
          </span>
        </a>

        {/* Zone 2: Clean single-line unnumbered navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-8 lg:gap-10"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <a
                key={item.id}
                href={`#${item.id}`}
                onClick={(e) => handleLinkClick(e, item.id)}
                className={`group relative py-1 text-[13px] font-medium tracking-[0.14em] uppercase transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#E0C38A] ${
                  isActive ? 'text-[#F6E4BE]' : 'text-[#F5EFE6]/74 hover:text-white'
                }`}
              >
                <span>{item.label}</span>
                <span
                  className={`absolute bottom-0 left-0 h-[1px] bg-[#E0C38A] transition-all duration-300 ${
                    isActive
                      ? 'w-full opacity-100'
                      : 'w-0 opacity-0 group-hover:w-full group-hover:opacity-60'
                  }`}
                />
              </a>
            );
          })}
        </nav>

        {/* Zone 3: Phone control trigger + Primary CTA button + mobile menu trigger */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenPhoneRemote}
            aria-label={phoneConnected ? 'Phone control connected' : 'Pair phone remote'}
            className={`inline-flex h-10 items-center gap-2 rounded-full border px-3 text-[11px] font-medium tracking-[0.12em] uppercase transition-colors cursor-pointer whitespace-nowrap shrink-0 sm:px-3.5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#E0C38A] ${
              phoneConnected
                ? 'border-[#E0C38A]/70 bg-[#E0C38A]/14 text-[#F8E7C2]'
                : 'border-white/14 bg-white/[0.04] text-[#F5EFE6]/78 hover:border-[#E0C38A]/45 hover:text-[#F6E4BE]'
            }`}
          >
            <Smartphone className="h-3.5 w-3.5 text-[#E0C38A]" />
            <span className="hidden sm:inline">
              {phoneConnected ? 'Phone Linked' : 'Phone Control'}
            </span>
            {phoneConnected && (
              <span
                className="h-2 w-2 rounded-full bg-[#E0C38A] shadow-[0_0_8px_rgba(224,195,138,0.9)]"
                aria-hidden="true"
              />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenOrder}
            className="gold-cta-glow inline-flex items-center gap-2 rounded-full px-4 py-2 text-[11px] font-semibold tracking-[0.14em] uppercase text-[#201007] transition-all duration-200 cursor-pointer whitespace-nowrap shrink-0 sm:px-5 sm:py-2.5 sm:text-[12px] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F3E0B5]"
          >
            <span>Order Now</span>
            {cartCount > 0 && (
              <span
                className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#201007]/85 px-1.5 font-mono text-[11px] font-semibold text-[#F6E4BE] tabular-nums"
                aria-label={`${cartCount} items in bag`}
              >
                {cartCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/12 bg-white/[0.04] text-[#F5EFE6] md:hidden cursor-pointer focus-visible:outline-2 focus-visible:outline-[#E0C38A]"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {mobileOpen && (
        <div className="border-t border-white/10 bg-[#170408] px-5 py-4 md:hidden">
          <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                onClick={(e) => handleLinkClick(e, item.id)}
                className="py-3 text-sm font-medium tracking-[0.12em] uppercase text-[#F5EFE6]/88 hover:text-[#F6E4BE]"
              >
                {item.label}
              </a>
            ))}
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onOpenPhoneRemote();
              }}
              className="mt-2 inline-flex items-center justify-center gap-2 rounded-lg border border-white/15 bg-white/[0.04] py-3 text-xs font-semibold tracking-[0.14em] uppercase text-[#F6E4BE]"
            >
              <Smartphone className="h-4 w-4 text-[#E0C38A]" />
              <span>{phoneConnected ? 'Phone Linked' : 'Pair Phone Control'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onOpenOrder();
              }}
              className="mt-2 inline-flex items-center justify-center gap-2 rounded-lg border border-[#E0C38A]/35 bg-[#E0C38A]/10 py-3 text-xs font-semibold tracking-[0.14em] uppercase text-[#F6E4BE]"
            >
              <ShoppingBag className="h-4 w-4" />
              <span>View Discreet Bag ({cartCount})</span>
            </button>
          </nav>
        </div>
      )}
    </header>
  );
}
