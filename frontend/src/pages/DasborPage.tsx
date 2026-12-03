import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ChevronRight,
  Clock,
  Filter,
  Info,
  Sparkles,
  Tag,
  Wallet,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { Button } from '../components/Button';
import { StatusBadge } from '../components/StatusBadge';
import {
  expiryLabel,
  fetchModelProducts,
  fetchOverview,
  modelStatus,
  sortByPriority,
  stockValue,
  type ModelOverview,
  type ModelProduct,
  type ModelStatus,
} from '../lib/modelApi';
import {
  formatInteger,
  formatIsoDateId,
  formatRupiahCompact,
  formatRupiahExact,
} from '../lib/format';
import './DasborPage.css';

type FilterTab = 'Semua' | ModelStatus;
const PAGE_SIZE = 7;

export function DasborPage() {
  const navigate = useNavigate();
  const [overview, setOverview] = useState<ModelOverview | null>(null);
  const [items, setItems] = useState<ModelProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<FilterTab>('Semua');
  const [page, setPage] = useState(1);

  useEffect(() => {
    let cancelled = false;

    Promise.all([fetchOverview(), fetchModelProducts()])
      .then(([ovw, products]) => {
        if (cancelled) return;
        setOverview(ovw);
        setItems(products);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Gagal memuat data model.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const statusCounts = useMemo(() => {
    const counts: Record<ModelStatus, number> = { Diskon: 0, Pantau: 0, Normal: 0 };
    for (const item of items) counts[modelStatus(item)] += 1;
    return counts;
  }, [items]);

  const sortedItems = useMemo(() => sortByPriority(items), [items]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sortedItems.filter((item) => {
      if (activeTab !== 'Semua' && modelStatus(item) !== activeTab) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.sku.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [sortedItems, activeTab, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visibleItems = filteredItems.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE,
  );

  /** Page numbers to render: first, last and ±1 around the current page. */
  const pageButtons = useMemo(() => {
    const wanted = new Set<number>([1, totalPages, safePage - 1, safePage, safePage + 1]);
    return [...wanted]
      .filter((p) => p >= 1 && p <= totalPages)
      .sort((a, b) => a - b);
  }, [safePage, totalPages]);

  const totalStockValue = useMemo(
    () => items.reduce((sum, p) => sum + stockValue(p), 0),
    [items],
  );
  const expiringSoonCount = useMemo(
    () => items.filter((p) => p.days_to_expiry <= 7).length,
    [items],
  );
  const extraProfit = useMemo(
    () => items.reduce((sum, p) => sum + Math.max(0, p.expected_incremental_profit), 0),
    [items],
  );

  const asOfLabel = overview
    ? `Data per ${formatIsoDateId(overview.as_of)}`
    : 'Memuat data…';
  const subtitle = overview
    ? `Data per ${formatIsoDateId(overview.as_of)} · ${formatInteger(
        overview.product_count,
      )} produk dianalisis model diskon`
    : 'Memuat data model…';

  const handleDownloadCsv = () => {
    const headers = [
      'product_id',
      'name',
      'sku',
      'category',
      'stock_open',
      'days_to_expiry',
      'list_price',
      'unit_cost',
      'stock_value',
      'recommended_discount_pct',
      'expected_incremental_profit',
      'status',
    ];
    const rows = filteredItems.map((item) =>
      [
        item.product_id,
        `"${item.name.replace(/"/g, '""')}"`,
        `"${item.sku.replace(/"/g, '""')}"`,
        `"${item.category.replace(/"/g, '""')}"`,
        item.stock_open,
        item.days_to_expiry,
        item.list_price,
        item.unit_cost,
        stockValue(item),
        item.recommended_discount_pct,
        item.expected_incremental_profit,
        modelStatus(item),
      ].join(','),
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kapanin-dasbor-${overview?.as_of ?? 'model'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AppShell
      title="Dasbor"
      asOfDateLabel={asOfLabel}
      searchQuery={searchQuery}
      onSearchChange={(val) => {
        setSearchQuery(val);
        setPage(1);
      }}
    >
      {error && !loading && (
        <div className="kp-error-banner" role="alert">
          <AlertTriangle size={16} strokeWidth={1.75} />
          <span>Gagal memuat data model: {error}</span>
        </div>
      )}

      {!loading && !error && (
        <div className="kp-sim-banner" role="status">
          <Info size={16} strokeWidth={1.75} />
          <span>
            Hasil model diskon berupa simulasi data sintetis dan belum
            divalidasi di toko nyata.
          </span>
        </div>
      )}

      <div className="kp-section-head">
        <div>
          <h2 className="kp-section-head__title">Ringkasan stok</h2>
          <p className="kp-section-head__sub">{subtitle}</p>
        </div>

        <div className="kp-section-head__actions">
          <Button variant="secondary" size="md" onClick={handleDownloadCsv}>
            Unduh laporan
          </Button>
          <Button
            variant="primary"
            size="md"
            onClick={() => navigate('/rekomendasi')}
          >
            Lihat rekomendasi
          </Button>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <section className="kp-kpi-grid" aria-label="Ringkasan metrik stok">
        <article className="kp-kpi-card">
          <div className="kp-kpi-card__top">
            <div className="kp-kpi-card__icon">
              <Wallet size={20} strokeWidth={1.75} />
            </div>
            <span className="kp-kpi-card__label">Nilai stok (harga pokok)</span>
          </div>
          <div className="kp-kpi-card__value">
            {loading ? '…' : formatRupiahCompact(totalStockValue)}
          </div>
          <div className="kp-kpi-card__hint">
            {formatInteger(items.length)} produk berstok
          </div>
        </article>

        <article className="kp-kpi-card">
          <div className="kp-kpi-card__top">
            <div className="kp-kpi-card__icon">
              <Tag size={20} strokeWidth={1.75} />
            </div>
            <span className="kp-kpi-card__label">Disarankan diskon</span>
          </div>
          <div className="kp-kpi-card__value">
            {loading ? '…' : formatInteger(overview?.promotion_count ?? 0)}
          </div>
          <div className="kp-kpi-card__hint">
            produk · 5% {overview?.discount_counts['5'] ?? 0} · 10%{' '}
            {overview?.discount_counts['10'] ?? 0} · 15%{' '}
            {overview?.discount_counts['15'] ?? 0}
          </div>
        </article>

        <article className="kp-kpi-card">
          <div className="kp-kpi-card__top">
            <div className="kp-kpi-card__icon">
              <Clock size={20} strokeWidth={1.75} />
            </div>
            <span className="kp-kpi-card__label">Kedaluwarsa ≤ 7 hari</span>
          </div>
          <div className="kp-kpi-card__value">
            {loading ? '…' : formatInteger(expiringSoonCount)}
          </div>
          <div className="kp-kpi-card__hint">produk mendekati kedaluwarsa</div>
        </article>

        <article className="kp-kpi-card">
          <div className="kp-kpi-card__top">
            <div className="kp-kpi-card__icon">
              <Sparkles size={20} strokeWidth={1.75} />
            </div>
            <span className="kp-kpi-card__label">Tambahan laba estimasi</span>
          </div>
          <div className="kp-kpi-card__value">
            {loading ? '…' : formatRupiahCompact(extraProfit)}
          </div>
          <div className="kp-kpi-card__hint">vs tanpa diskon · simulasi</div>
        </article>
      </section>

      {/* Stock Priority Table */}
      <section className="kp-table-card" aria-label="Prioritas stok">
        <div className="kp-table-card__head">
          <div>
            <h3 className="kp-table-card__title">Prioritas stok</h3>
            <p className="kp-table-card__sub">
              Diskon lebih dulu, lalu pantau kedaluwarsa terdekat
            </p>
          </div>

          <div className="kp-table-card__controls">
            <div className="kp-tab-track" role="tablist">
              {(
                [
                  { id: 'Semua', label: 'Semua' },
                  { id: 'Diskon', label: `Diskon · ${statusCounts.Diskon}` },
                  { id: 'Pantau', label: `Pantau · ${statusCounts.Pantau}` },
                  { id: 'Normal', label: `Normal · ${statusCounts.Normal}` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tab.id}
                  className={`kp-tab ${
                    activeTab === tab.id ? 'kp-tab--active' : ''
                  }`}
                  onClick={() => {
                    setActiveTab(tab.id);
                    setPage(1);
                  }}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              className="kp-filter-btn"
              title="Reset filter"
              aria-label="Reset filter"
              onClick={() => {
                setActiveTab('Semua');
                setSearchQuery('');
                setPage(1);
              }}
            >
              <Filter size={18} strokeWidth={1.75} />
            </button>
          </div>
        </div>

        <div className="kp-table-wrap">
          <table className="kp-table">
            <thead>
              <tr>
                <th>Produk</th>
                <th className="is-num">Stok</th>
                <th className="is-num">Kedaluwarsa</th>
                <th className="is-num">Harga jual</th>
                <th className="is-num">Nilai stok</th>
                <th>Status</th>
                <th>Rekomendasi</th>
                <th aria-label="Detail" />
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="kp-table__empty">
                    Memuat data prioritas stok…
                  </td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan={8} className="kp-table__empty">
                    Data model tidak tersedia. Perbaiki koneksi lalu muat ulang
                    halaman.
                  </td>
                </tr>
              ) : visibleItems.length === 0 ? (
                <tr>
                  <td colSpan={8} className="kp-table__empty">
                    Tidak ada produk yang cocok dengan filter saat ini.
                  </td>
                </tr>
              ) : (
                visibleItems.map((item) => {
                  const status = modelStatus(item);
                  const reco =
                    status === 'Diskon'
                      ? {
                          title: `Diskon ${item.recommended_discount_pct}%`,
                          subtitle: `laba +${formatRupiahCompact(
                            Math.max(0, item.expected_incremental_profit),
                          )}`,
                        }
                      : status === 'Pantau'
                        ? {
                            title: 'Harga normal',
                            subtitle: 'diskon belum menguntungkan',
                          }
                        : { title: 'Harga normal', subtitle: 'stok aman' };
                  return (
                    <tr
                      key={item.product_id}
                      className="kp-table__row"
                      onClick={() => navigate(`/produk/${item.product_id}`)}
                    >
                      <td>
                        <div className="kp-prod-name">{item.name}</div>
                        <div className="kp-prod-meta">
                          {item.category} · {item.sku}
                        </div>
                      </td>
                      <td className="is-num">
                        {formatInteger(item.stock_open)}
                      </td>
                      <td className="is-num">
                        {expiryLabel(item.days_to_expiry)}
                      </td>
                      <td className="is-num">
                        {formatRupiahExact(item.list_price)}
                      </td>
                      <td className="is-num is-strong">
                        {formatRupiahCompact(stockValue(item))}
                      </td>
                      <td>
                        <StatusBadge status={status} />
                      </td>
                      <td>
                        <div className="kp-reco-cell__title">{reco.title}</div>
                        <div className="kp-reco-cell__sub">{reco.subtitle}</div>
                      </td>
                      <td className="kp-table__chevron">
                        <ChevronRight size={18} strokeWidth={1.75} />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="kp-table-card__foot">
          <span>
            Menampilkan {visibleItems.length} dari{' '}
            {formatInteger(filteredItems.length)} produk
          </span>

          <div className="kp-pagination">
            {pageButtons.map((p, index) => (
              <span key={p} className="kp-pagination__group">
                {index > 0 && p - pageButtons[index - 1] > 1 && (
                  <span className="kp-page-ellipsis" aria-hidden="true">
                    …
                  </span>
                )}
                <button
                  type="button"
                  className={`kp-page-btn ${
                    p === safePage ? 'kp-page-btn--active' : ''
                  }`}
                  onClick={() => setPage(p)}
                >
                  {p}
                </button>
              </span>
            ))}
          </div>
        </div>
      </section>
    </AppShell>
  );
}
