import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Info, Sparkles } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { Button } from '../components/Button';
import { StatusBadge } from '../components/StatusBadge';
import { fetchRecommendations } from '../lib/api';
import { formatInteger, formatRupiahCompact, formatRupiahExact } from '../lib/format';
import type { RecommendationCardData } from '../types/kapanin';
import './RekomendasiPage.css';

type RecoTab = 'Diskon' | 'Pantau' | 'Diterapkan';

export function RekomendasiPage() {
  const navigate = useNavigate();
  const [items, setItems] = useState<RecommendationCardData[]>([]);
  const [appliedIds, setAppliedIds] = useState<Set<string>>(() => new Set());
  const [activeTab, setActiveTab] = useState<RecoTab>('Diskon');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    let cancelled = false;
    fetchRecommendations().then((res) => {
      if (cancelled) return;
      setItems(res.items);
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

  const visibleItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      const isApplied = appliedIds.has(item.product_id);
      if (activeTab === 'Diterapkan' && !isApplied) return false;
      if (activeTab === 'Diskon' && item.status !== 'Diskon') return false;
      if (activeTab === 'Pantau' && item.status !== 'Pantau') return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.product_id.toLowerCase().includes(q)
      );
    });
  }, [items, activeTab, appliedIds, searchQuery]);

  return (
    <AppShell
      title="Rekomendasi Diskon"
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
    >
      <div className="kp-reco-head">
        <div>
          <h2 className="kp-reco-head__title">Minggu ini · 6–12 Okt 2026</h2>
          <p className="kp-reco-head__sub">
            24 produk disarankan diskon · 57 produk dipantau · dihitung dari data
            per 1 Okt 2026
          </p>
        </div>

        <div className="kp-tab-track" role="tablist">
          {(
            [
              { id: 'Diskon', label: 'Diskon · 24' },
              { id: 'Pantau', label: 'Pantau · 57' },
              { id: 'Diterapkan', label: `Diterapkan · ${3 + appliedIds.size}` },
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
          Rekomendasi memakai penjualan 28 hari, stok, kedaluwarsa, dan margin.
          Besaran diskon tidak pernah melewati batas margin minimum 8%.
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
            return (
              <article key={card.product_id} className="kp-reco-card">
                <div className="kp-reco-card__head">
                  <div>
                    <h3 className="kp-reco-card__title">{card.name}</h3>
                    <p className="kp-reco-card__meta">
                      {card.category} · Stok {formatInteger(card.stock_quantity)} ·
                      Modal {formatRupiahCompact(card.tied_cost_28d_proxy)}
                    </p>
                  </div>
                  <StatusBadge status={card.status} />
                </div>

                <div className="kp-reco-card__divider" />

                <div className="kp-reco-card__body">
                  <div>
                    <div className="kp-reco-card__discount">
                      Diskon {card.discount_pct}%
                    </div>
                    <div className="kp-reco-card__timing">{card.timing_label}</div>
                  </div>
                  <div className="kp-reco-card__prices">
                    <div className="kp-reco-card__price-old">
                      {formatRupiahExact(card.price_old)}
                    </div>
                    <div className="kp-reco-card__price-new">
                      {formatRupiahExact(card.price_new)}
                    </div>
                  </div>
                </div>

                <div className="kp-reco-card__reason">
                  <Sparkles size={16} strokeWidth={1.75} />
                  <span>{card.reason}</span>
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
