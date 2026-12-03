import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Calendar, Check, ChevronLeft, Sparkles } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AppShell } from '../components/AppShell';
import { Button } from '../components/Button';
import { Input } from '../components/Input';
import { StatusBadge } from '../components/StatusBadge';
import {
  calculateMarginMetrics,
  deriveProductStatus,
  deriveTiedCapital,
  fetchProducts,
  postRecommend,
} from '../lib/api';
import {
  formatInteger,
  formatIsoDateId,
  formatRupiahCompact,
  formatRupiahExact,
} from '../lib/format';
import type { ApiProductItem, ApiRecommendResponse } from '../types/kapanin';
import './DetailProdukPage.css';

export function DetailProdukPage() {
  const navigate = useNavigate();
  const { id } = useParams();

  const [product, setProduct] = useState<ApiProductItem | null>(null);
  const [recommend, setRecommend] = useState<ApiRecommendResponse | null>(null);
  const [stockInput, setStockInput] = useState('0');
  const [expiryInput, setExpiryInput] = useState('1');
  const [recalculating, setRecalculating] = useState(false);
  const [selectedDiscount, setSelectedDiscount] = useState<number | null>(null);
  const [decision, setDecision] = useState<'none' | 'applied' | 'ignored'>('none');

  useEffect(() => {
    let cancelled = false;
    fetchProducts().then(async (res) => {
      if (cancelled) return;
      const found =
        (id ? res.data.items.find((p) => p.product_id === id) : undefined) ??
        res.data.items[0];
      if (!found) return;
      setProduct(found);
      setStockInput(String(found.stock_open));
      setExpiryInput(String(found.days_to_expiry));
      setSelectedDiscount(null);
      setDecision('none');

      const recRes = await postRecommend({
        product_id: found.product_id,
        stock_open: found.stock_open,
        days_to_expiry: found.days_to_expiry,
      });
      if (!cancelled) setRecommend(recRes.data);
    });
    return () => {
      cancelled = true;
    };
  }, [id]);

  const handleRecalculate = async (e: FormEvent) => {
    e.preventDefault();
    if (!product) return;
    setRecalculating(true);
    const stockVal = Math.max(0, Number(stockInput) || 0);
    const expiryVal = Math.max(0, Number(expiryInput) || 0);
    const recRes = await postRecommend({
      product_id: product.product_id,
      stock_open: stockVal,
      days_to_expiry: expiryVal,
    });
    setRecommend(recRes.data);
    setRecalculating(false);
    setSelectedDiscount(null);
    setDecision('none');
  };

  if (!product) {
    return (
      <AppShell title="Detail Produk">
        <div className="kp-detail-loading">Memuat detail produk dari /api…</div>
      </AppShell>
    );
  }

  const recommendedDiscount =
    recommend?.recommended_discount_pct ?? product.recommended_discount_pct;
  const activeDiscount = selectedDiscount ?? recommendedDiscount;
  const selectedOption = recommend?.options.find(
    (opt) => opt.discount_pct === activeDiscount,
  );
  const activeIncProfit =
    selectedOption !== undefined
      ? selectedOption.expected_profit - product.expected_profit_no_discount
      : recommend?.expected_incremental_profit ?? product.expected_incremental_profit;
  const currentStock = recommend?.scenario.stock_open ?? product.stock_open;
  const currentExpiry =
    recommend?.scenario.days_to_expiry ?? product.days_to_expiry;

  const status = deriveProductStatus({
    ...product,
    recommended_discount_pct: activeDiscount,
    days_to_expiry: currentExpiry,
  });

  const margin = calculateMarginMetrics(
    product.list_price,
    product.unit_cost,
    activeDiscount,
  );
  const safeRatio =
    margin.maxSafeDiscountPct > 0
      ? Math.min(100, (activeDiscount / margin.maxSafeDiscountPct) * 100)
      : 0;

  const chartData = (recommend?.options ?? []).map((opt) => ({
    label: `${opt.discount_pct}%`,
    discount_pct: opt.discount_pct,
    predicted_units: Number(opt.predicted_units.toFixed(2)),
    expected_profit: opt.expected_profit,
    feasible: opt.feasible,
    isRecommended: opt.discount_pct === activeDiscount,
  }));

  return (
    <AppShell title="Detail Produk">
      <button
        type="button"
        className="kp-back-link"
        onClick={() => navigate('/dasbor')}
      >
        <ChevronLeft size={16} strokeWidth={1.75} />
        <span>Kembali ke Dasbor</span>
      </button>

      <div className="kp-detail-header">
        <div className="kp-detail-header__title-row">
          <h2 className="kp-detail-header__title">{product.name}</h2>
          <StatusBadge status={status} />
        </div>
        <p className="kp-detail-header__meta">
          {product.sku} · {product.product_id} · {product.category} · Data per{' '}
          {formatIsoDateId(product.date)}
        </p>
      </div>

      <div className="kp-detail-grid">
        {/* Left Column */}
        <div className="kp-detail-left">
          <div className="kp-stat-row">
            <div className="kp-stat-tile">
              <span className="kp-stat-tile__label">Stok saat ini</span>
              <span className="kp-stat-tile__value">
                {formatInteger(currentStock)} unit
              </span>
            </div>
            <div className="kp-stat-tile">
              <span className="kp-stat-tile__label">Sisa kedaluwarsa</span>
              <span className="kp-stat-tile__value">{currentExpiry} hari</span>
            </div>
            <div className="kp-stat-tile">
              <span className="kp-stat-tile__label">Tambah laba (est.)</span>
              <span className="kp-stat-tile__value">
                {activeIncProfit >= 0 ? '+' : ''}
                {formatRupiahCompact(activeIncProfit)}
              </span>
            </div>
            <div className="kp-stat-tile">
              <span className="kp-stat-tile__label">Modal tertahan</span>
              <span className="kp-stat-tile__value">
                {formatRupiahCompact(deriveTiedCapital(product))}
              </span>
            </div>
          </div>

          {/* Recharts BarChart comparing 4 options from POST /api/recommend */}
          <section className="kp-chart-card" aria-label="Perbandingan opsi diskon">
            <div className="kp-chart-card__head">
              <div>
                <h3 className="kp-chart-card__title">
                  Prediksi unit terjual per opsi diskon
                </h3>
                <p className="kp-chart-card__sub">
                  Output langsung model <code>POST /api/recommend</code> (0%, 5%,
                  10%, 15%)
                </p>
              </div>
              <div className="kp-chart-legend">
                <span className="kp-legend-item">
                  <span className="kp-legend-swatch kp-legend-swatch--actual" />
                  Terpilih
                </span>
                <span className="kp-legend-item">
                  <span className="kp-legend-swatch kp-legend-swatch--forecast" />
                  Opsi lain
                </span>
              </div>
            </div>

            <div className="kp-chart-box">
              <ResponsiveContainer width="100%" height={235}>
                <BarChart
                  data={chartData}
                  margin={{ top: 14, right: 16, left: -16, bottom: 4 }}
                >
                  <CartesianGrid
                    vertical={false}
                    stroke="#e6eaee"
                    strokeDasharray="0"
                  />
                  <XAxis
                    dataKey="label"
                    axisLine={{ stroke: '#c4cbd3' }}
                    tickLine={false}
                    tick={{ fill: '#4e5966', fontSize: 12, fontWeight: 600 }}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#9aa4af', fontSize: 12, fontWeight: 500 }}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(15, 107, 99, 0.06)' }}
                    contentStyle={{
                      borderRadius: 8,
                      border: '1px solid #dce1e6',
                      fontSize: 12,
                    }}
                  />
                  <Bar
                    dataKey="predicted_units"
                    name="Prediksi terjual (unit)"
                    barSize={44}
                    radius={[6, 6, 0, 0]}
                  >
                    {chartData.map((entry) => (
                      <Cell
                        key={entry.label}
                        fill={entry.isRecommended ? '#0f7a6e' : '#fde7bf'}
                        stroke={entry.isRecommended ? '#0f7a6e' : '#e08a00'}
                        strokeWidth={entry.isRecommended ? 0 : 1.25}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* 4 Options Comparison Rows (clickable) */}
            <div className="kp-options-list" role="radiogroup" aria-label="Pilih opsi diskon">
              {(recommend?.options ?? []).map((opt) => {
                const isSelected = opt.discount_pct === activeDiscount;
                const isRecommended = opt.discount_pct === recommendedDiscount;
                return (
                  <button
                    key={opt.discount_pct}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    disabled={!opt.feasible}
                    onClick={() => {
                      setSelectedDiscount(opt.discount_pct);
                      setDecision('none');
                    }}
                    className={`kp-option-row ${isSelected ? 'is-selected' : ''} ${
                      !opt.feasible ? 'is-disabled' : ''
                    }`}
                  >
                    <span className="kp-option-row__pct">{opt.discount_pct}%</span>
                    <span className="kp-option-row__units">
                      {opt.feasible
                        ? `${opt.predicted_units.toFixed(2)} unit diperkirakan terjual`
                        : 'Tidak memenuhi batas margin'}
                      {isRecommended && (
                        <span className="kp-option-row__tag">Rekomendasi</span>
                      )}
                    </span>
                    <span className="kp-option-row__profit">
                      {opt.feasible ? formatRupiahExact(opt.expected_profit) : '—'}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Product Info Card */}
          <section className="kp-info-card" aria-label="Informasi produk">
            <h3 className="kp-info-card__title">Informasi produk</h3>
            <div className="kp-info-grid">
              <div>
                <div className="kp-info-label">Harga jual</div>
                <div className="kp-info-val">
                  {formatRupiahExact(product.list_price)}
                </div>
              </div>
              <div>
                <div className="kp-info-label">Harga pokok</div>
                <div className="kp-info-val">
                  {formatRupiahExact(product.unit_cost)}
                </div>
              </div>
              <div>
                <div className="kp-info-label">Margin saat ini</div>
                <div className="kp-info-val">
                  {margin.currentMarginPct.toFixed(1).replace('.', ',')}%
                </div>
              </div>
              <div>
                <div className="kp-info-label">Laba tanpa diskon</div>
                <div className="kp-info-val">
                  {formatRupiahExact(product.expected_profit_no_discount)}
                </div>
              </div>
              <div>
                <div className="kp-info-label">Laba dengan rekomendasi</div>
                <div className="kp-info-val">
                  {formatRupiahExact(product.expected_profit_recommended)}
                </div>
              </div>
              <div>
                <div className="kp-info-label">Kategori</div>
                <div className="kp-info-val">{product.category}</div>
              </div>
            </div>
          </section>
        </div>

        {/* Right Column */}
        <aside className="kp-detail-right">
          <section className="kp-reco-panel">
            <div className="kp-reco-panel__overline">
              <Sparkles size={16} strokeWidth={1.75} />
              <span>REKOMENDASI KAPANIN</span>
            </div>

            <div className="kp-reco-panel__discount">
              {activeDiscount > 0 ? `Diskon ${activeDiscount}%` : 'Harga normal (0%)'}
            </div>

            <div className="kp-reco-panel__timing">
              <Calendar size={15} strokeWidth={1.75} />
              <span>
                Sisa kedaluwarsa {currentExpiry} hari · stok {currentStock} unit
              </span>
            </div>

            <div className="kp-price-box">
              <div>
                <div className="kp-price-box__label">Harga sekarang</div>
                <div className="kp-price-box__old">
                  {formatRupiahExact(product.list_price)}
                </div>
              </div>
              <div className="kp-price-box__right">
                <div className="kp-price-box__label">Harga setelah diskon</div>
                <div className="kp-price-box__new">
                  {formatRupiahExact(margin.discountedPrice)}
                </div>
              </div>
            </div>

            <div className="kp-margin-meter">
              <div className="kp-margin-meter__labels">
                <span>Ruang diskon aman</span>
                <span>maks. {margin.maxSafeDiscountPct}%</span>
              </div>
              <div className="kp-margin-meter__track">
                <div
                  className="kp-margin-meter__fill"
                  style={{ width: `${safeRatio}%` }}
                />
              </div>
              <div className="kp-margin-meter__caption">
                Margin setelah diskon{' '}
                {margin.marginAfterDiscountPct.toFixed(1).replace('.', ',')}% ·
                batas minimum 8%
              </div>
            </div>

            <div className="kp-reco-panel__actions">
              <Button
                variant="primary"
                size="md"
                fullWidth
                onClick={() => setDecision('applied')}
              >
                {decision === 'applied'
                  ? `Diskon ${activeDiscount}% diterapkan`
                  : `Terapkan diskon ${activeDiscount}%`}
              </Button>
              <Button
                variant="secondary"
                size="md"
                fullWidth
                onClick={() => setDecision('ignored')}
              >
                {decision === 'ignored'
                  ? 'Diabaikan minggu ini'
                  : 'Abaikan minggu ini'}
              </Button>
            </div>

            <p className="kp-reco-panel__foot">
              Keputusan akhir tetap di tangan Anda.
            </p>
          </section>

          {/* Interactive Scenario Recalculation */}
          <section className="kp-why-panel">
            <h3 className="kp-why-panel__title">Simulasi skenario</h3>
            <form className="kp-scenario-form" onSubmit={handleRecalculate}>
              <Input
                label="Stok tersedia (unit)"
                type="number"
                min={0}
                value={stockInput}
                onChange={(e) => setStockInput(e.target.value)}
              />
              <Input
                label="Sisa hari kedaluwarsa"
                type="number"
                min={0}
                value={expiryInput}
                onChange={(e) => setExpiryInput(e.target.value)}
              />
              <Button
                type="submit"
                variant="secondary"
                size="md"
                fullWidth
                disabled={recalculating}
              >
                {recalculating ? 'Menghitung ulang…' : 'Hitung ulang'}
              </Button>
            </form>
          </section>

          <section className="kp-why-panel">
            <h3 className="kp-why-panel__title">Kenapa disarankan?</h3>
            <ul className="kp-why-panel__list">
              <li>
                <Check size={16} strokeWidth={2} />
                <span>
                  Estimasi kenaikan laba{' '}
                  {activeIncProfit >= 0 ? '+' : ''}
                  {formatRupiahExact(activeIncProfit)} dibanding tanpa diskon.
                </span>
              </li>
              <li>
                <Check size={16} strokeWidth={2} />
                <span>
                  Stok {currentStock} unit dengan sisa waktu kedaluwarsa{' '}
                  {currentExpiry} hari.
                </span>
              </li>
              <li>
                <Check size={16} strokeWidth={2} />
                <span>
                  Diskon dibatasi maks. {margin.maxSafeDiscountPct}% agar margin
                  tetap ≥ 8%.
                </span>
              </li>
            </ul>
          </section>
        </aside>
      </div>
    </AppShell>
  );
}
