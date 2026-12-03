const rupiah = value => new Intl.NumberFormat('id-ID', {style:'currency', currency:'IDR', maximumFractionDigits:0}).format(value);
const number = value => new Intl.NumberFormat('id-ID').format(value);
const escapeHtml = value => String(value).replace(/[&<>"']/g, character => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character]));
const $ = selector => document.querySelector(selector);
let products = [];
let activeProduct = null;

async function json(url, options) {
  const response = await fetch(url, options);
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Gagal memuat data');
  return result;
}

function renderOverview(data) {
  $('#snapshot').textContent = `Snapshot ${data.as_of}`;
  const stat = (icon, label, value, sub) => `<div class="stat"><span class="stat-icon">${icon}</span><div class="stat-label">${label}</div><div class="stat-value">${value}</div><div class="stat-sub">${sub}</div></div>`;
  $('#stats').innerHTML = [
    stat('◫', 'Produk dievaluasi', number(data.product_count), 'Satu toko · eksperimen sintetis'),
    stat('％', 'Disarankan promosi', number(data.promotion_count), 'Dari 80 produk terpilih'),
    stat('↗', 'Estimasi kenaikan laba', rupiah(data.ips_delta), 'Rata-rata / produk / hari pada data uji'),
    stat('◷', 'Periode keputusan', '30 Sep 2026', 'Snapshot historis simulasi'),
  ].join('');
  const maximum = Math.max(...Object.values(data.discount_counts));
  $('#distribution').innerHTML = Object.entries(data.discount_counts).map(([rate, count]) => `<div class="bar-row ${rate === '5' ? 'featured' : ''}"><span>${rate}%</span><div class="bar-track"><div class="bar-fill" style="width:${100 * count / maximum}%"></div></div><span class="bar-value">${count}</span></div>`).join('');
  const labels = {no_discount:'Tanpa diskon',simple_expiry_rule:'Aturan kedaluwarsa',t_learner:'Model T-Learner',oracle_simulator_only:'Oracle simulator'};
  $('#policy').innerHTML = Object.entries(data.test_policy_profit).map(([name, value]) => `<div class="policy-item ${name === 't_learner' ? 'featured' : ''}"><span class="policy-name">${labels[name] || name}</span><span class="policy-value">${rupiah(value)}</span></div>`).join('');
  $('#evidence-note').textContent = `Estimasi IPS kenaikan laba model vs tanpa diskon: ${rupiah(data.ips_delta)} (interval 95% ${rupiah(data.ips_ci[0])} s.d. ${rupiah(data.ips_ci[1])}). Semua angka berasal dari simulator, bukan hasil toko nyata.`;
  $('#category').innerHTML += data.categories.map(category => `<option value="${escapeHtml(category)}">${escapeHtml(category)}</option>`).join('');
}

function renderProducts() {
  const query = $('#search').value.trim().toLocaleLowerCase('id-ID');
  const category = $('#category').value;
  const filtered = products.filter(product => (!query || `${product.name} ${product.sku} ${product.product_id}`.toLocaleLowerCase('id-ID').includes(query)) && (!category || product.category === category));
  $('#result-count').textContent = `${number(filtered.length)} dari ${number(products.length)} produk`;
  $('#product-rows').innerHTML = filtered.length ? filtered.map(product => `<tr><td><strong>${escapeHtml(product.name)}</strong><span class="product-sku">${escapeHtml(product.sku)} · ${escapeHtml(product.category)}</span></td><td>${number(product.stock_open)} unit</td><td>${number(product.days_to_expiry)} hari</td><td><span class="discount-pill ${product.recommended_discount_pct === 0 ? 'zero' : ''}">${product.recommended_discount_pct}%</span></td><td class="gain">+${rupiah(product.expected_incremental_profit)}</td><td><button class="detail-button" data-id="${escapeHtml(product.product_id)}" aria-label="Lihat skenario ${escapeHtml(product.name)}">→</button></td></tr>`).join('') : '<tr><td colspan="6" class="empty">Tidak ada produk yang cocok.</td></tr>';
}

function openProduct(id) {
  activeProduct = products.find(product => product.product_id === id);
  if (!activeProduct) return;
  $('#modal-content').innerHTML = `<div class="section-kicker">LABORATORIUM SKENARIO</div><h2 id="modal-title">${escapeHtml(activeProduct.name)}</h2><div class="modal-sub">${escapeHtml(activeProduct.sku)} · ${escapeHtml(activeProduct.category)} · Harga ${rupiah(activeProduct.list_price)}</div><form id="scenario-form" class="scenario-form"><label>Stok tersedia<input id="stock-input" type="number" min="0" max="10000" step="1" value="${activeProduct.stock_open}" required></label><label>Hari menuju kedaluwarsa<input id="expiry-input" type="number" min="0" max="365" step="1" value="${activeProduct.days_to_expiry}" required></label><button type="submit" class="primary-button">Hitung ulang</button></form><div class="form-error" id="form-error" role="alert"></div><div id="scenario-output" aria-live="polite">Menghitung hasil model…</div><div class="modal-disclaimer">Prediksi ini dihitung ulang oleh model terlatih pada data sintetis. Jangan gunakan untuk menerapkan harga toko nyata sebelum uji lapangan.</div>`;
  $('#modal').hidden = false;
  document.body.style.overflow = 'hidden';
  $('#scenario-form').addEventListener('submit', event => {event.preventDefault();runScenario();});
  runScenario();
}

async function runScenario() {
  const stock = Number($('#stock-input').value);
  const expiry = Number($('#expiry-input').value);
  $('#form-error').textContent = '';
  $('#scenario-output').textContent = 'Menghitung hasil model…';
  try {
    const result = await json('/api/recommend', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({product_id:activeProduct.product_id, stock_open:stock, days_to_expiry:expiry})});
    $('#scenario-output').innerHTML = `<div class="scenario-result"><div><span class="section-kicker">DISKON TERPILIH</span><strong>${result.recommended_discount_pct}%</strong></div><div class="right"><span class="section-kicker">ESTIMASI KENAIKAN LABA</span><strong>+${rupiah(result.expected_incremental_profit)}</strong><small>dibandingkan tanpa diskon</small></div></div><div class="options-title">Perbandingan semua opsi</div>${result.options.map(option => `<div class="option-row ${option.discount_pct === result.recommended_discount_pct ? 'selected' : ''} ${!option.feasible ? 'disabled' : ''}"><span>${option.discount_pct}%</span><span>${option.feasible ? `${number(option.predicted_units)} unit diperkirakan terjual` : 'Tidak memenuhi batas margin'}</span><span>${option.feasible ? rupiah(option.expected_profit) : '—'}</span></div>`).join('')}`;
  } catch (error) {
    $('#scenario-output').textContent = '';
    $('#form-error').textContent = error.message;
  }
}

function closeModal() {$('#modal').hidden = true;document.body.style.overflow = '';activeProduct = null;}
$('#close-modal').addEventListener('click', closeModal);
$('#modal').addEventListener('click', event => {if (event.target.id === 'modal') closeModal();});
document.addEventListener('keydown', event => {if (event.key === 'Escape' && !$('#modal').hidden) closeModal();});
$('#product-rows').addEventListener('click', event => {const button = event.target.closest('button[data-id]');if (button) openProduct(button.dataset.id);});
$('#search').addEventListener('input', renderProducts);
$('#category').addEventListener('change', renderProducts);

Promise.all([json('/api/overview'), json('/api/products')]).then(([overview, listing]) => {
  products = listing.items;
  renderOverview(overview);
  renderProducts();
}).catch(error => {
  $('#stats').innerHTML = `<div class="loading">Gagal memuat data: ${escapeHtml(error.message)}</div>`;
  $('#product-rows').innerHTML = `<tr><td colspan="6" class="empty">${escapeHtml(error.message)}</td></tr>`;
});
