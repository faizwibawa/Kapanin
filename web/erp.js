"use strict";
const $ = (s) => document.querySelector(s);
const money = (n) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 2,
  }).format(n);
const esc = (v) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
let catalog = [],
  priorities = [],
  day = "",
  planDate = "",
  page = 0,
  editing = null,
  modelIds = new Set();
async function api(path, options = {}) {
  const response = await fetch("/erp-api" + path, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
  });
  const data = await response
    .json()
    .catch(() => ({ error: "Layanan inventori belum tersedia." }));
  if (!response.ok)
    throw Object.assign(new Error(data.error || "Permintaan gagal."), {
      status: response.status,
    });
  return data;
}
function reason(p) {
  return p.priority_group === "no_sales_28d"
    ? "Tanpa penjualan selama 28 hari"
    : Math.ceil(p.days_of_cover) + " hari perkiraan cakupan stok";
}
function render() {
  const q = $("#search").value.toLocaleLowerCase().trim(),
    category = $("#category").value,
    mode = $("#availability").value;
  const items = catalog.filter(
    (p) =>
      p.archived === (mode === "archived") &&
      (!category || p.category === category) &&
      (mode !== "empty" || !p.quantity) &&
      (mode !== "available" || p.quantity > 0) &&
      [p.name, p.sku].some((v) => (v || "").toLowerCase().includes(q)),
  );
  page = Math.max(0, Math.min(page, Math.ceil(items.length / 20) - 1));
  $("tbody").innerHTML =
    items
      .slice(page * 20, page * 20 + 20)
      .map(
        (p) =>
          `<tr><td><strong>${esc(p.name)}</strong><small>${esc(p.sku)}</small></td><td>${esc(p.category)}</td><td>${money(p.price)}</td><td>${p.quantity}</td><td><button data-id="${p.id}">Detail</button></td></tr>`,
      )
      .join("") || '<tr><td colspan="5">Barang tidak ditemukan.</td></tr>';
  $("#count").textContent = items.length
    ? `${page * 20 + 1}–${Math.min(page * 20 + 20, items.length)} dari ${items.length.toLocaleString("id-ID")} barang`
    : "0 barang";
  $("#prev").disabled = !page;
  $("#next").disabled = (page + 1) * 20 >= items.length;
}
async function refresh(selectedDate = planDate) {
  const query = new URLSearchParams();
  if (selectedDate) query.set("plan_date", selectedDate);
  const promoCategory = $("#promo-category");
  const selectedCategory = promoCategory.value;
  if (selectedCategory) query.set("category", selectedCategory);
  const data = await api("/catalog?" + query);
  catalog = data.items;
  priorities = data.priorities;
  day = data.day;
  planDate = data.plan_date;
  const picker = $("#plan-date");
  picker.min = day;
  picker.max = data.horizon;
  picker.value = planDate;
  picker.disabled = false;
  $("#promo-heading").textContent =
    planDate === day ? "Rekomendasi hari ini" : "Rekomendasi tanggal pilihan";
  const before = (n) =>
    new Date(Date.parse(day) - n * 86400000).toLocaleDateString("id-ID", {
      timeZone: "UTC",
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  $("#period").textContent =
    (data.demo ? "Tanggal acuan demo: " + before(0) + ". " : "") +
    "Penjualan " +
    before(28) +
    " hingga " +
    before(1) +
    ". Perencanaan memakai stok tersimpan dan menyaring barang yang kedaluwarsa sebelum tanggal promo.";
  $(".date").textContent =
    (data.demo ? "Data demo · " : "Tanggal acuan · ") +
    new Date(day + "T12:00:00").toLocaleDateString("id-ID", {
      dateStyle: "long",
    });
  const active = catalog.filter((p) => !p.archived);
  $("#summary").textContent =
    active.length.toLocaleString("id-ID") +
    " barang aktif · " +
    active.filter((p) => p.quantity > 0).length.toLocaleString("id-ID") +
    " barang tersedia";
  $("#priorities").innerHTML =
    priorities
      .map(
        (p, i) =>
          `<article class="priority"><span class="rank">0${i + 1}</span><div><strong>${esc(p.name)}</strong><small>${esc(p.category || "Tanpa kategori")}</small>
          <p>${esc(reason(p))}. Stok layak jual ${p.stock_quantity} unit, terjual ${p.units_sold_28d} unit dalam 28 hari.</p>
          <small><strong>Keyakinan ${esc(p.confidence)}</strong> · ${esc(p.confidence_reason)}</small></div><button data-id="${p.product_id}">Tinjau</button></article>`,
      )
      .join("") || "Belum ada barang yang memenuhi kriteria promosi.";
  const selected = $("#category").value;
  $("#category").innerHTML =
    '<option value="">Semua kategori</option>' +
    [...new Set(catalog.map((p) => p.category).filter(Boolean))]
      .sort()
      .map((c) => `<option>${esc(c)}</option>`)
      .join("");
  $("#category").value = selected;
  promoCategory.innerHTML = $("#category").innerHTML;
  promoCategory.value = selectedCategory;
  promoCategory.disabled = false;
  render();
  $("#retry").hidden = true;
  if (!$("#receipt-day").value) $("#receipt-day").value = day;
  renderPos();
  if (screens.get(location.pathname) === "promosi") loadOpportunities();
}
function edit(p) {
  editing = p;
  $("#editor h2").textContent = p ? "Ubah barang" : "Tambah barang";
  $("#fields").reset();
  for (const el of $("#fields").elements)
    if (el.name) el.value = p?.[el.name] ?? "";
  $("#editor .msg").textContent = "";
  $("#editor").showModal();
}
async function detail(id, offerDate) {
  const p = catalog.find((x) => x.id === id);
  if (!p) return;
  const priority = priorities.find((x) => x.product_id === id);
  $("#detailBody").innerHTML =
    `<small>${esc(p.sku)} · ${esc(p.category)}</small><h2>${esc(p.name)}</h2><dl><dt>Harga jual</dt><dd>${money(p.price)}</dd><dt>Harga modal</dt><dd>${money(p.cost)}</dd><dt>Persediaan</dt><dd>${p.quantity} unit</dd><dt>Kedaluwarsa</dt><dd>${esc(p.expiry || "Belum dicatat")}</dd><dt>Terjual 28 hari</dt><dd>${p.units} unit</dd></dl><p>${priority ? esc(reason(priority) + ". Keyakinan " + priority.confidence + ". " + priority.confidence_reason) : !p.mature ? "Data belum cukup untuk prioritas promosi." : ""}</p><div class="actions">${p.archived ? "Diarsipkan" : '<button class="primary" id="edit">Ubah barang</button><button id="archive">Arsipkan</button>'}<button id="remove">Hapus</button></div><h3>Simulasi diskon</h3><div id="simulation"></div><h3>Riwayat penjualan</h3><div id="history">Memuat…</div>`;
  $("#detail .msg").textContent = "";
  $("#detail").showModal();
  if (!p.archived) $("#edit").onclick = () => edit(p);
  for (const [selector, archive] of [
    ["#archive", true],
    ["#remove", false],
  ]) {
    const button = $(selector);
    if (button)
      button.onclick = async () => {
        if (
          !confirm((archive ? "Arsipkan " : "Hapus permanen ") + p.name + "?")
        )
          return;
        try {
          await api("/items/" + id, {
            method: archive ? "PATCH" : "DELETE",
            body: JSON.stringify({ version: p.version, archive }),
          });
          await refresh();
          $("#detail").close();
          $("#status").textContent = archive
            ? "Barang diarsipkan."
            : "Barang dihapus.";
        } catch (e) {
          $("#detail .msg").textContent = e.message;
        }
      };
  }
  const simulationDate = offerDate || planDate;
  const stock = offerDate ? p.plan_stock : p.quantity;
  const expiryDate = offerDate ? p.plan_expiry : p.expiry;
  const sim = $("#simulation");
  const days = (Date.parse(expiryDate) - Date.parse(simulationDate)) / 86400000;
  if (
    p.archived ||
    !modelIds.has(p.model_product_id) ||
    !stock ||
    !(days >= 0 && days <= 365) ||
    stock > 10000
  )
    sim.textContent = "Simulasi belum tersedia untuk kondisi barang ini.";
  else {
    sim.innerHTML = "<button>Bandingkan opsi diskon</button>";
    if (offerDate)
      sim.insertAdjacentHTML(
        "beforeend",
        "<small>" + periodDate(offerDate) + "</small>",
      );
    sim.firstChild.onclick = async () => {
      try {
        const r = await fetch("/api/erp-scenario", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            product_id: p.model_product_id,
            stock_open: stock,
            days_to_expiry: days,
            list_price: p.price,
            unit_cost: p.cost,
            category: p.category,
            date: simulationDate,
            compare_days: offerDate
              ? 1
              : Math.min(
                  7,
                  days + 1,
                  1 +
                    (Date.parse($("#plan-date").max) - Date.parse(planDate)) /
                      86400000,
                ),
          }),
        });
        const data = await r.json();
        if (!r.ok) throw Error(data.error);
        sim.innerHTML =
          "<strong>Estimasi simulasi pada " +
          esc(planDate) +
          " · " +
          data.recommended_discount_pct +
          "% diskon</strong><small>Perkiraan laba per opsi, termasuk biaya stok tersisa.</small>" +
          data.options
            .map(
              (o) =>
                `<p>${o.discount_pct}% · ${o.feasible ? money(o.expected_profit) : "Di bawah batas margin"}</p>`,
            )
            .join("");
        const timing = document.createElement("small");
        timing.textContent =
          data.timing.discount_pct > 0
            ? "Dalam " +
              data.timing.days_compared +
              " tanggal yang dibandingkan, tambahan laba simulasi terbesar pada " +
              data.timing.date +
              " dengan diskon " +
              data.timing.discount_pct +
              "% (" +
              money(data.timing.gain) +
              " dibanding harga normal pada hari itu). Stok dan harga diasumsikan tetap."
            : "Selama " +
              data.timing.days_compared +
              " tanggal yang dibandingkan, model memilih harga normal. Stok dan harga diasumsikan tetap.";
        sim.append(timing);
      } catch (e) {
        sim.textContent = e.message;
      }
    };
  }
  const target = $("#history");
  try {
    const rows = await api("/items/" + id + "/history");
    target.textContent =
      rows.map((r) => r.day + " · " + r.units + " unit").join(" / ") ||
      "Belum ada penjualan.";
  } catch (e) {
    target.textContent = e.message;
  }
}
document.addEventListener("click", (e) => {
  if (e.target.dataset.id)
    detail(e.target.dataset.id, e.target.dataset.offerDate);
  if (e.target.matches(".close")) e.target.closest("dialog").close();
});
$("#fields").onsubmit = async (e) => {
  e.preventDefault();
  const button = e.submitter;
  button.disabled = true;
  const body = Object.fromEntries(new FormData(e.target));
  for (const k of ["cost", "price", "quantity"]) body[k] = Number(body[k]);
  body.expiry ||= null;
  if (editing) body.version = editing.version;
  try {
    await api("/items" + (editing ? "/" + editing.id : ""), {
      method: editing ? "PATCH" : "POST",
      body: JSON.stringify(body),
    });
    await refresh();
    $("#editor").close();
    if ($("#detail").open) $("#detail").close();
    $("#status").textContent = "Barang tersimpan.";
  } catch (error) {
    $("#editor .msg").textContent = error.message;
  } finally {
    button.disabled = false;
  }
};
$("#add").onclick = () => edit(null);
for (const s of ["#search", "#category", "#availability"])
  $(s).oninput = () => {
    page = 0;
    render();
  };
