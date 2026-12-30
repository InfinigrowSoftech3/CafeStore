import { useState, useEffect, useRef, lazy, Suspense, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, Coffee, X, UtensilsCrossed } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../services/api';
import useCartStore from '../../context/cartStore';
import { getCached, setCached, CATEGORIES_TTL_MS, DEFAULT_TTL_MS } from '../../utils/menuCache';
import { subscribeToLiveStream } from '../../utils/liveStream';
import TableServiceActions from '../../components/table/TableServiceActions';
import { useTenant } from '../../context/TenantContext';
import {
  getResolvedTenantSlug,
  getCustomerSessionItem,
  setCustomerSessionItem,
} from '../../utils/tenantHelper';
import usePageMeta from '../../hooks/usePageMeta';
import { useSessionValidator } from '../../hooks/useSessionValidator';
import { getFavorites, toggleFavorite } from '../../utils/favorites';
import { getCategoryIcon } from '../../utils/categoryIcons';

import CustomerHero from '../../components/menu/CustomerHero';
import CustomerCategoryCircles from '../../components/menu/CustomerCategoryCircles';
import MenuItemRow, { MenuItemSkeleton } from '../../components/menu/MenuItemRow';
import CustomerCategoryBanner from '../../components/menu/CustomerCategoryBanner';
import CustomerSubcategoryTabs from '../../components/menu/CustomerSubcategoryTabs';
import DesktopOrderSidebar from '../../components/menu/DesktopOrderSidebar';

const ProductModal = lazy(() => import('../../components/menu/ProductModal'));
const QrScannerModal = lazy(() => import('../../components/ui/QrScannerModal'));

// Clean single-column list on mobile, crisp 2-column card grid on tablet/desktop
const PRODUCT_GRID_CLASS = 'flex flex-col sm:grid sm:grid-cols-2 sm:gap-4';
const SKELETON_CARDS = Array.from({ length: 4 }, (_, index) => index);

function getOperatingStatus(tenant) {
  const openingHours = tenant?.openingHours || tenant?.settings?.openingHours || {};
  const days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  const todaySchedule = openingHours[days[new Date().getDay()]];

  if (!todaySchedule || !todaySchedule.close) {
    return { isOpen: true, text: 'Open now' };
  }
  if (todaySchedule.isClosed) {
    return { isOpen: false, text: 'Closed today' };
  }

  const parseMinutes = (tStr) => {
    if (!tStr) return 0;
    const [h, m] = tStr.split(':').map(Number);
    return (h || 0) * 60 + (m || 0);
  };

  const now = new Date();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const openMinutes = parseMinutes(todaySchedule.open || '08:00');
  const closeMinutes = parseMinutes(todaySchedule.close || '23:00');

  const isOpen = currentMinutes >= openMinutes && currentMinutes < closeMinutes;
  return { isOpen, text: isOpen ? 'Open now' : 'Closed' };
}

