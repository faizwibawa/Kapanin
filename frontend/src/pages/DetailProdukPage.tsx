import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Calendar, Check, ChevronLeft, Sparkles } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AppShell } from '../components/AppShell';
import { Button } from '../components/Button';
import { StatusBadge } from '../components/StatusBadge';
import { calculateMarginMetrics, fetchProductDetail } from '../lib/api';
import {
  formatDaysOfCover,
  formatInteger,
  formatIsoDateId,
  formatRupiahCompact,
  formatRupiahExact,
} from '../lib/format';
import type { ProductDetailData } from '../types/kapanin';
import './DetailProdukPage.css';

export function DetailProdukPage() {
  const navigate = useNavigate();
  const { id } = useParams();
  const productId = id ?? 'SKU01207';

  const [detail, setDetail] = useState<ProductDetailData | null>(null);
  const [decision, setDecision] = useState<'none' | 'applied' | 'ignored'>('none');

  useEffect(() => {
    let cancelled = false;
    fetchProductDetail(productId).then((res) => {
      if (cancelled) return;
      setDetail(res.data);
      setDecision('none');
    });
    return () => {
      cancelled = true;
    };
  }, [productId]);

  if (!detail) {
    return (
      <AppShell title="Detail Produk">
        <div className="kp-detail-loading">Memuat detail produk…</div>
      </AppShell>
    );
  }

  const margin = calculateMarginMetrics(
    detail.price,
    detail.cost,
    detail.recommended_discount_pct,
  );
  const safeRatio =
    margin.maxSafeDiscountPct > 0
      ? Math.min(100, (detail.recommended_discount_pct / margin.maxSafeDiscountPct) * 100)
      : 0;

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
          <h2 className="kp-detail-header__title">{detail.name}</h2>
          <StatusBadge status={detail.status} />
        </div>
        <p className="kp-detail-header__meta">
          {detail.product_id} · {detail.category} · {detail.brand} · Stok masuk{' '}
          {formatIsoDateId(detail.stock_in_date)}
        </p>
      </div>

      <div className="kp-detail-grid">
        {/* Left Column */}
        <div className="kp-detail-left">
          <div className="kp-stat-row">
            <div className="kp-stat-tile">
              <span className="kp-stat-tile__label">Stok saat ini</span>
              <span className="kp-stat-tile__value">
                {formatInteger(detail.stock_quantity)} unit
              </span>
            </div>
            <div className="kp-stat-tile">
              <span className="kp-stat-tile__label">Laku 28 hari</span>
              <span className="kp-stat-tile__value">
                {formatInteger(detail.units_sold_28d)} unit
              </span>
            </div>
            <div className="kp-stat-tile">
              <span className="kp-stat-tile__label">Tutupan stok</span>
              <span className="kp-stat-tile__value">
                {formatDaysOfCover(detail.days_of_cover)}
              </span>
            </div>
            <div className="kp-stat-tile">
              <span className="kp-stat-tile__label">Modal tertahan</span>
              <span className="kp-stat-tile__value">
                {formatRupiahCompact(detail.tied_cost_28d_proxy)}
              </span>
            </div>
          </div>

          {/* Monthly Sales Chart with Recharts */}
          <section className="kp-chart-card" aria-label="Penjualan bulanan">
            <div className="kp-chart-card__head">
              <div>
                <h3 className="kp-chart-card__title">Penjualan bulanan</h3>
                <p className="kp-chart-card__sub">
                  Unit terjual per bulan, Okt 2025 – Sep 2026, dan prediksi 3 bulan
                </p>
              </div>
              <div className="kp-chart-legend">
                <span className="kp-legend-item">
                  <span className="kp-legend-swatch kp-legend-swatch--actual" />
                  Aktual
                </span>
                <span className="kp-legend-item">
                  <span className="kp-legend-swatch kp-legend-swatch--forecast" />
                  Prediksi Kapanin
                </span>
              </div>
            </div>

            <div className="kp-chart-box">
              <ResponsiveContainer width="100%" height={235}>
                <BarChart
                  data={detail.monthly_sales}
                  margin={{ top: 14, right: 8, left: -24, bottom: 4 }}
                  barGap={-22}
                >
                  <CartesianGrid
                    vertical={false}
                    stroke="#e6eaee"
                    strokeDasharray="0"
                  />
                  <ReferenceArea
                    x1="Okt "
                    x2="Des "
                    fill="#fff6e5"
                    fillOpacity={0.95}
                    label={{
                      value: 'PREDIKSI',
                      position: 'insideTopLeft',
                      fill: '#8f5200',
                      fontSize: 11,
                      fontWeight: 600,
                    }}
                  />
                  <XAxis
                    dataKey="month"
                    axisLine={{ stroke: '#c4cbd3' }}
                    tickLine={false}
                    tick={{ fill: '#4e5966', fontSize: 12, fontWeight: 500 }}
                  />
                  <YAxis
                    allowDecimals={false}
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
                    dataKey="actual"
                    name="Aktual"
                    fill="#0f7a6e"
                    barSize={22}
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="forecast"
                    name="Prediksi Kapanin"
                    fill="#fde7bf"
                    stroke="#e08a00"
                    strokeWidth={1.25}
                    strokeDasharray="3 3"
                    barSize={22}
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Product Info Card */}
          <section className="kp-info-card" aria-label="Informasi produk">
            <h3 className="kp-info-card__title">Informasi produk</h3>
            <div className="kp-info-grid">
              <div>
                <div className="kp-info-label">Harga jual</div>
                <div className="kp-info-val">{formatRupiahExact(detail.price)}</div>
              </div>
              <div>
                <div className="kp-info-label">Harga pokok</div>
                <div className="kp-info-val">{formatRupiahExact(detail.cost)}</div>
              </div>
              <div>
                <div className="kp-info-label">Margin saat ini</div>
                <div className="kp-info-val">
                  {margin.currentMarginPct.toFixed(1).replace('.', ',')}%
                </div>
              </div>
              <div>
                <div className="kp-info-label">Kedaluwarsa</div>
                <div className="kp-info-val">
                  {formatIsoDateId(detail.expiry_date)}
                </div>
              </div>
              <div>
                <div className="kp-info-label">Stok masuk</div>
                <div className="kp-info-val">
                  {formatIsoDateId(detail.stock_in_date)}
                </div>
              </div>
              <div>
                <div className="kp-info-label">Merek</div>
                <div className="kp-info-val">{detail.brand}</div>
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
              Diskon {detail.recommended_discount_pct}%
            </div>

            <div className="kp-reco-panel__timing">
              <Calendar size={15} strokeWidth={1.75} />
              <span>{detail.recommended_start_label}</span>
            </div>

            <div className="kp-price-box">
              <div>
                <div className="kp-price-box__label">Harga sekarang</div>
                <div className="kp-price-box__old">
                  {formatRupiahExact(detail.price)}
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
                  ? `Diskon ${detail.recommended_discount_pct}% diterapkan`
                  : `Terapkan diskon ${detail.recommended_discount_pct}%`}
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

          <section className="kp-why-panel">
            <h3 className="kp-why-panel__title">Kenapa disarankan?</h3>
            <ul className="kp-why-panel__list">
              {detail.reason_bullets.map((bullet) => (
                <li key={bullet}>
                  <Check size={16} strokeWidth={2} />
                  <span>{bullet}</span>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </AppShell>
  );
}
