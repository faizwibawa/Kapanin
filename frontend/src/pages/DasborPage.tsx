import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ChevronRight,
  Clock,
  Filter,
  Sparkles,
  Wallet,
} from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { Button } from '../components/Button';
import { StatusBadge } from '../components/StatusBadge';
import {
  deriveProductStatus,
  deriveTiedCapital,
  fetchOverview,
  fetchProducts,
} from '../lib/api';
import {
  formatInteger,
  formatIsoDateId,
  formatRupiahCompact,
} from '../lib/format';
import type {
  ApiOverviewResponse,
  ApiProductItem,
  RecommendationStatus,
} from '../types/kapanin';
import './DasborPage.css';

type FilterTab = 'Semua' | RecommendationStatus;
const PAGE_SIZE = 7;

export function DasborPage() {
  const navigate = useNavigate();
  const [overview, setOverview] = useState<ApiOverviewResponse | null>(null);
  const [items, setItems] = useState<ApiProductItem[]>([]);
  const [source, setSource] = useState<'api' | 'fallback'>('api');
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<FilterTab>('Semua');
  const [page, setPage] = useState(1);

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetchOverview(), fetchProducts()]).then(([ovRes, prodRes]) => {
      if (cancelled) return;
      setOverview(ovRes.data);
      setItems(prodRes.data.items);
      setSource(ovRes.source === 'api' && prodRes.source === 'api' ? 'api' : 'fallback');
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const statusCounts = useMemo(() => {
    const counts: Record<RecommendationStatus, number> = {
      Diskon: 0,
      Pantau: 0,
      Normal: 0,
    };
    for (const item of items) {
      counts[deriveProductStatus(item)] += 1;
    }
    return counts;
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      const status = deriveProductStatus(item);
      if (activeTab !== 'Semua' && status !== activeTab) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.sku.toLowerCase().includes(q) ||
        item.product_id.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [items, activeTab, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visibleItems = filteredItems.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE,
  );

  const metrics = useMemo(() => {
    let totalTiedCapital = 0;
    let expiringSoon = 0;
    let expiringSoonCapital = 0;
    let totalIncrementalProfit = 0;

    for (const item of items) {
      const cap = deriveTiedCapital(item);
      totalTiedCapital += cap;
      if (item.days_to_expiry <= 3) {
        expiringSoon += 1;
        expiringSoonCapital += cap;
      }
      if (item.expected_incremental_profit > 0) {
        totalIncrementalProfit += item.expected_incremental_profit;
      }
    }
    return {
      totalTiedCapital,
      expiringSoon,
      expiringSoonCapital,
      totalIncrementalProfit,
    };
  }, [items]);

  const asOfLabel = overview
    ? `Data per ${formatIsoDateId(overview.as_of)}`
    : 'Data per 30 Sep 2026';

  const handleDownloadCsv = () => {
    const headers = [
      'product_id',
      'sku',
      'name',
      'category',
      'stock_open',
      'days_to_expiry',
      'list_price',
      'unit_cost',
      'recommended_discount_pct',
      'expected_incremental_profit',
    ];
    const rows = filteredItems.map((item) =>
      [
        item.product_id,
        item.sku,
        `"${item.name.replace(/"/g, '""')}"`,
        `"${item.category.replace(/"/g, '""')}"`,
        item.stock_open,
        item.days_to_expiry,
        item.list_price,
        item.unit_cost,
        item.recommended_discount_pct,
        item.expected_incremental_profit,
      ].join(','),
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kapanin-prioritas-stok-${overview?.as_of ?? 'demo'}.csv`;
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
      {source === 'fallback' && !loading && (
        <div className="kp-demo-banner" role="status">
          Server <code>/api</code> belum terjangkau, menampilkan data fallback
          lokal.
        </div>
      )}

      <div className="kp-section-head">
        <div>
          <h2 className="kp-section-head__title">Ringkasan stok</h2>
          <p className="kp-section-head__sub">
            {asOfLabel} · {formatInteger(overview?.product_count ?? items.length)}{' '}
            produk aktif · {formatInteger(overview?.promotion_count ?? statusCounts.Diskon)}{' '}
            disarankan diskon
          </p>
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
            <span className="kp-kpi-card__label">Modal tertahan</span>
          </div>
          <div className="kp-kpi-card__value">
            {formatRupiahCompact(metrics.totalTiedCapital)}
          </div>
          <div className="kp-kpi-card__hint">
            di {formatInteger(overview?.product_count ?? items.length)} produk
          </div>
        </article>

        <article className="kp-kpi-card">
          <div className="kp-kpi-card__top">
            <div className="kp-kpi-card__icon">
              <AlertTriangle size={20} strokeWidth={1.75} />
            </div>
            <span className="kp-kpi-card__label">Kedaluwarsa ≤ 3 hari</span>
          </div>
          <div className="kp-kpi-card__value">
            {formatInteger(metrics.expiringSoon)}
          </div>
          <div className="kp-kpi-card__hint">
            produk · {formatRupiahCompact(metrics.expiringSoonCapital)} tertahan
          </div>
        </article>

        <article className="kp-kpi-card">
          <div className="kp-kpi-card__top">
            <div className="kp-kpi-card__icon">
              <Clock size={20} strokeWidth={1.75} />
            </div>
            <span className="kp-kpi-card__label">Potensi tambah laba</span>
          </div>
          <div className="kp-kpi-card__value">
            {formatRupiahCompact(metrics.totalIncrementalProfit)}
          </div>
          <div className="kp-kpi-card__hint">estimasi model T-Learner</div>
        </article>

        <article className="kp-kpi-card">
          <div className="kp-kpi-card__top">
            <div className="kp-kpi-card__icon">
              <Sparkles size={20} strokeWidth={1.75} />
            </div>
            <span className="kp-kpi-card__label">Disarankan diskon</span>
          </div>
          <div className="kp-kpi-card__value">
            {formatInteger(overview?.promotion_count ?? statusCounts.Diskon)}
          </div>
          <div className="kp-kpi-card__hint">minggu ini · prediksi Kapanin</div>
        </article>
      </section>

      {/* Stock Priority Table */}
      <section className="kp-table-card" aria-label="Prioritas stok">
        <div className="kp-table-card__head">
          <div>
            <h3 className="kp-table-card__title">Prioritas stok</h3>
            <p className="kp-table-card__sub">
              Data langsung dari <code>/api/products</code> &amp;{' '}
              <code>/api/overview</code>
            </p>
          </div>

          <div className="kp-table-card__controls">
            <div className="kp-tab-track" role="tablist">
              {(
                [
                  { id: 'Semua', label: `Semua · ${items.length}` },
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
                <th className="is-num">Modal tertahan</th>
                <th>Status</th>
                <th>Rekomendasi</th>
                <th aria-label="Detail" />
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="kp-table__empty">
                    Memuat data dari /api/products…
                  </td>
                </tr>
              ) : visibleItems.length === 0 ? (
                <tr>
                  <td colSpan={7} className="kp-table__empty">
                    Tidak ada produk yang cocok dengan filter saat ini.
                  </td>
                </tr>
              ) : (
                visibleItems.map((item) => {
                  const status = deriveProductStatus(item);
                  const tiedCapital = deriveTiedCapital(item);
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
                      <td className="is-num">{item.days_to_expiry} hari</td>
                      <td className="is-num is-strong">
                        {formatRupiahCompact(tiedCapital)}
                      </td>
                      <td>
                        <StatusBadge status={status} />
                      </td>
                      <td>
                        <div className="kp-reco-cell__title">
                          {item.recommended_discount_pct > 0
                            ? `Diskon ${item.recommended_discount_pct}%`
                            : 'Harga normal'}
                        </div>
                        <div className="kp-reco-cell__sub">
                          {item.expected_incremental_profit > 0
                            ? `+${formatRupiahCompact(item.expected_incremental_profit)} laba`
                            : 'margin optimal'}
                        </div>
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
            {Array.from({ length: Math.min(totalPages, 8) }, (_, i) => i + 1).map(
              (p) => (
                <button
                  key={p}
                  type="button"
                  className={`kp-page-btn ${
                    p === safePage ? 'kp-page-btn--active' : ''
                  }`}
                  onClick={() => setPage(p)}
                >
                  {p}
                </button>
              ),
            )}
            {totalPages > 8 && (
              <span style={{ padding: '0 4px' }}>… {totalPages}</span>
            )}
          </div>
        </div>
      </section>
    </AppShell>
  );
}