$("#prev").onclick = () => {
  page--;
  render();
};
$("#next").onclick = () => {
  page++;
  render();
};
async function start() {
  try {
    await refresh();
    $("#status").textContent = "";
  } catch (e) {
    $("#status").textContent = e.message;
    $("#retry").hidden = false;
    if (!day) $("#summary").textContent = "Data persediaan belum bisa dimuat.";
  }
  try {
    const { items } = await modelProductsRequest();
    modelIds = new Set(items.map((p) => p.product_id));
  } catch {}
}
$("#retry").onclick = start;

$("#plan-date").onchange = async (event) => {
  const picker = event.target;
  if (!picker.reportValidity()) {
    picker.value = planDate;
    return;
  }
  picker.disabled = true;
  try {
    await refresh(picker.value);
    $("#status").textContent = "";
  } catch (error) {
    picker.value = planDate;
    $("#status").textContent = error.message;
  } finally {
    picker.disabled = false;
  }
};

const cart = new Map();
let lastAttempt;
let paymentPending = false;

function renderPos() {
  const query = $("#pos-search").value.trim().toLowerCase();
  const matches = query
    ? catalog
        .filter(
          (product) =>
            !product.archived &&
            product.sellable > 0 &&
            [product.name, product.sku].some((value) =>
              value?.toLowerCase().includes(query),
            ),
        )
        .slice(0, 8)
    : [];
  $("#pos-results").innerHTML =
    matches
      .map(
        (product) =>
          `<li><div><strong>${esc(product.name)}</strong><small>${esc(product.sku)} · ${money(product.price)} · ${product.sellable} unit</small></div>
    <button type="button" data-add-pos="${product.id}">Tambah</button></li>`,
      )
      .join("") ||
    (query
      ? "<li>Barang dengan stok layak jual tidak ditemukan.</li>"
      : "<li>Cari nama barang atau masukkan SKU.</li>");
  $("#pos-cart").innerHTML =
    [...cart.values()]
      .map(
        ({ product, quantity }) =>
          `<li><div><strong>${esc(product.name)}</strong><small>${money(product.price)} per unit</small></div>
    <input type="number" min="1" max="${Math.min(10000, product.sellable)}" value="${quantity}" aria-label="Jumlah ${esc(product.name)}" data-quantity-pos="${product.id}">
    <button type="button" data-remove-pos="${product.id}">Buang</button></li>`,
      )
      .join("") || "<li>Keranjang kosong.</li>";
  updatePayment();
}

