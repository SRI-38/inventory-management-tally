const STORAGE_KEY = "resumeInventoryTally";

let inventory = JSON.parse(localStorage.getItem(STORAGE_KEY)) || [
  {
    id: crypto.randomUUID(),
    item: "Basmati Premium Flour",
    category: "Raw Materials",
    unit: "Kgs",
    total: 150,
    used: 40,
    cost: 85.00,
    vendor: "Delta Wholesale Grain Supply",
    purchasePurpose: "Food stock purchase for college pantry",
    utilisationPurpose: "Daily pantry department usage",
    departments: [{ name: "Pantry Department", qty: 40 }],
    department: "Pantry Department",
    authority: "Store Incharge",
    totalAmount: 12750,
    paidAmount: 10000,
    dueAmount: 2750,
    paymentType: "Receipt",
    receiptNo: "R-1001",
    timestamp: "04/06/2026, 10:24"
  },
  {
    id: crypto.randomUUID(),
    item: "High-Grade Fiber Cable",
    category: "Electronics",
    unit: "Items",
    total: 80,
    used: 75,
    cost: 450.00,
    vendor: "Matrix Network Logistics",
    purchasePurpose: "Network lab maintenance purchase",
    utilisationPurpose: "Used for system and network lab setup",
    departments: [{ name: "CSE Department", qty: 75 }],
    department: "CSE Department",
    authority: "HOD",
    totalAmount: 36000,
    paidAmount: 36000,
    dueAmount: 0,
    paymentType: "Direct Purchase",
    receiptNo: "-",
    timestamp: "04/06/2026, 11:12"
  }
];

function normaliseOldRecord(item) {
  if (!item.purchasePurpose) item.purchasePurpose = item.purpose || "-";
  if (!item.utilisationPurpose) item.utilisationPurpose = item.purpose || "-";
  if (!Array.isArray(item.departments) || item.departments.length === 0) {
    item.departments = [{ name: item.department || "General Department", qty: Number(item.used || 0) }];
  }
  item.department = getDepartmentSummary(item);
  item.used = getDepartmentUsedTotal(item.departments);
  return item;
}
inventory = inventory.map(normaliseOldRecord);
let isSharedView = false;
let sharedLedgerTitle = "Shared Ledger";
let sharedLedgerView = "inventory";

function saveInventory() {
  if (isSharedView) {
    updateSharedLedgerUrl();
    return;
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(inventory));
}

function getDepartmentUsedTotal(departments = []) {
  return departments.reduce((sum, d) => sum + (parseFloat(d.qty) || 0), 0);
}

function getDepartmentSummary(item) {
  const departments = Array.isArray(item.departments) ? item.departments : [];
  if (!departments.length) return item.department || "-";
  return departments.map(d => `${d.name || "Department"}: ${Number(d.qty || 0)} ${item.unit || ""}`).join(", ");
}

function getRemaining(item) {
  return Math.max(0, Number(item.total || 0) - Number(item.used || 0));
}

function getTotalAmount(item) {
  return Number(item.totalAmount || (Number(item.total || 0) * Number(item.cost || 0)));
}