export default function MenuPage() {
  const tenant = useTenant();
  useSessionValidator();
  usePageMeta(
    `${tenant.name || 'Café'} — Menu`,
    `Browse the menu and order from your table at ${tenant.name || 'Café'}.`
  );

  const [searchParams] = useSearchParams();
  const tableTokenParam = searchParams.get('token') || searchParams.get('tableToken');
  const queryTable = searchParams.get('table') || searchParams.get('tableNumber');
  const urlCategory = searchParams.get('category');

  const {
    items,
    tableNumber,
    tableToken,
    diningSessionToken,
    setTable,
    setDiningSessionToken,
    isScannerOpen,
    openScanner,
    closeScanner,
  } = useCartStore();

  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState(urlCategory || 'all');
  const [selectedSubcategory, setSelectedSubcategory] = useState('all');
  const [activeScrollCategory, setActiveScrollCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [showScanner, setShowScanner] = useState(false);
  const [favorites, setFavorites] = useState(() => getFavorites(tenant?.slug));

  const debounceRef = useRef(null);
  const searchInputRef = useRef(null);

  const handleToggleFavorite = (productId) => {
    toggleFavorite(tenant?.slug, productId);
    setFavorites(getFavorites(tenant?.slug));
  };

  // Debounced search
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setDebouncedSearch(search);
    }, 150);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [search]);

  // Fallback table detection from URL or namespaced sessionStorage
  useEffect(() => {
    const slug = tenant?.slug || getResolvedTenantSlug();
    if (!tableNumber && slug) {
      const storedTable = getCustomerSessionItem(slug, 'table_number');
      const storedTableToken = getCustomerSessionItem(slug, 'table_token');
      const storedDiningToken = getCustomerSessionItem(slug, 'dining_session_token');
      if (storedTable && !isNaN(Number(storedTable))) {
        setTable(Number(storedTable), storedTableToken || null);
        if (storedDiningToken) setDiningSessionToken(storedDiningToken);
      }
    }
  }, [tableNumber, tenant?.slug, setTable, setDiningSessionToken]);

  // Table QR token verification & real-time DB session activation
  useEffect(() => {
    const effectiveToken = tableTokenParam || tableToken;
    const slug = tenant?.slug || getResolvedTenantSlug();
    if (!effectiveToken || !slug) {
      if (queryTable && !isNaN(Number(queryTable)) && slug && !tableNumber) {
        setTable(Number(queryTable));
        setCustomerSessionItem(slug, 'table_number', queryTable);
      }
      return;
    }

    let cancelled = false;
    setCustomerSessionItem(slug, 'table_token', effectiveToken);
    try {
      sessionStorage.setItem('active_table_token', effectiveToken);
    } catch {
      /* ignore */
    }

    const storedDiningToken = diningSessionToken || getCustomerSessionItem(slug, 'dining_session_token') || '';
    api
      .post('/session', {
        tableToken: effectiveToken,
        ...(queryTable && !isNaN(Number(queryTable)) ? { tableNumber: Number(queryTable) } : {}),
        ...(storedDiningToken && storedDiningToken !== effectiveToken ? { diningSessionToken: storedDiningToken } : {}),
        preventConflict: true,
      })
      .then((res) => {
        if (cancelled) return;
        const nextNum = Number(res.data?.tableNumber);
        if (nextNum) {
          setTable(nextNum, effectiveToken, res.data?.tableId || null);
          setCustomerSessionItem(slug, 'table_number', String(nextNum));
        }
        if (res.data?.diningSessionToken) {
          setDiningSessionToken(res.data.diningSessionToken);
          setCustomerSessionItem(slug, 'dining_session_token', res.data.diningSessionToken);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        if (err?.response?.status === 409 && err?.response?.data?.code === 'TABLE_OCCUPIED') {
          setDiningSessionToken(null);
          toast.error(
            err.response.data.error ||
              'This table currently has an active session. Please ask staff or scan another table.',
            { id: 'table-occupied-conflict', duration: 5000 }
          );
          return;
        }
        api
          .get(`/tables/verify?token=${encodeURIComponent(effectiveToken)}`)
          .then((res) => {
            if (cancelled) return;
            if (res.data?.tableNumber) {
              setTable(res.data.tableNumber, effectiveToken, res.data?.tableId || null);
              setCustomerSessionItem(slug, 'table_number', String(res.data.tableNumber));
            }
          })
          .catch(() => {
            if (queryTable && !isNaN(Number(queryTable))) {
              setTable(Number(queryTable), effectiveToken);
              setCustomerSessionItem(slug, 'table_number', queryTable);
            }
          });
      });

    return () => {
      cancelled = true;
    };
  }, [tableTokenParam, queryTable, tableToken, diningSessionToken, tableNumber, tenant?.slug, setTable, setDiningSessionToken]);

  // Load menu categories and products
  useEffect(() => {
    let isMounted = true;
    const slug = tenant?.slug || getResolvedTenantSlug();

    const fetchMenu = async () => {
      const catCacheKey = `categories_${slug}`;
      const prodCacheKey = `products_${slug}`;

      const cachedCats = getCached(catCacheKey);
      const cachedProds = getCached(prodCacheKey);

      if (cachedCats && cachedProds) {
        setCategories(cachedCats);
        setProducts(cachedProds);
        setLoading(false);
      } else {
        setLoading(true);
      }

      try {
        const [catsRes, prodsRes] = await Promise.all([
          api.get('/categories'),
          api.get('/menu?limit=100'),
        ]);

        if (isMounted) {
          const rawCats = Array.isArray(catsRes.data?.categories)
            ? catsRes.data.categories
            : Array.isArray(catsRes.data)
              ? catsRes.data
              : [];
          const rawProds = Array.isArray(prodsRes.data?.products)
            ? prodsRes.data.products
            : Array.isArray(prodsRes.data)
              ? prodsRes.data
              : [];

          const activeCategories = rawCats.filter((c) => c.active !== false);
          setCategories(activeCategories);
          setProducts(rawProds);
          setCached(catCacheKey, activeCategories, CATEGORIES_TTL_MS);
          setCached(prodCacheKey, rawProds, DEFAULT_TTL_MS);
        }
      } catch (err) {
        console.error('Failed to load menu data:', err);
        if (isMounted) {
          toast.error('Unable to load the menu right now. Please try refreshing.', {
            id: 'menu-load-error',
          });
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchMenu();

    const unsubscribe = subscribeToLiveStream('/menu/events', {
      onCategoryChange: (cat) => {
        setCategories((prev) => {
          const exists = prev.find((c) => c._id === cat._id);
          if (exists) {
            return cat.active === false
              ? prev.filter((c) => c._id !== cat._id)
              : prev.map((c) => (c._id === cat._id ? cat : c));
          }
          return cat.active === false ? prev : [...prev, cat];
        });
      },
      onProductChange: (prod) => {
        setProducts((prev) => {
          const exists = prev.find((p) => p._id === prod._id);
          if (exists) {
            return prev.map((p) => (p._id === prod._id ? prod : p));
          }
          return [...prev, prod];
        });
      },
    });

    return () => {
      isMounted = false;
      if (unsubscribe) unsubscribe();
    };
  }, [tenant?.slug]);

  // Item counts per category
  const countsByCategoryId = useMemo(() => {
    const counts = {};
    products.forEach((product) => {
      const id = String(typeof product.category === 'object' ? product.category?._id : product.category || '');
      if (id) counts[id] = (counts[id] || 0) + 1;
    });
    return counts;
  }, [products]);

  // Popular items (only flagged items; avoid duplicating entire menu on small menus)
  const popularItems = useMemo(() => {
    return products.filter((p) => p.popular === true && p.available !== false);
  }, [products]);

  // Featured cover photo pulled from the cafe's own real menu items when heroImageUrl is unset
  const featuredHero = useMemo(() => {
    const firstWithImage =
      popularItems.find((p) => p.image) || products.find((p) => p.image) || null;
    return firstWithImage
      ? { image: firstWithImage.image, alt: firstWithImage.name }
      : { image: '', alt: '' };
  }, [popularItems, products]);

  const currentCategory = useMemo(() => {
    if (selectedCategory === 'all') return null;
    return categories.find((c) => c._id === selectedCategory) || null;
  }, [categories, selectedCategory]);

  const subcategories = useMemo(() => {
    if (!currentCategory) return [];
    if (Array.isArray(currentCategory.subcategories) && currentCategory.subcategories.length > 0) {
      return currentCategory.subcategories;
    }
    if (Array.isArray(currentCategory.subCategories) && currentCategory.subCategories.length > 0) {
      return currentCategory.subCategories;
    }
    return [];
  }, [currentCategory]);

  const isSearching = Boolean(debouncedSearch.trim());

  // Global search across all categories so users never hit confusing silent 0-results
  const searchResults = useMemo(() => {
    const q = debouncedSearch.toLowerCase().trim();
    if (!q) return [];
    return products.filter((p) => {
      const catName = typeof p.category === 'object' ? p.category?.name || '' : '';
      return (
        p.name.toLowerCase().includes(q) ||
        (p.description && p.description.toLowerCase().includes(q)) ||
        catName.toLowerCase().includes(q)
      );
    });
  }, [products, debouncedSearch]);

  // Category-filtered items when viewing a single category
  const categoryProducts = useMemo(() => {
    if (selectedCategory === 'all') return products;
    let list = products.filter((p) => {
      const catId = typeof p.category === 'object' ? p.category?._id : p.category;
      return catId === selectedCategory;
    });
    if (selectedSubcategory !== 'all') {
      list = list.filter(
        (p) =>
          p.subCategory === selectedSubcategory ||
          p.subcategory === selectedSubcategory ||
          p.kitchenStation === selectedSubcategory
      );
    }
    return list;
  }, [products, selectedCategory, selectedSubcategory]);

  // Full menu grouped by real backend categories
  const fullMenuSections = useMemo(() => {
    const byCategory = new Map();
    products.forEach((product) => {
      const categoryId = String(
        typeof product.category === 'object' ? product.category?._id : product.category || ''
      );
      if (!byCategory.has(categoryId)) byCategory.set(categoryId, []);
      byCategory.get(categoryId).push(product);
    });

    const sections = categories
      .map((category) => ({
        category,
        items: byCategory.get(String(category._id)) || [],
      }))
      .filter((section) => section.items.length > 0);

    const knownIds = new Set(categories.map((c) => String(c._id)));
    const ungrouped = products.filter((product) => {
      const categoryId = String(
        typeof product.category === 'object' ? product.category?._id : product.category || ''
      );
      return !knownIds.has(categoryId);
    });

    if (ungrouped.length > 0) {
      sections.push({
        category: { _id: 'more-items', name: 'Other Items' },
        items: ungrouped,
      });
    }

    return sections;
  }, [categories, products]);

  // Scroll-spy for category highlighting when browsing All
  useEffect(() => {
    if (selectedCategory !== 'all' || isSearching || fullMenuSections.length === 0) return undefined;

    const sectionEls = fullMenuSections
      .map(({ category }) => document.getElementById(`menu-section-${category._id}`))
      .filter(Boolean);

    if (sectionEls.length === 0 || typeof IntersectionObserver === 'undefined') return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length > 0) {
          const id = visible[0].target.getAttribute('data-category-id');
          if (id) setActiveScrollCategory(id);
        }
      },
      { rootMargin: '-140px 0px -60% 0px', threshold: 0 }
    );

    sectionEls.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [selectedCategory, isSearching, fullMenuSections]);

  const operatingStatus = useMemo(() => getOperatingStatus(tenant), [tenant]);

  const clearSearch = () => {
    setSearch('');
    setDebouncedSearch('');
    searchInputRef.current?.focus();
  };

  const handleSelectCategory = (catId) => {
    setSelectedCategory(catId);
    setSelectedSubcategory('all');
    setActiveScrollCategory(catId);
    if (search) {
      setSearch('');
      setDebouncedSearch('');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Bottom padding accounts for mobile bottom nav (64px) + floating cart bar (when items > 0)
  const mobileBottomPadding = items.length > 0 ? 'pb-[160px]' : 'pb-[96px]';

  return (
    <div className="min-h-[100dvh] w-full bg-[var(--background)] text-[var(--text-primary)]">
      {/* Main Container: 1-col mobile, 2-col desktop with sticky order sidebar */}
      <div className={`customer-container pt-4 sm:pt-6 ${mobileBottomPadding} lg:pb-12`}>
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-8 xl:grid-cols-[minmax(0,1fr)_360px]">
          {/* ── LEFT COLUMN: Cafe Overview, Search, Categories, Menu ── */}
          <div className="min-w-0 space-y-6">
            {/* 1. Compact Cafe Identity Banner */}
            <CustomerHero
              featuredImage={featuredHero.image}
              featuredAlt={featuredHero.alt}
              itemCount={products.length}
              categoryCount={categories.length}
              operatingStatus={operatingStatus}
            />

            {/* 2. Seated Table Quick Actions (when dining session active) */}
            {tableNumber && (
              <TableServiceActions />
            )}

            {/* 3. Sticky Search + Category Navigation Toolbar */}
            <div className="sticky top-16 z-30 -mx-4 space-y-2 border-b border-[var(--border)] bg-[var(--background)] px-4 pb-2.5 pt-2 sm:mx-0 sm:px-0">
              {/* Search input */}
              <div className="relative flex items-center">
                <Search
                  size={16}
                  strokeWidth={1.75}
                  className="pointer-events-none absolute left-3.5 text-[var(--text-secondary)]"
                  aria-hidden="true"
                />
                <input
                  ref={searchInputRef}
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape' && search) {
                      e.preventDefault();
                      clearSearch();
                    }
                  }}
                  placeholder="Search dishes, coffee, or categories..."
                  aria-label="Search menu items"
                  className="min-h-[44px] w-full rounded-full border border-[var(--border)] bg-[var(--surface)] pl-10 pr-10 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] transition-colors focus:border-[var(--primary)] focus:outline-none focus:ring-2 focus:ring-[var(--focus-ring)] [&::-webkit-search-cancel-button]:hidden"
                />
                {search && (
                  <button
                    type="button"
                    onClick={clearSearch}
                    aria-label="Clear search"
                    className="absolute right-1.5 flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)]"
                  >
                    <X size={16} strokeWidth={1.75} />
                  </button>
                )}
              </div>

              {/* Category Chips */}
              {!isSearching && categories.length > 0 && (
                <CustomerCategoryCircles
                  categories={categories}
                  selectedCategory={selectedCategory === 'all' ? 'all' : selectedCategory}
                  countsByCategoryId={countsByCategoryId}
                  totalCount={products.length}
                  onSelectCategory={handleSelectCategory}
                />
              )}
            </div>

            {/* ── MENU BODY ── */}
            {loading && products.length === 0 ? (
              <section aria-label="Loading menu" className="space-y-4">
                <div className="h-6 w-36 rounded skeleton" />
                <div className={PRODUCT_GRID_CLASS}>
                  {SKELETON_CARDS.map((card) => (
                    <MenuItemSkeleton key={card} />
                  ))}
                </div>
              </section>
            ) : isSearching ? (
              /* ── SEARCH RESULTS (global across all categories) ── */
              <section aria-labelledby="search-results-heading" className="space-y-4">
                <div className="flex items-baseline justify-between gap-3 border-b border-[var(--border)] pb-3">
                  <div className="min-w-0">
                    <h2
                      id="search-results-heading"
                      className="truncate font-sora text-lg font-semibold text-[var(--text-primary)]"
                    >
                      Results for &ldquo;{debouncedSearch.trim()}&rdquo;
                    </h2>
                    <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                      Searching across all categories
                    </p>
                  </div>
                  <span className="shrink-0 text-xs font-medium tabular-nums text-[var(--text-secondary)]">
                    {searchResults.length} {searchResults.length === 1 ? 'item' : 'items'}
                  </span>
                </div>

                {searchResults.length > 0 ? (
                  <div className={PRODUCT_GRID_CLASS}>
                    {searchResults.map((prod) => (
                      <MenuItemRow
                        key={prod._id}
                        product={prod}
                        onSelect={setSelectedProduct}
                        isFavorite={favorites.includes(String(prod._id))}
                        onToggleFavorite={handleToggleFavorite}
                        isKitchenOpen={operatingStatus.isOpen}
                        eager
                      />
                    ))}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] px-6 py-12 text-center">
                    <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--surface-elevated)] text-[var(--text-secondary)]">
                      <Search size={20} strokeWidth={1.75} aria-hidden="true" />
                    </div>
                    <h3 className="font-sora text-base font-semibold text-[var(--text-primary)]">
                      No matching items
                    </h3>
                    <p className="mt-1 max-w-xs text-sm text-[var(--text-secondary)]">
                      Nothing matched &ldquo;{debouncedSearch.trim()}&rdquo;. Try another dish or ingredient.
                    </p>
                    <button
                      type="button"
                      onClick={clearSearch}
                      className="mt-4 inline-flex min-h-[40px] items-center rounded-full border border-[var(--border)] bg-[var(--surface-elevated)] px-5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--primary)]"
                    >
                      Clear search
                    </button>
                  </div>
                )}
              </section>
            ) : selectedCategory !== 'all' ? (
              /* ── SINGLE CATEGORY VIEW ── */
              <section className="space-y-4">
                {currentCategory && (
                  <CustomerCategoryBanner
                    category={currentCategory}
                    itemCount={categoryProducts.length}
                  />
                )}

                {subcategories.length > 0 && (
                  <CustomerSubcategoryTabs
                    subcategories={subcategories}
                    selectedSubcategory={selectedSubcategory}
                    onSelectSubcategory={setSelectedSubcategory}
                  />
                )}

                {categoryProducts.length > 0 ? (
                  <div className={PRODUCT_GRID_CLASS}>
                    {categoryProducts.map((prod, idx) => (
                      <MenuItemRow
                        key={prod._id}
                        product={prod}
                        onSelect={setSelectedProduct}
                        isFavorite={favorites.includes(String(prod._id))}
                        onToggleFavorite={handleToggleFavorite}
                        isKitchenOpen={operatingStatus.isOpen}
                        eager={idx < 4}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] px-6 py-12 text-center">
                    <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--surface-elevated)] text-[var(--text-secondary)]">
                      <UtensilsCrossed size={20} strokeWidth={1.75} aria-hidden="true" />
                    </div>
                    <h3 className="font-sora text-base font-semibold text-[var(--text-primary)]">
                      No items in this category
                    </h3>
                    <p className="mt-1 max-w-xs text-sm text-[var(--text-secondary)]">
                      Please browse another category or view the full menu.
                    </p>
                    <button
                      type="button"
                      onClick={() => handleSelectCategory('all')}
                      className="mt-4 inline-flex min-h-[40px] items-center rounded-full bg-[var(--primary)] px-5 text-xs font-semibold text-[var(--primary-foreground)] transition-colors hover:bg-[var(--primary-hover)]"
                    >
                      View All Items
                    </button>
                  </div>
                )}
              </section>
            ) : products.length === 0 ? (
              /* ── EMPTY MENU STATE ── */
              <section className="flex flex-col items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] px-6 py-16 text-center">
                <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--surface-elevated)] text-[var(--primary)]">
                  <Coffee size={26} strokeWidth={1.75} aria-hidden="true" />
                </div>
                <h2 className="font-sora text-lg font-semibold text-[var(--text-primary)]">
                  Menu coming soon
                </h2>
                <p className="mt-1 max-w-xs text-sm text-[var(--text-secondary)]">
                  No items are currently available at {tenant.name || 'this café'}. Please check back shortly.
                </p>
              </section>
            ) : (
              /* ── ALL MENU: Popular Choices + Real Backend Category Sections ── */
              <div className="space-y-8">
                {/* Popular Choices (only when 2+ items flagged popular and fewer than all items, or keep compact) */}
                {popularItems.length >= 2 && popularItems.length < products.length && (
                  <section aria-labelledby="popular-heading" className="space-y-4">
                    <div className="flex items-baseline justify-between gap-3 border-b border-[var(--border)] pb-2.5">
                      <h2
                        id="popular-heading"
                        className="font-sora text-lg font-semibold tracking-tight text-[var(--text-primary)]"
                      >
                        Popular Choices
                      </h2>
                      <span className="text-xs font-medium tabular-nums text-[var(--text-secondary)]">
                        {popularItems.length} {popularItems.length === 1 ? 'item' : 'items'}
                      </span>
                    </div>

                    <div className={PRODUCT_GRID_CLASS}>
                      {popularItems.slice(0, 4).map((prod, idx) => (
                        <MenuItemRow
                          key={`pop-${prod._id}`}
                          product={prod}
                          onSelect={setSelectedProduct}
                          isFavorite={favorites.includes(String(prod._id))}
                          onToggleFavorite={handleToggleFavorite}
                          isKitchenOpen={operatingStatus.isOpen}
                          eager={idx < 2}
                        />
                      ))}
                    </div>
                  </section>
                )}

                {/* Categorized Menu Sections */}
                {fullMenuSections.map(({ category, items: sectionItems }, sectionIdx) => {
                  const Icon = getCategoryIcon(category);
                  const isScrollActive = activeScrollCategory === category._id;
                  return (
                    <section
                      key={category._id}
                      id={`menu-section-${category._id}`}
                      data-category-id={category._id}
                      aria-labelledby={`menu-heading-${category._id}`}
                      className="scroll-mt-44 space-y-3 sm:space-y-4"
                    >
                      <div className="flex items-center justify-between gap-3 border-b border-[var(--border)] pb-2.5">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors ${
                              isScrollActive
                                ? 'bg-[var(--primary)] text-[var(--primary-foreground)]'
                                : 'bg-[var(--surface-elevated)] text-[var(--primary)]'
                            }`}
                          >
                            <Icon size={16} strokeWidth={1.75} aria-hidden="true" />
                          </span>
                          <h2
                            id={`menu-heading-${category._id}`}
                            className="truncate font-sora text-lg font-semibold tracking-tight text-[var(--text-primary)]"
                          >
                            {category.name}
                          </h2>
                        </div>
                        <span className="shrink-0 text-xs font-medium tabular-nums text-[var(--text-secondary)]">
                          {sectionItems.length} {sectionItems.length === 1 ? 'item' : 'items'}
                        </span>
                      </div>

                      <div className={PRODUCT_GRID_CLASS}>
                        {sectionItems.map((prod, idx) => (
                          <MenuItemRow
                            key={prod._id}
                            product={prod}
                            onSelect={setSelectedProduct}
                            isFavorite={favorites.includes(String(prod._id))}
                            onToggleFavorite={handleToggleFavorite}
                            isKitchenOpen={operatingStatus.isOpen}
                            eager={sectionIdx === 0 && idx < 2}
                          />
                        ))}
                      </div>
                    </section>
                  );
                })}
              </div>
            )}
          </div>

          {/* ── RIGHT COLUMN: Sticky Order Sidebar (Desktop only) ── */}
          <div className="hidden lg:sticky lg:top-20 lg:block lg:self-start">
            <DesktopOrderSidebar
              onOpenScanner={() => openScanner()}
              isKitchenOpen={operatingStatus.isOpen}
            />
          </div>
        </div>
      </div>

      {/* Product Customization Modal */}
      <Suspense fallback={null}>
        {selectedProduct && (
          <ProductModal
            product={selectedProduct}
            onClose={() => setSelectedProduct(null)}
          />
        )}
      </Suspense>

      {/* QR Scanner Modal */}
      <Suspense fallback={null}>
        {(isScannerOpen || showScanner) && (
          <QrScannerModal
            isOpen={isScannerOpen || showScanner}
            onClose={() => {
              closeScanner();
              setShowScanner(false);
            }}
          />
        )}
      </Suspense>
    </div>
  );
}