function updatePayment() {
  const cents = [...cart.values()].reduce(
    (sum, { product, quantity }) =>
      sum + Math.round(product.price * 100) * quantity,
    0,
  );
  $("#pos-total").textContent = money(cents / 100);
  $("#pos-payment button").disabled = paymentPending || !cart.size;
}

$("#pos-search").oninput = renderPos;
$("#pos-results").onclick = ({ target }) => {
  if (paymentPending || !target.dataset.addPos) return;
  const product = catalog.find((item) => item.id === target.dataset.addPos);
  const quantity = (cart.get(product.id)?.quantity ?? 0) + 1;
  if (
    quantity > Math.min(product.sellable, 10000) ||
    (!cart.has(product.id) && cart.size >= 30)
  ) {
    $("#pos-status").textContent = "Jumlah melebihi stok atau batas keranjang.";
    return;
  }
  cart.set(product.id, { product, quantity });
  $("#pos-status").textContent = "";
  renderPos();
};
$("#pos-cart").onclick = ({ target }) => {
  if (paymentPending || !target.dataset.removePos) return;
  cart.delete(target.dataset.removePos);
  renderPos();
};
$("#pos-cart").oninput = ({ target }) => {
  if (paymentPending || !target.dataset.quantityPos) return;
  const line = cart.get(target.dataset.quantityPos);
  line.quantity = target.valueAsNumber;
  updatePayment();
};
$("#pos-payment").onsubmit = async (event) => {
  event.preventDefault();
  if (paymentPending || !cart.size) return;
  const quantities = [...$("#pos-cart").querySelectorAll("input")];
  if (!quantities.every((input) => input.reportValidity())) return;
  const request = {
    cash: $("#pos-cash").valueAsNumber,
    items: [...cart.values()].map(({ product, quantity }) => ({
      id: product.id,
      version: product.version,
      quantity,
    })),
  };
  const fingerprint = JSON.stringify(request);
  if (lastAttempt?.fingerprint !== fingerprint)
    lastAttempt = { fingerprint, id: crypto.randomUUID() };
  paymentPending = true;
  updatePayment();
  try {
    const receipt = await api("/checkout", {
      method: "POST",
      body: JSON.stringify({ ...request, id: lastAttempt.id }),
    });
    cart.clear();
    lastAttempt = undefined;
    $("#pos-payment").reset();
    renderPos();
    $("#pos-status").textContent =
      "Transaksi tersimpan. Kembalian " + money(receipt.change) + ".";
    $("#receipt-day").value = receipt.sold_on;
    const updated = await Promise.allSettled([refresh(), showReceipts()]);
    if (updated[0].status === "rejected")
      $("#pos-status").textContent +=
        " Muat ulang halaman untuk melihat stok terbaru.";
  } catch (error) {
    $("#pos-status").textContent = error.message;
    if (error.status === 409) await refresh().catch(() => {});
  } finally {
    paymentPending = false;
    updatePayment();
  }
};

