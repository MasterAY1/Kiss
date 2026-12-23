import { ShoppingBag } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { CollectionSection } from './components/CollectionSection';
import { Hero3DStage, type HeroStageBridge } from './components/Hero3DStage';
import { MobileControllerView } from './components/MobileControllerView';
import { MobileRemoteModal } from './components/MobileRemoteModal';
import { Navbar } from './components/Navbar';
import { OrderDrawer } from './components/OrderDrawer';
import { Reveal } from './components/Reveal';
import { ScienceSection } from './components/ScienceSection';
import { SustainabilitySection } from './components/SustainabilitySection';
import { PRODUCTS, type VarietyId } from './data/products';
import { usePhoneHost } from './hooks/usePhoneHost';
import {
  computeCartSummary,
  DEFAULT_GIFT_WRAP,
  stepVariety,
  type CartItem,
  type GiftWrapOptions,
  type PackSize,
} from './utils/carouselLogic';

const CART_STORAGE_KEY = 'dkt_kiss_bag_v1';
const GIFT_STORAGE_KEY = 'dkt_kiss_gift_v1';

function loadInitialCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadInitialGiftWrap(): GiftWrapOptions {
  try {
    const raw = localStorage.getItem(GIFT_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_GIFT_WRAP };
    const parsed = JSON.parse(raw) as Partial<GiftWrapOptions>;
    return {
      enabled: Boolean(parsed.enabled),
      ribbonStyle:
        parsed.ribbonStyle === 'champagne-silk' ||
        parsed.ribbonStyle === 'midnight-satin'
          ? parsed.ribbonStyle
          : 'crimson-velvet',
      recipient: typeof parsed.recipient === 'string' ? parsed.recipient : '',
      note: typeof parsed.note === 'string' ? parsed.note : '',
    };
  } catch {
    return { ...DEFAULT_GIFT_WRAP };
  }
}

function getRemoteModeParam(): string | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  if (!params.has('remote')) return null;
  return params.get('remote') ?? '';
}

