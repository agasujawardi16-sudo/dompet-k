(() => {
  "use strict";
  const STORAGE_KEY = "dompetku-transactions-v1";
  const BUDGET_KEY = "dompetku-monthly-budget-v1";
  const DAILY_BUDGET_KEY = "dompetku-daily-budget-v1";
  const DEFAULT_BUDGET = 3000000;
  const DEFAULT_DAILY_BUDGET = 100000;
  const categories = {
    Makanan: "🍜", Transportasi: "🚗", Belanja: "🛍️", Tagihan: "💡",
    Kesehatan: "💊", Hiburan: "🎬", Pendidikan: "📚", Lainnya: "✦"
  };
  const money = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });
  const dateFormatter = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" });
  const today = localDateString(new Date());
  const el = {
    total: document.getElementById("total-spent"), count: document.getElementById("transaction-count"),
    average: document.getElementById("average-spent"), caption: document.getElementById("period-caption"),
    chartTotal: document.getElementById("chart-total"), chartLabel: document.getElementById("chart-period-label"),
    chartSubtitle: document.getElementById("chart-subtitle"), chart: document.getElementById("chart-area"),
    dailyBudgetSpent: document.getElementById("daily-budget-spent"), dailyBudgetLimit: document.getElementById("daily-budget-limit-label"),
    dailyBudgetDate: document.getElementById("daily-budget-date"), dailyProgress: document.getElementById("daily-budget-progress"),
    dailyPercent: document.getElementById("daily-budget-percent"), dailyRemaining: document.getElementById("daily-budget-remaining"),
    dailyBudgetInput: document.getElementById("daily-budget-input"), selectedDate: document.getElementById("selected-date"),
    budgetSpent: document.getElementById("budget-spent"), budgetLimit: document.getElementById("budget-limit-label"),
    progress: document.getElementById("budget-progress"), percent: document.getElementById("budget-percent"),
    remaining: document.getElementById("budget-remaining"), budgetInput: document.getElementById("budget-input"),
    list: document.getElementById("transaction-list"), empty: document.getElementById("empty-state"),
    footer: document.getElementById("table-footer"), search: document.getElementById("search-input"),
    dialog: document.getElementById("transaction-dialog"), form: document.getElementById("transaction-form"),
    toast: document.getElementById("toast")
  };
  let transactions = readTransactions();
  let budget = readBudget();
  let dailyBudget = readDailyBudget();
  let selectedDate = today;
  let selectedPeriod = "day";
  let editingId = null;
  let toastTimer;
  document.getElementById("today-date").textContent = new Intl.DateTimeFormat("id-ID", { weekday: "short", day: "numeric", month: "short" }).format(new Date());
  el.budgetInput.value = String(budget);
  el.dailyBudgetInput.value = String(dailyBudget);
  el.selectedDate.value = selectedDate;

  function localDateString(date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  }
  function readTransactions() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      if (!Array.isArray(saved)) throw new Error("Format transaksi tidak valid");
      return saved.filter((item) => item && typeof item.id === "string" && typeof item.description === "string" &&
        Number.isSafeInteger(item.amount) && item.amount > 0 && /^\d{4}-\d{2}-\d{2}$/.test(item.date) &&
        typeof item.category === "string" && typeof item.payment === "string");
    } catch (error) {
      console.error("Gagal membaca data transaksi:", error);
      showToast("Data transaksi tidak dapat dibaca.");
      return [];
    }
  }
  function readBudget() {
    const stored = Number(localStorage.getItem(BUDGET_KEY));
    return Number.isSafeInteger(stored) && stored > 0 ? stored : DEFAULT_BUDGET;
  }
  function readDailyBudget() {
    const stored = Number(localStorage.getItem(DAILY_BUDGET_KEY));
    return Number.isSafeInteger(stored) && stored > 0 ? stored : DEFAULT_DAILY_BUDGET;
  }
  function saveTransactions() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions)); return true; }
    catch (error) { console.error("Gagal menyimpan transaksi:", error); showToast("Transaksi tidak dapat disimpan di perangkat ini."); return false; }
  }
  function getRange(period) {
    const current = new Date();
    const start = period === "day" ? new Date(`${selectedDate}T00:00:00`) : new Date(current.getFullYear(), current.getMonth(), current.getDate());
    const end = new Date(start);
    if (period === "week") {
      start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
      end.setTime(start.getTime()); end.setDate(start.getDate() + 6);
    } else if (period === "month") {
      start.setDate(1); end.setMonth(start.getMonth() + 1, 0);
    }
    return { start: localDateString(start), end: localDateString(end) };
  }
  function periodTransactions(period) {
    const range = getRange(period);
    return transactions.filter((item) => item.date >= range.start && item.date <= range.end);
  }
  function formatMoney(amount) { return money.format(amount).replace(/\u00a0/g, " "); }
  function shortMoney(amount) {
    if (amount >= 1000000) return `Rp${(amount / 1000000).toLocaleString("id-ID", { maximumFractionDigits: 1 })}jt`;
    if (amount >= 1000) return `Rp${Math.round(amount / 1000)}rb`;
    return amount ? `Rp${amount}` : "";
  }
  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
  }
  function render() { renderSummary(); renderBudget(); renderChart(); renderTransactions(); }
  function renderSummary() {
    const items = periodTransactions(selectedPeriod);
    const total = items.reduce((sum, item) => sum + item.amount, 0);
    const selectedDayLabel = selectedDate === today ? "Hari ini" : dateFormatter.format(new Date(`${selectedDate}T00:00:00`));
    const label = { day: selectedDayLabel, week: "Minggu ini", month: "Bulan ini" }[selectedPeriod];
    el.total.textContent = formatMoney(total);
    el.count.textContent = String(items.length);
    el.average.textContent = formatMoney(items.length ? Math.round(total / items.length) : 0);
    el.caption.textContent = label;
    el.chartTotal.textContent = formatMoney(total);
    el.chartLabel.textContent = label;
    const subtitle = selectedPeriod === "day" && selectedDate !== today ? selectedDayLabel : label.toLowerCase();
    document.getElementById("transaction-subtitle").textContent = `Pengeluaran ${subtitle}`;
  }
  function renderBudget() {
    const dailyTotal = transactions.filter((item) => item.date === selectedDate).reduce((sum, item) => sum + item.amount, 0);
    const dailyPercent = Math.round((dailyTotal / dailyBudget) * 100);
    const dailyRemaining = dailyBudget - dailyTotal;
    el.dailyBudgetSpent.textContent = formatMoney(dailyTotal);
    el.dailyBudgetLimit.textContent = formatMoney(dailyBudget);
    el.dailyBudgetDate.textContent = ` · ${selectedDate === today ? "Hari ini" : dateFormatter.format(new Date(`${selectedDate}T00:00:00`))}`;
    el.dailyProgress.style.width = `${Math.min(dailyPercent, 100)}%`;
    el.dailyProgress.classList.toggle("over-budget", dailyTotal > dailyBudget);
    el.dailyPercent.textContent = `${dailyPercent}% terpakai`;
    el.dailyRemaining.textContent = dailyRemaining >= 0 ? `Sisa ${formatMoney(dailyRemaining)}` : `Lebih ${formatMoney(Math.abs(dailyRemaining))}`;
    const total = periodTransactions("month").reduce((sum, item) => sum + item.amount, 0);
    const percent = Math.round((total / budget) * 100);
    const remaining = budget - total;
    el.budgetSpent.textContent = formatMoney(total);
    el.budgetLimit.textContent = formatMoney(budget);
    el.progress.style.width = `${Math.min(percent, 100)}%`;
    el.progress.classList.toggle("over-budget", total > budget);
    el.percent.textContent = `${percent}% terpakai`;
    el.remaining.textContent = remaining >= 0 ? `Sisa ${formatMoney(remaining)}` : `Lebih ${formatMoney(Math.abs(remaining))}`;
  }
  function renderChart() {
    const now = new Date();
    const data = [];
    if (selectedPeriod === "day") {
      const totals = new Map();
      periodTransactions("day").forEach((item) => totals.set(item.category, (totals.get(item.category) || 0) + item.amount));
      [...totals.entries()].sort((a, b) => b[1] - a[1]).slice(0, 7).forEach(([label, amount]) => data.push({ label, amount }));
      el.chartSubtitle.textContent = `Rincian pengeluaran berdasarkan kategori ${selectedDate === today ? "hari ini" : dateFormatter.format(new Date(`${selectedDate}T00:00:00`))}`;
    } else if (selectedPeriod === "week") {
      const start = new Date(`${getRange("week").start}T00:00:00`);
      for (let index = 0; index < 7; index += 1) {
        const date = new Date(start); date.setDate(start.getDate() + index);
        const key = localDateString(date);
        const amount = transactions.filter((item) => item.date === key).reduce((sum, item) => sum + item.amount, 0);
        data.push({ label: new Intl.DateTimeFormat("id-ID", { weekday: "short" }).format(date), amount, current: key === today });
      }
      el.chartSubtitle.textContent = "Pengeluaran setiap hari pada minggu ini";
    } else {
      for (let index = 5; index >= 0; index -= 1) {
        const date = new Date(now.getFullYear(), now.getMonth() - index, 1);
        const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
        const amount = transactions.filter((item) => item.date.slice(0, 7) === key).reduce((sum, item) => sum + item.amount, 0);
        data.push({ label: new Intl.DateTimeFormat("id-ID", { month: "short" }).format(date), amount, current: index === 0 });
      }
      el.chartSubtitle.textContent = "Tren pengeluaran selama enam bulan terakhir";
    }
    el.chart.innerHTML = "";
    if (!data.length) { el.chart.innerHTML = '<div class="chart-empty">Belum ada pengeluaran pada periode ini</div>'; return; }
    const highest = Math.max(...data.map((item) => item.amount), 1);
    data.forEach((item) => {
      const column = document.createElement("div");
      column.className = `bar-column${item.current ? " is-current" : ""}`;
      const height = item.amount ? Math.max(5, (item.amount / highest) * 100) : 2;
      column.innerHTML = `<span class="bar-value">${item.amount ? escapeHtml(shortMoney(item.amount)) : ""}</span>
        <div class="bar-track" title="${escapeHtml(item.label)}: ${escapeHtml(formatMoney(item.amount))}"><div class="bar-fill" style="height:${height}%"></div></div>
        <span class="bar-label">${escapeHtml(item.label)}</span>`;
      el.chart.appendChild(column);
    });
  }
  function renderTransactions() {
    const rangeItems = periodTransactions(selectedPeriod);
    const query = el.search.value.trim().toLocaleLowerCase("id");
    const visible = rangeItems.filter((item) => `${item.description} ${item.category} ${item.payment}`.toLocaleLowerCase("id").includes(query))
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
    el.list.innerHTML = "";
    let activeDate = null;
    let dayCount = 0;
    visible.forEach((item) => {
      if (selectedPeriod !== "day" && item.date !== activeDate) {
        activeDate = item.date;
        dayCount += 1;
        const dayItems = visible.filter((entry) => entry.date === item.date);
        const dayTotal = dayItems.reduce((sum, entry) => sum + entry.amount, 0);
        const date = new Date(`${item.date}T00:00:00`);
        const heading = document.createElement("tr");
        heading.className = "day-group-row";
        heading.innerHTML = `<th colspan="4" scope="rowgroup">${escapeHtml(new Intl.DateTimeFormat("id-ID", {
          weekday: "long", day: "numeric", month: "long", year: "numeric"
        }).format(date))}<span>${dayItems.length} transaksi</span></th><th class="day-group-total">${escapeHtml(formatMoney(dayTotal))}</th><th></th>`;
        el.list.appendChild(heading);
      }
      const row = document.createElement("tr");
      const icon = categories[item.category] || categories.Lainnya;
      row.innerHTML = `<td><div class="transaction-name"><span class="category-icon">${icon}</span><span>${escapeHtml(item.description)}</span></div></td>
        <td><span class="category-name">${escapeHtml(item.category)}</span></td>
        <td>${escapeHtml(dateFormatter.format(new Date(`${item.date}T00:00:00`)))}</td>
        <td>${escapeHtml(item.payment)}</td><td class="amount-cell">${escapeHtml(formatMoney(item.amount))}</td>
        <td class="row-actions"><button type="button" data-action="edit" data-id="${escapeHtml(item.id)}" aria-label="Edit ${escapeHtml(item.description)}" title="Edit">✎</button><button type="button" data-action="delete" data-id="${escapeHtml(item.id)}" aria-label="Hapus ${escapeHtml(item.description)}" title="Hapus">×</button></td>`;
      el.list.appendChild(row);
    });
    const isEmpty = visible.length === 0;
    el.empty.classList.toggle("visible", isEmpty);
    el.list.closest("table").style.display = isEmpty ? "none" : "table";
    el.footer.textContent = isEmpty ? "" : selectedPeriod !== "day"
      ? `Menampilkan ${visible.length} transaksi dalam ${dayCount} hari · total ${formatMoney(visible.reduce((sum, item) => sum + item.amount, 0))}`
      : `Menampilkan ${visible.length} dari ${rangeItems.length} transaksi`;
  }
  function openForm(item) {
    editingId = item ? item.id : null; el.form.reset();
    document.getElementById("form-title").textContent = item ? "Edit transaksi" : "Tambah transaksi";
    document.getElementById("save-transaction").textContent = item ? "Simpan perubahan" : "Simpan transaksi";
    el.form.elements.date.value = item ? item.date : selectedDate;
    if (item) {
      el.form.elements.description.value = item.description; el.form.elements.amount.value = String(item.amount);
      el.form.elements.category.value = item.category; el.form.elements.payment.value = item.payment;
    }
    el.dialog.showModal(); el.form.elements.description.focus();
  }
  function showToast(message) {
    el.toast.textContent = message; el.toast.classList.add("visible");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => el.toast.classList.remove("visible"), 2600);
  }
  document.querySelectorAll("[data-period]").forEach((button) => button.addEventListener("click", () => {
    selectedPeriod = button.dataset.period;
    document.querySelectorAll("[data-period]").forEach((option) => option.setAttribute("aria-pressed", String(option === button)));
    render();
  }));
  [document.getElementById("open-form"), document.getElementById("empty-add")].forEach((button) => button.addEventListener("click", () => openForm(null)));
  [document.getElementById("close-form"), document.getElementById("cancel-form")].forEach((button) => button.addEventListener("click", () => el.dialog.close()));
  document.getElementById("today-chip").addEventListener("click", () => {
    selectedDate = today; el.selectedDate.value = today;
    selectedPeriod = "day";
    document.querySelectorAll("[data-period]").forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.period === "day")));
    render();
  });
  el.selectedDate.addEventListener("change", () => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(el.selectedDate.value)) return;
    selectedDate = el.selectedDate.value;
    selectedPeriod = "day";
    document.querySelectorAll("[data-period]").forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.period === "day")));
    render();
  });
  el.search.addEventListener("input", renderTransactions);
  el.form.addEventListener("submit", (event) => {
    event.preventDefault();
    const data = new FormData(el.form);
    const amount = Number(data.get("amount"));
    if (!Number.isSafeInteger(amount) || amount <= 0) { showToast("Masukkan jumlah pengeluaran yang valid."); return; }
    const updated = {
      id: editingId || (globalThis.crypto && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`),
      description: String(data.get("description")).trim(), amount, category: String(data.get("category")),
      date: String(data.get("date")), payment: String(data.get("payment")),
      createdAt: editingId ? (transactions.find((item) => item.id === editingId)?.createdAt || Date.now()) : Date.now()
    };
    if (!updated.description || !/^\d{4}-\d{2}-\d{2}$/.test(updated.date)) { showToast("Periksa kembali nama pengeluaran dan tanggal."); return; }
    const previous = transactions;
    transactions = editingId ? transactions.map((item) => item.id === editingId ? updated : item) : [...transactions, updated];
    if (!saveTransactions()) { transactions = previous; return; }
    el.dialog.close(); render(); showToast(editingId ? "Transaksi berhasil diperbarui." : "Pengeluaran berhasil dicatat.");
  });
  el.list.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;
    const item = transactions.find((transaction) => transaction.id === button.dataset.id);
    if (!item) return;
    if (button.dataset.action === "edit") { openForm(item); return; }
    if (!window.confirm(`Hapus transaksi "${item.description}"?`)) return;
    const previous = transactions;
    transactions = transactions.filter((transaction) => transaction.id !== item.id);
    if (!saveTransactions()) { transactions = previous; return; }
    render(); showToast("Transaksi berhasil dihapus.");
  });
  document.getElementById("budget-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const nextBudget = Number(el.budgetInput.value);
    if (!Number.isSafeInteger(nextBudget) || nextBudget <= 0) { showToast("Masukkan batas anggaran yang valid."); el.budgetInput.value = String(budget); return; }
    try {
      localStorage.setItem(BUDGET_KEY, String(nextBudget)); budget = nextBudget;
      renderBudget(); showToast("Anggaran bulanan berhasil diperbarui.");
    } catch (error) {
      console.error("Gagal menyimpan anggaran:", error);
      showToast("Anggaran tidak dapat disimpan di perangkat ini."); el.budgetInput.value = String(budget);
    }
  });
  document.getElementById("daily-budget-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const nextBudget = Number(el.dailyBudgetInput.value);
    if (!Number.isSafeInteger(nextBudget) || nextBudget <= 0) { showToast("Masukkan batas anggaran harian yang valid."); el.dailyBudgetInput.value = String(dailyBudget); return; }
    try {
      localStorage.setItem(DAILY_BUDGET_KEY, String(nextBudget)); dailyBudget = nextBudget;
      renderBudget(); showToast("Anggaran harian berhasil diperbarui.");
    } catch (error) {
      console.error("Gagal menyimpan anggaran harian:", error);
      showToast("Anggaran harian tidak dapat disimpan di perangkat ini."); el.dailyBudgetInput.value = String(dailyBudget);
    }
  });
  render();
})();
