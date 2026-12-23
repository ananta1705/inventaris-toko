import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { api } from './api';
import AuthPage from './AuthPage';
import { clearSession, getEmail, getToken, UNAUTHORIZED_EVENT } from './auth';
import {
  AlertCircleIcon,
  BellIcon,
  CategoryIcon,
  CheckCircleIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CloseIcon,
  EditIcon,
  InventoryIcon,
  LogoIcon,
  LogoutIcon,
  MenuIcon,
  MoonIcon,
  OverviewIcon,
  PlusIcon,
  ReceiveIcon,
  SearchIcon,
  SparklesIcon,
  SunIcon,
  TrashIcon,
} from './icons';
import type { Category, Product, ProductDraft, ProductInput } from './types';
import './App.css';
import './auth.css';

type NavSection = 'inventory' | 'overview' | 'categories' | 'ai';
type Theme = 'light' | 'dark';

const THEME_KEY = 'inventaris_theme';
const DEFAULT_MIN_STOCK = 5;

function getInitialTheme(): Theme {
  const saved = localStorage.getItem(THEME_KEY);
  return saved === 'dark' ? 'dark' : 'light';
}

function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

function getInitials(email: string | null): string {
  if (!email) return 'IT';
  const name = email.split('@')[0] || 'IT';
  return name.slice(0, 2).toUpperCase();
}

function getStockStatus(product: Product): {
  label: string;
  className: string;
  isLow: boolean;
} {
  const minStock = product.minStock ?? DEFAULT_MIN_STOCK;
  if (product.stock <= 0) {
    return { label: 'Habis', className: 'badge badge-out', isLow: true };
  }
  if (product.stock <= minStock) {
    return {
      label: `${product.stock} menipis`,
      className: 'badge badge-warn',
      isLow: true,
    };
  }
  return {
    label: `${product.stock} tersedia`,
    className: 'badge badge-ok',
    isLow: false,
  };
}

const SECTION_TITLES: Record<NavSection, string> = {
  overview: 'Ringkasan',
  inventory: 'Inventaris',
  categories: 'Kategori',
  ai: 'Asisten AI',
};

