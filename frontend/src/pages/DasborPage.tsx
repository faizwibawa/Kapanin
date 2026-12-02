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
  deriveRecommendationCopy,
  deriveStatusFromGroup,
  fetchDemoStockPriorities,
} from '../lib/api';
import {
  formatDaysOfCover,
  formatInteger,
  formatIsoDateId,
  formatRupiahCompact,
} from '../lib/format';
import type {
  RecommendationStatus,
  StockPrioritiesResponse,
} from '../types/kapanin';
import './DasborPage.css';

type FilterTab = 'Semua' | RecommendationStatus;
const PAGE_SIZE = 7;

export function DasborPage() {
  const navigate = useNavigate();
  const [payload, setPayload] = useState<StockPrioritiesResponse | null>(null);
  const [source, setSource] = useState<'api' | 'fallback'>('fallback');
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<FilterTab>('Semua');
  const [page, setPage] = useState(1);

  useEffect(() => {
    let cancelled = false;
    fetchDemoStockPriorities(100, 0).then((res) => {
      if (cancelled) return;
      setPayload(res.data);
      setSource(res.source);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const items = useMemo(() => payload?.items ?? [], [payload]);

  const statusCounts = useMemo(() => {
    const counts: Record<RecommendationStatus, number> = {
      Diskon: 0,
      Pantau: 0,
      Normal: 0,
    };
    for (const item of items) {
      counts[deriveStatusFromGroup(item.priority_group)] += 1;
    }
    return counts;
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      const status = deriveStatusFromGroup(item.priority_group);
      if (activeTab !== 'Semua' && status !== activeTab) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.product_id.toLowerCase().includes(q) ||
        (item.category ?? '').toLowerCase().includes(q)
      );
    });
  }, [items, activeTab, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visibleItems = filteredItems.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE,
  );

  const summary = payload?.summary;
  const totalTiedCost = summary
    ? summary.no_sales_28d.tied_cost_28d_proxy +
      summary.cover_gt_90d.tied_cost_28d_proxy +
      summary.cover_30_90d.tied_cost_28d_proxy +
      summary.cover_le_30d.tied_cost_28d_proxy
    : 0;

  const asOfLabel = payload
    ? `Data per ${formatIsoDateId(payload.as_of_date)}`
    : 'Data per 1 Okt 2026';

  const handleDownloadCsv = () => {
    const headers = [
      'product_id',
      'name',
      'category',
      'stock_quantity',
      'units_sold_28d',
      'days_of_cover',
      'tied_cost_28d_proxy',
      'priority_group',
    ];
    const rows = filteredItems.map((item) =>
      [
        item.product_id,
        `"${item.name.replace(/"/g, '""')}"`,
        `"${(item.category ?? '').replace(/"/g, '""')}"`,
        item.stock_quantity,
        item.units_sold_28d,
        item.days_of_cover ?? '',
        item.tied_cost_28d_proxy,
        item.priority_group,
      ].join(','),
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kapanin-prioritas-stok-${payload?.as_of_date ?? 'demo'}.csv`;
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
          Menampilkan data demo lokal (<code>store_1</code> per 1 Okt 2026).
          Set <code>VITE_API_BASE_URL</code> di <code>frontend/.env</code> untuk
          terhubung ke backend live.
        </div>
      )}

      <div className="kp-section-head">
        <div>
          <h2 className="kp-section-head__title">Ringkasan stok</h2>
          <p className="kp-section-head__sub">
            {asOfLabel} · {formatInteger(payload?.total ?? 2554)} produk berstok
            dari 6.843 produk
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
            {formatRupiahCompact(totalTiedCost)}
          </div>
          <div className="kp-kpi-card__hint">
            di {formatInteger(payload?.total ?? 2554)} produk berstok
          </div>
        </article>

        <article className="kp-kpi-card">
          <div className="kp-kpi-card__top">
            <div className="kp-kpi-card__icon">
              <AlertTriangle size={20} strokeWidth={1.75} />
            </div>
            <span className="kp-kpi-card__label">Tanpa penjualan 28 hari</span>
          </div>
          <div className="kp-kpi-card__value">
            {formatInteger(summary?.no_sales_28d.products ?? 1231)}
          </div>
          <div className="kp-kpi-card__hint">
            produk ·{' '}
            {formatRupiahCompact(
              summary?.no_sales_28d.tied_cost_28d_proxy ?? 4_280_000_000,
            )}{' '}
            tertahan
          </div>
        </article>

        <article className="kp-kpi-card">
          <div className="kp-kpi-card__top">
            <div className="kp-kpi-card__icon">
              <Clock size={20} strokeWidth={1.75} />
            </div>
            <span className="kp-kpi-card__label">Tutupan stok &gt; 90 hari</span>
          </div>
          <div className="kp-kpi-card__value">
            {formatInteger(summary?.cover_gt_90d.products ?? 1313)}
          </div>
          <div className="kp-kpi-card__hint">
            produk ·{' '}
            {formatRupiahCompact(
              summary?.cover_gt_90d.tied_cost_28d_proxy ?? 4_710_000_000,
            )}{' '}
            tertahan
          </div>
        </article>

        <article className="kp-kpi-card">
          <div className="kp-kpi-card__top">
            <div className="kp-kpi-card__icon">
              <Sparkles size={20} strokeWidth={1.75} />
            </div>
            <span className="kp-kpi-card__label">Disarankan diskon</span>
          </div>
          <div className="kp-kpi-card__value">24</div>
          <div className="kp-kpi-card__hint">minggu ini · prediksi Kapanin</div>
        </article>
      </section>

      {/* Stock Priority Table */}
      <section className="kp-table-card" aria-label="Prioritas stok">
        <div className="kp-table-card__head">
          <div>
            <h3 className="kp-table-card__title">Prioritas stok</h3>
            <p className="kp-table-card__sub">
              Diurutkan menurut kelompok risiko, lalu modal tertahan terbesar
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
                <th className="is-num">Laku 28 hr</th>
                <th className="is-num">Tutupan stok</th>
                <th className="is-num">Modal tertahan</th>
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
              ) : visibleItems.length === 0 ? (
                <tr>
                  <td colSpan={8} className="kp-table__empty">
                    Tidak ada produk yang cocok dengan filter saat ini.
                  </td>
                </tr>
              ) : (
                visibleItems.map((item) => {
                  const status = deriveStatusFromGroup(item.priority_group);
                  const reco = deriveRecommendationCopy(item);
                  return (
                    <tr
                      key={item.product_id}
                      className="kp-table__row"
                      onClick={() => navigate(`/produk/${item.product_id}`)}
                    >
                      <td>
                        <div className="kp-prod-name">{item.name}</div>
                        <div className="kp-prod-meta">
                          {item.category ?? 'Umum'} · {item.product_id}
                        </div>
                      </td>
                      <td className="is-num">
                        {formatInteger(item.stock_quantity)}
                      </td>
                      <td className="is-num">
                        {formatInteger(item.units_sold_28d)}
                      </td>
                      <td className="is-num">
                        {formatDaysOfCover(item.days_of_cover)}
                      </td>
                      <td className="is-num is-strong">
                        {formatRupiahCompact(item.tied_cost_28d_proxy)}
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
            {formatInteger(payload?.total ?? filteredItems.length)} produk
            berstok
          </span>

          <div className="kp-pagination">
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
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
            ))}
          </div>
        </div>
      </section>
    </AppShell>
  );
}