function MainSiteApp() {
  const [activeVariety, setActiveVariety] = useState<VarietyId>('classic-red');
  const [activePackSize, setActivePackSize] = useState<PackSize>('3-pack');
  const [packExploded, setPackExploded] = useState(false);
  const [activeSection, setActiveSection] = useState<string>('discover');
  const [cartItems, setCartItems] = useState<CartItem[]>(loadInitialCart);
  const [giftWrap, setGiftWrap] = useState<GiftWrapOptions>(loadInitialGiftWrap);
  const [orderOpen, setOrderOpen] = useState(false);
  const [remoteModalOpen, setRemoteModalOpen] = useState(false);
  const [remoteCartNotice, setRemoteCartNotice] = useState<string | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  const stageBridgeRef = useRef<HeroStageBridge | null>(null);

  const handleAddToCart = (
    varietyId: VarietyId,
    packSize: '3-pack' | '12-pack' = '3-pack',
  ) => {
    setCartItems((prev) => {
      const existing = prev.find(
        (i) => i.varietyId === varietyId && i.packSize === packSize,
      );
      if (existing) {
        return prev.map((i) =>
          i.varietyId === varietyId && i.packSize === packSize
            ? { ...i, quantity: i.quantity + 1 }
            : i,
        );
      }
      return [...prev, { varietyId, packSize, quantity: 1 }];
    });
  };

  const phoneHost = usePhoneHost(activeVariety, activePackSize, {
    onTilt: (pitchRad, rollRad, normX, normY) => {
      stageBridgeRef.current?.applyRemoteTilt(pitchRad, rollRad, normX, normY);
    },
    onDrag: (dx, dy) => {
      stageBridgeRef.current?.applyRemoteDrag(dx, dy);
    },
    onSwipe: (direction) => {
      if (direction === 'left') {
        setActiveVariety((prev) => stepVariety(prev, 1));
      } else if (direction === 'right') {
        setActiveVariety((prev) => stepVariety(prev, -1));
      } else if (direction === 'up') {
        setPackExploded(true);
      } else if (direction === 'down') {
        setPackExploded(false);
      }
    },
    onVariety: (varietyId) => {
      setActiveVariety(varietyId);
    },
    onPackSize: (packSize) => {
      setActivePackSize(packSize);
    },
    onAddToCart: (varietyId, packSize) => {
      handleAddToCart(varietyId, packSize);
      const product = PRODUCTS.find((p) => p.id === varietyId);
      const packLabel = packSize === '12-pack' ? '12-Pack' : '3-Pack';
      setRemoteCartNotice(`${product?.name ?? 'KISS'} ${packLabel} added from phone`);
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
      noticeTimerRef.current = window.setTimeout(() => {
        setRemoteCartNotice(null);
      }, 3600);
    },
    onRecenter: () => {
      setPackExploded(false);
      stageBridgeRef.current?.recenterRemote();
    },
  });

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
    };
  }, []);

  // Persist cart & gift wrap cleanly in localStorage
  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cartItems));
    } catch {
      // Ignore storage quota issues
    }
  }, [cartItems]);

  useEffect(() => {
    try {
      localStorage.setItem(GIFT_STORAGE_KEY, JSON.stringify(giftWrap));
    } catch {
      // Ignore storage quota issues
    }
  }, [giftWrap]);

  // Track visible section cleanly for nav highlight
  useEffect(() => {
    const ids = ['discover', 'collection', 'science', 'sustainability'];
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveSection(entry.target.id);
          }
        }
      },
      { threshold: 0.35 },
    );

    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, []);

  const handleNavigate = (sectionId: string) => {
    setActiveSection(sectionId);
    const target = document.getElementById(sectionId);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleOpenPhoneRemote = () => {
    setRemoteModalOpen(true);
    void phoneHost.startSession();
  };

  const handleQuickAddAndOpen = (
    varietyId: VarietyId,
    packSize: PackSize = '3-pack',
  ) => {
    handleAddToCart(varietyId, packSize);
    setOrderOpen(true);
  };

  const handleUpdateQuantity = (
    varietyId: VarietyId,
    packSize: '3-pack' | '12-pack',
    delta: number,
  ) => {
    setCartItems((prev) =>
      prev
        .map((item) =>
          item.varietyId === varietyId && item.packSize === packSize
            ? { ...item, quantity: item.quantity + delta }
            : item,
        )
        .filter((item) => item.quantity > 0),
    );
  };

  const handleRemoveItem = (
    varietyId: VarietyId,
    packSize: '3-pack' | '12-pack',
  ) => {
    setCartItems((prev) =>
      prev.filter(
        (item) => !(item.varietyId === varietyId && item.packSize === packSize),
      ),
    );
  };

  const handleInspectIn3D = (varietyId: VarietyId) => {
    setActiveVariety(varietyId);
    handleNavigate('discover');
  };

  const cartSummary = computeCartSummary(cartItems, giftWrap.enabled);

  return (
    <div className="min-h-screen bg-[#160408] text-[#F5EFE6]">
      <Navbar
        activeSection={activeSection}
        cartCount={cartSummary.totalItems}
        phoneConnected={phoneHost.controllerConnected}
        onNavigate={handleNavigate}
        onOpenOrder={() => setOrderOpen(true)}
        onOpenPhoneRemote={handleOpenPhoneRemote}
      />

      {remoteCartNotice && (
        <div
          role="status"
          data-testid="remote-cart-toast"
          className="fixed top-20 right-5 z-50 flex items-center gap-3 rounded-full border border-[#E0C38A]/55 bg-[#1B050B]/95 px-4 py-2.5 text-xs text-[#FBF6F0] shadow-2xl"
        >
          <ShoppingBag className="h-4 w-4 text-[#E0C38A]" />
          <span>{remoteCartNotice}</span>
          <button
            type="button"
            onClick={() => {
              setRemoteCartNotice(null);
              setOrderOpen(true);
            }}
            className="rounded-full bg-[#E0C38A] px-3 py-1 text-[10px] font-semibold tracking-[0.12em] uppercase text-[#1D0B05] cursor-pointer"
          >
            View Bag
          </button>
        </div>
      )}

      <main>
        <Hero3DStage
          activeVariety={activeVariety}
          activePackSize={activePackSize}
          exploded={packExploded}
          stageBridgeRef={stageBridgeRef}
          onSelectVariety={setActiveVariety}
          onSelectPackSize={setActivePackSize}
          onToggleExploded={() => setPackExploded((prev) => !prev)}
          onQuickAdd={handleQuickAddAndOpen}
        />

        <CollectionSection
          activeVariety={activeVariety}
          onInspectIn3D={handleInspectIn3D}
          onAddToCart={handleAddToCart}
        />

        <ScienceSection />

        <SustainabilitySection onOpenOrder={() => setOrderOpen(true)} />
      </main>

      <footer className="border-t border-white/[0.08] bg-[#100205] py-12">
        <Reveal distancePx={16}>
          <div className="mx-auto flex max-w-[1320px] flex-col items-start justify-between gap-6 px-6 sm:flex-row sm:items-center lg:px-12">
            <div>
              <p className="font-sans text-xl font-extrabold tracking-tight text-white">
                dkt <span className="font-serif font-normal italic text-[#E0C38A]">kiss</span>
              </p>
              <p className="mt-1 text-xs text-[#F5EFE6]/52">
                © {new Date().getFullYear()} dKT International. ISO 4074 Certified Quality.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-6 text-xs tracking-[0.12em] uppercase text-[#F5EFE6]/62">
              <a
                href="#discover"
                onClick={(e) => {
                  e.preventDefault();
                  handleNavigate('discover');
                }}
                className="hover:text-[#F6E4BE]"
              >
                Discover
              </a>
              <a
                href="#collection"
                onClick={(e) => {
                  e.preventDefault();
                  handleNavigate('collection');
                }}
                className="hover:text-[#F6E4BE]"
              >
                Collection
              </a>
              <a
                href="#science"
                onClick={(e) => {
                  e.preventDefault();
                  handleNavigate('science');
                }}
                className="hover:text-[#F6E4BE]"
              >
                How It Is Made
              </a>
              <a
                href="#sustainability"
                onClick={(e) => {
                  e.preventDefault();
                  handleNavigate('sustainability');
                }}
                className="hover:text-[#F6E4BE]"
              >
                Our Impact
              </a>
            </div>
          </div>
        </Reveal>
      </footer>

      <OrderDrawer
        open={orderOpen}
        items={cartItems}
        giftWrap={giftWrap}
        onUpdateGiftWrap={setGiftWrap}
        onClose={() => setOrderOpen(false)}
        onAddItem={handleAddToCart}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveItem={handleRemoveItem}
        onClearCart={() => {
          setCartItems([]);
          setGiftWrap({ ...DEFAULT_GIFT_WRAP });
        }}
      />

      <MobileRemoteModal
        open={remoteModalOpen}
        roomId={phoneHost.roomId}
        socketStatus={phoneHost.socketStatus}
        controllerConnected={phoneHost.controllerConnected}
        lastGestureLabel={phoneHost.lastGestureLabel}
        tiltPreview={phoneHost.tiltPreview}
        onClose={() => setRemoteModalOpen(false)}
        onDisconnect={() => {
          phoneHost.disconnectSession();
          setRemoteModalOpen(false);
        }}
      />
    </div>
  );
}

export default function App() {
  const remoteParam = getRemoteModeParam();
  if (remoteParam !== null) {
    return <MobileControllerView initialCode={remoteParam} />;
  }
  return <MainSiteApp />;
}
