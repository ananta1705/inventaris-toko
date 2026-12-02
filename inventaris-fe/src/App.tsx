import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { api } from './api';
import AuthPage from './AuthPage';
import { clearSession, getEmail, getToken, UNAUTHORIZED_EVENT } from './auth';
import type { Category, Product, ProductInput } from './types';
import './App.css';
import './auth.css';

const LOW_STOCK_THRESHOLD = 5;

function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

function Inventory({
  email,
  onLogout,
}: {
  email: string | null;
  onLogout: () => void;
}) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Filter state
  const [search, setSearch] = useState('');
  const [filterCategoryId, setFilterCategoryId] = useState('');
  const [lowStockOnly, setLowStockOnly] = useState(false);

  // Category form state
  const [categoryName, setCategoryName] = useState('');

  // Product form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [productName, setProductName] = useState('');
  const [productDescription, setProductDescription] = useState('');
  const [productPrice, setProductPrice] = useState('');
  const [productStock, setProductStock] = useState('');
  const [productCategoryId, setProductCategoryId] = useState('');

  const loadCategories = useCallback(async () => {
    const data = await api.getCategories();
    setCategories(data);
    setProductCategoryId((prev) =>
      prev && data.some((c) => c.id === prev) ? prev : (data[0]?.id ?? ''),
    );
  }, []);

  const loadProducts = useCallback(async () => {
    const data = await api.getProducts({
      search: search.trim() || undefined,
      categoryId: filterCategoryId || undefined,
      lowStock: lowStockOnly || undefined,
    });
    setProducts(data);
  }, [search, filterCategoryId, lowStockOnly]);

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
    setProductDescription('');
    setProductPrice('');
    setProductStock('');
    setProductCategoryId(categories[0]?.id ?? '');
  }

  function startEditProduct(product: Product) {
    setEditingId(product.id);
    setProductName(product.name);
    setProductDescription(product.description ?? '');
    setProductPrice(String(product.price));
    setProductStock(String(product.stock));
    setProductCategoryId(product.categoryId);
    setError('');
  }

  async function handleCreateCategory(e: FormEvent) {
    e.preventDefault();
    if (!categoryName.trim()) return;
    setError('');
    setSubmitting(true);
    try {
      await api.createCategory(categoryName.trim());
      setCategoryName('');
      await loadCategories();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menambah kategori');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteCategory(id: string) {
    setError('');
    setSubmitting(true);
    try {
      await api.deleteCategory(id);
      if (filterCategoryId === id) {
        setFilterCategoryId('');
      }
      await Promise.all([loadCategories(), loadProducts()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus kategori');
    } finally {
      setSubmitting(false);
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
      description: productDescription.trim() || undefined,
      price: Number(productPrice),
      stock: Number(productStock),
      categoryId: productCategoryId,
    };

    setError('');
    setSubmitting(true);
    try {
      if (editingId) {
        await api.updateProduct(editingId, payload);
      } else {
        await api.createProduct(payload);
      }
      resetProductForm();
      await Promise.all([loadCategories(), loadProducts()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan produk');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteProduct(id: string) {
    setError('');
    setSubmitting(true);
    try {
      await api.deleteProduct(id);
      if (editingId === id) {
        resetProductForm();
      }
      await Promise.all([loadCategories(), loadProducts()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus produk');
    } finally {
      setSubmitting(false);
    }
  }

  const totalProducts = products.length;
  const totalCategories = categories.length;
  const totalStock = products.reduce((acc, item) => acc + item.stock, 0);
  const lowStockCount = products.filter(
    (item) => item.stock <= LOW_STOCK_THRESHOLD,
  ).length;

  return (
    <div className="container">
      <div className="topbar">
        <h1>Inventaris Toko</h1>
        <div className="row">
          {email && <span className="muted">{email}</span>}
          <button className="secondary" onClick={onLogout}>
            Logout
          </button>
        </div>
      </div>

      {error && (
        <div className="error" role="alert">
          <span>{error}</span>
        </div>
      )}

      <section className="summary-grid" aria-label="Ringkasan Inventaris">
        <div className="summary-card">
          <span className="summary-label">Jumlah Produk</span>
          <strong className="summary-value">{totalProducts}</strong>
        </div>
        <div className="summary-card">
          <span className="summary-label">Jumlah Kategori</span>
          <strong className="summary-value">{totalCategories}</strong>
        </div>
        <div className="summary-card">
          <span className="summary-label">Total Stok</span>
          <strong className="summary-value">{totalStock}</strong>
        </div>
        <div className="summary-card">
          <span className="summary-label">
            Stok Rendah (&le; {LOW_STOCK_THRESHOLD})
          </span>
          <strong className="summary-value warn">{lowStockCount}</strong>
        </div>
      </section>

      <div className="dashboard-grid">
        <section className="card">
          <h2>Kategori</h2>
          <form className="inline-form" onSubmit={handleCreateCategory}>
            <input
              type="text"
              placeholder="Nama kategori baru..."
              value={categoryName}
              onChange={(e) => setCategoryName(e.target.value)}
              required
            />
            <button type="submit" disabled={submitting}>
              Tambah
            </button>
          </form>

          {categories.length === 0 ? (
            <p className="muted">Belum ada kategori.</p>
          ) : (
            <ul className="category-list">
              {categories.map((cat) => (
                <li key={cat.id} className="category-item">
                  <div>
                    <strong>{cat.name}</strong>
                    <span className="muted">
                      {' '}
                      ({cat._count?.products ?? 0} produk)
                    </span>
                  </div>
                  <button
                    type="button"
                    className="danger small"
                    disabled={submitting}
                    onClick={() => handleDeleteCategory(cat.id)}
                  >
                    Hapus
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card">
          <h2>{editingId ? 'Edit Produk' : 'Tambah Produk'}</h2>
          <form className="product-form" onSubmit={handleSubmitProduct}>
            <label>
              Nama Produk
              <input
                type="text"
                required
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                placeholder="Contoh: Mouse Wireless"
              />
            </label>
            <label>
              Deskripsi
              <input
                type="text"
                value={productDescription}
                onChange={(e) => setProductDescription(e.target.value)}
                placeholder="Opsional"
              />
            </label>
            <div className="form-row">
              <label>
                Harga (Rp)
                <input
                  type="number"
                  min={0}
                  required
                  value={productPrice}
                  onChange={(e) => setProductPrice(e.target.value)}
                />
              </label>
              <label>
                Stok
                <input
                  type="number"
                  min={0}
                  required
                  value={productStock}
                  onChange={(e) => setProductStock(e.target.value)}
                />
              </label>
            </div>
            <label>
              Kategori
              <select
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
            <div className="row">
              <button
                type="submit"
                disabled={submitting || categories.length === 0}
              >
                {editingId ? 'Perbarui Produk' : 'Simpan Produk'}
              </button>
              {editingId && (
                <button
                  type="button"
                  className="secondary"
                  onClick={resetProductForm}
                >
                  Batal
                </button>
              )}
            </div>
          </form>
        </section>
      </div>

      <section className="card">
        <div className="section-header">
          <h2>Daftar Produk</h2>
          <div className="filters">
            <input
              type="search"
              placeholder="Cari nama atau deskripsi..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select
              value={filterCategoryId}
              onChange={(e) => setFilterCategoryId(e.target.value)}
              aria-label="Filter kategori"
            >
              <option value="">Semua Kategori</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={lowStockOnly}
                onChange={(e) => setLowStockOnly(e.target.checked)}
              />
              Stok rendah saja
            </label>
          </div>
        </div>

        {loading ? (
          <p className="muted">Memuat data inventaris...</p>
        ) : products.length === 0 ? (
          <p className="muted">Tidak ada produk yang cocok.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Produk</th>
                  <th>Kategori</th>
                  <th>Harga</th>
                  <th>Stok</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {products.map((product) => (
                  <tr key={product.id}>
                    <td>
                      <div className="product-name">{product.name}</div>
                      {product.description && (
                        <div className="muted">{product.description}</div>
                      )}
                    </td>
                    <td>{product.category?.name ?? '-'}</td>
                    <td>{formatRupiah(product.price)}</td>
                    <td>
                      <span
                        className={
                          product.stock <= LOW_STOCK_THRESHOLD
                            ? 'badge warn'
                            : 'badge'
                        }
                      >
                        {product.stock}
                      </span>
                    </td>
                    <td>
                      <div className="row">
                        <button
                          type="button"
                          className="secondary small"
                          onClick={() => startEditProduct(product)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="danger small"
                          disabled={submitting}
                          onClick={() => handleDeleteProduct(product.id)}
                        >
                          Hapus
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function App() {
  const [token, setToken] = useState<string | null>(getToken);
  const [email, setEmail] = useState<string | null>(getEmail);
  const [notice, setNotice] = useState('');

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
    return <AuthPage notice={notice} onAuthenticated={handleAuthenticated} />;
  }
  return <Inventory email={email} onLogout={handleLogout} />;
}

export default App;