function formatCurrencyValue(val) {
  return "Rs " + Number(val || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatUnitString(qty, unitType) {
  const label = unitType === "Kgs" ? " kg" : unitType === "Grams" ? " g" : " units";
  return Number(qty || 0) + label;
}

function safeText(value) {
  return String(value || "-").replace(/[&<>"]/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;"}[ch]));
}

function checkItemHealthStatus(item) {
  const rem = getRemaining(item);
  if (rem === 0) return { label: "Out of Stock", class: "critical" };
  if (rem <= Number(item.total || 0) * 0.25) return { label: "Low Reserve", class: "warning" };
  return { label: "Operational", class: "healthy" };
}

const navTabs = document.querySelectorAll(".nav-tab");
const appViews = document.querySelectorAll(".app-view");
const form = document.querySelector("#inventoryForm");
const editingId = document.querySelector("#editingId");
const itemName = document.querySelector("#itemName");
const itemCategory = document.querySelector("#itemCategory");
const itemUnit = document.querySelector("#itemUnit");
const totalQty = document.querySelector("#totalQty");
const usedQty = document.querySelector("#usedQty");
const itemCost = document.querySelector("#itemCost");
const itemVendor = document.querySelector("#itemVendor");
const purchasePurpose = document.querySelector("#purchasePurpose");
const utilisationPurpose = document.querySelector("#utilisationPurpose");
const authorityName = document.querySelector("#authorityName");
const departmentRows = document.querySelector("#departmentRows");
const addDepartmentBtn = document.querySelector("#addDepartmentBtn");
const totalAmountInput = document.querySelector("#totalAmount");
const paidAmountInput = document.querySelector("#paidAmount");
const dueAmountInput = document.querySelector("#dueAmount");
const paymentTypeInput = document.querySelector("#paymentType");
const receiptNoInput = document.querySelector("#receiptNo");
const submitBtn = document.querySelector("#submitBtn");
const resetBtn = document.querySelector("#resetBtn");
const exportBtn = document.querySelector("#exportBtn");
const shareLedgerBtn = document.querySelector("#shareLedgerBtn");
const shareVendorLedgerBtn = document.querySelector("#shareVendorLedgerBtn");
const searchInput = document.querySelector("#searchInput");
const inventoryBody = document.querySelector("#inventoryBody");
const tableWrap = document.querySelector(".table-wrap");
const dashboardCategoryFilter = document.querySelector("#dashboardCategoryFilter");
const interactiveDeckList = document.querySelector("#interactiveDeckList");

navTabs.forEach(tab => {
  tab.addEventListener("click", () => {
    navTabs.forEach(t => {
      t.classList.remove("active");
      t.style.background = "transparent";
      t.style.color = "#b2c0d2";
    });
    appViews.forEach(v => v.classList.remove("active"));
    tab.classList.add("active");
    tab.style.background = "var(--teal)";
    tab.style.color = "var(--surface)";
    document.getElementById(tab.dataset.target).classList.add("active");
    syncPipelineEngine();
  });
});

function addDepartmentRow(name = "", qty = "") {
  const row = document.createElement("div");
  row.className = "department-row";
  row.innerHTML = `
    <input type="text" class="department-name" placeholder="Department name e.g., CSE Dept" value="${safeText(name)}" required>
    <input type="number" class="department-qty" min="0" step="any" placeholder="Qty given" value="${qty}" required>
    <button type="button" class="remove-department-btn">Remove</button>`;
  row.querySelector(".department-qty").addEventListener("input", updateUsedFromDepartments);
  row.querySelector(".remove-department-btn").addEventListener("click", () => {
    row.remove();
    if (departmentRows.children.length === 0) addDepartmentRow();
    updateUsedFromDepartments();
  });
  departmentRows.appendChild(row);
  updateUsedFromDepartments();
}
window.addDepartmentRow = addDepartmentRow;

function getDepartmentsFromForm() {
  return [...departmentRows.querySelectorAll(".department-row")]
    .map(row => ({
      name: row.querySelector(".department-name").value.trim(),
      qty: Math.max(0, parseFloat(row.querySelector(".department-qty").value) || 0)
    }))
    .filter(d => d.name || d.qty > 0);
}

function updateUsedFromDepartments() {
  usedQty.value = getDepartmentUsedTotal(getDepartmentsFromForm()).toFixed(2).replace(/\.00$/, "");
}

function loadDepartmentRows(departments = []) {
  departmentRows.innerHTML = "";
  if (!departments.length) addDepartmentRow();
  departments.forEach(d => addDepartmentRow(d.name, d.qty));
  updateUsedFromDepartments();
}

function calculateAll() {
  const qty = parseFloat(totalQty.value) || 0;
  const cost = parseFloat(itemCost.value) || 0;
  const total = qty * cost;
  totalAmountInput.value = total.toFixed(2);
  const paid = parseFloat(paidAmountInput.value) || 0;
  dueAmountInput.value = Math.max(0, total - paid).toFixed(2);
}

totalQty.addEventListener("input", calculateAll);
itemCost.addEventListener("input", calculateAll);
paidAmountInput.addEventListener("input", calculateAll);
addDepartmentBtn.addEventListener("click", () => addDepartmentRow());
itemUnit.addEventListener("change", updateUsedFromDepartments);

function syncPipelineEngine() {
  const distinctCount = inventory.length;
  const aggregateReserves = inventory.reduce((acc, curr) => acc + getRemaining(curr), 0);
  const aggregateFinancialValue = inventory.reduce((acc, curr) => acc + (getRemaining(curr) * Number(curr.cost || 0)), 0);

  document.querySelector("#totalItems").textContent = distinctCount;
  document.querySelector("#remainingItems").textContent = aggregateReserves.toFixed(1);
  document.querySelector("#totalValue").textContent = formatCurrencyValue(aggregateFinancialValue);

  drawDashboardSummaryPage();
  drawInteractiveUsageWorkspaceDeck();
  drawAuditedLedgerDataGrid();
  drawVendorLedger();
}

function drawDashboardSummaryPage() {
  const selectionScope = dashboardCategoryFilter.value;
  const dataset = selectionScope === "All" ? inventory : inventory.filter(i => i.category === selectionScope);
  const totalQtyPool = dataset.reduce((acc, i) => acc + Number(i.total || 0), 0);
  const remainingQtyPool = dataset.reduce((acc, i) => acc + getRemaining(i), 0);
  const reserveRatioPercent = totalQtyPool ? (remainingQtyPool / totalQtyPool) * 100 : 0;
  document.querySelector("#labelReserveRatio").textContent = `${Math.round(reserveRatioPercent)}%`;
  document.querySelector("#barReserveRatio").style.width = `${reserveRatioPercent}%`;
}

function drawInteractiveUsageWorkspaceDeck() {
  interactiveDeckList.innerHTML = "";
  if (inventory.length === 0) {
    interactiveDeckList.innerHTML = `<p style="color:var(--muted); font-size:0.85rem; text-align:center; padding:20px;">No records loaded. Add items to track direct consumption entries.</p>`;
    return;
  }

  inventory.forEach(item => {
    const cardNode = document.createElement("div");
    cardNode.style = "background: var(--page); padding:14px; border-radius:6px; border:1px solid var(--line); display:flex; flex-direction:column; gap:10px;";
    const rem = getRemaining(item);
    cardNode.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:flex-start;">
        <div>
          <h4 style="font-size:0.9rem; font-weight:700; color:var(--ink);">${safeText(item.item)}</h4>
          <span style="font-size:0.7rem; font-weight:700; text-transform:uppercase; color:var(--teal);">${safeText(item.category)}</span>
          <p style="font-size:0.75rem;color:var(--muted);margin-top:4px;">Departments: ${safeText(getDepartmentSummary(item))}</p>
        </div>
        <div style="font-size:0.8rem; text-align:right;">
          <strong>${formatUnitString(rem, item.unit)}</strong> <span style="color:var(--muted); display:block; font-size:0.72rem;">Available / ${item.total}</span>
        </div>
      </div>
      <div style="border-top:1px dashed var(--line); padding-top:8px; font-size:0.78rem; color:var(--muted);">
        Used: <strong>${formatUnitString(item.used, item.unit)}</strong><br>
        Utilisation: ${safeText(item.utilisationPurpose)}
      </div>`;
    interactiveDeckList.appendChild(cardNode);
  });
}

function drawAuditedLedgerDataGrid() {
  inventoryBody.innerHTML = "";
  const query = searchInput.value.toLowerCase().trim();
  const activeFilteredPool = inventory.filter(item => {
    const searchText = [item.item, item.vendor, item.authority, item.purchasePurpose, item.utilisationPurpose, getDepartmentSummary(item)].join(" ").toLowerCase();
    return searchText.includes(query);
  });

  if (activeFilteredPool.length === 0) {
    tableWrap.classList.add("is-empty");
    return;
  }
  tableWrap.classList.remove("is-empty");

  const rowTemplate = document.querySelector("#rowTemplate");
  activeFilteredPool.forEach((item, index) => {
    const row = rowTemplate.content.firstElementChild.cloneNode(true);
    const remaining = getRemaining(item);
    const health = checkItemHealthStatus(item);

    row.querySelector(".serial").textContent = index + 1;
    row.querySelector(".timestamp-cell").textContent = item.timestamp;
    row.querySelector(".item-cell").innerHTML = `${safeText(item.item)} <span style="display:block; font-size:0.68rem; text-transform:uppercase; color:var(--teal); font-weight:700; margin-top:2px;">${safeText(item.category)}</span>`;
    row.querySelector(".vendor-cell").innerHTML = `<a href="#" class="vendor-history-link">${safeText(item.vendor)}</a>`;
    row.querySelector(".vendor-history-link").addEventListener("click", (e) => {
      e.preventDefault();
      showVendorHistory(item.vendor);
    });
    row.querySelector(".purchase-purpose-cell").textContent = item.purchasePurpose || "-";
    row.querySelector(".utilisation-purpose-cell").textContent = item.utilisationPurpose || "-";
    row.querySelector(".department-cell").textContent = getDepartmentSummary(item);
    row.querySelector(".authority-cell").textContent = item.authority || "-";
    row.querySelector(".total-cell").textContent = formatUnitString(item.total, item.unit);
    row.querySelector(".used-cell").textContent = formatUnitString(item.used, item.unit);
    row.querySelector(".remaining-cell").textContent = formatUnitString(remaining, item.unit);
    row.querySelector(".cost-cell").textContent = `${formatCurrencyValue(item.cost)} / ${String(item.unit || "unit").toLowerCase().replace("s", "")}`;
    row.querySelector(".value-cell").textContent = formatCurrencyValue(remaining * Number(item.cost || 0));
    row.querySelector(".status-cell").innerHTML = `<span class="status-pill ${health.class}">${health.label}</span>`;

    row.querySelector(".edit-button").addEventListener("click", () => {
      document.querySelector('[data-target="pageOperations"]').click();
      editingId.value = item.id;
      itemName.value = item.item || "";
      itemCategory.value = item.category || "Office Supplies";
      itemUnit.value = item.unit || "Items";
      totalQty.value = item.total || 0;
      usedQty.value = item.used || 0;
      itemCost.value = item.cost || 0;
      itemVendor.value = item.vendor || "";
      purchasePurpose.value = item.purchasePurpose || item.purpose || "";
      utilisationPurpose.value = item.utilisationPurpose || item.purpose || "";
      loadDepartmentRows(item.departments || []);
      authorityName.value = item.authority || "";
      totalAmountInput.value = getTotalAmount(item).toFixed(2);
      paidAmountInput.value = Number(item.paidAmount || 0).toFixed(2);
      dueAmountInput.value = Number(item.dueAmount || 0).toFixed(2);
      paymentTypeInput.value = item.paymentType || "Direct Purchase";
      receiptNoInput.value = item.receiptNo || "";
      submitBtn.textContent = "Modify Sourced Parameters";
      document.querySelector("#formPanelTitle").textContent = `Edit Matrix: ${item.item}`;
    });

    row.querySelector(".delete-button").addEventListener("click", () => {
      if (confirm(`Confirm permanent removal of tracking entry row records for: ${item.item}?`)) {
        inventory = inventory.filter(i => i.id !== item.id);
        saveInventory();
        syncPipelineEngine();
      }
    });
    inventoryBody.appendChild(row);
  });
}

function getVendorGroups() {
  const vendors = {};
  inventory.forEach(item => {
    const vendor = item.vendor || "Unknown Vendor";
    if (!vendors[vendor]) vendors[vendor] = { purchase: 0, paid: 0, due: 0, items: 0 };
    vendors[vendor].purchase += getTotalAmount(item);
    vendors[vendor].paid += Number(item.paidAmount || 0);
    vendors[vendor].due += Number(item.dueAmount || 0);
    vendors[vendor].items += 1;
  });
  return vendors;
}

function drawVendorLedger() {
  const body = document.getElementById("vendorLedgerBody");
  if (!body) return;
  body.innerHTML = "";
  const vendors = getVendorGroups();
  Object.keys(vendors).forEach(vendor => {
    const data = vendors[vendor];
    const row = document.createElement("tr");
    row.innerHTML = `
      <td>${safeText(vendor)}</td>
      <td>${formatCurrencyValue(data.purchase)}</td>
      <td>${formatCurrencyValue(data.paid)}</td>
      <td>${formatCurrencyValue(data.due)}</td>
      <td>${data.items}</td>
      <td style="display:flex;gap:8px;flex-wrap:wrap;">
        <button class="primary-button view-history" style="height:32px;width:auto;">View</button>
        <button class="secondary-button manage-vendor" style="height:32px;width:auto;">Edit/Delete</button>
        <button class="secondary-button share-history" style="height:32px;width:auto;">Share</button>
      </td>`;
    row.querySelector(".view-history").addEventListener("click", () => showVendorHistory(vendor));
    row.querySelector(".manage-vendor").addEventListener("click", () => {
      document.querySelector('[data-target="pageLedger"]').click();
      searchInput.value = vendor;
      drawAuditedLedgerDataGrid();
    });
    row.querySelector(".share-history").addEventListener("click", () => {
      const vendorRows = inventory.filter(i => i.vendor === vendor);
      shareLedgerLink(`Vendor Ledger - ${vendor}`, vendorRows, "vendor");
    });
    body.appendChild(row);
  });
}

function buildFullLedgerText() {
  let text = "Inventory Ledger\n";
  text += "S.No | Date | Item | Vendor | Purchase Purpose | Utilisation Purpose | Department Distribution | Authority | Total | Used | Remaining | Total Amount | Paid | Due\n";
  inventory.forEach((r, idx) => {
    text += `${idx + 1} | ${r.timestamp || "-"} | ${r.item || "-"} | ${r.vendor || "-"} | ${r.purchasePurpose || "-"} | ${r.utilisationPurpose || "-"} | ${getDepartmentSummary(r)} | ${r.authority || "-"} | ${r.total} ${r.unit} | ${r.used} ${r.unit} | ${getRemaining(r)} ${r.unit} | ${formatCurrencyValue(getTotalAmount(r))} | ${formatCurrencyValue(r.paidAmount)} | ${formatCurrencyValue(r.dueAmount)}\n`;
  });
  return text;
}

function buildVendorLedgerText(vendorName = null) {
  const rows = vendorName ? inventory.filter(i => i.vendor === vendorName) : inventory;
  let text = vendorName ? `Vendor Ledger - ${vendorName}\n` : "Final Vendor Ledger\n";
  text += "Date | Item | Departments | Authority | Purchase Purpose | Utilisation Purpose | Total Amount | Paid | Due | Purchase Type | Receipt\n";
  rows.forEach(r => {
    text += `${r.timestamp || "-"} | ${r.item || "-"} | ${getDepartmentSummary(r)} | ${r.authority || "-"} | ${r.purchasePurpose || "-"} | ${r.utilisationPurpose || "-"} | ${formatCurrencyValue(getTotalAmount(r))} | ${formatCurrencyValue(r.paidAmount)} | ${formatCurrencyValue(r.dueAmount)} | ${r.paymentType || "Direct Purchase"} | ${r.receiptNo || "-"}\n`;
  });
  return text;
}

function encodeLedgerForUrl(payload) {
  const json = JSON.stringify(payload);
  const utf8 = encodeURIComponent(json).replace(/%([0-9A-F]{2})/g, (_, code) => String.fromCharCode("0x" + code));
  return btoa(utf8).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function decodeLedgerFromUrl(encoded) {
  const base64 = encoded.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "===".slice((base64.length + 3) % 4);
  const binary = atob(padded);
  const percent = Array.from(binary).map(ch => "%" + ch.charCodeAt(0).toString(16).padStart(2, "0")).join("");
  return JSON.parse(decodeURIComponent(percent));
}

function getCleanShareBaseUrl() {
  return window.location.href.split("#")[0];
}

function updateSharedLedgerUrl() {
  if (!isSharedView) return;
  const payload = {
    title: sharedLedgerTitle,
    view: sharedLedgerView,
    sharedAt: new Date().toLocaleString("en-GB"),
    records: inventory
  };
  history.replaceState(null, "", `${getCleanShareBaseUrl()}#sharedLedger=${encodeLedgerForUrl(payload)}`);
}

function buildLedgerLink(title, records, view = "inventory") {
  const payload = {
    title,
    view,
    sharedAt: new Date().toLocaleString("en-GB"),
    records
  };
  return `${getCleanShareBaseUrl()}#sharedLedger=${encodeLedgerForUrl(payload)}`;
}

async function shareLedgerLink(title, records, view = "inventory") {
  const link = buildLedgerLink(title, records, view);
  const message = `${title}\nOpen this link to view the ledger page:\n${link}`;
  try {
    if (navigator.share) {
      await navigator.share({ title, text: message, url: link });
    } else if (navigator.clipboard) {
      await navigator.clipboard.writeText(link);
      alert("Ledger link copied. Send this link to others so they can open the ledger page directly.");
    } else {
      prompt("Copy and share this ledger link:", link);
    }
  } catch (error) {
    console.log(error);
  }
}

function loadSharedLedgerFromUrl() {
  const marker = "#sharedLedger=";
  if (!window.location.hash.startsWith(marker)) return;
  try {
    const payload = decodeLedgerFromUrl(window.location.hash.slice(marker.length));
    if (!payload || !Array.isArray(payload.records)) return;
    isSharedView = true;
    sharedLedgerTitle = payload.title || "Shared Ledger";
    sharedLedgerView = payload.view || "inventory";
    inventory = payload.records.map(normaliseOldRecord);
    setTimeout(() => {
      const tab = payload.view === "vendor" ? document.querySelector('[data-target="pageVendorLedger"]') : document.querySelector('[data-target="pageLedger"]');
      if (tab) tab.click();
      alert(`Shared ledger opened: ${payload.title || "Ledger"}. Edit and Delete are available in this shared copy. To share changes, press Share Ledger again.`);
    }, 0);
  } catch (error) {
    console.log(error);
    alert("This shared ledger link is damaged or too long to open.");
  }
}

function showVendorHistory(vendorName) {
  const records = inventory.filter(i => i.vendor === vendorName);
  const popup = window.open("", "_blank");
  if (!popup) {
    alert("Popup blocked. Use the Share button instead.");
    return;
  }
  const rows = records.map((r, idx) => `
    <tr>
      <td>${idx + 1}</td>
      <td>${safeText(r.timestamp)}</td>
      <td>${safeText(r.item)}</td>
      <td>${safeText(r.purchasePurpose)}</td>
      <td>${safeText(r.utilisationPurpose)}</td>
      <td>${safeText(getDepartmentSummary(r))}</td>
      <td>${safeText(r.authority)}</td>
      <td>${formatUnitString(r.total, r.unit)}</td>
      <td>${formatUnitString(r.used, r.unit)}</td>
      <td>${formatUnitString(getRemaining(r), r.unit)}</td>
      <td>${formatCurrencyValue(getTotalAmount(r))}</td>
      <td>${formatCurrencyValue(r.paidAmount)}</td>
      <td>${formatCurrencyValue(r.dueAmount)}</td>
      <td>${safeText(r.paymentType || "Direct Purchase")}</td>
      <td>${safeText(r.receiptNo)}</td>
    </tr>`).join("");
  popup.document.write(`<!DOCTYPE html><html><head><title>Vendor Ledger - ${safeText(vendorName)}</title><style>
    body{font-family:Arial,sans-serif;padding:24px;background:#f5f7fb;color:#17202a}h1{margin-bottom:4px}table{width:100%;border-collapse:collapse;background:white}th,td{border:1px solid #d9e0e8;padding:10px;font-size:13px;text-align:left}th{background:#eaf2f1}button{padding:10px 14px;background:#1f9d8a;color:white;border:0;border-radius:6px;cursor:pointer;margin:12px 0}@media print{button{display:none}}
  </style></head><body>
    <h1>Vendor Ledger: ${safeText(vendorName)}</h1>
    <p>This table can be printed, saved as PDF, or shared for purchase history, paid amount and due amount.</p>
    <button onclick="window.print()">Print / Save PDF</button>
    <table><thead><tr><th>S.No</th><th>Date</th><th>Item</th><th>Purpose of Purchase</th><th>Purpose of Utilisation</th><th>Department Distribution</th><th>Authority</th><th>Purchased</th><th>Used</th><th>Remaining</th><th>Total Amount</th><th>Paid</th><th>Due</th><th>Type</th><th>Receipt</th></tr></thead><tbody>${rows}</tbody></table>
  </body></html>`);
  popup.document.close();
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const total = Math.max(0, parseFloat(totalQty.value) || 0);
  const departments = getDepartmentsFromForm();
  let used = getDepartmentUsedTotal(departments);
  if (used > total) {
    alert("Department given quantity cannot be more than Total Purchased.");
    return;
  }
  const cost = Math.max(0, parseFloat(itemCost.value) || 0);
  const totalAmount = total * cost;
  const paidAmount = Math.max(0, parseFloat(paidAmountInput.value) || 0);
  const dueAmount = Math.max(0, totalAmount - paidAmount);
  const generatedStamp = new Date().toLocaleString("en-GB", {
    day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit"
  });

  const payload = {
    id: editingId.value || crypto.randomUUID(),
    item: itemName.value.trim(),
    category: itemCategory.value,
    unit: itemUnit.value,
    total,
    used,
    cost,
    vendor: itemVendor.value.trim(),
    purchasePurpose: purchasePurpose.value.trim(),
    utilisationPurpose: utilisationPurpose.value.trim(),
    purpose: `${purchasePurpose.value.trim()} / ${utilisationPurpose.value.trim()}`,
    departments,
    department: departments.map(d => d.name).join(", "),
    authority: authorityName.value.trim(),
    totalAmount,
    paidAmount,
    dueAmount,
    paymentType: paymentTypeInput.value,
    receiptNo: receiptNoInput.value.trim(),
    timestamp: editingId.value ? (inventory.find(i => i.id === editingId.value)?.timestamp || generatedStamp) : generatedStamp
  };

  inventory = editingId.value ? inventory.map(item => item.id === editingId.value ? payload : item) : [payload, ...inventory];
  saveInventory();
  syncPipelineEngine();
  resetFormStateSlate();
});

function resetFormStateSlate() {
  form.reset();
  editingId.value = "";
  totalAmountInput.value = "";
  dueAmountInput.value = "";
  loadDepartmentRows([]);
  submitBtn.textContent = "Save the record";
  document.querySelector("#formPanelTitle").textContent = "Enter New Batch";
}

function exportInventoryCsv() {
  const headers = ["Index", "Timestamp", "Item", "Category", "Vendor", "Purpose of Purchase", "Purpose of Utilisation", "Department Distribution", "Authority", "Total Purchased", "Quantity Used", "Remaining", "Unit", "Unit Cost", "Total Amount", "Paid", "Due", "Purchase Type", "Receipt No"];
  const rows = [headers, ...inventory.map((item, idx) => [
    idx + 1, item.timestamp, item.item, item.category, item.vendor, item.purchasePurpose || "-", item.utilisationPurpose || "-", getDepartmentSummary(item), item.authority || "-", item.total, item.used, getRemaining(item), item.unit, item.cost, getTotalAmount(item).toFixed(2), Number(item.paidAmount || 0).toFixed(2), Number(item.dueAmount || 0).toFixed(2), item.paymentType || "Direct Purchase", item.receiptNo || "-"
  ])];
  const csv = rows.map(row => row.map(cell => `"${String(cell ?? "").replaceAll('"', '""')}"`).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `inventory-ledger-export-${new Date().toLocaleDateString().replace(/\//g, "-")}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

resetBtn.addEventListener("click", resetFormStateSlate);
dashboardCategoryFilter.addEventListener("change", syncPipelineEngine);
searchInput.addEventListener("input", drawAuditedLedgerDataGrid);
exportBtn.addEventListener("click", exportInventoryCsv);
shareLedgerBtn.addEventListener("click", () => shareLedgerLink("Inventory Ledger", inventory, "inventory"));
shareVendorLedgerBtn.addEventListener("click", () => shareLedgerLink("Final Vendor Ledger", inventory, "vendor"));

loadSharedLedgerFromUrl();
loadDepartmentRows([]);
saveInventory();
syncPipelineEngine();