function Inventory({
  email,
  theme,
  onToggleTheme,
  onLogout,
}: {
  email: string | null;
  theme: Theme;
  onToggleTheme: () => void;
  onLogout: () => void;
}) {
  const [activeNav, setActiveNav] = useState<NavSection>('inventory');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Filters & pagination (search is debounced to respect backend 10 req/min rate limit)
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [filterCategoryId, setFilterCategoryId] = useState('');
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(20);

  // Category state (create + inline edit)
  const [categoryName, setCategoryName] = useState('');
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(
    null,
  );
  const [editingCategoryName, setEditingCategoryName] = useState('');

  // Product modal state
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [showInlineAi, setShowInlineAi] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [productName, setProductName] = useState('');
  const [productSku, setProductSku] = useState('');
  const [productDescription, setProductDescription] = useState('');
  const [productPrice, setProductPrice] = useState('');
  const [productStock, setProductStock] = useState('');
  const [productMinStock, setProductMinStock] = useState(
    String(DEFAULT_MIN_STOCK),
  );
  const [productCategoryId, setProductCategoryId] = useState('');

  // Receive stock modal state
  const [receiveModalOpen, setReceiveModalOpen] = useState(false);
  const [receiveProductId, setReceiveProductId] = useState('');
  const [receiveQty, setReceiveQty] = useState('1');

  // Delete confirmation modal state
  const [deleteTarget, setDeleteTarget] = useState<{
    type: 'product' | 'category';
    id: string;
    name: string;
  } | null>(null);

  // AI Draft state (strictly human-in-the-loop: draft only, never auto-saved)
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiDraftNotice, setAiDraftNotice] = useState('');
  const [aiWarnings, setAiWarnings] = useState<string[]>([]);
  const [lastAiDraft, setLastAiDraft] = useState<ProductDraft | null>(null);

  // Debounce search input by 400ms
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(0);
    }, 400);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  // Close open modals / drawer on Escape key
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setProductModalOpen(false);
        setReceiveModalOpen(false);
        setDeleteTarget(null);
        setSidebarOpen(false);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const loadCategories = useCallback(async () => {
    const data = await api.getCategories();
    setCategories(data);
    setProductCategoryId((prev) =>
      prev && data.some((c) => c.id === prev) ? prev : (data[0]?.id ?? ''),
    );
  }, []);

  const loadProducts = useCallback(async () => {
    const data = await api.getProducts({
      search: debouncedSearch || undefined,
      categoryId: filterCategoryId || undefined,
      lowStock: lowStockOnly || undefined,
      skip: page * pageSize,
      take: pageSize,
    });
    setProducts(data);
  }, [debouncedSearch, filterCategoryId, lowStockOnly, page, pageSize]);

  const loadAll = useCallback(async () => {
    setError('');
    setLoading(true);
    try {
      await Promise.all([loadCategories(), loadProducts()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat data');
    } finally {
      setLoading(false);
    }
  }, [loadCategories, loadProducts]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  function resetProductForm() {
    setEditingId(null);
    setProductName('');
    setProductSku('');
    setProductDescription('');
    setProductPrice('');
    setProductStock('');
    setProductMinStock(String(DEFAULT_MIN_STOCK));
    setProductCategoryId(categories[0]?.id ?? '');
    setAiDraftNotice('');
    setAiWarnings([]);
  }

  function openAddProductModal(openAi = false) {
    resetProductForm();
    setShowInlineAi(openAi);
    setProductModalOpen(true);
    setError('');
  }

  function startEditProduct(product: Product) {
    setEditingId(product.id);
    setProductName(product.name);
    setProductSku(product.sku ?? '');
    setProductDescription(product.description ?? '');
    setProductPrice(String(product.price));
    setProductStock(String(product.stock));
    setProductMinStock(String(product.minStock ?? DEFAULT_MIN_STOCK));
    setProductCategoryId(product.categoryId);
    setAiDraftNotice('');
    setAiWarnings([]);
    setShowInlineAi(false);
    setProductModalOpen(true);
    setError('');
  }

  function applyDraftToForm(draft: ProductDraft) {
    setEditingId(null);
    setProductName(draft.name);
    setProductDescription(draft.description);
    setProductPrice(String(draft.price));
    setProductStock(String(draft.stock));
    if (draft.categoryId) {
      setProductCategoryId(draft.categoryId);
    } else if (!productCategoryId && categories[0]?.id) {
      setProductCategoryId(categories[0].id);
    }
    setAiWarnings(draft.warnings);
    setAiDraftNotice(
      'Draf dari AI telah diisikan ke form. Periksa kembali seluruh kolom lalu tekan "Simpan Produk" untuk menyimpan ke database.',
    );
    setProductModalOpen(true);
  }

  async function handleGenerateAiDraft(openIntoModal: boolean) {
    const trimmed = aiPrompt.trim();
    if (trimmed.length < 5) {
      setError('Masukkan deskripsi produk minimal 5 karakter untuk draf AI');
      return;
    }

    setError('');
    setSuccess('');
    setAiDraftNotice('');
    setAiWarnings([]);
    setAiLoading(true);
    try {
      const draft = await api.draftProduct(trimmed);
      setLastAiDraft(draft);
      if (openIntoModal) {
        applyDraftToForm(draft);
      } else {
        setAiWarnings(draft.warnings);
        setAiDraftNotice(
          'Draf berhasil dibuat oleh AI (belum disimpan ke database). Tinjau hasil di bawah lalu klik "Gunakan sebagai Draf di Form Produk".',
        );
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal membuat draf dari AI',
      );
    } finally {
      setAiLoading(false);
    }
  }

  async function handleSubmitProduct(e: FormEvent) {
    e.preventDefault();
    if (!productCategoryId) {
      setError('Tambahkan kategori terlebih dahulu sebelum membuat produk');
      return;
    }

    const payload: ProductInput = {
      name: productName.trim(),
      sku: productSku.trim() || undefined,
      description: productDescription.trim() || undefined,
      price: Number(productPrice),
      stock: Number(productStock),
      minStock: Number(productMinStock),
      categoryId: productCategoryId,
    };

    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      if (editingId) {
        await api.updateProduct(editingId, payload);
        setSuccess(`Produk "${payload.name}" berhasil diperbarui.`);
      } else {
        await api.createProduct(payload);
        setSuccess(`Produk "${payload.name}" berhasil disimpan.`);
      }
      setProductModalOpen(false);
      resetProductForm();
      await Promise.all([loadCategories(), loadProducts()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan produk');
    } finally {
      setSubmitting(false);
    }
  }

  function openReceiveStockModal(presetProductId?: string) {
    const defaultId = presetProductId || products[0]?.id || '';
    setReceiveProductId(defaultId);
    setReceiveQty('1');
    setReceiveModalOpen(true);
    setError('');
  }

  async function handleReceiveStock(e: FormEvent) {
    e.preventDefault();
    const target = products.find((p) => p.id === receiveProductId);
    const qty = Number(receiveQty);
    if (!target || !Number.isInteger(qty) || qty < 1) {
      setError('Pilih produk dan masukkan jumlah stok masuk minimal 1');
      return;
    }

    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      const newStock = target.stock + qty;
      await api.updateProduct(target.id, { stock: newStock });
      setReceiveModalOpen(false);
      setSuccess(
        `Stok "${target.name}" bertambah +${qty} (sekarang ${newStock}).`,
      );
      await loadProducts();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menambah stok');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCreateCategory(e: FormEvent) {
    e.preventDefault();
    if (!categoryName.trim()) return;
    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      const name = categoryName.trim();
      await api.createCategory(name);
      setCategoryName('');
      setSuccess(`Kategori "${name}" berhasil ditambahkan.`);
      await loadCategories();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menambah kategori');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSaveCategoryEdit(e: FormEvent) {
    e.preventDefault();
    if (!editingCategoryId || !editingCategoryName.trim()) return;
    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      const nextName = editingCategoryName.trim();
      await api.updateCategory(editingCategoryId, nextName);
      setEditingCategoryId(null);
      setEditingCategoryName('');
      setSuccess(`Kategori berhasil diubah menjadi "${nextName}".`);
      await Promise.all([loadCategories(), loadProducts()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui kategori');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      if (deleteTarget.type === 'product') {
        await api.deleteProduct(deleteTarget.id);
        setSuccess(`Produk "${deleteTarget.name}" berhasil dihapus.`);
      } else {
        await api.deleteCategory(deleteTarget.id);
        if (filterCategoryId === deleteTarget.id) {
          setFilterCategoryId('');
          setPage(0);
        }
        setSuccess(`Kategori "${deleteTarget.name}" berhasil dihapus.`);
      }
      setDeleteTarget(null);
      await Promise.all([loadCategories(), loadProducts()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus data');
      setDeleteTarget(null);
    } finally {
      setSubmitting(false);
    }
  }

  function handleNavigate(section: NavSection) {
    setActiveNav(section);
    setSidebarOpen(false);
  }

  function handleBellClick() {
    setActiveNav('inventory');
    setLowStockOnly((prev) => !prev);
    setPage(0);
  }

  const totalProducts = products.length;
  const totalCategories = categories.length;
  const totalStock = products.reduce((acc, item) => acc + item.stock, 0);
  const lowStockProducts = products.filter((item) => getStockStatus(item).isLow);
  const lowStockCount = lowStockProducts.length;
  const selectedReceiveProduct = products.find(
    (p) => p.id === receiveProductId,
  );
  const receiveQtyNum = Number(receiveQty);
  const receivePreviewStock =
    selectedReceiveProduct && Number.isInteger(receiveQtyNum) && receiveQtyNum > 0
      ? selectedReceiveProduct.stock + receiveQtyNum
      : null;

  return (
    <div className="app-shell">
      <div
        className={sidebarOpen ? 'sidebar-backdrop open' : 'sidebar-backdrop'}
        onClick={() => setSidebarOpen(false)}
        aria-hidden="true"
      />

      <aside className={sidebarOpen ? 'sidebar open' : 'sidebar'}>
        <div className="sidebar-brand">
          <div className="brand-mark">
            <LogoIcon size={19} />
          </div>
          <div className="brand-text">
            <span className="brand-name">Inventaris</span>
            <span className="brand-sub">Toko</span>
          </div>
          <button
            type="button"
            className="sidebar-close"
            onClick={() => setSidebarOpen(false)}
            aria-label="Tutup menu"
          >
            <CloseIcon size={18} />
          </button>
        </div>

        <div className="store-card">
          <div className="store-avatar">{getInitials(email)}</div>
          <div className="store-meta">
            <span className="store-email" title={email ?? undefined}>
              {email ?? 'Pengguna'}
            </span>
            <span className="store-badge">Sesi JWT Aktif</span>
          </div>
        </div>

        <nav className="nav-section" aria-label="Menu Utama">
          <span className="nav-label">Operasional</span>
          <button
            type="button"
            className={activeNav === 'overview' ? 'nav-item active' : 'nav-item'}
            onClick={() => handleNavigate('overview')}
          >
            <OverviewIcon size={18} />
            <span>Ringkasan</span>
          </button>
          <button
            type="button"
            className={
              activeNav === 'inventory' ? 'nav-item active' : 'nav-item'
            }
            onClick={() => handleNavigate('inventory')}
          >
            <InventoryIcon size={18} />
            <span>Inventaris</span>
            {lowStockCount > 0 && (
              <span className="nav-badge">{lowStockCount}</span>
            )}
          </button>
          <button
            type="button"
            className={
              activeNav === 'categories' ? 'nav-item active' : 'nav-item'
            }
            onClick={() => handleNavigate('categories')}
          >
            <CategoryIcon size={18} />
            <span>Kategori</span>
          </button>
          <button
            type="button"
            className={activeNav === 'ai' ? 'nav-item active' : 'nav-item'}
            onClick={() => handleNavigate('ai')}
          >
            <SparklesIcon size={18} />
            <span>Asisten AI</span>
          </button>
        </nav>

        <div className="nav-section nav-section-bottom">
          <span className="nav-label">Akun</span>
          <button
            type="button"
            className="nav-item nav-logout"
            onClick={onLogout}
          >
            <LogoutIcon size={18} />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      <div className="main-area">
        <header className="header-bar">
          <div className="header-left">
            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setSidebarOpen(true)}
              aria-label="Buka menu navigasi"
            >
              <MenuIcon size={18} />
            </button>
            <div className="breadcrumb">
              <span className="breadcrumb-root">Inventaris Toko</span>
              <span className="breadcrumb-sep">&rsaquo;</span>
              <span className="breadcrumb-current">
                {SECTION_TITLES[activeNav]}
              </span>
            </div>
          </div>

          <div className="header-right">
            <button
              type="button"
              className="icon-btn"
              onClick={handleBellClick}
              title={
                lowStockCount > 0
                  ? `${lowStockCount} produk stok menipis — klik untuk filter`
                  : 'Tidak ada stok menipis'
              }
              aria-label="Filter notifikasi stok menipis"
            >
              <BellIcon size={17} />
              {lowStockCount > 0 && (
                <span className="bell-dot">{lowStockCount}</span>
              )}
            </button>

            <button
              type="button"
              className="pill-btn"
              onClick={onToggleTheme}
              aria-label={
                theme === 'dark'
                  ? 'Aktifkan mode terang'
                  : 'Aktifkan mode gelap'
              }
            >
              {theme === 'dark' ? <SunIcon size={16} /> : <MoonIcon size={16} />}
              <span>{theme === 'dark' ? 'Light mode' : 'Dark mode'}</span>
            </button>

            <button
              type="button"
              className="pill-btn desktop-only"
              onClick={onLogout}
            >
              <LogoutIcon size={15} />
              <span>Logout</span>
            </button>
          </div>
        </header>

        <main className="main-content">
          {error && (
            <div className="alert-banner alert-error" role="alert">
              <AlertCircleIcon size={18} />
              <span>{error}</span>
              <button
                type="button"
                className="alert-close"
                onClick={() => setError('')}
                aria-label="Tutup pesan error"
              >
                <CloseIcon size={16} />
              </button>
            </div>
          )}

          {success && (
            <div className="alert-banner alert-success" role="status">
              <CheckCircleIcon size={18} />
              <span>{success}</span>
              <button
                type="button"
                className="alert-close"
                onClick={() => setSuccess('')}
                aria-label="Tutup notifikasi"
              >
                <CloseIcon size={16} />
              </button>
            </div>
          )}

          <div className="status-banner">
            <div className="status-banner-left">
              {lowStockCount > 0 ? (
                <>
                  <AlertCircleIcon size={18} className="status-icon-warn" />
                  <span>
                    Ada <strong>{lowStockCount} produk</strong> dengan stok
                    menipis atau habis pada tampilan ini.
                  </span>
                </>
              ) : (
                <>
                  <SparklesIcon size={18} className="status-icon-ok" />
                  <span>
                    Stok katalog terpantau aman. Gunakan{' '}
                    <strong>Asisten AI</strong> untuk menyusun draf produk lebih
                    cepat (tetap wajib ditinjau manusia).
                  </span>
                </>
              )}
            </div>
            {lowStockCount > 0 ? (
              <button
                type="button"
                className="btn-primary btn-sm"
                onClick={() => {
                  setActiveNav('inventory');
                  setLowStockOnly(true);
                  setPage(0);
                }}
              >
                Filter Stok Menipis
              </button>
            ) : (
              <button
                type="button"
                className="btn-primary btn-sm"
                onClick={() => handleNavigate('ai')}
              >
                Buka Asisten AI
              </button>
            )}
          </div>

          {activeNav === 'overview' && (
            <>
              <div className="page-header">
                <h1>Ringkasan</h1>
                <p>Pantau statistik utama katalog dan produk yang perlu restok.</p>
              </div>

              <section className="summary-grid" aria-label="Ringkasan Inventaris">
                <div className="summary-card">
                  <span className="summary-label">Produk di Halaman</span>
                  <strong className="summary-value">{totalProducts}</strong>
                </div>
                <div className="summary-card">
                  <span className="summary-label">Jumlah Kategori</span>
                  <strong className="summary-value blue">
                    {totalCategories}
                  </strong>
                </div>
                <div className="summary-card">
                  <span className="summary-label">Total Stok</span>
                  <strong className="summary-value">{totalStock}</strong>
                </div>
                <div className="summary-card">
                  <span className="summary-label">Stok Menipis / Habis</span>
                  <strong className="summary-value warn">{lowStockCount}</strong>
                </div>
              </section>

              <section className="card">
                <div className="catalog-header">
                  <div>
                    <div className="catalog-label">Perlu perhatian</div>
                    <div className="catalog-count">
                      {lowStockCount} produk stok menipis
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn-soft btn-sm"
                    onClick={() => handleNavigate('inventory')}
                  >
                    Lihat Semua Produk
                  </button>
                </div>

                {lowStockProducts.length === 0 ? (
                  <div className="empty-state">
                    <p>Tidak ada produk dengan stok menipis saat ini.</p>
                  </div>
                ) : (
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Produk</th>
                          <th>Kategori</th>
                          <th>Stok</th>
                          <th className="num-col">Harga</th>
                          <th>Aksi</th>
                        </tr>
                      </thead>
                      <tbody>
                        {lowStockProducts.map((product) => {
                          const status = getStockStatus(product);
                          return (
                            <tr key={product.id}>
                              <td className="product-name">{product.name}</td>
                              <td>{product.category?.name ?? '-'}</td>
                              <td>
                                <span className={status.className}>
                                  {status.label}
                                </span>
                              </td>
                              <td className="num-col">
                                {formatRupiah(product.price)}
                              </td>
                              <td>
                                <button
                                  type="button"
                                  className="btn-soft btn-sm"
                                  onClick={() =>
                                    openReceiveStockModal(product.id)
                                  }
                                >
                                  <ReceiveIcon size={14} />
                                  <span>Terima Stok</span>
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          )}

          {activeNav === 'inventory' && (
            <>
              <div className="page-header">
                <h1>Inventaris</h1>
                <p>
                  Kelola detail produk, terima stok baru, dan pantau ketersediaan
                  katalog Anda.
                </p>
              </div>

              <div className="toolbar-row">
                <div className="search-box">
                  <SearchIcon size={17} className="search-icon" />
                  <input
                    id="inventory-search"
                    name="search"
                    type="search"
                    placeholder="Cari nama produk..."
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                  />
                </div>
                <select
                  id="inventory-category-filter"
                  name="categoryFilter"
                  value={filterCategoryId}
                  onChange={(e) => {
                    setFilterCategoryId(e.target.value);
                    setPage(0);
                  }}
                  aria-label="Filter kategori"
                >
                  <option value="">Semua Kategori</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className={
                    lowStockOnly
                      ? 'btn-secondary active-filter'
                      : 'btn-secondary'
                  }
                  onClick={() => {
                    setLowStockOnly((prev) => !prev);
                    setPage(0);
                  }}
                  aria-pressed={lowStockOnly}
                >
                  <AlertCircleIcon size={16} />
                  <span>Stok menipis</span>
                </button>
              </div>

              <div className="actions-row">
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => openAddProductModal(false)}
                >
                  <PlusIcon size={17} />
                  <span>Tambah Produk</span>
                </button>
                <button
                  type="button"
                  className="btn-soft"
                  disabled={products.length === 0}
                  onClick={() => openReceiveStockModal()}
                >
                  <ReceiveIcon size={17} />
                  <span>Terima Stok</span>
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => openAddProductModal(true)}
                >
                  <SparklesIcon size={16} />
                  <span>Draf AI</span>
                </button>
              </div>

              <section className="card">
                <div className="catalog-header">
                  <div>
                    <div className="catalog-label">Katalog Anda</div>
                    <div className="catalog-count">
                      {loading ? 'Memuat...' : `${totalProducts} produk`}
                    </div>
                  </div>
                  <label className="page-size-control" htmlFor="page-size">
                    <span>Tampilkan</span>
                    <select
                      id="page-size"
                      name="pageSize"
                      value={pageSize}
                      onChange={(e) => {
                        setPageSize(Number(e.target.value));
                        setPage(0);
                      }}
                    >
                      <option value={10}>10</option>
                      <option value={20}>20</option>
                      <option value={50}>50</option>
                    </select>
                  </label>
                </div>

                {loading ? (
                  <div className="empty-state">
                    <p>Memuat data inventaris...</p>
                  </div>
                ) : products.length === 0 ? (
                  <div className="empty-state">
                    <InventoryIcon size={28} />
                    <p>
                      {debouncedSearch || filterCategoryId || lowStockOnly
                        ? 'Tidak ada produk yang cocok dengan filter saat ini.'
                        : 'Belum ada produk di katalog Anda.'}
                    </p>
                    {categories.length === 0 ? (
                      <button
                        type="button"
                        className="btn-soft btn-sm"
                        onClick={() => handleNavigate('categories')}
                      >
                        Buat Kategori Dahulu
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn-primary btn-sm"
                        onClick={() => openAddProductModal(false)}
                      >
                        <PlusIcon size={15} />
                        <span>Tambah Produk Pertama</span>
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Produk</th>
                          <th>SKU</th>
                          <th>Kategori</th>
                          <th>Stok</th>
                          <th className="num-col">Harga</th>
                          <th>Aksi</th>
                        </tr>
                      </thead>
                      <tbody>
                        {products.map((product) => {
                          const status = getStockStatus(product);
                          return (
                            <tr key={product.id}>
                              <td>
                                <div className="product-name">
                                  {product.name}
                                </div>
                                {product.description && (
                                  <div className="product-desc">
                                    {product.description}
                                  </div>
                                )}
                              </td>
                              <td>
                                <span className="sku-tag">
                                  {product.sku || '-'}
                                </span>
                              </td>
                              <td>{product.category?.name ?? '-'}</td>
                              <td>
                                <span className={status.className}>
                                  {status.label}
                                </span>
                              </td>
                              <td className="num-col">
                                {formatRupiah(product.price)}
                              </td>
                              <td>
                                <div className="action-cell">
                                  <button
                                    type="button"
                                    className="text-btn text-btn-blue"
                                    onClick={() => startEditProduct(product)}
                                  >
                                    <EditIcon size={14} />
                                    <span>Edit</span>
                                  </button>
                                  <button
                                    type="button"
                                    className="text-btn text-btn-red"
                                    onClick={() =>
                                      setDeleteTarget({
                                        type: 'product',
                                        id: product.id,
                                        name: product.name,
                                      })
                                    }
                                  >
                                    <TrashIcon size={14} />
                                    <span>Hapus</span>
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}

                <div className="pagination-bar">
                  <span>
                    Menampilkan {products.length} produk &middot; Halaman{' '}
                    <strong>{page + 1}</strong>
                  </span>
                  <div className="pagination-actions">
                    <button
                      type="button"
                      className="btn-secondary btn-sm"
                      disabled={page === 0 || loading}
                      onClick={() => setPage((p) => Math.max(0, p - 1))}
                    >
                      <ChevronLeftIcon size={15} />
                      <span>Sebelumnya</span>
                    </button>
                    <button
                      type="button"
                      className="btn-secondary btn-sm"
                      disabled={products.length < pageSize || loading}
                      onClick={() => setPage((p) => p + 1)}
                    >
                      <span>Berikutnya</span>
                      <ChevronRightIcon size={15} />
                    </button>
                  </div>
                </div>
              </section>
            </>
          )}

          {activeNav === 'categories' && (
            <>
              <div className="page-header">
                <h1>Kategori</h1>
                <p>
                  Kelompokkan produk agar mudah dicari dan difilter di katalog.
                </p>
              </div>

              <section className="card card-padded">
                <form className="inline-form" onSubmit={handleCreateCategory}>
                  <input
                    id="category-name-input"
                    name="categoryName"
                    type="text"
                    placeholder="Nama kategori baru (mis. Elektronik, Alat Tulis)..."
                    value={categoryName}
                    onChange={(e) => setCategoryName(e.target.value)}
                    required
                    maxLength={100}
                  />
                  <button
                    type="submit"
                    className="btn-primary"
                    disabled={submitting}
                  >
                    <PlusIcon size={16} />
                    <span>Tambah Kategori</span>
                  </button>
                </form>

                {categories.length === 0 ? (
                  <div className="empty-state">
                    <CategoryIcon size={28} />
                    <p>Belum ada kategori. Tambahkan kategori pertama Anda.</p>
                  </div>
                ) : (
                  <ul className="category-list">
                    {categories.map((cat) => (
                      <li key={cat.id} className="category-item">
                        {editingCategoryId === cat.id ? (
                          <form
                            className="category-edit-form"
                            onSubmit={handleSaveCategoryEdit}
                          >
                            <input
                              id={`edit-category-${cat.id}`}
                              name="editCategoryName"
                              type="text"
                              value={editingCategoryName}
                              onChange={(e) =>
                                setEditingCategoryName(e.target.value)
                              }
                              required
                              maxLength={100}
                            />
                            <button
                              type="submit"
                              className="btn-primary btn-sm"
                              disabled={submitting}
                            >
                              Simpan
                            </button>
                            <button
                              type="button"
                              className="btn-secondary btn-sm"
                              onClick={() => {
                                setEditingCategoryId(null);
                                setEditingCategoryName('');
                              }}
                            >
                              Batal
                            </button>
                          </form>
                        ) : (
                          <>
                            <div>
                              <strong>{cat.name}</strong>
                              <span className="muted">
                                {' '}
                                ({cat._count?.products ?? 0} produk)
                              </span>
                            </div>
                            <div className="action-cell">
                              <button
                                type="button"
                                className="text-btn text-btn-blue"
                                onClick={() => {
                                  setEditingCategoryId(cat.id);
                                  setEditingCategoryName(cat.name);
                                }}
                              >
                                <EditIcon size={14} />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                className="text-btn text-btn-red"
                                onClick={() =>
                                  setDeleteTarget({
                                    type: 'category',
                                    id: cat.id,
                                    name: cat.name,
                                  })
                                }
                              >
                                <TrashIcon size={14} />
                                <span>Hapus</span>
                              </button>
                            </div>
                          </>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </>
          )}

          {activeNav === 'ai' && (
            <>
              <div className="page-header">
                <h1>Asisten AI</h1>
                <p>
                  Ubah catatan teks bebas menjadi draf produk terstruktur. Hasil
                  AI <strong>tidak pernah disimpan otomatis</strong> ke database
                  (prinsip <em>human-in-the-loop</em>).
                </p>
              </div>

              <section className="card card-padded ai-workspace">
                <label htmlFor="ai-workspace-prompt">
                  <strong>Catatan Produk (Teks Bebas)</strong>
                </label>
                <textarea
                  id="ai-workspace-prompt"
                  name="aiPrompt"
                  rows={4}
                  maxLength={1000}
                  placeholder="Contoh: Mouse wireless ergonomis 2.4GHz harga 150000 stok 12 kategori Elektronik"
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                />
                <div className="row">
                  <button
                    type="button"
                    className="btn-primary"
                    disabled={aiLoading}
                    onClick={() => handleGenerateAiDraft(false)}
                  >
                    <SparklesIcon size={16} />
                    <span>
                      {aiLoading ? 'Membuat draf...' : 'Buat Draf AI'}
                    </span>
                  </button>
                  {aiPrompt && (
                    <button
                      type="button"
                      className="btn-secondary"
                      disabled={aiLoading}
                      onClick={() => setAiPrompt('')}
                    >
                      Bersihkan
                    </button>
                  )}
                </div>

                {aiDraftNotice && (
                  <div className="ai-notice" role="status">
                    <span>{aiDraftNotice}</span>
                    {aiWarnings.length > 0 && (
                      <ul className="ai-warnings">
                        {aiWarnings.map((warning, idx) => (
                          <li key={idx}>{warning}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

                {lastAiDraft && (
                  <>
                    <div className="ai-preview-grid">
                      <div className="ai-preview-item">
                        <span className="ai-preview-label">Nama Produk</span>
                        <span className="ai-preview-value">
                          {lastAiDraft.name || '(kosong / fallback)'}
                        </span>
                      </div>
                      <div className="ai-preview-item">
                        <span className="ai-preview-label">Deskripsi</span>
                        <span className="ai-preview-value">
                          {lastAiDraft.description || '-'}
                        </span>
                      </div>
                      <div className="ai-preview-item">
                        <span className="ai-preview-label">Harga</span>
                        <span className="ai-preview-value">
                          {formatRupiah(lastAiDraft.price)}
                        </span>
                      </div>
                      <div className="ai-preview-item">
                        <span className="ai-preview-label">Stok</span>
                        <span className="ai-preview-value">
                          {lastAiDraft.stock}
                        </span>
                      </div>
                      <div className="ai-preview-item">
                        <span className="ai-preview-label">Kategori Cocok</span>
                        <span className="ai-preview-value">
                          {lastAiDraft.categoryId
                            ? (lastAiDraft.suggestedCategoryName ?? 'Cocok')
                            : lastAiDraft.suggestedCategoryName
                              ? `${lastAiDraft.suggestedCategoryName} (belum ada di DB)`
                              : 'Belum cocok'}
                        </span>
                      </div>
                      <div className="ai-preview-item">
                        <span className="ai-preview-label">Status Fallback</span>
                        <span className="ai-preview-value">
                          {lastAiDraft.fallbackUsed ? 'Ya (perlu cek)' : 'Tidak'}
                        </span>
                      </div>
                    </div>

                    <div className="row">
                      <button
                        type="button"
                        className="btn-primary"
                        onClick={() => applyDraftToForm(lastAiDraft)}
                      >
                        <EditIcon size={15} />
                        <span>Gunakan sebagai Draf di Form Produk</span>
                      </button>
                    </div>
                  </>
                )}
              </section>
            </>
          )}
        </main>
      </div>

      {/* Product Modal (Tambah / Edit + Inline AI Draft) */}
      {productModalOpen && (
        <div
          className="modal-overlay"
          onClick={() => setProductModalOpen(false)}
        >
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="product-modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h2 id="product-modal-title">
                {editingId ? 'Edit Produk' : 'Tambah Produk'}
              </h2>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setProductModalOpen(false)}
                aria-label="Tutup form produk"
              >
                <CloseIcon size={17} />
              </button>
            </div>

            <div className="modal-body">
              {!editingId && (
                <div>
                  <button
                    type="button"
                    className="btn-soft btn-sm"
                    onClick={() => setShowInlineAi((prev) => !prev)}
                  >
                    <SparklesIcon size={15} />
                    <span>
                      {showInlineAi
                        ? 'Sembunyikan Asisten Draf AI'
                        : 'Isi Otomatis dengan Draf AI'}
                    </span>
                  </button>
                </div>
              )}

              {!editingId && showInlineAi && (
                <div className="ai-box" aria-label="Asisten Draf Produk AI">
                  <div className="ai-box-header">
                    <strong>Asisten Draf Produk (AI)</strong>
                    <span className="muted">Draf saja — wajib ditinjau</span>
                  </div>
                  <textarea
                    id="inline-ai-prompt"
                    name="inlineAiPrompt"
                    rows={2}
                    placeholder="Contoh: Mouse wireless ergonomis 2.4GHz harga 150000 stok 12 kategori Elektronik"
                    value={aiPrompt}
                    onChange={(e) => setAiPrompt(e.target.value)}
                    maxLength={1000}
                  />
                  <div className="row">
                    <button
                      type="button"
                      className="btn-primary btn-sm"
                      disabled={aiLoading || submitting}
                      onClick={() => handleGenerateAiDraft(true)}
                    >
                      <SparklesIcon size={14} />
                      <span>
                        {aiLoading ? 'Membuat draf...' : 'Buat Draf AI'}
                      </span>
                    </button>
                  </div>
                </div>
              )}

              {aiDraftNotice && (
                <div className="ai-notice" role="status">
                  <span>{aiDraftNotice}</span>
                  {aiWarnings.length > 0 && (
                    <ul className="ai-warnings">
                      {aiWarnings.map((warning, idx) => (
                        <li key={idx}>{warning}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              <form className="modal-form" onSubmit={handleSubmitProduct}>
                <label htmlFor="product-name">
                  Nama Produk
                  <input
                    id="product-name"
                    name="name"
                    type="text"
                    required
                    value={productName}
                    onChange={(e) => setProductName(e.target.value)}
                    placeholder="Contoh: Mouse Wireless"
                  />
                </label>

                <div className="form-grid-2">
                  <label htmlFor="product-sku">
                    SKU (Opsional)
                    <input
                      id="product-sku"
                      name="sku"
                      type="text"
                      value={productSku}
                      onChange={(e) => setProductSku(e.target.value)}
                      placeholder="Contoh: SKU-001"
                    />
                  </label>
                  <label htmlFor="product-category">
                    Kategori
                    <select
                      id="product-category"
                      name="categoryId"
                      value={productCategoryId}
                      onChange={(e) => setProductCategoryId(e.target.value)}
                      required
                    >
                      {categories.length === 0 ? (
                        <option value="">-- Buat kategori dahulu --</option>
                      ) : (
                        categories.map((cat) => (
                          <option key={cat.id} value={cat.id}>
                            {cat.name}
                          </option>
                        ))
                      )}
                    </select>
                  </label>
                </div>

                <label htmlFor="product-description">
                  Deskripsi (Opsional)
                  <input
                    id="product-description"
                    name="description"
                    type="text"
                    value={productDescription}
                    onChange={(e) => setProductDescription(e.target.value)}
                    placeholder="Keterangan singkat produk"
                  />
                </label>

                <div className="form-grid-2">
                  <label htmlFor="product-price">
                    Harga (Rp)
                    <input
                      id="product-price"
                      name="price"
                      type="number"
                      min={0}
                      required
                      value={productPrice}
                      onChange={(e) => setProductPrice(e.target.value)}
                    />
                  </label>
                  <label htmlFor="product-stock">
                    Stok
                    <input
                      id="product-stock"
                      name="stock"
                      type="number"
                      min={0}
                      required
                      value={productStock}
                      onChange={(e) => setProductStock(e.target.value)}
                    />
                  </label>
                </div>

                <label htmlFor="product-min-stock">
                  Batas Stok Minimum
                  <input
                    id="product-min-stock"
                    name="minStock"
                    type="number"
                    min={0}
                    required
                    value={productMinStock}
                    onChange={(e) => setProductMinStock(e.target.value)}
                  />
                </label>

                <div className="modal-footer">
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => setProductModalOpen(false)}
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="btn-primary"
                    disabled={submitting || categories.length === 0}
                  >
                    {submitting
                      ? 'Menyimpan...'
                      : editingId
                        ? 'Perbarui Produk'
                        : 'Simpan Produk'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Receive Stock Modal */}
      {receiveModalOpen && (
        <div
          className="modal-overlay"
          onClick={() => setReceiveModalOpen(false)}
        >
          <div
            className="modal-card modal-card-sm"
            role="dialog"
            aria-modal="true"
            aria-labelledby="receive-modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h2 id="receive-modal-title">Terima Stok</h2>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setReceiveModalOpen(false)}
                aria-label="Tutup form terima stok"
              >
                <CloseIcon size={17} />
              </button>
            </div>

            <div className="modal-body">
              <form className="modal-form" onSubmit={handleReceiveStock}>
                <label htmlFor="receive-product">
                  Pilih Produk
                  <select
                    id="receive-product"
                    name="receiveProductId"
                    value={receiveProductId}
                    onChange={(e) => setReceiveProductId(e.target.value)}
                    required
                  >
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} (Stok saat ini: {p.stock})
                      </option>
                    ))}
                  </select>
                </label>

                <label htmlFor="receive-qty">
                  Jumlah Stok Masuk
                  <input
                    id="receive-qty"
                    name="receiveQty"
                    type="number"
                    min={1}
                    required
                    value={receiveQty}
                    onChange={(e) => setReceiveQty(e.target.value)}
                  />
                </label>

                {selectedReceiveProduct && receivePreviewStock !== null && (
                  <div className="receive-preview">
                    Stok baru: {selectedReceiveProduct.stock} + {receiveQtyNum}{' '}
                    = <strong>{receivePreviewStock}</strong>
                  </div>
                )}

                <div className="modal-footer">
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => setReceiveModalOpen(false)}
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="btn-primary"
                    disabled={submitting || !selectedReceiveProduct}
                  >
                    {submitting ? 'Memproses...' : 'Tambahkan Stok'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="modal-overlay" onClick={() => setDeleteTarget(null)}>
          <div
            className="modal-card modal-card-sm"
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h2 id="delete-modal-title">
                Hapus {deleteTarget.type === 'product' ? 'Produk' : 'Kategori'}
              </h2>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setDeleteTarget(null)}
                aria-label="Tutup konfirmasi hapus"
              >
                <CloseIcon size={17} />
              </button>
            </div>
            <div className="modal-body">
              <p>
                Yakin ingin menghapus{' '}
                <strong>&ldquo;{deleteTarget.name}&rdquo;</strong>? Tindakan ini
                tidak dapat dibatalkan.
              </p>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setDeleteTarget(null)}
                >
                  Batal
                </button>
                <button
                  type="button"
                  className="btn-danger"
                  disabled={submitting}
                  onClick={handleConfirmDelete}
                >
                  {submitting ? 'Menghapus...' : 'Ya, Hapus'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function App() {
  const [token, setToken] = useState<string | null>(getToken);
  const [email, setEmail] = useState<string | null>(getEmail);
  const [notice, setNotice] = useState('');
  const [theme, setTheme] = useState<Theme>(getInitialTheme);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  // api.ts mengirim event ini bila server membalas 401 pada request ber-token
  useEffect(() => {
    function handleUnauthorized(e: Event) {
      setToken(null);
      setEmail(null);
      setNotice((e as CustomEvent<string>).detail);
    }
    window.addEventListener(UNAUTHORIZED_EVENT, handleUnauthorized);
    return () =>
      window.removeEventListener(UNAUTHORIZED_EVENT, handleUnauthorized);
  }, []);

  function toggleTheme() {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }

  function handleAuthenticated(newToken: string, newEmail: string) {
    setToken(newToken);
    setEmail(newEmail);
    setNotice('');
  }

  function handleLogout() {
    clearSession();
    setToken(null);
    setEmail(null);
    setNotice('');
  }

  if (!token) {
    return (
      <AuthPage
        notice={notice}
        theme={theme}
        onToggleTheme={toggleTheme}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  return (
    <Inventory
      email={email}
      theme={theme}
      onToggleTheme={toggleTheme}
      onLogout={handleLogout}
    />
  );
}

export default App;