async function showReceipts() {
  const output = $("#receipt-results");
  const picker = $("#receipt-day");
  if (!picker.reportValidity()) return;
  output.textContent = "Memuat transaksi…";
  try {
    const { items } = await api(
      "/receipts?day=" + encodeURIComponent(picker.value),
    );
    output.innerHTML =
      items
        .map(
          (receipt) => `<details>
      <summary>${esc(receipt.id.slice(0, 8))} · ${new Date(receipt.created_at).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })} · ${money(receipt.total)}</summary>
      <ul>${receipt.items
        .map(
          (item) =>
            `<li>${esc(item.name)} · ${item.quantity} × ${money(item.unit_price)}</li>`,
        )
        .join("")}</ul>
      <p>Tunai ${money(receipt.cash)} · Kembalian ${money(receipt.change)}</p></details>`,
        )
        .join("") || "Belum ada transaksi kasir pada tanggal ini.";
    if (items.length === 50)
      output.insertAdjacentHTML(
        "afterbegin",
        "<p>Menampilkan 50 transaksi terbaru.</p>",
      );
  } catch (error) {
    output.textContent = error.message;
  }
}
$("#view-receipts").onclick = showReceipts;

const screens = new Map([
  ["/", "ringkasan"],
  ["/erp", "ringkasan"],
  ["/erp/kasir", "kasir"],
  ["/erp/transaksi", "transaksi"],
  ["/erp/barang", "barang"],
  ["/erp/promosi", "promosi"],
  ["/erp/model", "model"],
]);

