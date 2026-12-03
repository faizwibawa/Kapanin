import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, Info, Sparkles } from 'lucide-react';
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
import './RekomendasiPage.css';

type RecoTab = 'Diskon' | 'Pantau' | 'Diterapkan';

export function RekomendasiPage() {
  const navigate = useNavigate();
  const [overview, setOverview] = useState<ModelOverview | null>(null);
  const [items, setItems] = useState<ModelProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [appliedIds, setAppliedIds] = useState<Set<string>>(() => new Set());
  const [activeTab, setActiveTab] = useState<RecoTab>('Diskon');
  const [searchQuery, setSearchQuery] = useState('');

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

  const toggleApply = (productId: string) => {
    setAppliedIds((prev) => {
      const next = new Set(prev);
      if (next.has(productId)) next.delete(productId);
      else next.add(productId);
      return next;
    });
  };

  const sortedItems = useMemo(() => sortByPriority(items), [items]);

  const statusCounts = useMemo(() => {
    const counts: Record<ModelStatus, number> = { Diskon: 0, Pantau: 0, Normal: 0 };
    for (const item of items) counts[modelStatus(item)] += 1;
    return counts;
  }, [items]);

  const visibleItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sortedItems.filter((item) => {
      const isApplied = appliedIds.has(item.product_id);
      if (activeTab === 'Diterapkan' && !isApplied) return false;
      if (activeTab === 'Diskon' && modelStatus(item) !== 'Diskon') return false;
      if (activeTab === 'Pantau' && modelStatus(item) !== 'Pantau') return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.sku.toLowerCase().includes(q) ||
        item.product_id.toLowerCase().includes(q)
      );
    });
  }, [sortedItems, activeTab, appliedIds, searchQuery]);

  const asOfLabel = overview
    ? `Data per ${formatIsoDateId(overview.as_of)}`
    : 'Memuat data…';

  return (
    <AppShell
      title="Rekomendasi Diskon"
      asOfDateLabel={asOfLabel}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
    >
      {error && !loading && (
        <div className="kp-error-banner" role="alert">
          <AlertTriangle size={16} strokeWidth={1.75} />
          <span>Gagal memuat data model: {error}</span>
        </div>
      )}

      <div className="kp-reco-head">
        <div>
          <h2 className="kp-reco-head__title">
            Rekomendasi diskon · snapshot{' '}
            {overview ? formatIsoDateId(overview.as_of) : '…'}
          </h2>
          <p className="kp-reco-head__sub">
            {loading
              ? 'Memuat data model…'
              : `${formatInteger(statusCounts.Diskon)} produk disarankan diskon · ${formatInteger(
                  statusCounts.Pantau,
                )} dipantau · data simulasi`}
          </p>
        </div>

        <div className="kp-tab-track" role="tablist">
          {(
            [
              { id: 'Diskon', label: `Diskon · ${statusCounts.Diskon}` },
              { id: 'Pantau', label: `Pantau · ${statusCounts.Pantau}` },
              { id: 'Diterapkan', label: `Diterapkan · ${appliedIds.size}` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              className={`kp-tab ${activeTab === tab.id ? 'kp-tab--active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="kp-info-banner" role="note">
        <Info size={18} strokeWidth={1.75} />
        <span>
          Model membandingkan opsi diskon 0/5/10/15% per produk dan hanya
          memilih opsi yang menjaga margin ≥ 5% dari harga normal. Data
          simulasi sintetis.
        </span>
      </div>

      {loading ? (
        <div className="kp-reco-empty">Memuat rekomendasi model…</div>
      ) : error ? (
        <div className="kp-reco-empty">
          Data model tidak tersedia. Perbaiki koneksi lalu muat ulang halaman.
        </div>
      ) : visibleItems.length === 0 ? (
        <div className="kp-reco-empty">
          Belum ada item pada tab <strong>{activeTab}</strong>.
        </div>
      ) : (
        <div className="kp-reco-grid">
          {visibleItems.map((item) => {
            const isApplied = appliedIds.has(item.product_id);
            const status = modelStatus(item);
            const isDiskon = status === 'Diskon';
            const pct = item.recommended_discount_pct;
            const newPrice = Math.round(item.list_price * (1 - pct / 100));
            const gain = Math.max(0, item.expected_incremental_profit);

            return (
              <article key={item.product_id} className="kp-reco-card">
                <div className="kp-reco-card__head">
                  <div>
                    <h3 className="kp-reco-card__title">{item.name}</h3>
                    <p className="kp-reco-card__meta">
                      {item.category} · Stok {formatInteger(item.stock_open)} ·
                      Nilai stok {formatRupiahCompact(stockValue(item))}
                    </p>
                  </div>
                  <StatusBadge status={status} />
                </div>

                <div className="kp-reco-card__divider" />

                <div className="kp-reco-card__body">
                  <div>
                    <div className="kp-reco-card__discount">
                      {isDiskon ? `Diskon ${pct}%` : 'Harga normal'}
                    </div>
                    <div className="kp-reco-card__timing">
                      Kedaluwarsa dalam {expiryLabel(item.days_to_expiry)}
                    </div>
                  </div>
                  {isDiskon && (
                    <div className="kp-reco-card__prices">
                      <div className="kp-reco-card__price-old">
                        {formatRupiahExact(item.list_price)}
                      </div>
                      <div className="kp-reco-card__price-new">
                        {formatRupiahExact(newPrice)}
                      </div>
                    </div>
                  )}
                </div>

                <div className="kp-reco-card__reason">
                  <Sparkles size={16} strokeWidth={1.75} />
                  <span>
                    {isDiskon
                      ? `Estimasi laba +${formatRupiahExact(gain)} dibanding tanpa diskon`
                      : `Kedaluwarsa ${expiryLabel(item.days_to_expiry)} lagi, tetapi diskon belum menaikkan laba`}
                  </span>
                </div>

                <div className="kp-reco-card__actions">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => navigate(`/produk/${item.product_id}`)}
                  >
                    Lihat detail
                  </Button>
                  {isDiskon && (
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      onClick={() => toggleApply(item.product_id)}
                    >
                      {isApplied ? 'Diterapkan ✓' : 'Terapkan'}
                    </Button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </AppShell>
  );
}
