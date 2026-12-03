import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Info, Sparkles } from 'lucide-react';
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
  formatRupiahExact,
} from '../lib/format';
import type { ApiOverviewResponse, ApiProductItem } from '../types/kapanin';
import './RekomendasiPage.css';

type RecoTab = 'Diskon' | 'Pantau' | 'Diterapkan';

export function RekomendasiPage() {
  const navigate = useNavigate();
  const [overview, setOverview] = useState<ApiOverviewResponse | null>(null);
  const [items, setItems] = useState<ApiProductItem[]>([]);
  const [appliedIds, setAppliedIds] = useState<Set<string>>(() => new Set());
  const [activeTab, setActiveTab] = useState<RecoTab>('Diskon');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetchOverview(), fetchProducts()]).then(([ovRes, prodRes]) => {
      if (cancelled) return;
      setOverview(ovRes.data);
      setItems(prodRes.data.items);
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

  const diskonCount = useMemo(
    () => items.filter((i) => i.recommended_discount_pct > 0).length,
    [items],
  );
  const pantauCount = useMemo(
    () => items.filter((i) => i.recommended_discount_pct === 0).length,
    [items],
  );

  const visibleItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      const isApplied = appliedIds.has(item.product_id);
      if (activeTab === 'Diterapkan' && !isApplied) return false;
      if (activeTab === 'Diskon' && item.recommended_discount_pct <= 0)
        return false;
      if (activeTab === 'Pantau' && item.recommended_discount_pct > 0)
        return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.sku.toLowerCase().includes(q) ||
        item.product_id.toLowerCase().includes(q)
      );
    });
  }, [items, activeTab, appliedIds, searchQuery]);

  const asOfLabel = overview
    ? `Data per ${formatIsoDateId(overview.as_of)}`
    : 'Data per 30 Sep 2026';

  return (
    <AppShell
      title="Rekomendasi Diskon"
      asOfDateLabel={asOfLabel}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
    >
      <div className="kp-reco-head">
        <div>
          <h2 className="kp-reco-head__title">Rekomendasi model T-Learner</h2>
          <p className="kp-reco-head__sub">
            {formatInteger(diskonCount)} produk disarankan diskon ·{' '}
            {formatInteger(pantauCount)} produk tanpa diskon · {asOfLabel}
          </p>
        </div>

        <div className="kp-tab-track" role="tablist">
          {(
            [
              { id: 'Diskon', label: `Diskon · ${diskonCount}` },
              { id: 'Pantau', label: `Pantau · ${pantauCount}` },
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
          Data diambil langsung dari <code>/api/products</code> &amp;{' '}
          <code>/api/overview</code>. Besaran diskon tidak pernah melewati batas
          margin minimum 8%.
        </span>
      </div>

      {visibleItems.length === 0 ? (
        <div className="kp-reco-empty">
          Belum ada item pada tab <strong>{activeTab}</strong>.
        </div>
      ) : (
        <div className="kp-reco-grid">
          {visibleItems.map((card) => {
            const isApplied = appliedIds.has(card.product_id);
            const status = deriveProductStatus(card);
            const priceNew = Math.round(
              card.list_price * (1 - card.recommended_discount_pct / 100),
            );
            return (
              <article key={card.product_id} className="kp-reco-card">
                <div className="kp-reco-card__head">
                  <div>
                    <h3 className="kp-reco-card__title">{card.name}</h3>
                    <p className="kp-reco-card__meta">
                      {card.category} · Stok {formatInteger(card.stock_open)} ·
                      Modal {formatRupiahCompact(deriveTiedCapital(card))}
                    </p>
                  </div>
                  <StatusBadge status={status} />
                </div>

                <div className="kp-reco-card__divider" />

                <div className="kp-reco-card__body">
                  <div>
                    <div className="kp-reco-card__discount">
                      {card.recommended_discount_pct > 0
                        ? `Diskon ${card.recommended_discount_pct}%`
                        : 'Harga normal'}
                    </div>
                    <div className="kp-reco-card__timing">
                      Kedaluwarsa {card.days_to_expiry} hari lagi · {card.sku}
                    </div>
                  </div>
                  <div className="kp-reco-card__prices">
                    {card.recommended_discount_pct > 0 && (
                      <div className="kp-reco-card__price-old">
                        {formatRupiahExact(card.list_price)}
                      </div>
                    )}
                    <div className="kp-reco-card__price-new">
                      {formatRupiahExact(priceNew)}
                    </div>
                  </div>
                </div>

                <div className="kp-reco-card__reason">
                  <Sparkles size={16} strokeWidth={1.75} />
                  <span>
                    Estimasi tambah laba{' '}
                    {card.expected_incremental_profit >= 0 ? '+' : ''}
                    {formatRupiahExact(card.expected_incremental_profit)} dibanding
                    tanpa diskon.
                  </span>
                </div>

                <div className="kp-reco-card__actions">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => navigate(`/produk/${card.product_id}`)}
                  >
                    Lihat detail
                  </Button>
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={() => toggleApply(card.product_id)}
                  >
                    {isApplied ? 'Diterapkan ✓' : 'Terapkan'}
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </AppShell>
  );
}