function showScreen() {
  const screen = screens.get(location.pathname);
  if (screen === "ringkasan" || screen === "model") loadModelOverview();
  if (screen === "model") loadExperiment();
  if (screen === "promosi" && planDate) loadOpportunities();
  for (const section of document.querySelectorAll("[data-page]"))
    section.hidden = section.dataset.page !== screen;
  for (const link of document.querySelectorAll("nav a")) {
    if (screens.get(link.pathname) === screen)
      link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
}

document.addEventListener("click", (event) => {
  const link = event.target.closest('a[href^="/erp"]');
  if (
    !link ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.altKey ||
    event.shiftKey ||
    !screens.has(link.pathname)
  )
    return;
  event.preventDefault();
  if (link.pathname === location.pathname) return;
  history.pushState(null, "", link.pathname);
  showScreen();
  window.scrollTo(0, 0);
});

window.addEventListener("popstate", showScreen);

$("#promo-category").onchange = async (event) => {
  const picker = event.target;
  picker.disabled = true;
  try {
    await refresh();
    $("#status").textContent = "";
  } catch (error) {
    $("#status").textContent = error.message;
  } finally {
    picker.disabled = false;
  }
};

async function simulationApi(path, body) {
  const response = await fetch(
    path,
    body && {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    },
  );
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Gagal memuat simulasi.");
  return result;
}

let productsRequest;
function modelProductsRequest() {
  productsRequest ??= simulationApi("/api/products").catch((error) => {
    productsRequest = undefined;
    throw error;
  });
  return productsRequest;
}

let simulationProducts = [];
let shownProducts = 8;
let modelLoaded = false;
let modelRequest = 0;
const formatCount = new Intl.NumberFormat("id-ID");

async function loadModelOverview(force = false) {
  if (modelLoaded && !force) return;
  const requestId = ++modelRequest;
  const dateInput = $("#model-anchor");
  const query = new URLSearchParams({
    period: $("#model-period").value,
    category: $("#model-category").value,
  });
  if (dateInput.value) query.set("date", dateInput.value);
  $("#model-status").hidden = false;
  $("#model-status").textContent = "Menghitung simulasi periode…";
  $("#model-retry").hidden = true;
  $("#example-retry").hidden = true;
  exampleRun++;
  clearTimeout(exampleTimer);
  for (const field of [exampleProduct, exampleStock, exampleExpiry])
    field.disabled = true;
  $("#example-result").textContent = "Memuat contoh…";
  for (const target of ["#model-metrics", ".analysis-grid", ".model-products"])
    $(target).hidden = true;
  try {
    const summary = await simulationApi("/api/model-period?" + query);
    if (requestId !== modelRequest) return;
    dateInput.min = summary.min_date;
    dateInput.max = summary.max_date;
    if (!dateInput.value) dateInput.value = summary.max_date;
    simulationProducts = summary.items;
    shownProducts = 8;
    modelLoaded = true;
    renderModelOverview(summary);
    renderSimulationProducts();
    setExampleProducts(summary);
    $("#model-status").hidden = Boolean(summary.row_count);
    $("#model-status").textContent =
      "Tidak ada data simulasi pada periode dan kategori ini.";
    $(".model-products").hidden = !summary.row_count;
    $("#model-metrics").hidden = !summary.row_count;
    $(".analysis-grid").hidden = !summary.row_count;
    $("#analysis-breakdown").hidden = !summary.row_count;
  } catch (error) {
    if (requestId !== modelRequest) return;
    $("#model-status").textContent =
      error.message || "Hasil simulasi belum bisa dimuat.";
    $("#model-retry").hidden = false;
    $("#example-result").textContent = "Contoh belum bisa dimuat.";
    $("#example-retry").hidden = false;
  }
}

const periodDate = (value) =>
  new Date(value + "T12:00:00").toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

function renderModelOverview(model) {
  $("#model-date").textContent =
    model.start === model.end
      ? periodDate(model.start)
      : `${periodDate(model.start)} – ${periodDate(model.end)}`;
  $("#model-ranking-note").textContent =
    model.start === model.end
      ? "Urutan berdasarkan estimasi tambahan laba terhadap harga normal."
      : "Tiap produk menampilkan hari dengan estimasi tambahan laba terbesar pada periode ini.";
  const unit = model.start === model.end ? "produk" : "produk-hari";
  const metrics = [
    [
      "Disarankan diskon",
      `${formatCount.format(model.promotion_count)} dari ${formatCount.format(model.row_count)}`,
      unit,
    ],
    [
      "Estimasi selisih laba terhadap harga normal",
      money(model.profit_delta),
      "Rata-rata per produk per hari",
    ],
  ];
  $("#model-metrics").innerHTML = metrics
    .map(
      ([label, value, note]) =>
        `<div><span>${label}</span><strong>${value}</strong>${note ? `<small>${note}</small>` : ""}</div>`,
    )
    .join("");
  const maxCount = Math.max(1, ...Object.values(model.discount_counts));
  $("#model-distribution").innerHTML = Object.entries(model.discount_counts)
    .map(
      ([rate, count]) => `<div class="analysis-bar">
      <span>${esc(rate)}%</span><div class="chart-track" aria-hidden="true"><i style="width:${(count / maxCount) * 100}%"></i></div>
      <strong>${formatCount.format(count)} ${unit}</strong></div>`,
    )
    .join("");

  const policies = [
    ["no_discount", "Tanpa diskon"],
    ["simple_expiry_rule", "Aturan kedaluwarsa"],
    ["t_learner", "Model T-Learner"],
  ].filter(([key]) => key in model.policy_profit);
  const maxProfit = Math.max(
    1,
    ...policies.map(([key]) => Math.abs(model.policy_profit[key])),
  );
  $("#model-policy").innerHTML = policies
    .map(([key, label]) => {
      const profit = model.policy_profit[key];
      return `<div class="policy-row${key === "t_learner" ? " model-policy" : ""}">
      <span>${label}</span><strong>${money(profit)}</strong>
      <div class="policy-track" aria-hidden="true"><i class="${profit < 0 ? "loss" : "profit"}" style="width:${(Math.abs(profit) / maxProfit) * 50}%"></i></div>
      </div>`;
    })
    .join("");
  for (const [selector, rows, weekly] of [
    ["#weekly-breakdown", model.trend, true],
    ["#category-breakdown", model.category_breakdown, false],
  ]) {
    $(selector).innerHTML = rows
      .map((row) => {
        const label = weekly
          ? periodDate(row.label < model.start ? model.start : row.label)
          : esc(row.label);
        return `<div class="breakdown-row"><div><strong>${label}</strong><small>${formatCount.format(row.promotions)} dari ${formatCount.format(row.evaluated)} keputusan memilih diskon</small></div><strong>${money(row.gain)}</strong></div>`;
      })
      .join("");
  }
  const category = $("#model-category");
  const selected = category.value;
  category.innerHTML =
    '<option value="">Semua kategori</option>' +
    model.categories.map((name) => `<option>${esc(name)}</option>`).join("");
  category.value = selected;
}

function renderSimulationProducts() {
  if (!modelLoaded && !simulationProducts.length) return;
  const search = $("#model-search").value.trim().toLowerCase();
  const filtered = simulationProducts.filter((item) =>
    `${item.name} ${item.sku}`.toLowerCase().includes(search),
  );
  $("#model-products").innerHTML =
    filtered
      .slice(0, shownProducts)
      .map(
        (item) =>
          `<article class="simulation-item">
      <div><strong>${esc(item.name)}</strong><small>${esc(item.category)} · ${esc(item.sku)} · ${periodDate(item.date)}</small></div>
      <div><span>${item.stock_open} unit · ${item.days_to_expiry} hari</span><small>Stok · menuju kedaluwarsa</small></div>
      <div><strong>${item.recommended_discount_pct}%</strong><small>Diskon terpilih</small></div>
      <div><strong>${money(item.expected_incremental_profit)}</strong><small>Selisih laba</small></div>
      <button data-simulation="${esc(item.product_id)}" aria-label="Simulasikan ${esc(item.name)}">Simulasikan</button>
    </article>`,
      )
      .join("") || "<p>Produk simulasi tidak ditemukan.</p>";
  $("#model-count").textContent =
    `${Math.min(shownProducts, filtered.length)} dari ${filtered.length} produk`;
  $("#model-more").hidden = shownProducts >= filtered.length;
}
$("#model-search").oninput = () => {
  shownProducts = 8;
  renderSimulationProducts();
};
for (const selector of ["#model-period", "#model-anchor", "#model-category"]) {
  $(selector).onchange = () => {
    if ($("#model-anchor").reportValidity()) loadModelOverview(true);
  };
}
$("#model-more").onclick = () => {
  shownProducts += 8;
  renderSimulationProducts();
};
$("#model-retry").onclick = () => loadModelOverview(true);

let scenarioProduct;
let scenarioRun = 0;
const scenarioDialog = $("#model-scenario");
const modelForm = $("#model-form");
$("#model-products").onclick = (event) => {
  const button = event.target.closest("button[data-simulation]");
  if (!button) return;
  scenarioProduct = simulationProducts.find(
    (item) => item.product_id === button.dataset.simulation,
  );
  $("#scenario-title").textContent = scenarioProduct.name;
  $("#scenario-meta").textContent =
    `${scenarioProduct.category} · ${money(scenarioProduct.list_price)} · ${periodDate(scenarioProduct.date)}`;
  modelForm.elements.stock.value = scenarioProduct.stock_open;
  modelForm.elements.expiry.value = scenarioProduct.days_to_expiry;
  scenarioDialog.showModal();
  modelForm.requestSubmit();
};
modelForm.onsubmit = async (event) => {
  event.preventDefault();
  const run = ++scenarioRun;
  const output = $("#model-output");
  output.textContent = "Menghitung skenario…";
  try {
    const result = await simulationApi("/api/recommend", {
      product_id: scenarioProduct.product_id,
      date: scenarioProduct.date,
      stock_open: modelForm.elements.stock.valueAsNumber,
      days_to_expiry: modelForm.elements.expiry.valueAsNumber,
    });
    if (!scenarioDialog.open || run !== scenarioRun) return;
    output.innerHTML = `<p><strong>Diskon terpilih ${result.recommended_discount_pct}%</strong><small>Selisih laba ${money(result.expected_incremental_profit)} terhadap harga normal.</small></p>
      <div class="scenario-options">${result.options
        .map(
          (option) =>
            `<div class="scenario-option"><strong>${option.discount_pct}%</strong><span>${
              option.feasible
                ? `${formatCount.format(option.predicted_units)} unit · laba ${money(option.expected_profit)}`
                : "Di bawah batas margin"
            }</span></div>`,
        )
        .join("")}</div>`;
  } catch (error) {
    if (scenarioDialog.open && run === scenarioRun)
      output.textContent = error.message;
  }
};

let exampleRun = 0;
let exampleTimer;
const exampleProduct = $("#example-product");
const exampleStock = $("#example-stock");
const exampleExpiry = $("#example-expiry");

function setExampleProducts(summary) {
  const selected = exampleProduct.value;
  exampleProduct.innerHTML = summary.items
    .map(
      (item) =>
        `<option value="${esc(item.product_id)}">${esc(item.name)}</option>`,
    )
    .join("");
  if (summary.items.some((item) => item.product_id === selected))
    exampleProduct.value = selected;
  const empty = !summary.items.length;
  for (const field of [exampleProduct, exampleStock, exampleExpiry])
    field.disabled = empty;
  const dates =
    summary.start === summary.end
      ? periodDate(summary.start)
      : `${periodDate(summary.start)} – ${periodDate(summary.end)}`;
  $("#model-example-context").textContent = [dates, $("#model-category").value]
    .filter(Boolean)
    .join(" · ");
  if (empty) {
    exampleRun++;
    $("#example-meta").textContent = "";
    $("#example-result").textContent =
      "Belum ada produk pada periode dan kategori ini.";
    return;
  }
  resetExample();
}

function resetExample() {
  const item = simulationProducts.find(
    (product) => product.product_id === exampleProduct.value,
  );
  if (!item) return;
  exampleStock.value = item.stock_open;
  exampleExpiry.value = item.days_to_expiry;
  $("#example-meta").textContent =
    `${periodDate(item.date)} · ${item.category} · Harga ${money(item.list_price)} · Modal ${money(item.unit_cost)}`;
  queueExample();
}

function queueExample() {
  const current = ++exampleRun;
  clearTimeout(exampleTimer);
  if (!exampleStock.validity.valid || !exampleExpiry.validity.valid) {
    $("#example-result").textContent =
      "Isi stok 0–10.000 unit dan kedaluwarsa 0–365 hari.";
    return;
  }
  $("#example-result").textContent = "Menghitung perkiraan…";
  exampleTimer = setTimeout(() => calculateExample(current), 200);
}

async function calculateExample(current) {
  const item = simulationProducts.find(
    (product) => product.product_id === exampleProduct.value,
  );
  if (!item) return;
  const stock = exampleStock.valueAsNumber;
  const output = $("#example-result");
  try {
    const result = await simulationApi("/api/recommend", {
      product_id: item.product_id,
      date: item.date,
      stock_open: stock,
      days_to_expiry: exampleExpiry.valueAsNumber,
    });
    if (current !== exampleRun) return;
    const discount = result.recommended_discount_pct;
    const explanation =
      stock === 0
        ? "Stok kosong, sehingga tidak ada unit yang bisa terjual."
        : discount === 0
          ? "Harga normal memberi estimasi laba tertinggi atau setara dalam opsi yang memenuhi margin."
          : "Opsi ini menghasilkan estimasi laba tertinggi di antara diskon yang memenuhi margin.";
    const winner = result.options.find(
      (option) => option.discount_pct === discount,
    );
    const delta = result.expected_incremental_profit;
    const impact =
      winner.expected_profit < 0 && delta > 0
        ? `Estimasi masih rugi ${money(-winner.expected_profit)}, tetapi ruginya ${money(delta)} lebih kecil daripada harga normal.`
        : delta > 0
          ? `Estimasi laba ${money(delta)} lebih tinggi dibanding harga normal.`
          : "";
    output.innerHTML = `<div class="example-decision"><strong>${discount === 0 ? "Pertahankan harga normal" : "Diskon " + discount + "%"}</strong>
      <span>${explanation}</span>${impact ? `<p>${impact}</p>` : ""}
      <small>Margin minimum ${money(result.minimum_unit_margin)} per unit (${formatCount.format(result.minimum_margin_pct)}% dari harga normal).</small></div>
      <div class="example-compare">${result.options
        .map((option) => {
          const chosen = option.discount_pct === discount;
          return `<details class="example-option${chosen ? " chosen-option" : ""}">
          <summary><strong>${option.discount_pct}%</strong><span>${
            option.feasible
              ? `${formatCount.format(option.predicted_units)} unit · ${option.expected_profit < 0 ? "Estimasi rugi " + money(-option.expected_profit) : "Estimasi laba " + money(option.expected_profit)}`
              : `Margin ${money(option.unit_margin)} per unit, di bawah batas`
          }${chosen ? " · Terpilih" : ""}</span></summary>
          <dl>
            <dt>Harga setelah diskon</dt><dd>${money(option.discount_price)}</dd>
            <dt>Margin penjualan</dt><dd>${money(option.sales_margin)}</dd>
            <dt>Stok tersisa</dt><dd>${formatCount.format(option.leftover_units)} unit</dd>
            <dt>Biaya stok tersisa (${formatCount.format(result.disposal_weight_pct)}%)</dt><dd>${money(option.leftover_cost)}</dd>
          </dl></details>`;
        })
        .join("")}</div>`;
  } catch (error) {
    if (current === exampleRun) output.textContent = error.message;
  }
}

exampleProduct.onchange = resetExample;
exampleStock.oninput = queueExample;
exampleExpiry.oninput = queueExample;
$("#model-example").onsubmit = (event) => {
  event.preventDefault();
  queueExample();
};
$("#example-retry").onclick = () => loadModelOverview(true);

let experimentPending = false;
let experimentLoaded = false;
async function loadExperiment() {
  if (experimentLoaded || experimentPending) return;
  experimentPending = true;
  try {
    const overview = await simulationApi("/api/overview");
    const experiment = overview.experiment;
    const dayBefore = (value) =>
      new Date(Date.parse(value) - 86400000).toISOString().slice(0, 10);
    $("#model-training-data").textContent =
      `${formatCount.format(experiment.selected_products)} produk dan ${formatCount.format(experiment.product_days)} pasangan produk dan tanggal pada data sintetis.`;
    $("#model-training-dates").textContent =
      `Latih ${periodDate(overview.feature_start)}–${periodDate(dayBefore(experiment.train_end_exclusive))}. Validasi ${periodDate(experiment.train_end_exclusive)}–${periodDate(experiment.validation_end_inclusive)}. Uji ${periodDate(experiment.test_start)}–${periodDate(overview.as_of)}.`;
    $("#model-training-results").textContent =
      `Pada data uji, estimasi IPS selisih laba terhadap harga normal sebesar ${money(overview.ips_delta)} per produk per hari (interval 95% ${money(overview.ips_ci[0])} hingga ${money(overview.ips_ci[1])}).`;
    experimentLoaded = true;
  } catch {
    $("#model-training-data").textContent =
      "Ringkasan eksperimen belum tersedia.";
  } finally {
    experimentPending = false;
  }
}

let opportunitiesRequest = 0;
async function loadOpportunities() {
  if (!planDate) return;
  const request = ++opportunitiesRequest;
  const output = $("#promo-opportunities");
  output.textContent = "Menghitung peluang diskon…";
  const date = planDate;
  const category = $("#promo-category").value;
  const days = Math.min(
    7,
    1 + (Date.parse($("#plan-date").max) - Date.parse(date)) / 86400000,
  );
  try {
    const { items } = await modelProductsRequest();
    const supported = new Set(items.map((item) => item.product_id));
    const candidates = catalog.filter(
      (item) =>
        supported.has(item.model_product_id) &&
        !item.archived &&
        item.plan_stock > 0 &&
        item.plan_stock <= 10000 &&
        item.plan_expiry &&
        item.price > 0 &&
        (!category || item.category === category),
    );
    const lookup = new Map(
      candidates.map((item) => [item.model_product_id, item]),
    );
    const payload = candidates
      .map((item) => ({
        product_id: item.model_product_id,
        stock: item.plan_stock,
        price: item.price,
        cost: item.cost,
        category: item.category,
        expiry: (Date.parse(item.plan_expiry) - Date.parse(date)) / 86400000,
      }))
      .filter((item) => item.expiry >= 0 && item.expiry <= 365);
    const results = [];
    for (let index = 0; index < payload.length; index += 20) {
      if (request !== opportunitiesRequest) return;
      const { items } = await simulationApi("/api/promotion-opportunities", {
        date,
        days,
        products: payload.slice(index, index + 20),
      });
      results.push(...items);
    }
    if (request !== opportunitiesRequest) return;
    results.sort(
      (left, right) =>
        right.profit_gain - left.profit_gain ||
        left.date.localeCompare(right.date),
    );
    output.innerHTML =
      results
        .slice(0, 3)
        .map((offer) => {
          const item = lookup.get(offer.product_id);
          const impact =
            offer.profit < 0
              ? "Estimasi rugi berkurang "
              : "Estimasi laba bertambah ";
          return `<article class="opportunity-row">
        <div><strong>${esc(item.name)}</strong><small>${esc(item.category)} · Stok ${item.plan_stock} unit · Keyakinan ${esc(item.promo_confidence || "Rendah")}</small></div>
        <div><strong>${periodDate(offer.date)} · Diskon ${offer.discount_pct}%</strong><small><s>${money(item.price)}</s> ${money(offer.promo_price)}</small></div>
        <div><strong>${impact}${money(offer.profit_gain)}</strong><small>Dibanding harga normal · Selisih unit ${formatCount.format(offer.units_gain)}</small></div>
        <button data-id="${esc(item.id)}" data-offer-date="${esc(offer.date)}">Tinjau</button></article>`;
        })
        .join("") ||
      "<p>Belum ada opsi diskon yang memberi estimasi laba lebih baik untuk produk dengan data model dan kedaluwarsa pada pilihan ini.</p>";
  } catch {
    if (request === opportunitiesRequest)
      output.textContent = "Peluang belum bisa dimuat. Coba hitung ulang.";
  }
}
$("#promo-recalculate").onclick = () =>
  refresh().catch((error) => {
    $("#promo-opportunities").textContent = error.message;
  });

showScreen();
start();
