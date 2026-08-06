import React, { useState, useMemo, useEffect, useRef } from "react";
import { Wine, Plus, Minus, Trash2, AlertTriangle, Receipt, TrendingUp, X, Loader2, CloudOff, Pencil, Package } from "lucide-react";

const STORAGE_KEY = "counter-pos-data";

// --- Sample starting inventory — shop owners can add/edit/delete their own products from the app ---
const initialProducts = [
  { id: 1, name: "Sample item A", price: 500, stock: 10, threshold: 3, category: "General" },
  { id: 2, name: "Sample item B", price: 1200, stock: 4, threshold: 5, category: "General" },
];

function formatMoney(n) {
  return n.toLocaleString("en-KE", { minimumFractionDigits: 0 });
}

export default function POSPrototype() {
  const [products, setProducts] = useState(initialProducts);
  const [cart, setCart] = useState([]); // {id, qty}
  const [view, setView] = useState("sell"); // sell | inventory | report
  const [salesLog, setSalesLog] = useState([]); // completed sales {id, items, total, time}
  const [toast, setToast] = useState(null);
  const [loading, setLoading] = useState(true);
  const [storageError, setStorageError] = useState(false);
  const [showProductForm, setShowProductForm] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null); // null = adding new
  const [formValues, setFormValues] = useState({ name: "", price: "", stock: "", threshold: "", category: "" });
  const hasLoaded = useRef(false);

  // Load saved shop data on first open (browser local storage — persists per device/browser)
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw);
        if (saved.products) setProducts(saved.products);
        if (saved.salesLog) {
          setSalesLog(saved.salesLog.map((s) => ({ ...s, time: new Date(s.time) })));
        }
      }
    } catch (err) {
      // No saved data yet, or read failed — start fresh with sample inventory
    } finally {
      hasLoaded.current = true;
      setLoading(false);
    }
  }, []);

  // Persist products + sales log whenever they change (after initial load)
  useEffect(() => {
    if (!hasLoaded.current) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ products, salesLog }));
      setStorageError(false);
    } catch (err) {
      setStorageError(true);
    }
  }, [products, salesLog]);

  const cartLines = useMemo(
    () =>
      cart.map((c) => {
        const p = products.find((p) => p.id === c.id);
        return { ...p, qty: c.qty, lineTotal: p.price * c.qty };
      }),
    [cart, products]
  );

  const cartTotal = cartLines.reduce((sum, l) => sum + l.lineTotal, 0);

  const lowStock = products.filter((p) => p.stock <= p.threshold);

  const todayTotal = salesLog.reduce((sum, s) => sum + s.total, 0);
  const todayCount = salesLog.reduce((sum, s) => sum + s.items.reduce((a, i) => a + i.qty, 0), 0);

  function addToCart(product) {
    if (product.stock <= 0) return;
    setCart((prev) => {
      const existing = prev.find((c) => c.id === product.id);
      const currentQty = existing ? existing.qty : 0;
      if (currentQty + 1 > product.stock) {
        showToast(`Only ${product.stock} left in stock`, "warn");
        return prev;
      }
      if (existing) {
        return prev.map((c) => (c.id === product.id ? { ...c, qty: c.qty + 1 } : c));
      }
      return [...prev, { id: product.id, qty: 1 }];
    });
  }

  function changeQty(id, delta) {
    setCart((prev) => {
      const product = products.find((p) => p.id === id);
      return prev
        .map((c) => {
          if (c.id !== id) return c;
          const newQty = c.qty + delta;
          if (newQty > product.stock) {
            showToast(`Only ${product.stock} left in stock`, "warn");
            return c;
          }
          return { ...c, qty: newQty };
        })
        .filter((c) => c.qty > 0);
    });
  }

  function removeFromCart(id) {
    setCart((prev) => prev.filter((c) => c.id !== id));
  }

  function showToast(message, kind = "ok") {
    setToast({ message, kind });
    setTimeout(() => setToast(null), 2200);
  }

  function openAddForm() {
    setEditingProduct(null);
    setFormValues({ name: "", price: "", stock: "", threshold: "", category: "" });
    setShowProductForm(true);
  }

  function openEditForm(product) {
    setEditingProduct(product);
    setFormValues({
      name: product.name,
      price: String(product.price),
      stock: String(product.stock),
      threshold: String(product.threshold),
      category: product.category,
    });
    setShowProductForm(true);
  }

  function closeForm() {
    setShowProductForm(false);
    setEditingProduct(null);
  }

  function submitProductForm(e) {
    e.preventDefault();
    const name = formValues.name.trim();
    const price = Number(formValues.price);
    const stock = Number(formValues.stock);
    const threshold = formValues.threshold === "" ? 3 : Number(formValues.threshold);
    const category = formValues.category.trim() || "General";

    if (!name) {
      showToast("Give the product a name", "warn");
      return;
    }
    if (isNaN(price) || price < 0) {
      showToast("Enter a valid price", "warn");
      return;
    }
    if (isNaN(stock) || stock < 0) {
      showToast("Enter a valid stock count", "warn");
      return;
    }

    if (editingProduct) {
      setProducts((prev) =>
        prev.map((p) =>
          p.id === editingProduct.id ? { ...p, name, price, stock, threshold, category } : p
        )
      );
      showToast("Product updated", "ok");
    } else {
      const newId = products.length > 0 ? Math.max(...products.map((p) => p.id)) + 1 : 1;
      setProducts((prev) => [...prev, { id: newId, name, price, stock, threshold, category }]);
      showToast("Product added", "ok");
    }
    closeForm();
  }

  function deleteProduct(id) {
    if (!window.confirm("Remove this product from your inventory?")) return;
    setProducts((prev) => prev.filter((p) => p.id !== id));
    setCart((prev) => prev.filter((c) => c.id !== id));
    showToast("Product removed", "ok");
  }

  function checkout() {
    if (cartLines.length === 0) return;
    setProducts((prev) =>
      prev.map((p) => {
        const line = cartLines.find((l) => l.id === p.id);
        return line ? { ...p, stock: p.stock - line.qty } : p;
      })
    );
    setSalesLog((prev) => [
      {
        id: Date.now(),
        items: cartLines.map((l) => ({ name: l.name, qty: l.qty, price: l.price })),
        total: cartTotal,
        time: new Date(),
      },
      ...prev,
    ]);
    setCart([]);
    showToast("Sale completed", "ok");
  }

  if (loading) {
    return (
      <div style={styles.app}>
        <style>{fontImport}</style>
        <div style={styles.loadingScreen}>
          <Loader2 size={22} color="#C88A3A" className="spin" />
          <span style={{ marginTop: 10, fontSize: 13, color: "#9C948A" }}>Loading shop data…</span>
          <style>{`.spin { animation: spin 0.8s linear infinite; } @keyframes spin { to { transform: rotate(360deg); } }`}</style>
        </div>
      </div>
    );
  }

  return (
    <div style={styles.app}>
      <style>{fontImport}</style>

      {/* Header */}
      <header style={styles.header}>
        <div style={styles.brand}>
          <div style={styles.brandMark}>
            <Package size={17} color="#14110F" strokeWidth={2.5} />
          </div>
          <div>
            <div style={styles.brandName}>DukaTrack</div>
            <div style={styles.brandSub}>
              {storageError ? (
                <span style={{ color: "#C97C8A", display: "flex", alignItems: "center", gap: 4 }}>
                  <CloudOff size={10} /> Not saving — check connection
                </span>
              ) : (
                "Point of sale for any small shop · saved automatically"
              )}
            </div>
          </div>
        </div>
        <nav style={styles.nav}>
          {[
            { key: "sell", label: "Sell" },
            { key: "inventory", label: "Inventory" },
            { key: "report", label: "Today" },
            { key: "settings", label: "Settings" },
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => setView(tab.key)}
              style={{
                ...styles.navBtn,
                ...(view === tab.key ? styles.navBtnActive : {}),
              }}
            >
              {tab.label}
              {tab.key === "inventory" && lowStock.length > 0 && (
                <span style={styles.navBadge}>{lowStock.length}</span>
              )}
            </button>
          ))}
        </nav>
      </header>

      {/* SELL VIEW */}
      {view === "sell" && (
        <div style={styles.sellLayout}>
          <div style={styles.productGrid}>
            {products.map((p) => {
              const low = p.stock <= p.threshold;
              const out = p.stock <= 0;
              return (
                <button
                  key={p.id}
                  onClick={() => addToCart(p)}
                  disabled={out}
                  style={{
                    ...styles.productCard,
                    ...(out ? styles.productCardOut : {}),
                  }}
                >
                  <div style={styles.productTop}>
                    <span style={styles.productCategory}>{p.category}</span>
                    {low && !out && (
                      <span style={styles.lowPill}>
                        <AlertTriangle size={10} strokeWidth={2.5} />
                        {p.stock} left
                      </span>
                    )}
                    {out && <span style={styles.outPill}>Out of stock</span>}
                  </div>
                  <div style={styles.productName}>{p.name}</div>
                  <div style={styles.productBottom}>
                    <span style={styles.productPrice}>KSh {formatMoney(p.price)}</span>
                    <Plus size={16} color={out ? "#5A544C" : "#C88A3A"} strokeWidth={2.5} />
                  </div>
                </button>
              );
            })}
          </div>

          {/* Cart panel */}
          <div style={styles.cartPanel}>
            <div style={styles.cartHeader}>
              <Receipt size={16} color="#C88A3A" />
              <span>Current sale</span>
            </div>

            {cartLines.length === 0 ? (
              <div style={styles.emptyCart}>Tap an item to add it to the sale.</div>
            ) : (
              <div style={styles.cartList}>
                {cartLines.map((l) => (
                  <div key={l.id} style={styles.cartLine}>
                    <div style={styles.cartLineInfo}>
                      <div style={styles.cartLineName}>{l.name}</div>
                      <div style={styles.cartLinePrice}>KSh {formatMoney(l.price)} each</div>
                    </div>
                    <div style={styles.qtyControls}>
                      <button onClick={() => changeQty(l.id, -1)} style={styles.qtyBtn}>
                        <Minus size={12} strokeWidth={3} />
                      </button>
                      <span style={styles.qtyValue}>{l.qty}</span>
                      <button onClick={() => changeQty(l.id, 1)} style={styles.qtyBtn}>
                        <Plus size={12} strokeWidth={3} />
                      </button>
                    </div>
                    <div style={styles.cartLineTotal}>KSh {formatMoney(l.lineTotal)}</div>
                    <button onClick={() => removeFromCart(l.id)} style={styles.removeBtn}>
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div style={styles.cartFooter}>
              <div style={styles.totalRow}>
                <span>Total</span>
                <span style={styles.totalValue}>KSh {formatMoney(cartTotal)}</span>
              </div>
              <button
                onClick={checkout}
                disabled={cartLines.length === 0}
                style={{
                  ...styles.checkoutBtn,
                  ...(cartLines.length === 0 ? styles.checkoutBtnDisabled : {}),
                }}
              >
                Complete sale
              </button>
            </div>
          </div>
        </div>
      )}

      {/* INVENTORY VIEW */}
      {view === "inventory" && (
        <div style={styles.inventoryWrap}>
          {lowStock.length > 0 && (
            <div style={styles.alertBanner}>
              <AlertTriangle size={16} color="#E8B04B" strokeWidth={2.5} />
              <span>
                {lowStock.length} item{lowStock.length > 1 ? "s" : ""} running low — reorder soon
              </span>
            </div>
          )}
          <div style={styles.inventoryTopRow}>
            <span style={styles.inventoryCount}>{products.length} products</span>
            <button onClick={openAddForm} style={styles.addProductBtn}>
              <Plus size={14} strokeWidth={2.5} /> Add product
            </button>
          </div>
          {products.length === 0 ? (
            <div style={styles.emptyCart}>
              <Package size={20} color="#6E665C" style={{ marginBottom: 8 }} />
              <br />
              No products yet. Tap "Add product" to set up your shop's inventory.
            </div>
          ) : (
            <div style={styles.inventoryTable}>
              <div style={styles.inventoryHeadRowEditable}>
                <span>Item</span>
                <span>Category</span>
                <span>Price</span>
                <span>Stock</span>
                <span></span>
              </div>
              {products.map((p) => {
                const low = p.stock <= p.threshold;
                return (
                  <div key={p.id} style={styles.inventoryRowEditable}>
                    <span style={styles.inventoryName}>{p.name}</span>
                    <span style={styles.inventoryCategory}>{p.category}</span>
                    <span>KSh {formatMoney(p.price)}</span>
                    <span
                      style={{
                        ...styles.stockPill,
                        ...(p.stock <= 0
                          ? styles.stockPillOut
                          : low
                          ? styles.stockPillLow
                          : styles.stockPillOk),
                      }}
                    >
                      {p.stock}
                    </span>
                    <span style={styles.rowActions}>
                      <button onClick={() => openEditForm(p)} style={styles.iconBtn} title="Edit">
                        <Pencil size={13} />
                      </button>
                      <button onClick={() => deleteProduct(p.id)} style={styles.iconBtn} title="Remove">
                        <Trash2 size={13} />
                      </button>
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* REPORT VIEW */}
      {view === "report" && (
        <div style={styles.reportWrap}>
          <div style={styles.statRow}>
            <div style={styles.statCard}>
              <div style={styles.statLabel}>Revenue today</div>
              <div style={styles.statValue}>KSh {formatMoney(todayTotal)}</div>
            </div>
            <div style={styles.statCard}>
              <div style={styles.statLabel}>Items sold</div>
              <div style={styles.statValue}>{todayCount}</div>
            </div>
            <div style={styles.statCard}>
              <div style={styles.statLabel}>Transactions</div>
              <div style={styles.statValue}>{salesLog.length}</div>
            </div>
          </div>

          <div style={styles.reportListHead}>
            <TrendingUp size={15} color="#C88A3A" />
            <span>Sales log</span>
          </div>

          {salesLog.length === 0 ? (
            <div style={styles.emptyCart}>No sales recorded yet today. Head to Sell to record one.</div>
          ) : (
            <div style={styles.salesLogList}>
              {salesLog.map((s) => (
                <div key={s.id} style={styles.saleEntry}>
                  <div style={styles.saleEntryTop}>
                    <span style={styles.saleTime}>
                      {s.time.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </span>
                    <span style={styles.saleTotal}>KSh {formatMoney(s.total)}</span>
                  </div>
                  <div style={styles.saleItems}>
                    {s.items.map((i) => `${i.qty}× ${i.name}`).join(", ")}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SETTINGS VIEW */}
      {view === "settings" && (
        <div style={styles.inventoryWrap}>
          <div style={styles.settingsCard}>
            <div style={styles.settingsTitle}>Storage</div>
            <div style={styles.settingsDesc}>
              {storageError
                ? "Data isn't saving right now — check your connection and reopen the app."
                : "Your inventory and sales are saved automatically. Closing or refreshing the app won't lose your data."}
            </div>
          </div>
          <div style={styles.settingsCard}>
            <div style={styles.settingsTitle}>Reset shop data</div>
            <div style={styles.settingsDesc}>
              This clears all saved products and sales history and restores the sample inventory. Use this only when starting fresh for a new shop.
            </div>
            <button
              onClick={async () => {
                if (!window.confirm("Reset all shop data? This can't be undone.")) return;
                setProducts(initialProducts);
                setSalesLog([]);
                setCart([]);
                showToast("Shop data reset", "ok");
              }}
              style={styles.resetBtn}
            >
              Reset to sample data
            </button>
          </div>
        </div>
      )}

      {showProductForm && (
        <div style={styles.modalOverlay} onClick={closeForm}>
          <div style={styles.modalCard} onClick={(e) => e.stopPropagation()}>
            <div style={styles.modalHeader}>
              <span>{editingProduct ? "Edit product" : "Add product"}</span>
              <button onClick={closeForm} style={styles.modalCloseBtn}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={submitProductForm} style={styles.formBody}>
              <label style={styles.formLabel}>
                Product name
                <input
                  autoFocus
                  style={styles.formInput}
                  value={formValues.name}
                  onChange={(e) => setFormValues((v) => ({ ...v, name: e.target.value }))}
                  placeholder="e.g. Cement 50kg bag"
                />
              </label>
              <label style={styles.formLabel}>
                Category
                <input
                  style={styles.formInput}
                  value={formValues.category}
                  onChange={(e) => setFormValues((v) => ({ ...v, category: e.target.value }))}
                  placeholder="e.g. Building materials"
                />
              </label>
              <div style={styles.formRow}>
                <label style={styles.formLabel}>
                  Price (KSh)
                  <input
                    type="number"
                    style={styles.formInput}
                    value={formValues.price}
                    onChange={(e) => setFormValues((v) => ({ ...v, price: e.target.value }))}
                    placeholder="0"
                    min="0"
                  />
                </label>
                <label style={styles.formLabel}>
                  Stock count
                  <input
                    type="number"
                    style={styles.formInput}
                    value={formValues.stock}
                    onChange={(e) => setFormValues((v) => ({ ...v, stock: e.target.value }))}
                    placeholder="0"
                    min="0"
                  />
                </label>
              </div>
              <label style={styles.formLabel}>
                Low-stock alert threshold
                <input
                  type="number"
                  style={styles.formInput}
                  value={formValues.threshold}
                  onChange={(e) => setFormValues((v) => ({ ...v, threshold: e.target.value }))}
                  placeholder="3"
                  min="0"
                />
              </label>
              <button type="submit" style={styles.formSubmitBtn}>
                {editingProduct ? "Save changes" : "Add product"}
              </button>
            </form>
          </div>
        </div>
      )}

      {toast && (
        <div
          style={{
            ...styles.toast,
            ...(toast.kind === "warn" ? styles.toastWarn : styles.toastOk),
          }}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}

const fontImport = `
@import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Inter:wght@400;500;600;700&display=swap');
`;

const styles = {
  app: {
    minHeight: "100vh",
    background: "#14110F",
    color: "#F2ECE4",
    fontFamily: "'Inter', system-ui, sans-serif",
    display: "flex",
    flexDirection: "column",
  },
  loadingScreen: {
    flex: 1,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    minHeight: "100vh",
  },
  header: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "14px 18px",
    borderBottom: "1px solid #2A241D",
    position: "sticky",
    top: 0,
    background: "#14110F",
    zIndex: 5,
    flexWrap: "wrap",
    gap: 10,
  },
  brand: { display: "flex", alignItems: "center", gap: 10 },
  brandMark: {
    width: 30,
    height: 30,
    borderRadius: 8,
    background: "#C88A3A",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  brandName: {
    fontFamily: "'Fraunces', serif",
    fontSize: 17,
    fontWeight: 600,
    lineHeight: 1.1,
  },
  brandSub: { fontSize: 11, color: "#9C948A", marginTop: 1 },
  nav: { display: "flex", gap: 6 },
  navBtn: {
    background: "transparent",
    border: "1px solid #2A241D",
    color: "#B8AFA3",
    fontSize: 13,
    fontWeight: 500,
    padding: "7px 13px",
    borderRadius: 7,
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    gap: 6,
    fontFamily: "'Inter', sans-serif",
  },
  navBtnActive: { background: "#C88A3A", borderColor: "#C88A3A", color: "#14110F", fontWeight: 600 },
  navBadge: {
    background: "#8B2635",
    color: "#F2ECE4",
    fontSize: 10,
    fontWeight: 700,
    borderRadius: 10,
    padding: "1px 6px",
  },

  sellLayout: {
    display: "flex",
    flex: 1,
    minHeight: 0,
    flexWrap: "wrap",
  },
  productGrid: {
    flex: "2 1 420px",
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))",
    gap: 10,
    padding: 16,
    alignContent: "start",
  },
  productCard: {
    background: "#1E1A16",
    border: "1px solid #2A241D",
    borderRadius: 10,
    padding: "12px 12px 10px",
    textAlign: "left",
    cursor: "pointer",
    color: "#F2ECE4",
    display: "flex",
    flexDirection: "column",
    gap: 10,
    fontFamily: "'Inter', sans-serif",
    transition: "border-color 0.15s ease",
  },
  productCardOut: { opacity: 0.45, cursor: "not-allowed" },
  productTop: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 },
  productCategory: { fontSize: 10, textTransform: "uppercase", letterSpacing: "0.06em", color: "#9C948A" },
  lowPill: {
    display: "flex",
    alignItems: "center",
    gap: 3,
    fontSize: 10,
    fontWeight: 600,
    color: "#E8B04B",
    background: "rgba(232,176,75,0.12)",
    borderRadius: 5,
    padding: "2px 6px",
  },
  outPill: {
    fontSize: 10,
    fontWeight: 600,
    color: "#C97C8A",
    background: "rgba(139,38,53,0.18)",
    borderRadius: 5,
    padding: "2px 6px",
  },
  productName: { fontSize: 13.5, fontWeight: 500, lineHeight: 1.3, minHeight: 34 },
  productBottom: { display: "flex", justifyContent: "space-between", alignItems: "center" },
  productPrice: { fontSize: 14, fontWeight: 700, fontFamily: "'Fraunces', serif" },

  cartPanel: {
    flex: "1 1 300px",
    borderLeft: "1px solid #2A241D",
    display: "flex",
    flexDirection: "column",
    minHeight: 0,
    background: "#17130F",
  },
  cartHeader: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    padding: "14px 16px",
    borderBottom: "1px solid #2A241D",
    fontSize: 13,
    fontWeight: 600,
    color: "#B8AFA3",
    textTransform: "uppercase",
    letterSpacing: "0.04em",
  },
  emptyCart: { padding: "24px 16px", fontSize: 13, color: "#6E665C", lineHeight: 1.5 },
  cartList: { overflowY: "auto", padding: "8px 12px", display: "flex", flexDirection: "column", gap: 8 },
  cartLine: {
    display: "grid",
    gridTemplateColumns: "1fr auto auto auto",
    alignItems: "center",
    gap: 8,
    background: "#1E1A16",
    borderRadius: 8,
    padding: "8px 10px",
  },
  cartLineInfo: { minWidth: 0 },
  cartLineName: { fontSize: 12.5, fontWeight: 500, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" },
  cartLinePrice: { fontSize: 10.5, color: "#9C948A", marginTop: 1 },
  qtyControls: { display: "flex", alignItems: "center", gap: 6 },
  qtyBtn: {
    width: 20,
    height: 20,
    borderRadius: 5,
    border: "1px solid #3A332A",
    background: "transparent",
    color: "#F2ECE4",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    cursor: "pointer",
  },
  qtyValue: { fontSize: 12.5, fontWeight: 600, minWidth: 14, textAlign: "center" },
  cartLineTotal: { fontSize: 12.5, fontWeight: 700, fontFamily: "'Fraunces', serif", whiteSpace: "nowrap" },
  removeBtn: { background: "transparent", border: "none", color: "#6E665C", cursor: "pointer", padding: 2 },
  cartFooter: { padding: 16, borderTop: "1px solid #2A241D", marginTop: "auto" },
  totalRow: { display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 12 },
  totalValue: { fontSize: 22, fontWeight: 700, fontFamily: "'Fraunces', serif", color: "#E8B04B" },
  checkoutBtn: {
    width: "100%",
    background: "#C88A3A",
    color: "#14110F",
    border: "none",
    borderRadius: 8,
    padding: "12px 0",
    fontSize: 14,
    fontWeight: 700,
    cursor: "pointer",
    fontFamily: "'Inter', sans-serif",
  },
  checkoutBtnDisabled: { background: "#3A332A", color: "#6E665C", cursor: "not-allowed" },

  inventoryWrap: { padding: 18, maxWidth: 760, width: "100%", margin: "0 auto" },
  alertBanner: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    background: "rgba(232,176,75,0.1)",
    border: "1px solid rgba(232,176,75,0.3)",
    color: "#E8B04B",
    fontSize: 12.5,
    fontWeight: 500,
    borderRadius: 8,
    padding: "10px 14px",
    marginBottom: 14,
  },
  inventoryTable: { border: "1px solid #2A241D", borderRadius: 10, overflow: "hidden" },
  inventoryHeadRow: {
    display: "grid",
    gridTemplateColumns: "2.2fr 1fr 1fr 0.7fr",
    padding: "10px 14px",
    background: "#1E1A16",
    fontSize: 10.5,
    textTransform: "uppercase",
    letterSpacing: "0.05em",
    color: "#9C948A",
  },
  inventoryRow: {
    display: "grid",
    gridTemplateColumns: "2.2fr 1fr 1fr 0.7fr",
    padding: "11px 14px",
    borderTop: "1px solid #221D17",
    fontSize: 13,
    alignItems: "center",
  },
  inventoryName: { fontWeight: 500 },
  inventoryCategory: { color: "#9C948A", fontSize: 12 },
  stockPill: {
    justifySelf: "start",
    fontSize: 12,
    fontWeight: 700,
    borderRadius: 6,
    padding: "2px 9px",
  },
  stockPillOk: { background: "rgba(74,122,92,0.15)", color: "#7FB08A" },
  stockPillLow: { background: "rgba(232,176,75,0.15)", color: "#E8B04B" },
  stockPillOut: { background: "rgba(139,38,53,0.18)", color: "#C97C8A" },

  reportWrap: { padding: 18, maxWidth: 760, width: "100%", margin: "0 auto" },
  statRow: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 10, marginBottom: 20 },
  statCard: { background: "#1E1A16", border: "1px solid #2A241D", borderRadius: 10, padding: "14px 16px" },
  statLabel: { fontSize: 11, color: "#9C948A", marginBottom: 6 },
  statValue: { fontSize: 22, fontWeight: 700, fontFamily: "'Fraunces', serif", color: "#F2ECE4" },
  reportListHead: {
    display: "flex",
    alignItems: "center",
    gap: 7,
    fontSize: 12.5,
    fontWeight: 600,
    color: "#B8AFA3",
    textTransform: "uppercase",
    letterSpacing: "0.04em",
    marginBottom: 10,
  },
  salesLogList: { display: "flex", flexDirection: "column", gap: 8 },
  saleEntry: { background: "#1E1A16", border: "1px solid #2A241D", borderRadius: 8, padding: "10px 14px" },
  saleEntryTop: { display: "flex", justifyContent: "space-between", marginBottom: 4 },
  saleTime: { fontSize: 11.5, color: "#9C948A" },
  saleTotal: { fontSize: 13.5, fontWeight: 700, fontFamily: "'Fraunces', serif", color: "#E8B04B" },
  saleItems: { fontSize: 12, color: "#B8AFA3", lineHeight: 1.4 },

  toast: {
    position: "fixed",
    bottom: 20,
    left: "50%",
    transform: "translateX(-50%)",
    padding: "10px 18px",
    borderRadius: 8,
    fontSize: 13,
    fontWeight: 600,
    zIndex: 20,
  },
  toastOk: { background: "#4A7A5C", color: "#F2ECE4" },
  toastWarn: { background: "#8B2635", color: "#F2ECE4" },

  inventoryTopRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  inventoryCount: { fontSize: 12.5, color: "#9C948A" },
  addProductBtn: {
    display: "flex",
    alignItems: "center",
    gap: 6,
    background: "#C88A3A",
    color: "#14110F",
    border: "none",
    borderRadius: 7,
    padding: "8px 14px",
    fontSize: 12.5,
    fontWeight: 700,
    cursor: "pointer",
    fontFamily: "'Inter', sans-serif",
  },
  inventoryHeadRowEditable: {
    display: "grid",
    gridTemplateColumns: "2fr 1fr 1fr 0.7fr 60px",
    padding: "10px 14px",
    background: "#1E1A16",
    fontSize: 10.5,
    textTransform: "uppercase",
    letterSpacing: "0.05em",
    color: "#9C948A",
  },
  inventoryRowEditable: {
    display: "grid",
    gridTemplateColumns: "2fr 1fr 1fr 0.7fr 60px",
    padding: "11px 14px",
    borderTop: "1px solid #221D17",
    fontSize: 13,
    alignItems: "center",
  },
  rowActions: { display: "flex", gap: 6, justifySelf: "end" },
  iconBtn: {
    width: 26,
    height: 26,
    borderRadius: 6,
    border: "1px solid #2A241D",
    background: "transparent",
    color: "#9C948A",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    cursor: "pointer",
  },
  modalOverlay: {
    position: "fixed",
    inset: 0,
    background: "rgba(0,0,0,0.6)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 30,
    padding: 16,
  },
  modalCard: {
    background: "#1E1A16",
    border: "1px solid #2A241D",
    borderRadius: 12,
    width: "100%",
    maxWidth: 380,
    maxHeight: "90vh",
    overflowY: "auto",
  },
  modalHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "14px 16px",
    borderBottom: "1px solid #2A241D",
    fontSize: 14,
    fontWeight: 700,
    fontFamily: "'Fraunces', serif",
  },
  modalCloseBtn: {
    background: "transparent",
    border: "none",
    color: "#9C948A",
    cursor: "pointer",
    padding: 2,
  },
  formBody: { padding: 16, display: "flex", flexDirection: "column", gap: 12 },
  formRow: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 },
  formLabel: { display: "flex", flexDirection: "column", gap: 5, fontSize: 12, color: "#B8AFA3" },
  formInput: {
    background: "#14110F",
    border: "1px solid #2A241D",
    borderRadius: 7,
    padding: "9px 10px",
    color: "#F2ECE4",
    fontSize: 13,
    fontFamily: "'Inter', sans-serif",
  },
  formSubmitBtn: {
    marginTop: 4,
    background: "#C88A3A",
    color: "#14110F",
    border: "none",
    borderRadius: 8,
    padding: "11px 0",
    fontSize: 13.5,
    fontWeight: 700,
    cursor: "pointer",
    fontFamily: "'Inter', sans-serif",
  },

  settingsCard: {
    background: "#1E1A16",
    border: "1px solid #2A241D",
    borderRadius: 10,
    padding: "16px 18px",
    marginBottom: 12,
  },
  settingsTitle: { fontSize: 13.5, fontWeight: 700, marginBottom: 6, fontFamily: "'Fraunces', serif" },
  settingsDesc: { fontSize: 12.5, color: "#9C948A", lineHeight: 1.5 },
  resetBtn: {
    marginTop: 12,
    background: "transparent",
    border: "1px solid #8B2635",
    color: "#C97C8A",
    borderRadius: 7,
    padding: "9px 16px",
    fontSize: 12.5,
    fontWeight: 600,
    cursor: "pointer",
    fontFamily: "'Inter', sans-serif",
  },
};
