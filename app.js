/* ==========================================================================
   POS-Sheet Application Logic
   - Single synchronized cart state (Desktop/Tablet right panel + Mobile drawer)
   - Google Apps Script doGet (?action=getInitialData) & doPost (createTransaction)
   - Cashier PIN Login Modal with localStorage session
   - Stock validation, atomic loading state, 58mm @media print, WhatsApp summary
   ========================================================================== */

(() => {
  'use strict';

  // Opsional: isi URL Web App Google Apps Script (.../exec) di sini jika ingin semua perangkat langsung terhubung otomatis tanpa mengisi ulang di Pengaturan.
  const DEFAULT_GAS_URL = '';

  // Token PIN sesi disimpan HANYA di memori runtime (RAM), tidak pernah di localStorage.
  let activeAuthPin = '';

  const STORAGE_KEYS = {
    GAS_URL: 'pos_sheet_gas_url',
    DEMO_STORE: 'pos_sheet_demo_store',
    DEMO_PRODUCTS: 'pos_sheet_demo_products',
    DEMO_ONLINE_ORDERS: 'pos_sheet_demo_online_orders',
    BEEP_ENABLED: 'pos_sheet_beep_enabled',
    RINGTONE_ENABLED: 'pos_sheet_ringtone_enabled',
    SOUND_VOLUME: 'pos_sheet_sound_volume',
    ORDER_RINGTONE_PRESET: 'pos_sheet_order_ringtone_preset',
    PAY_SOUND_PRESET: 'pos_sheet_pay_sound_preset',
    ORDER_CUSTOM_AUDIO: 'pos_sheet_order_custom_audio',
    PAY_CUSTOM_AUDIO: 'pos_sheet_pay_custom_audio',
    DRAWER_PIN_MODE: 'pos_sheet_drawer_pin_mode',
    DRAWER_AUTO_MODE: 'pos_sheet_drawer_auto_mode',
    DRAWER_DIRECT_PRINT: 'pos_sheet_drawer_direct_print',
    PAPER_SIZE: 'pos_sheet_paper_size',
    DEMO_VOUCHERS: 'pos_sheet_demo_vouchers',
    TRANSACTIONS_LIVE: 'pos_sheet_transactions_live',
    TRANSACTIONS_DEMO: 'pos_sheet_transactions_demo',
  };

  const DEMO_STORE = {
    nama_toko: 'Kopi Nusantara',
    alamat: 'Jl. Sudirman No. 18',
    telepon: '0812-3456-7890',
    store_logo: '',
    store_name_anim: 'store_shimmer',
    store_name_size: 20,
    menu_title: 'Selamat Datang! Pilih Menu Favorit Anda',
    menu_subtitle: 'Promo Spesial Hari Ini • Pesan Cepat & Praktis',
    menu_title_anim: 'float',
    menu_title_size: 22,
    menu_subtitle_size: 13,
    menu_product_size: 16,
    qris_image: '',
    bank_name: '',
    bank_account: '',
    bank_holder: '',
    bank_extra: '',
    voucher_enabled: true,
    voucher_type: 'nominal',
    voucher_value: 5000,
    voucher_min_spend: 0,
    voucher_exp_mode: 'days',
    voucher_exp_days: 7,
    voucher_exp_date: '',
    voucher_product_id: 'KSA-01',
    voucher_note: 'Tunjukkan struk/kode ini untuk potongan pembelian berikutnya.',
  };

  const DEMO_PRODUCTS = [
    { id: 'KSA-01', nama: 'Kopi Susu Aren', kategori: 'Kopi', harga_modal: 8000, harga: 18000, stok: 24, gambar: '', harga_promo: 0, promo_exp: '', voucher_aktif: true },
    { id: 'AMR-02', nama: 'Americano Dingin', kategori: 'Kopi', harga_modal: 6000, harga: 16000, stok: 30, gambar: '', harga_promo: 0, promo_exp: '', voucher_aktif: false },
    { id: 'MTC-03', nama: 'Matcha Latte', kategori: 'Non-Kopi', harga_modal: 10000, harga: 22000, stok: 15, gambar: '', harga_promo: 0, promo_exp: '', voucher_aktif: false },
    { id: 'CKL-04', nama: 'Cokelat Klasik', kategori: 'Non-Kopi', harga_modal: 9000, harga: 20000, stok: 19, gambar: '', harga_promo: 0, promo_exp: '', voucher_aktif: false },
    { id: 'CRS-05', nama: 'Croissant Butter', kategori: 'Pastry', harga_modal: 14000, harga: 28000, stok: 8, gambar: '', harga_promo: 0, promo_exp: '', voucher_aktif: false },
    { id: 'CNR-06', nama: 'Cinnamon Roll', kategori: 'Pastry', harga_modal: 11000, harga: 24000, stok: 11, gambar: '', harga_promo: 0, promo_exp: '', voucher_aktif: false },
    { id: 'KTG-07', nama: 'Kentang Goreng', kategori: 'Snack', harga_modal: 8000, harga: 18000, stok: 14, gambar: '', harga_promo: 0, promo_exp: '', voucher_aktif: false },
    { id: 'PBK-08', nama: 'Pisang Bakar Keju', kategori: 'Snack', harga_modal: 8500, harga: 19000, stok: 10, gambar: '', harga_promo: 0, promo_exp: '', voucher_aktif: false },
  ];

  function createDemoSeedTransactions() {
    const today = getTodayDateKey();
    return [
      {
        id_transaksi: 'POS-1042',
        waktu: `${today} 14:22:00`,
        kasir: 'Rina',
        subtotal: 88000,
        diskon: 5000,
        total_bayar: 83000,
        metode_bayar: 'Tunai',
        uang_diterima: 100000,
        kembalian: 17000,
        syncedToSheets: false,
        items: [
          { id_produk: 'KSA-01', nama_produk: 'Kopi Susu Aren', qty: 2, harga_satuan: 18000, subtotal_item: 36000 },
          { id_produk: 'CRS-05', nama_produk: 'Croissant Butter', qty: 1, harga_satuan: 28000, subtotal_item: 28000 },
          { id_produk: 'CNR-06', nama_produk: 'Cinnamon Roll', qty: 1, harga_satuan: 24000, subtotal_item: 24000 },
        ],
      },
      {
        id_transaksi: 'POS-1041',
        waktu: `${today} 13:58:00`,
        kasir: 'Rina',
        subtotal: 102000,
        diskon: 0,
        total_bayar: 102000,
        metode_bayar: 'QRIS',
        uang_diterima: 102000,
        kembalian: 0,
        syncedToSheets: false,
        items: [
          { id_produk: 'MTC-03', nama_produk: 'Matcha Latte', qty: 3, harga_satuan: 22000, subtotal_item: 66000 },
          { id_produk: 'KTG-07', nama_produk: 'Kentang Goreng', qty: 2, harga_satuan: 18000, subtotal_item: 36000 },
        ],
      },
      {
        id_transaksi: 'POS-1040',
        waktu: `${today} 13:15:00`,
        kasir: 'Rina',
        subtotal: 35000,
        diskon: 0,
        total_bayar: 35000,
        metode_bayar: 'Transfer',
        uang_diterima: 35000,
        kembalian: 0,
        syncedToSheets: false,
        items: [
          { id_produk: 'AMR-02', nama_produk: 'Americano Dingin', qty: 1, harga_satuan: 16000, subtotal_item: 16000 },
          { id_produk: 'PBK-08', nama_produk: 'Pisang Bakar Keju', qty: 1, harga_satuan: 19000, subtotal_item: 19000 },
        ],
      },
    ];
  }

  const state = {
    gasUrl: '',
    mode: 'demo', // 'live' | 'demo'
    syncStatus: 'ready', // 'ready' | 'syncing' | 'error'
    lastSyncTime: '',
    activeView: 'kasir',
    store: { ...DEMO_STORE },
    products: [],
    cart: {}, // { [productId]: qty }
    searchQuery: '',
    activeCategory: 'Semua',
    discountMode: 'nominal', // 'nominal' | 'percent'
    discountValue: 0,
    paymentMethod: 'Tunai', // 'Tunai' | 'QRIS' | 'Transfer'
    cashReceived: 0,
    isSubmitting: false,
    txFilter: 'Semua',
    transactions: [],
    vouchers: [],
    appliedVoucher: null,
    produkSearchQuery: '',
    editingProductId: null,
    beepEnabled: true,
    ringtoneEnabled: true,
    soundVolume: 180,
    orderRingtonePreset: 'bell_loud',
    paySoundPreset: 'kaching',
    orderCustomAudio: null, // { name, dataUrl }
    payCustomAudio: null, // { name, dataUrl }
    isRinging: false,
    ringtoneTimerId: null,
    orderPollTimerId: null,
    onlineOrders: [],
    onlineOrderFilter: 'Aktif',
    knownOrderIds: new Set(),
    hasInitializedOrders: false,
    activeOnlineOrderId: null,
    isCustomerMode: false,
    custTable: 'Order-01',
    custCart: {},
    custCategory: 'Semua',
    custSearchQuery: '',
    custSubmitting: false,
    serialConnected: false,
    serialPort: null,
    serialReader: null,
    serialStopFlag: false,
    cameraStream: null,
    cameraRafId: null,
    lastCameraCode: '',
    lastCameraTime: 0,
    drawerTransport: 'none', // 'none' | 'usb' | 'serial' | 'ble'
    drawerDeviceName: '',
    drawerUsbDevice: null,
    drawerUsbEndpoint: 1,
    drawerSerialPort: null,
    drawerBleChar: null,
    drawerBleDevice: null,
    drawerPinMode: 'both', // 'both' | 'pin2' | 'pin5'
    drawerAutoMode: 'cash', // 'cash' | 'all' | 'manual'
    drawerDirectPrint: false,
    paperSize: 'auto', // 'auto' | '58mm' | '80mm' | 'B5' | 'A5' | 'A4' | 'letter' | 'legal'
    session: null, // { kasir, pin, gasUrl, loggedInAt }
    activeReceiptTx: null,
  };

  // ========================================================================
  // Utilities & Formatting
  // ========================================================================

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatRp(amount) {
    const val = Math.max(0, Math.round(Number(amount) || 0));
    return 'Rp ' + val.toLocaleString('id-ID');
  }

  function formatPlainNum(amount) {
    const val = Math.round(Number(amount) || 0);
    return val.toLocaleString('id-ID');
  }

  function getTodayDateKey() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function formatClock(date = new Date()) {
    return date.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false });
  }

  function formatReceiptDateTime(waktuStr) {
    if (!waktuStr) {
      const now = new Date();
      return now.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) +
        ', ' + formatClock(now);
    }
    const normalized = String(waktuStr).replace(' ', 'T');
    const parsed = new Date(normalized);
    if (Number.isNaN(parsed.getTime())) return String(waktuStr);
    return parsed.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) +
      ', ' + parsed.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false });
  }

  function extractTimeHHMM(waktuStr) {
    const match = String(waktuStr || '').match(/(\d{2}:\d{2})/);
    return match ? match[1] : formatClock();
  }

  function getCategoryIcon(category) {
    const c = String(category || '').toLowerCase();
    if (c.includes('cetak') || c.includes('print') || c.includes('fotocopy') || c.includes('banner')) return 'print';
    if (c.includes('jasa') || c.includes('service') || c.includes('desain')) return 'handyman';
    if (c.includes('atk') || c.includes('buku') || c.includes('kertas')) return 'menu_book';
    if (c.includes('kopi') && !c.includes('non')) return 'local_cafe';
    if (c.includes('non') || c.includes('minum') || c.includes('teh') || c.includes('latte')) return 'emoji_food_beverage';
    if (c.includes('pastry') || c.includes('roti') || c.includes('cake')) return 'bakery_dining';
    if (c.includes('snack') || c.includes('makan') || c.includes('goreng')) return 'fastfood';
    return 'inventory_2';
  }

  function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const iconMap = {
      success: 'check_circle',
      error: 'error',
      warning: 'warning',
      info: 'info',
    };

    const toast = document.createElement('div');
    toast.className = `toast is-${type}`;
    toast.innerHTML = `
      <span class="material-symbols-outlined" aria-hidden="true">${iconMap[type] || 'info'}</span>
      <span>${escapeHtml(message)}</span>
    `;
    container.appendChild(toast);

    setTimeout(() => {
      toast.remove();
    }, 3400);
  }

  function buildGasGetUrl(baseUrl, action) {
    const url = new URL(baseUrl);
    url.searchParams.set('action', action);
    return url.toString();
  }

  function isValidHttpUrl(str) {
    try {
      const u = new URL(str);
      return u.protocol === 'http:' || u.protocol === 'https:';
    } catch {
      return false;
    }
  }

  function isValidImageSrc(str) {
    const val = String(str || '').trim();
    if (!val) return false;
    if (val.startsWith('data:image/')) return true;
    if (isValidHttpUrl(val)) return true;
    if (/^(javascript|vbscript|data):/i.test(val)) return false;
    return !/\s/.test(val);
  }

  // ========================================================================
  // Persistence: Session & Today's Transactions
  // ========================================================================

  function loadStoredTransactions() {
    const key = state.mode === 'live' ? STORAGE_KEYS.TRANSACTIONS_LIVE : STORAGE_KEYS.TRANSACTIONS_DEMO;
    const today = getTodayDateKey();
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          state.transactions = parsed.filter((tx) => String(tx.waktu || '').startsWith(today));
          return;
        }
      }
    } catch {
      // Ignore storage corruption
    }

    if (state.mode === 'demo') {
      state.transactions = createDemoSeedTransactions();
      saveStoredTransactions();
    } else {
      state.transactions = [];
    }
  }

  function saveStoredTransactions() {
    const key = state.mode === 'live' ? STORAGE_KEYS.TRANSACTIONS_LIVE : STORAGE_KEYS.TRANSACTIONS_DEMO;
    const today = getTodayDateKey();
    const todayOnly = state.transactions.filter((tx) => String(tx.waktu || '').startsWith(today));
    state.transactions = todayOnly;
    try {
      localStorage.setItem(key, JSON.stringify(todayOnly));
    } catch {
      // Ignore quota errors
    }
  }

  function purgeLegacyLocalCredentials() {
    try {
      localStorage.removeItem('pos_sheet_session');
      const rawDemo = localStorage.getItem(STORAGE_KEYS.DEMO_STORE);
      if (rawDemo) {
        const parsed = JSON.parse(rawDemo);
        if (parsed && typeof parsed === 'object' && 'pin_kasir' in parsed) {
          delete parsed.pin_kasir;
          localStorage.setItem(STORAGE_KEYS.DEMO_STORE, JSON.stringify(parsed));
        }
      }
    } catch {
      // Ignore storage errors
    }
  }

  function loadSession() {
    return state.session;
  }

  function saveSession(sessionObj, pinStr = null) {
    if (pinStr !== null) {
      activeAuthPin = String(pinStr || '').trim();
    }
    state.session = {
      kasir: String(sessionObj?.kasir || 'Kasir').trim(),
      gasUrl: state.gasUrl,
      loggedInAt: sessionObj?.loggedInAt || new Date().toISOString(),
    };
  }

  function clearSession() {
    activeAuthPin = '';
    state.session = null;
    state.products = [];
    state.onlineOrders = [];
    state.vouchers = [];
    state.cart = {};
    state.appliedVoucher = null;
    purgeLegacyLocalCredentials();
  }

  // ========================================================================
  // Google Apps Script API Sync (doGet & doPost)
  // ========================================================================

  function applyAuthenticatedPayload(data) {
    state.mode = 'live';
    state.syncStatus = 'ready';
    state.lastSyncTime = formatClock();

    const s = data.store || {};
    state.store = {
      nama_toko: String(s.nama_toko || 'Toko').trim(),
      alamat: String(s.alamat || '').trim(),
      telepon: String(s.telepon || '').trim(),
      store_logo: String(s.store_logo || '').trim(),
      store_name_anim: String(s.store_name_anim || 'store_shimmer').trim(),
      store_name_size: clampInt(s.store_name_size, 15, 32, 20),
      menu_title: String(s.menu_title || 'Selamat Datang! Pilih Menu Favorit Anda').trim(),
      menu_subtitle: String(s.menu_subtitle || '').trim(),
      menu_title_anim: String(s.menu_title_anim || 'float').trim(),
      menu_title_size: clampInt(s.menu_title_size, 15, 36, 22),
      menu_subtitle_size: clampInt(s.menu_subtitle_size, 11, 20, 13),
      menu_product_size: clampInt(s.menu_product_size, 13, 24, 16),
      qris_image: String(s.qris_image || '').trim(),
      bank_name: String(s.bank_name || '').trim(),
      bank_account: String(s.bank_account || '').trim(),
      bank_holder: String(s.bank_holder || '').trim(),
      bank_extra: String(s.bank_extra || '').trim(),
      voucher_enabled: Boolean(s.voucher_enabled),
      voucher_type: String(s.voucher_type || 'nominal').trim(),
      voucher_value: Number(s.voucher_value || 0),
      voucher_min_spend: Number(s.voucher_min_spend || 0),
      voucher_exp_mode: String(s.voucher_exp_mode || 'days').trim(),
      voucher_exp_days: Math.max(1, Number(s.voucher_exp_days || 7)),
      voucher_exp_date: String(s.voucher_exp_date || '').trim(),
      voucher_product_id: String(s.voucher_product_id || '').trim(),
      voucher_note: String(s.voucher_note || '').trim(),
    };

    const incomingProducts = Array.isArray(data.products) ? data.products : [];
    state.products = incomingProducts.map((p) => ({
      id: String(p.id || '').trim(),
      nama: String(p.nama || '').trim(),
      kategori: String(p.kategori || 'Umum').trim(),
      harga_modal: Number(p.harga_modal || 0),
      harga: Number(p.harga || 0),
      stok: Math.max(0, Number(p.stok || 0)),
      gambar: String(p.gambar || '').trim(),
      harga_promo: Math.max(0, Number(p.harga_promo || 0)),
      promo_exp: String(p.promo_exp || '').trim(),
      voucher_aktif: Boolean(p.voucher_aktif),
    }));

    state.vouchers = Array.isArray(data.vouchers) ? data.vouchers : [];

    reconcileCartWithStock();
    loadStoredTransactions();
    if (Array.isArray(data.online_orders)) {
      applyIncomingOnlineOrders(data.online_orders, { triggerRing: state.hasInitializedOrders });
    }
  }

  async function fetchPublicStoreInfo() {
    if (!state.gasUrl) {
      state.syncStatus = 'error';
      updateLoginModalInfo();
      return false;
    }

    try {
      const res = await fetch(buildGasGetUrl(state.gasUrl, 'getPublicStoreInfo'), {
        method: 'GET',
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (data && data.status === 'success' && data.store) {
        const s = data.store;
        state.mode = 'live';
        state.syncStatus = 'ready';
        state.store = {
          ...state.store,
          nama_toko: String(s.nama_toko || state.store.nama_toko || 'Toko').trim(),
          store_logo: String(s.store_logo || '').trim(),
          store_name_anim: String(s.store_name_anim || 'store_shimmer').trim(),
          store_name_size: clampInt(s.store_name_size, 15, 32, 20),
        };
        updateLoginModalInfo();
        return true;
      }
      throw new Error((data && data.message) || 'Endpoint tidak merespon.');
    } catch {
      state.syncStatus = 'error';
      updateLoginModalInfo();
      return false;
    }
  }

  async function fetchInitialData({ silent = false } = {}) {
    if (!state.gasUrl || !activeAuthPin) {
      clearSession();
      openLoginModal();
      return false;
    }

    setSyncingUI(true);
    try {
      const res = await fetch(state.gasUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action: 'loginCashier',
          kasir: (state.session && state.session.kasir) || '',
          pin: activeAuthPin,
        }),
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = await res.json();
      if (!data || data.status !== 'success') {
        clearSession();
        openLoginModal();
        showLoginError((data && data.message) || 'Sesi ditolak Google Sheets. Silakan login ulang.');
        return false;
      }

      applyAuthenticatedPayload(data);

      if (!silent) {
        showToast('Data produk & pengaturan berhasil disinkronkan.', 'success');
      }
      return true;
    } catch (err) {
      state.syncStatus = 'error';
      if (!silent) {
        showToast(`Gagal memuat Google Sheets: ${err.message}`, 'error');
      }
      return false;
    } finally {
      setSyncingUI(false);
      if (state.session && activeAuthPin) {
        renderHeaderAndSettings();
        renderAllViews();
      }
      updateLoginModalInfo();
    }
  }

  function loadDemoModeData() {
    state.mode = 'demo';
    state.syncStatus = 'ready';
    state.lastSyncTime = formatClock();
    let storedDemoStore = null;
    let storedDemoProducts = null;
    try {
      const rawStore = localStorage.getItem(STORAGE_KEYS.DEMO_STORE);
      if (rawStore) storedDemoStore = JSON.parse(rawStore);
      const rawProducts = localStorage.getItem(STORAGE_KEYS.DEMO_PRODUCTS);
      if (rawProducts) storedDemoProducts = JSON.parse(rawProducts);
    } catch {
      storedDemoStore = null;
      storedDemoProducts = null;
    }
    state.store = storedDemoStore ? { ...DEMO_STORE, ...storedDemoStore } : { ...DEMO_STORE };
    delete state.store.pin_kasir;
    state.products = Array.isArray(storedDemoProducts) && storedDemoProducts.length > 0
      ? storedDemoProducts
      : DEMO_PRODUCTS.map((p) => ({ ...p }));
    reconcileCartWithStock();
    loadStoredTransactions();
    loadDemoVouchers();
    loadDemoOnlineOrders({ triggerRing: false });
    renderHeaderAndSettings();
    renderAllViews();
    updateLoginModalInfo();
  }

  function reconcileCartWithStock() {
    let adjusted = false;
    Object.keys(state.cart).forEach((id) => {
      const p = state.products.find((item) => item.id === id);
      if (!p || p.stok <= 0) {
        delete state.cart[id];
        adjusted = true;
      } else if (state.cart[id] > p.stok) {
        state.cart[id] = p.stok;
        adjusted = true;
      }
    });
    if (adjusted) {
      showToast('Jumlah item di keranjang disesuaikan dengan stok terbaru.', 'warning');
    }
  }

  function setSyncingUI(isSyncing) {
    const deskBtn = document.getElementById('refresh-btn-desktop');
    const mobBtn = document.getElementById('refresh-btn-mobile');
    if (deskBtn) deskBtn.classList.toggle('is-spinning', isSyncing);
    if (mobBtn) mobBtn.classList.toggle('is-spinning', isSyncing);
  }

  // ========================================================================
  // PIN Login Modal & Session Verification
  // ========================================================================

  function evaluateSessionGate() {
    if (state.session && state.session.kasir && activeAuthPin) {
      hideLoginModal();
      renderHeaderAndSettings();
      return;
    }
    clearSession();
    openLoginModal();
  }

  function openLoginModal() {
    const overlay = document.getElementById('pin-login-overlay');
    const appShell = document.getElementById('app-shell');
    const nameInput = document.getElementById('login-cashier-name');
    const pinInput = document.getElementById('login-pin-input');
    const gasInput = document.getElementById('login-gas-url');
    const gasDetails = document.getElementById('login-gas-details');
    const errEl = document.getElementById('login-error-msg');

    if (appShell) appShell.hidden = true;
    if (gasInput) gasInput.value = state.gasUrl || '';
    if (gasDetails) gasDetails.open = !state.gasUrl;
    if (pinInput) pinInput.value = '';
    if (errEl) {
      errEl.hidden = true;
      errEl.textContent = '';
    }

    updateLoginModalInfo();
    if (overlay) overlay.hidden = false;
    setTimeout(() => {
      if (nameInput && !nameInput.value.trim()) nameInput.focus();
      else pinInput?.focus();
    }, 50);
  }

  function hideLoginModal() {
    const overlay = document.getElementById('pin-login-overlay');
    const appShell = document.getElementById('app-shell');
    if (overlay) overlay.hidden = true;
    if (appShell && !state.isCustomerMode && state.session && activeAuthPin) {
      appShell.hidden = false;
    }
  }

  function updateLoginModalInfo() {
    const subEl = document.getElementById('login-store-subtitle');
    const connPill = document.getElementById('login-connection-pill');
    const connText = document.getElementById('login-conn-text');
    const pinHint = document.getElementById('login-pin-hint');

    if (subEl) {
      subEl.textContent = `${state.store.nama_toko || 'Aplikasi Kasir'} • Khusus Admin`;
    }
    renderBrandLogoInto(document.getElementById('login-brand-icon'), 'point_of_sale');

    if (connPill && connText) {
      connPill.classList.remove('is-demo', 'is-error');
      if (!state.gasUrl) {
        connPill.classList.add('is-error');
        connText.textContent = 'Masukkan URL Apps Script (/exec) terlebih dahulu';
      } else if (state.syncStatus === 'error') {
        connPill.classList.add('is-error');
        connText.textContent = 'Gagal terhubung ke GAS — cek URL';
      } else {
        connText.textContent = 'Siap Verifikasi ke Google Sheets';
      }
    }

    if (pinHint) {
      pinHint.textContent = state.gasUrl ? 'Verifikasi Google Sheets' : 'URL /exec belum diatur';
    }
  }

  async function handlePinLoginSubmit(e) {
    e.preventDefault();
    const nameInput = document.getElementById('login-cashier-name');
    const pinInput = document.getElementById('login-pin-input');
    const gasInput = document.getElementById('login-gas-url');
    const submitBtn = document.getElementById('login-submit-btn');
    const submitLabel = document.getElementById('login-submit-label');
    const errEl = document.getElementById('login-error-msg');

    const kasir = (nameInput?.value || '').trim();
    const enteredPin = (pinInput?.value || '').trim();
    const typedUrl = (gasInput?.value || '').trim();
    const targetUrl = typedUrl || state.gasUrl;

    if (!isValidHttpUrl(targetUrl)) {
      showLoginError('Hubungkan URL Web App Google Apps Script (/exec) yang valid terlebih dahulu.');
      const gasDetails = document.getElementById('login-gas-details');
      if (gasDetails) gasDetails.open = true;
      gasInput?.focus();
      return;
    }

    if (!kasir) {
      showLoginError('Nama kasir wajib diisi.');
      nameInput?.focus();
      return;
    }

    if (!enteredPin) {
      showLoginError('Masukkan PIN kasir terlebih dahulu.');
      pinInput?.focus();
      return;
    }

    state.gasUrl = targetUrl;
    localStorage.setItem(STORAGE_KEYS.GAS_URL, targetUrl);

    if (errEl) {
      errEl.hidden = true;
      errEl.textContent = '';
    }
    if (submitBtn) submitBtn.disabled = true;
    if (submitLabel) submitLabel.textContent = 'Memverifikasi ke Sheets...';

    try {
      const response = await fetch(state.gasUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action: 'loginCashier',
          kasir,
          pin: enteredPin,
        }),
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const data = await response.json();
      if (!data || data.status !== 'success') {
        throw new Error((data && data.message) || 'Password / PIN salah atau tidak cocok dengan Google Sheets.');
      }

      saveSession({ kasir, loggedInAt: new Date().toISOString() }, enteredPin);
      applyAuthenticatedPayload(data);
      hideLoginModal();
      renderHeaderAndSettings();
      renderAllViews();
      updateLoginModalInfo();
      showToast(`Selamat bertugas, ${kasir}!`, 'success');
    } catch (err) {
      clearSession();
      showLoginError(err.message || 'Password / PIN salah atau gagal terhubung ke Google Sheets.');
      if (pinInput) {
        pinInput.value = '';
        pinInput.focus();
      }
    } finally {
      if (submitBtn) submitBtn.disabled = false;
      if (submitLabel) submitLabel.textContent = 'Buka Kasir';
    }
  }

  function showLoginError(msg) {
    const errEl = document.getElementById('login-error-msg');
    if (!errEl) return;
    errEl.textContent = msg;
    errEl.hidden = false;
  }

  // ========================================================================
  // Synchronized Cart & Totals Calculations
  // ========================================================================

  function getCartEntries() {
    const entries = [];
    Object.entries(state.cart).forEach(([id, qty]) => {
      const product = state.products.find((p) => p.id === id);
      if (product && qty > 0) {
        entries.push({ product, qty });
      }
    });
    return entries;
  }

  function getEffectiveProductPricing(product) {
    const normalPrice = Math.max(0, Number(product?.harga || 0));
    const promoRaw = Math.max(0, Number(product?.harga_promo || 0));
    const promoExp = String(product?.promo_exp || '').trim();
    const today = getTodayDateKey();
    const notExpired = !promoExp || today <= promoExp;
    const isPromoActive = promoRaw > 0 && promoRaw < normalPrice && notExpired;
    const effectivePrice = isPromoActive ? promoRaw : normalPrice;
    const discountPerUnit = isPromoActive ? (normalPrice - promoRaw) : 0;
    return { normalPrice, effectivePrice, isPromoActive, discountPerUnit, promoExp };
  }

  function addDaysToDateKey(dateKey, days) {
    const base = new Date(`${dateKey}T12:00:00`);
    base.setDate(base.getDate() + Math.max(1, Number(days) || 1));
    const y = base.getFullYear();
    const m = String(base.getMonth() + 1).padStart(2, '0');
    const d = String(base.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function formatShortDate(dateKey) {
    if (!dateKey) return '-';
    const d = new Date(`${dateKey}T12:00:00`);
    if (Number.isNaN(d.getTime())) return dateKey;
    return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  function loadDemoVouchers() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.DEMO_VOUCHERS);
      const parsed = raw ? JSON.parse(raw) : [];
      state.vouchers = Array.isArray(parsed) ? parsed : [];
    } catch {
      state.vouchers = [];
    }
  }

  function saveDemoVouchers() {
    try {
      localStorage.setItem(STORAGE_KEYS.DEMO_VOUCHERS, JSON.stringify(state.vouchers.slice(0, 200)));
    } catch { /* ignore */ }
  }

  function calculateTotals() {
    const entries = getCartEntries();
    const totalItems = entries.reduce((sum, item) => sum + item.qty, 0);

    let normalSubtotal = 0;
    let subtotal = 0;
    let promoSavings = 0;

    entries.forEach(({ product, qty }) => {
      const pr = getEffectiveProductPricing(product);
      normalSubtotal += pr.normalPrice * qty;
      subtotal += pr.effectivePrice * qty;
      promoSavings += pr.discountPerUnit * qty;
    });

    let rawDiscount = Math.max(0, Number(state.discountValue) || 0);
    let manualDiskon = 0;
    if (state.discountMode === 'percent') {
      const clampedPct = Math.min(100, rawDiscount);
      manualDiskon = Math.round((subtotal * clampedPct) / 100);
    } else {
      manualDiskon = Math.round(rawDiscount);
    }

    let voucherDiskon = 0;
    if (state.appliedVoucher) {
      const v = state.appliedVoucher;
      if (v.tipe_diskon === 'percent') {
        voucherDiskon = Math.round((subtotal * Math.min(100, Number(v.nilai_diskon || 0))) / 100);
      } else {
        voucherDiskon = Math.max(0, Math.round(Number(v.nilai_diskon || 0)));
      }
    }

    const diskon = Math.min(subtotal, manualDiskon + voucherDiskon);
    const total = Math.max(0, subtotal - diskon);
    const totalDiscountEarned = promoSavings + diskon;
    const cash = Math.max(0, Math.round(Number(state.cashReceived) || 0));
    const change = state.paymentMethod === 'Tunai' ? cash - total : 0;

    return { entries, totalItems, normalSubtotal, promoSavings, subtotal, manualDiskon, voucherDiskon, diskon, totalDiscountEarned, total, cash, change };
  }

  function addToCart(productId) {
    const product = state.products.find((p) => p.id === productId);
    if (!product) return;

    if (product.stok <= 0) {
      showToast(`Stok ${product.nama} habis.`, 'error');
      return;
    }

    const currentQty = state.cart[productId] || 0;
    if (currentQty >= product.stok) {
      showToast(`Stok ${product.nama} hanya tersisa ${product.stok} pcs.`, 'warning');
      return;
    }

    state.cart[productId] = currentQty + 1;
    renderProductsGrid();
    renderCartAll();
  }

  function updateCartQty(productId, delta) {
    const product = state.products.find((p) => p.id === productId);
    if (!product) return;

    const currentQty = state.cart[productId] || 0;
    const nextQty = currentQty + delta;

    if (delta > 0 && nextQty > product.stok) {
      showToast(`Stok ${product.nama} maksimal ${product.stok} pcs.`, 'warning');
      return;
    }

    if (nextQty <= 0) {
      delete state.cart[productId];
    } else {
      state.cart[productId] = nextQty;
    }

    renderProductsGrid();
    renderCartAll();
  }

  function clearCart() {
    state.cart = {};
    state.appliedVoucher = null;
    state.discountValue = 0;
    state.cashReceived = 0;
    syncNumericInputs(true);
    renderProductsGrid();
    renderCartAll();
  }

  async function applyVoucherCode(rawCode) {
    const code = String(rawCode || '').trim().toUpperCase();
    if (!code) {
      showToast('Masukkan kode voucher terlebih dahulu.', 'warning');
      return;
    }

    let voucher = state.vouchers.find((v) => String(v.kode_voucher || '').toUpperCase() === code) || null;
    if (!voucher && state.mode === 'live' && state.gasUrl) {
      try {
        const url = new URL(buildGasGetUrl(state.gasUrl, 'checkVoucher'));
        url.searchParams.set('code', code);
        url.searchParams.set('pin', activeAuthPin);
        const res = await fetch(url.toString(), { method: 'GET' });
        const data = await res.json();
        if (data && data.status === 'success' && data.voucher) {
          voucher = data.voucher;
        }
      } catch { /* ignore */ }
    }

    if (!voucher) {
      showToast(`Kode voucher "${code}" tidak ditemukan.`, 'error');
      return;
    }

    if (String(voucher.status || '').toLowerCase() === 'terpakai') {
      showToast(`Voucher "${code}" sudah pernah digunakan.`, 'error');
      return;
    }

    const today = getTodayDateKey();
    if (voucher.exp_tanggal && today > voucher.exp_tanggal) {
      showToast(`Voucher "${code}" sudah kedaluwarsa (EXP ${formatShortDate(voucher.exp_tanggal)}).`, 'error');
      return;
    }

    state.appliedVoucher = voucher;
    ['desktop-voucher-input', 'mobile-voucher-input'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.value = '';
    });
    renderCartAll();
    const label = voucher.tipe_diskon === 'percent' ? `${voucher.nilai_diskon}%` : formatRp(voucher.nilai_diskon);
    showToast(`Voucher ${code} diterapkan (-${label})!`, 'success');
  }

  function removeAppliedVoucher() {
    state.appliedVoucher = null;
    renderCartAll();
  }

  function buildIssuedVoucherForTransaction(entries, totalBayar) {
    if (!state.store.voucher_enabled) return null;
    const minSpend = Math.max(0, Number(state.store.voucher_min_spend) || 0);
    const val = Math.max(0, Number(state.store.voucher_value) || 0);
    if (val <= 0 || totalBayar < minSpend) return null;

    // Pilih produk untuk foto di voucher: prioritas produk di keranjang yang voucher_aktif=true (berfoto),
    // lalu default produk di Pengaturan, lalu item pertama di keranjang.
    const cartVoucherProd = entries
      .map((e) => e.product)
      .find((p) => p.voucher_aktif && isValidImageSrc(p.gambar))
      || entries.map((e) => e.product).find((p) => p.voucher_aktif);

    const featuredProd = state.store.voucher_product_id
      ? state.products.find((p) => p.id === state.store.voucher_product_id)
      : null;

    const chosenProd = cartVoucherProd || featuredProd || (entries[0] && entries[0].product) || null;

    const today = getTodayDateKey();
    let expDate = '';
    if (state.store.voucher_exp_mode === 'date' && state.store.voucher_exp_date) {
      expDate = state.store.voucher_exp_date;
    } else {
      expDate = addDaysToDateKey(today, state.store.voucher_exp_days || 7);
    }

    const now = new Date();
    const mmdd = `${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
    const rand = String(now.getTime()).slice(-4);

    return {
      kode_voucher: `VCR-${mmdd}-${rand}`,
      tipe_diskon: state.store.voucher_type || 'nominal',
      nilai_diskon: val,
      id_produk_voucher: chosenProd ? chosenProd.id : '',
      nama_produk_voucher: chosenProd ? chosenProd.nama : (state.store.nama_toko || 'Promo Spesial'),
      foto_produk_voucher: chosenProd ? (chosenProd.gambar || '') : '',
      exp_tanggal: expDate,
      note: state.store.voucher_note || 'Berlaku untuk pembelian berikutnya.',
      status: 'Aktif',
    };
  }

  function setDiscountMode(mode) {
    state.discountMode = mode;
    state.discountValue = 0;
    syncNumericInputs(true);
    renderCartAll();
  }

  function setPaymentMethod(method) {
    state.paymentMethod = method;
    renderCartAll();
  }

  function setQuickCash(value) {
    const { total } = calculateTotals();
    state.cashReceived = value === 'exact' ? total : Number(value) || 0;
    syncNumericInputs(true);
    renderCartAll();
  }

  function syncNumericInputs(forceAll = false) {
    const dDisc = document.getElementById('desktop-discount-input');
    const mDisc = document.getElementById('mobile-discount-input');
    const dCash = document.getElementById('desktop-cash-input');
    const mCash = document.getElementById('mobile-cash-input');

    const stepVal = state.discountMode === 'percent' ? '1' : '500';
    const maxVal = state.discountMode === 'percent' ? '100' : '';

    [dDisc, mDisc].forEach((input) => {
      if (!input) return;
      input.step = stepVal;
      if (maxVal) input.max = maxVal;
      else input.removeAttribute('max');
      if (forceAll || document.activeElement !== input) {
        input.value = state.discountValue || 0;
      }
    });

    [dCash, mCash].forEach((input) => {
      if (!input) return;
      if (forceAll || document.activeElement !== input) {
        input.value = state.cashReceived || 0;
      }
    });
  }

  // ========================================================================
  // Checkout Validation & Atomic POST Submission
  // ========================================================================

  async function submitCheckout() {
    if (state.isSubmitting) return;

    const { entries, promoSavings, subtotal, diskon, totalDiscountEarned, total, cash } = calculateTotals();

    if (entries.length === 0 || total <= 0) {
      showToast('Keranjang masih kosong.', 'warning');
      return;
    }

    // Validasi stok sebelum bayar
    for (const { product, qty } of entries) {
      if (qty <= 0 || product.stok < qty) {
        showToast(`Stok tidak cukup untuk ${product.nama} (tersedia ${product.stok}).`, 'error');
        return;
      }
    }

    let uangDiterima = total;
    let kembalian = 0;

    if (state.paymentMethod === 'Tunai') {
      if (cash < total) {
        showToast(`Uang diterima kurang ${formatRp(total - cash)}.`, 'warning');
        const drawerOpen = document.getElementById('mobile-cart-drawer').open;
        const targetInput = drawerOpen
          ? document.getElementById('mobile-cash-input')
          : document.getElementById('desktop-cash-input');
        if (targetInput) targetInput.focus();
        return;
      }
      uangDiterima = cash;
      kembalian = cash - total;
    }

    const kasirName = (state.session && state.session.kasir) || 'Kasir';

    const issuedVoucher = buildIssuedVoucherForTransaction(entries, total);
    const usedVoucherCode = state.appliedVoucher ? state.appliedVoucher.kode_voucher : '';

    const payload = {
      action: 'createTransaction',
      admin_pin: activeAuthPin,
      kasir: kasirName,
      subtotal,
      diskon,
      total_bayar: total,
      metode_bayar: state.paymentMethod,
      uang_diterima: uangDiterima,
      kembalian,
      used_voucher_code: usedVoucherCode,
      issued_voucher: issuedVoucher,
      items: entries.map(({ product, qty }) => {
        const pr = getEffectiveProductPricing(product);
        return {
          id_produk: product.id,
          nama_produk: product.nama,
          qty,
          harga_normal: pr.normalPrice,
          harga_satuan: pr.effectivePrice,
          promo_hemat: pr.discountPerUnit * qty,
          subtotal_item: pr.effectivePrice * qty,
        };
      }),
    };

    state.isSubmitting = true;
    renderCartAll();

    try {
      let resultData;

      if (state.mode === 'live' && state.gasUrl) {
        const response = await fetch(state.gasUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'text/plain;charset=utf-8',
          },
          body: JSON.stringify(payload),
        });

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        resultData = await response.json();
        if (!resultData || resultData.status !== 'success') {
          throw new Error((resultData && resultData.message) || 'Transaksi ditolak server.');
        }
      } else {
        // Mode Demo: simulasi atomic delay
        await new Promise((resolve) => setTimeout(resolve, 350));
        const now = new Date();
        const ymd = getTodayDateKey().replace(/-/g, '');
        resultData = {
          status: 'success',
          id_transaksi: `TRX-${ymd}-${String(now.getTime()).slice(-4)}`,
          waktu: `${getTodayDateKey()} ${now.toTimeString().slice(0, 8)}`,
          total_bayar: total,
          kembalian,
        };
      }

      // Deduct stock locally so UI reflects atomic server deduction immediately
      payload.items.forEach((item) => {
        const prod = state.products.find((p) => p.id === item.id_produk);
        if (prod) {
          prod.stok = Math.max(0, prod.stok - item.qty);
        }
      });

      const savedTx = {
        id_transaksi: resultData.id_transaksi,
        waktu: resultData.waktu,
        kasir: kasirName,
        subtotal,
        promo_savings: promoSavings,
        diskon,
        total_discount_earned: totalDiscountEarned,
        voucher_used_code: usedVoucherCode,
        total_bayar: Number(resultData.total_bayar != null ? resultData.total_bayar : total),
        metode_bayar: state.paymentMethod,
        uang_diterima: uangDiterima,
        kembalian: Number(resultData.kembalian != null ? resultData.kembalian : kembalian),
        voucher: issuedVoucher,
        syncedToSheets: state.mode === 'live',
        items: payload.items,
      };

      if (usedVoucherCode) {
        const usedObj = state.vouchers.find((v) => v.kode_voucher === usedVoucherCode);
        if (usedObj) {
          usedObj.status = 'Terpakai';
          usedObj.dipakai_transaksi = savedTx.id_transaksi;
        }
      }
      if (issuedVoucher) {
        state.vouchers.unshift({ ...issuedVoucher, dari_transaksi: savedTx.id_transaksi });
      }
      if (state.mode === 'demo') saveDemoVouchers();

      state.transactions.unshift(savedTx);
      saveStoredTransactions();

      // If this payment came from an online order, mark it as Selesai
      if (state.activeOnlineOrderId) {
        const linkedId = state.activeOnlineOrderId;
        state.activeOnlineOrderId = null;
        await updateOnlineOrderStatus(linkedId, 'Selesai', { silent: true });
      }

      // Close mobile drawer if open
      const drawer = document.getElementById('mobile-cart-drawer');
      if (drawer && drawer.open) drawer.close();

      // Reset cart & payment state
      state.cart = {};
      state.appliedVoucher = null;
      state.discountValue = 0;
      state.cashReceived = 0;
      syncNumericInputs(true);

      renderProductsGrid();
      renderRiwayatView();
      renderProdukTable();
      renderOnlineOrdersView();
      playPaymentSuccessSound();
      handlePostCheckoutHardware(savedTx);
      showToast(`Transaksi ${savedTx.id_transaksi} berhasil!`, 'success');
      openReceiptModal(savedTx);
    } catch (err) {
      showToast(`Pembayaran gagal: ${err.message}`, 'error');
    } finally {
      state.isSubmitting = false;
      renderCartAll();
    }
  }

  // ========================================================================
  // Rendering: Header, Navigation, Settings
  // ========================================================================

  function switchView(viewName) {
    state.activeView = viewName;

    document.querySelectorAll('.view-section').forEach((sec) => {
      const isMatch = sec.id === `view-${viewName}`;
      sec.hidden = !isMatch;
      sec.classList.toggle('is-active', isMatch);
    });

    // Update desktop nav
    document.querySelectorAll('.desktop-nav .nav-pill').forEach((btn) => {
      const active = btn.dataset.view === viewName;
      btn.classList.toggle('is-active', active);
      const icon = btn.querySelector('.material-symbols-outlined');
      if (icon) icon.classList.toggle('icon-filled', active);
      if (active) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    });

    // Update mobile bottom nav
    document.querySelectorAll('.mobile-bottom-nav .bottom-nav-item').forEach((btn) => {
      const active = btn.dataset.view === viewName;
      btn.classList.toggle('is-active', active);
      const icon = btn.querySelector('.material-symbols-outlined');
      if (icon) icon.classList.toggle('icon-filled', active);
      if (active) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    });

    // Show/hide mobile Kasir controls & floating cart bar
    const mobControls = document.getElementById('mobile-kasir-controls');
    const mobFloatWrap = document.getElementById('mobile-floating-bar-wrap');
    if (mobControls) mobControls.hidden = viewName !== 'kasir';
    if (mobFloatWrap) mobFloatWrap.hidden = viewName !== 'kasir';

    if (viewName === 'pesanan') {
      renderOnlineOrdersView();
      renderQrCodePreview();
    }
    if (viewName === 'riwayat') renderRiwayatView();
    if (viewName === 'produk') renderProdukTable();
    if (viewName === 'pengaturan') renderHeaderAndSettings();
  }

  const VALID_MENU_ANIMS = [
    'float',
    'marquee',
    'marquee_bounce',
    'wave',
    'pulse',
    'bounce',
    'swing',
    'zoom_pop',
    'typewriter',
    'neon_glow',
    'rainbow',
    'slide_up',
    'gold_royal',
    'expand_spacing',
    'flip_3d',
    'glitch_flash',
    'sparkle_zoom',
    'none',
  ];

  const VALID_STORE_ANIMS = [
    'store_shimmer',
    'store_gold_lux',
    'store_glow_pulse',
    'store_float',
    'store_letter_expand',
    'store_3d_tilt',
    'store_rubber',
    'store_heartbeat',
    'store_underline_sweep',
    'store_flip_reveal',
    'store_wave',
    'store_bounce',
    'store_rainbow',
    'store_slide_badge',
    'store_glitch',
    'store_none',
  ];

  function clampInt(val, minVal, maxVal, fallback) {
    const n = Math.round(Number(val));
    if (!Number.isFinite(n) || n <= 0) return fallback;
    return Math.max(minVal, Math.min(maxVal, n));
  }

  function applyTypographyVars(targetEl, storeObj) {
    if (!targetEl || !storeObj) return;
    targetEl.style.setProperty('--cust-store-size', `${clampInt(storeObj.store_name_size, 15, 32, 20)}px`);
    targetEl.style.setProperty('--cust-menu-title-size', `${clampInt(storeObj.menu_title_size, 15, 36, 22)}px`);
    targetEl.style.setProperty('--cust-menu-subtitle-size', `${clampInt(storeObj.menu_subtitle_size, 11, 20, 13)}px`);
    targetEl.style.setProperty('--cust-product-font-size', `${clampInt(storeObj.menu_product_size, 13, 24, 16)}px`);
  }

  function applyStoreNameAnimation(el, rawAnim) {
    if (!el) return;
    const animMode = VALID_STORE_ANIMS.includes(rawAnim) ? rawAnim : 'store_shimmer';
    const nextCls = `store-anim-${animMode}`;
    el.classList.add('store-brand-anim');
    if (!el.classList.contains(nextCls)) {
      VALID_STORE_ANIMS.forEach((a) => el.classList.remove(`store-anim-${a}`));
      el.classList.add(nextCls);
    }
  }

  function applyMenuBannerPresentation(bannerEl, titleEl, subEl, rawTitle, rawSub, rawAnim) {
    const storeName = state.store.nama_toko || 'Toko';
    const menuTitle = String(rawTitle || '').trim() || `Selamat Datang di ${storeName}`;
    const menuSub = String(rawSub || '').trim();
    const animMode = VALID_MENU_ANIMS.includes(rawAnim) ? rawAnim : 'float';

    if (bannerEl) {
      const nextCls = `anim-${animMode}`;
      if (!bannerEl.classList.contains(nextCls)) {
        VALID_MENU_ANIMS.forEach((a) => bannerEl.classList.remove(`anim-${a}`));
        bannerEl.classList.add(nextCls);
      }
    }
    if (titleEl) titleEl.textContent = menuTitle;
    if (subEl) {
      subEl.hidden = !menuSub;
      subEl.textContent = menuSub;
    }
  }

  function broadcastStoreUpdate(overrideStore = null) {
    if (!orderBroadcast) return;
    const payloadStore = { ...(overrideStore || state.store) };
    delete payloadStore.pin_kasir;
    try {
      orderBroadcast.postMessage({ type: 'store_updated', store: payloadStore });
    } catch { /* ignore */ }
  }

  function renderSettingsMenuPreview() {
    const titleVal = document.getElementById('setting-menu-title-input')?.value ?? state.store.menu_title;
    const subVal = document.getElementById('setting-menu-subtitle-input')?.value ?? state.store.menu_subtitle;
    const animVal = document.getElementById('setting-menu-anim-select')?.value ?? state.store.menu_title_anim;
    const previewBanner = document.getElementById('setting-menu-anim-preview');
    applyMenuBannerPresentation(
      previewBanner,
      document.getElementById('preview-menu-title'),
      document.getElementById('preview-menu-subtitle'),
      titleVal,
      subVal,
      animVal
    );
    const storeNameVal = (document.getElementById('setting-store-name-input')?.value || state.store.nama_toko || 'Toko').trim() || 'Toko';
    const storeAnimVal = document.getElementById('setting-store-anim-select')?.value ?? state.store.store_name_anim;
    const logoInputVal = document.getElementById('setting-logo-input')?.value ?? state.store.store_logo;
    const previewStoreBox = document.getElementById('setting-store-anim-preview');
    const previewStoreEl = document.getElementById('preview-store-name-text');
    renderBrandLogoInto(document.getElementById('preview-store-logo'), 'storefront', logoInputVal);
    if (previewStoreEl) {
      previewStoreEl.textContent = storeNameVal;
      applyStoreNameAnimation(previewStoreEl, storeAnimVal);
    }

    const sizeObj = {
      store_name_size: document.getElementById('setting-store-size-range')?.value ?? state.store.store_name_size,
      menu_title_size: document.getElementById('setting-menu-title-size-range')?.value ?? state.store.menu_title_size,
      menu_subtitle_size: document.getElementById('setting-menu-subtitle-size-range')?.value ?? state.store.menu_subtitle_size,
      menu_product_size: document.getElementById('setting-product-font-size-range')?.value ?? state.store.menu_product_size,
    };
    applyTypographyVars(previewStoreBox, sizeObj);
    applyTypographyVars(previewBanner, sizeObj);

    const setBadge = (id, v, min, max, fb) => {
      const el = document.getElementById(id);
      if (el) el.textContent = `${clampInt(v, min, max, fb)} px`;
    };
    setBadge('setting-store-size-val', sizeObj.store_name_size, 15, 32, 20);
    setBadge('setting-menu-title-size-val', sizeObj.menu_title_size, 15, 36, 22);
    setBadge('setting-menu-subtitle-size-val', sizeObj.menu_subtitle_size, 11, 20, 13);
    setBadge('setting-product-font-size-val', sizeObj.menu_product_size, 13, 24, 16);
  }

  function renderBrandLogoInto(el, fallbackIcon = 'point_of_sale', customUrl = null) {
    if (!el) return;
    const logoUrl = String(customUrl != null ? customUrl : (state.store.store_logo || '')).trim();
    if (isValidImageSrc(logoUrl)) {
      el.classList.add('has-logo');
      el.innerHTML = `<img src="${escapeHtml(logoUrl)}" alt="${escapeHtml(state.store.nama_toko || 'Logo')}">`;
    } else {
      el.classList.remove('has-logo');
      el.innerHTML = `<span class="material-symbols-outlined">${fallbackIcon}</span>`;
    }
  }

  function renderLogoSettingsPreview(logoUrl) {
    const preview = document.getElementById('setting-logo-preview');
    if (!preview) return;
    const val = String(logoUrl || '').trim();
    if (isValidImageSrc(val)) {
      preview.innerHTML = `<img src="${escapeHtml(val)}" alt="Logo Toko" onerror="this.style.display='none';this.nextElementSibling.style.display='inline-block';"><span class="material-symbols-outlined" style="display:none;" aria-hidden="true">storefront</span>`;
    } else {
      preview.innerHTML = '<span class="material-symbols-outlined" aria-hidden="true">storefront</span>';
    }
  }

  function renderHeaderAndSettings() {
    const storeName = state.store.nama_toko || 'Kasir Kafe';
    const kasir = (state.session && state.session.kasir) || 'Kasir';

    document.title = `Kasir — ${storeName}`;

    renderBrandLogoInto(document.getElementById('desktop-brand-icon'), 'point_of_sale');
    renderBrandLogoInto(document.getElementById('mobile-brand-icon'), 'point_of_sale');

    const storeHeader = document.getElementById('store-name-header');
    if (storeHeader) {
      storeHeader.textContent = storeName;
      applyStoreNameAnimation(storeHeader, state.store.store_name_anim);
    }

    const mobStoreHeader = document.getElementById('mobile-store-name');
    if (mobStoreHeader) {
      mobStoreHeader.textContent = storeName;
      applyStoreNameAnimation(mobStoreHeader, state.store.store_name_anim);
    }

    const cashierDesk = document.getElementById('cashier-name-desktop');
    if (cashierDesk) cashierDesk.textContent = kasir;

    const syncBadge = document.getElementById('sync-badge-desktop');
    const syncText = document.getElementById('sync-text-desktop');
    const mobSubtitle = document.getElementById('mobile-status-subtitle');

    if (syncBadge && syncText) {
      syncBadge.classList.remove('is-demo', 'is-error');
      if (state.mode === 'live' && state.syncStatus === 'ready') {
        syncText.textContent = `Sheets Sync • ${state.lastSyncTime || formatClock()}`;
        if (mobSubtitle) mobSubtitle.textContent = `Sheets Terhubung • ${kasir}`;
      } else if (state.syncStatus === 'error') {
        syncBadge.classList.add('is-error');
        syncText.textContent = 'Sync Gagal';
        if (mobSubtitle) mobSubtitle.textContent = `Sync Gagal • ${kasir}`;
      } else {
        syncBadge.classList.add('is-demo');
        syncText.textContent = `Mode Demo • ${state.lastSyncTime || formatClock()}`;
        if (mobSubtitle) mobSubtitle.textContent = `Mode Demo • ${kasir}`;
      }
    }

    // Settings view fields
    const gasInput = document.getElementById('gas-url-input');
    if (gasInput && document.activeElement !== gasInput) {
      gasInput.value = state.gasUrl || '';
    }

    const syncInputVal = (id, val) => {
      const el = document.getElementById(id);
      if (el && document.activeElement !== el) {
        el.value = val || '';
      }
    };
    syncInputVal('setting-store-name-input', state.store.nama_toko);
    const storeAnimSel = document.getElementById('setting-store-anim-select');
    if (storeAnimSel && document.activeElement !== storeAnimSel) {
      storeAnimSel.value = VALID_STORE_ANIMS.includes(state.store.store_name_anim) ? state.store.store_name_anim : 'store_shimmer';
    }
    syncInputVal('setting-store-address-input', state.store.alamat);
    syncInputVal('setting-store-phone-input', state.store.telepon);
    syncInputVal('setting-logo-input', state.store.store_logo);
    syncInputVal('setting-menu-title-input', state.store.menu_title);
    syncInputVal('setting-menu-subtitle-input', state.store.menu_subtitle);
    const animSel = document.getElementById('setting-menu-anim-select');
    if (animSel && document.activeElement !== animSel) {
      animSel.value = VALID_MENU_ANIMS.includes(state.store.menu_title_anim) ? state.store.menu_title_anim : 'float';
    }
    syncInputVal('setting-store-size-range', clampInt(state.store.store_name_size, 15, 32, 20));
    syncInputVal('setting-menu-title-size-range', clampInt(state.store.menu_title_size, 15, 36, 22));
    syncInputVal('setting-menu-subtitle-size-range', clampInt(state.store.menu_subtitle_size, 11, 20, 13));
    syncInputVal('setting-product-font-size-range', clampInt(state.store.menu_product_size, 13, 24, 16));
    renderLogoSettingsPreview(state.store.store_logo);
    renderSettingsMenuPreview();
    syncInputVal('qris-image-input', state.store.qris_image);
    syncInputVal('bank-name-input', state.store.bank_name);
    syncInputVal('bank-account-input', state.store.bank_account);
    syncInputVal('bank-holder-input', state.store.bank_holder);
    syncInputVal('bank-extra-input', state.store.bank_extra);

    const vEnabledEl = document.getElementById('voucher-enabled-check');
    if (vEnabledEl) vEnabledEl.checked = Boolean(state.store.voucher_enabled);
    const vTypeEl = document.getElementById('voucher-discount-type');
    if (vTypeEl) vTypeEl.value = state.store.voucher_type || 'nominal';
    syncInputVal('voucher-discount-value', state.store.voucher_value ?? 5000);
    syncInputVal('voucher-min-spend-input', state.store.voucher_min_spend ?? 0);
    const vExpModeEl = document.getElementById('voucher-exp-mode');
    if (vExpModeEl) vExpModeEl.value = state.store.voucher_exp_mode || 'days';
    syncInputVal('voucher-exp-days-input', state.store.voucher_exp_days ?? 7);
    syncInputVal('voucher-exp-date-input', state.store.voucher_exp_date || addDaysToDateKey(getTodayDateKey(), 7));
    syncInputVal('voucher-note-input', state.store.voucher_note || '');
    syncVoucherExpWrapVisibility();
    populateVoucherFeaturedSelect();

    const qrisPrev = document.getElementById('qris-settings-preview');
    if (qrisPrev) {
      renderQrisVisualInto(qrisPrev, state.store.qris_image, 76, true);
    }

    const pinStatusEl = document.getElementById('setting-store-pin-status');
    if (pinStatusEl) {
      pinStatusEl.textContent = activeAuthPin
        ? 'PIN Terverifikasi (Google Sheets)'
        : 'Belum Terverifikasi';
    }

    const cashierSettingEl = document.getElementById('setting-active-cashier');
    if (cashierSettingEl) cashierSettingEl.textContent = kasir;
  }

  async function handleSaveStoreSettings(e) {
    e.preventDefault();
    const saveBtn = document.getElementById('save-store-btn');
    const saveLabel = document.getElementById('save-store-label');
    const saveIcon = saveBtn?.querySelector('.btn-save-store-icon');

    const namaToko = (document.getElementById('setting-store-name-input')?.value || '').trim();
    const storeNameAnim = (document.getElementById('setting-store-anim-select')?.value || 'store_shimmer').trim();
    const alamatToko = (document.getElementById('setting-store-address-input')?.value || '').trim();
    const noHp = (document.getElementById('setting-store-phone-input')?.value || '').trim();
    const storeLogo = (document.getElementById('setting-logo-input')?.value || '').trim();
    const menuTitle = (document.getElementById('setting-menu-title-input')?.value || '').trim();
    const menuSubtitle = (document.getElementById('setting-menu-subtitle-input')?.value || '').trim();
    const menuTitleAnim = (document.getElementById('setting-menu-anim-select')?.value || 'float').trim();
    const storeNameSize = clampInt(document.getElementById('setting-store-size-range')?.value, 15, 32, 20);
    const menuTitleSize = clampInt(document.getElementById('setting-menu-title-size-range')?.value, 15, 36, 22);
    const menuSubtitleSize = clampInt(document.getElementById('setting-menu-subtitle-size-range')?.value, 11, 20, 13);
    const menuProductSize = clampInt(document.getElementById('setting-product-font-size-range')?.value, 13, 24, 16);

    if (!namaToko) {
      showToast('Nama toko wajib diisi.', 'warning');
      return;
    }

    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.classList.add('is-loading');
    }
    if (saveIcon) saveIcon.textContent = 'progress_activity';
    if (saveLabel) saveLabel.textContent = 'Menyimpan...';

    try {
      if (state.mode === 'live' && state.gasUrl) {
        const payload = {
          action: 'updateSettings',
          admin_pin: activeAuthPin,
          nama_toko: namaToko,
          store_name_anim: storeNameAnim,
          store_name_size: String(storeNameSize),
          alamat_toko: alamatToko,
          no_hp: noHp,
          store_logo: storeLogo,
          menu_title: menuTitle,
          menu_subtitle: menuSubtitle,
          menu_title_anim: menuTitleAnim,
          menu_title_size: String(menuTitleSize),
          menu_subtitle_size: String(menuSubtitleSize),
          menu_product_size: String(menuProductSize),
        };

        const response = await fetch(state.gasUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify(payload),
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();
        if (!data || data.status !== 'success') {
          throw new Error((data && data.message) || 'Gagal memperbarui pengaturan di Sheets.');
        }

        const s = data.store || {};
        state.store = {
          ...state.store,
          nama_toko: String(s.nama_toko || namaToko).trim(),
          store_name_anim: String(s.store_name_anim != null ? s.store_name_anim : storeNameAnim).trim(),
          store_name_size: clampInt(s.store_name_size ?? storeNameSize, 15, 32, 20),
          alamat: String(s.alamat != null ? s.alamat : alamatToko).trim(),
          telepon: String(s.telepon != null ? s.telepon : noHp).trim(),
          store_logo: String(s.store_logo != null ? s.store_logo : storeLogo).trim(),
          menu_title: String(s.menu_title != null ? s.menu_title : menuTitle).trim(),
          menu_subtitle: String(s.menu_subtitle != null ? s.menu_subtitle : menuSubtitle).trim(),
          menu_title_anim: String(s.menu_title_anim != null ? s.menu_title_anim : menuTitleAnim).trim(),
          menu_title_size: clampInt(s.menu_title_size ?? menuTitleSize, 15, 36, 22),
          menu_subtitle_size: clampInt(s.menu_subtitle_size ?? menuSubtitleSize, 11, 20, 13),
          menu_product_size: clampInt(s.menu_product_size ?? menuProductSize, 13, 24, 16),
        };
        showToast('Profil toko, logo, font & animasi berhasil disimpan ke Sheets!', 'success');
      } else {
        state.store = {
          ...state.store,
          nama_toko: namaToko,
          store_name_anim: storeNameAnim,
          store_name_size: storeNameSize,
          alamat: alamatToko,
          telepon: noHp,
          store_logo: storeLogo,
          menu_title: menuTitle,
          menu_subtitle: menuSubtitle,
          menu_title_anim: menuTitleAnim,
          menu_title_size: menuTitleSize,
          menu_subtitle_size: menuSubtitleSize,
          menu_product_size: menuProductSize,
        };
        try {
          localStorage.setItem(STORAGE_KEYS.DEMO_STORE, JSON.stringify(state.store));
        } catch {
          // Ignore storage quota error
        }
        showToast('Profil toko, logo & judul menu berhasil disimpan (Mode Demo).', 'success');
      }

      renderHeaderAndSettings();
      updateLoginModalInfo();
      renderQrCodePreview();
      broadcastStoreUpdate();
    } catch (err) {
      showToast(`Gagal menyimpan profil: ${err.message}`, 'error');
    } finally {
      if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.classList.remove('is-loading');
      }
      if (saveIcon) saveIcon.textContent = 'save';
      if (saveLabel) saveLabel.textContent = 'Simpan Profil Toko';
    }
  }

  async function handleChangePinSubmit(e) {
    e.preventDefault();
    const oldPinEl = document.getElementById('setting-old-pin-input');
    const newPinEl = document.getElementById('setting-store-pin-input');
    const confirmPinEl = document.getElementById('setting-confirm-pin-input');
    const saveBtn = document.getElementById('save-pin-btn');
    const saveLabel = document.getElementById('save-pin-label');
    const saveIcon = saveBtn?.querySelector('.btn-save-pin-icon');

    const oldPin = (oldPinEl?.value || '').trim();
    const newPin = (newPinEl?.value || '').trim();
    const confirmPin = (confirmPinEl?.value || '').trim();

    if (!oldPin) {
      showToast('Masukkan PIN saat ini.', 'warning');
      oldPinEl?.focus();
      return;
    }

    if (!/^\d{4,}$/.test(newPin)) {
      showToast('PIN baru harus terdiri dari minimal 4 digit angka.', 'warning');
      newPinEl?.focus();
      return;
    }

    if (newPin !== confirmPin) {
      showToast('Konfirmasi PIN baru tidak cocok.', 'warning');
      confirmPinEl?.focus();
      return;
    }

    if (!state.gasUrl) {
      showToast('Hubungkan URL Web App Google Apps Script terlebih dahulu.', 'error');
      return;
    }

    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.classList.add('is-loading');
    }
    if (saveIcon) saveIcon.textContent = 'progress_activity';
    if (saveLabel) saveLabel.textContent = 'Mengubah PIN...';

    try {
      const response = await fetch(state.gasUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action: 'updateSettings',
          current_pin: oldPin,
          pin_kasir: newPin,
        }),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      if (!data || data.status !== 'success') {
        throw new Error((data && data.message) || 'Gagal mengubah PIN di Google Sheets.');
      }
      activeAuthPin = newPin;
      showToast('PIN Admin Kasir berhasil diubah di Google Sheets!', 'success');

      if (oldPinEl) oldPinEl.value = '';
      if (newPinEl) newPinEl.value = '';
      if (confirmPinEl) confirmPinEl.value = '';
      renderHeaderAndSettings();
      updateLoginModalInfo();
      renderQrCodePreview();
      broadcastStoreUpdate();
    } catch (err) {
      showToast(`Gagal mengubah PIN: ${err.message}`, 'error');
    } finally {
      if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.classList.remove('is-loading');
      }
      if (saveIcon) saveIcon.textContent = 'key';
      if (saveLabel) saveLabel.textContent = 'Ubah PIN Kasir';
    }
  }

  function renderQrisVisualInto(container, qrisValue, sizePx = 150, compactPlaceholder = false) {
    if (!container) return;
    const val = String(qrisValue || '').trim();
    container.innerHTML = '';

    if (!val) {
      if (compactPlaceholder) {
        container.innerHTML = '<span class="material-symbols-outlined" aria-hidden="true">qr_code_2</span>';
      } else {
        container.innerHTML = `
          <div style="text-align:center;color:var(--on-surface-variant);font-size:12px;">
            <span class="material-symbols-outlined" style="font-size:28px;opacity:0.5;display:block;margin:0 auto 4px;" aria-hidden="true">qr_code_2</span>
            <span>Barcode QRIS belum diatur.<br>Atur di tab <strong>Pengaturan</strong>.</span>
          </div>
        `;
      }
      return;
    }

    // Jika berupa string payload EMV QRIS (000201...) -> render jadi QR Code
    if (val.startsWith('000201')) {
      if (window.QRCode && typeof window.QRCode.toCanvas === 'function') {
        const canvas = document.createElement('canvas');
        window.QRCode.toCanvas(canvas, val, { width: sizePx, margin: 1 }, (err) => {
          if (err) {
            container.innerHTML = `<img src="https://api.qrserver.com/v1/create-qr-code/?size=${sizePx}x${sizePx}&data=${encodeURIComponent(val)}" alt="QRIS">`;
          } else {
            container.appendChild(canvas);
          }
        });
      } else {
        container.innerHTML = `<img src="https://api.qrserver.com/v1/create-qr-code/?size=${sizePx}x${sizePx}&data=${encodeURIComponent(val)}" alt="QRIS">`;
      }
      return;
    }

    if (isValidImageSrc(val)) {
      container.innerHTML = `<img src="${escapeHtml(val)}" alt="Barcode QRIS" onerror="this.alt='Gagal memuat gambar QRIS';">`;
      return;
    }

    container.innerHTML = '<span style="font-size:12px;color:var(--error);">Format QRIS tidak valid.</span>';
  }

  function buildTransferInfoHtml() {
    const bank = String(state.store.bank_name || '').trim();
    const acc = String(state.store.bank_account || '').trim();
    const holder = String(state.store.bank_holder || '').trim();
    const extra = String(state.store.bank_extra || '').trim();

    if (!bank && !acc && !extra) {
      return `
        <p class="field-label-muted" style="margin:0;">
          Nomor rekening belum diatur. Isi di tab <strong>Pengaturan → Pembayaran Digital</strong>.
        </p>
        <button type="button" class="btn-outline-pill" data-go-payment-settings style="align-self:flex-start;">
          <span>Atur Rekening Sekarang</span>
        </button>
      `;
    }

    return `
      ${(bank || acc) ? `
        <span class="transfer-bank-title">${escapeHtml(bank || 'Transfer Bank')}</span>
        <div class="transfer-acc-row">
          <div>
            <div class="transfer-acc-number tabular-nums">${escapeHtml(acc || '-')}</div>
            ${holder ? `<div class="field-label-muted">a.n. ${escapeHtml(holder)}</div>` : ''}
          </div>
          ${acc ? `
            <button type="button" class="btn-outline-pill" data-copy-text="${escapeHtml(acc)}">
              <span class="material-symbols-outlined" aria-hidden="true">content_copy</span>
              <span>Salin</span>
            </button>
          ` : ''}
        </div>
      ` : ''}
      ${extra ? `<p class="field-label-muted" style="margin:2px 0 0;">Lainnya: <strong>${escapeHtml(extra)}</strong></p>` : ''}
    `;
  }

  function renderDigitalPaymentPanels(totalAmount) {
    const isQris = state.paymentMethod === 'QRIS';
    const isTransfer = state.paymentMethod === 'Transfer';

    ['desktop', 'mobile'].forEach((prefix) => {
      const qrisSec = document.getElementById(`${prefix}-qris-section`);
      const qrisPrev = document.getElementById(`${prefix}-qris-preview`);
      const zoomBtn = document.getElementById(`${prefix}-zoom-qris-btn`);
      if (qrisSec) qrisSec.hidden = !isQris;
      if (isQris && qrisPrev) {
        renderQrisVisualInto(qrisPrev, state.store.qris_image, 150, false);
      }
      if (zoomBtn) {
        zoomBtn.hidden = !String(state.store.qris_image || '').trim();
      }

      const transSec = document.getElementById(`${prefix}-transfer-section`);
      const transBody = document.getElementById(`${prefix}-transfer-info`);
      if (transSec) transSec.hidden = !isTransfer;
      if (isTransfer && transBody) {
        transBody.innerHTML = buildTransferInfoHtml();
      }
    });

    const zoomModal = document.getElementById('qris-zoom-modal');
    if (zoomModal && zoomModal.open) {
      const amtEl = document.getElementById('qris-zoom-amount');
      if (amtEl) amtEl.textContent = formatRp(totalAmount);
    }
  }

  function openQrisZoomModal() {
    const modal = document.getElementById('qris-zoom-modal');
    const box = document.getElementById('qris-zoom-box');
    const storeEl = document.getElementById('qris-zoom-store');
    const amtEl = document.getElementById('qris-zoom-amount');
    if (!modal || !box) return;

    const { total } = calculateTotals();
    if (storeEl) storeEl.textContent = state.store.nama_toko || 'Toko';
    if (amtEl) amtEl.textContent = formatRp(total);
    renderQrisVisualInto(box, state.store.qris_image, 240, false);
    modal.showModal();
  }

  async function handleSavePaymentInfoSubmit(e) {
    e.preventDefault();
    const saveBtn = document.getElementById('save-payment-info-btn');
    const saveLabel = document.getElementById('save-payment-info-label');
    const saveIcon = saveBtn?.querySelector('.btn-save-pay-icon');

    const qrisImg = (document.getElementById('qris-image-input')?.value || '').trim();
    const bankName = (document.getElementById('bank-name-input')?.value || '').trim();
    const bankAcc = (document.getElementById('bank-account-input')?.value || '').trim();
    const bankHolder = (document.getElementById('bank-holder-input')?.value || '').trim();
    const bankExtra = (document.getElementById('bank-extra-input')?.value || '').trim();

    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.classList.add('is-loading');
    }
    if (saveIcon) saveIcon.textContent = 'progress_activity';
    if (saveLabel) saveLabel.textContent = 'Menyimpan...';

    try {
      if (state.mode === 'live' && state.gasUrl) {
        const res = await fetch(state.gasUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({
            action: 'updateSettings',
            admin_pin: activeAuthPin,
            qris_image: qrisImg,
            bank_name: bankName,
            bank_account: bankAcc,
            bank_holder: bankHolder,
            bank_extra: bankExtra,
          }),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        if (!data || data.status !== 'success') {
          throw new Error((data && data.message) || 'Gagal menyimpan info pembayaran.');
        }
        const s = data.store || {};
        state.store = {
          ...state.store,
          qris_image: String(s.qris_image != null ? s.qris_image : qrisImg).trim(),
          bank_name: String(s.bank_name != null ? s.bank_name : bankName).trim(),
          bank_account: String(s.bank_account != null ? s.bank_account : bankAcc).trim(),
          bank_holder: String(s.bank_holder != null ? s.bank_holder : bankHolder).trim(),
          bank_extra: String(s.bank_extra != null ? s.bank_extra : bankExtra).trim(),
        };
        showToast('QRIS & Nomor Rekening tersimpan ke Google Sheets!', 'success');
      } else {
        state.store = {
          ...state.store,
          qris_image: qrisImg,
          bank_name: bankName,
          bank_account: bankAcc,
          bank_holder: bankHolder,
          bank_extra: bankExtra,
        };
        try {
          localStorage.setItem(STORAGE_KEYS.DEMO_STORE, JSON.stringify(state.store));
        } catch {
          // Ignore quota error
        }
        showToast('QRIS & Nomor Rekening berhasil disimpan (Mode Demo).', 'success');
      }

      renderHeaderAndSettings();
      renderCartAll();
    } catch (err) {
      showToast(`Gagal menyimpan: ${err.message}`, 'error');
    } finally {
      if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.classList.remove('is-loading');
      }
      if (saveIcon) saveIcon.textContent = 'save';
      if (saveLabel) saveLabel.textContent = 'Simpan QRIS & Rekening';
    }
  }

  function syncVoucherExpWrapVisibility() {
    const mode = document.getElementById('voucher-exp-mode')?.value || state.store.voucher_exp_mode || 'days';
    const daysWrap = document.getElementById('voucher-exp-days-wrap');
    const dateWrap = document.getElementById('voucher-exp-date-wrap');
    if (daysWrap) daysWrap.hidden = mode === 'date';
    if (dateWrap) dateWrap.hidden = mode !== 'date';
  }

  function populateVoucherFeaturedSelect() {
    const sel = document.getElementById('voucher-featured-product-select');
    if (!sel) return;
    const current = state.store.voucher_product_id || '';
    const options = [
      '<option value="">Otomatis dari produk ber-voucher di keranjang</option>',
      ...state.products.map((p) => {
        const photoTag = isValidImageSrc(p.gambar) ? ' (Ada Foto)' : ' (Tanpa Foto)';
        return `<option value="${escapeHtml(p.id)}">${escapeHtml(p.nama)}${photoTag}</option>`;
      }),
    ];
    sel.innerHTML = options.join('');
    sel.value = current;
  }

  async function handleSaveVoucherSettingsSubmit(e) {
    e.preventDefault();
    const saveBtn = document.getElementById('save-voucher-settings-btn');
    const saveLabel = document.getElementById('save-voucher-settings-label');
    const saveIcon = saveBtn?.querySelector('.btn-save-voucher-icon');

    const vEnabled = Boolean(document.getElementById('voucher-enabled-check')?.checked);
    const vType = (document.getElementById('voucher-discount-type')?.value || 'nominal').trim();
    const vValue = Math.max(0, Number(document.getElementById('voucher-discount-value')?.value) || 0);
    const vMinSpend = Math.max(0, Number(document.getElementById('voucher-min-spend-input')?.value) || 0);
    const vProductId = (document.getElementById('voucher-featured-product-select')?.value || '').trim();
    const vExpMode = (document.getElementById('voucher-exp-mode')?.value || 'days').trim();
    const vExpDays = Math.max(1, Math.round(Number(document.getElementById('voucher-exp-days-input')?.value) || 7));
    const vExpDate = (document.getElementById('voucher-exp-date-input')?.value || '').trim();
    const vNote = (document.getElementById('voucher-note-input')?.value || '').trim();

    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.classList.add('is-loading');
    }
    if (saveIcon) saveIcon.textContent = 'progress_activity';
    if (saveLabel) saveLabel.textContent = 'Menyimpan...';

    try {
      if (state.mode === 'live' && state.gasUrl) {
        const res = await fetch(state.gasUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({
            action: 'updateSettings',
            admin_pin: activeAuthPin,
            voucher_enabled: vEnabled ? '1' : '0',
            voucher_type: vType,
            voucher_value: String(vValue),
            voucher_min_spend: String(vMinSpend),
            voucher_exp_mode: vExpMode,
            voucher_exp_days: String(vExpDays),
            voucher_exp_date: vExpDate,
            voucher_product_id: vProductId,
            voucher_note: vNote,
          }),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        if (!data || data.status !== 'success') {
          throw new Error((data && data.message) || 'Gagal menyimpan pengaturan voucher.');
        }
      }

      state.store = {
        ...state.store,
        voucher_enabled: vEnabled,
        voucher_type: vType,
        voucher_value: vValue,
        voucher_min_spend: vMinSpend,
        voucher_exp_mode: vExpMode,
        voucher_exp_days: vExpDays,
        voucher_exp_date: vExpDate,
        voucher_product_id: vProductId,
        voucher_note: vNote,
      };
      if (state.mode === 'demo') {
        try {
          localStorage.setItem(STORAGE_KEYS.DEMO_STORE, JSON.stringify(state.store));
        } catch { /* ignore */ }
      }
      renderHeaderAndSettings();
      showToast(
        state.mode === 'live'
          ? 'Pengaturan voucher tersimpan ke Google Sheets!'
          : 'Pengaturan voucher tersimpan (Mode Demo).',
        'success'
      );
    } catch (err) {
      showToast(`Gagal menyimpan voucher: ${err.message}`, 'error');
    } finally {
      if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.classList.remove('is-loading');
      }
      if (saveIcon) saveIcon.textContent = 'save';
      if (saveLabel) saveLabel.textContent = 'Simpan Pengaturan Voucher';
    }
  }

  // ========================================================================
  // Rendering: Categories & Product Grid
  // ========================================================================

  function getCategoriesWithCounts() {
    const counts = new Map();
    state.products.forEach((p) => {
      const cat = p.kategori || 'Umum';
      counts.set(cat, (counts.get(cat) || 0) + 1);
    });
    const list = [{ name: 'Semua', count: state.products.length }];
    counts.forEach((count, name) => list.push({ name, count }));
    return list;
  }

  function renderCategoryChips() {
    const categories = getCategoriesWithCounts();
    if (!categories.some((c) => c.name === state.activeCategory)) {
      state.activeCategory = 'Semua';
    }

    const renderInto = (containerId, showAllCount) => {
      const el = document.getElementById(containerId);
      if (!el) return;
      el.innerHTML = categories.map((cat) => {
        const active = cat.name === state.activeCategory;
        const label = showAllCount && cat.name === 'Semua'
          ? `${cat.name} (${cat.count})`
          : cat.name;
        return `
          <button
            type="button"
            class="cat-chip ${active ? 'is-active' : ''}"
            data-cat="${escapeHtml(cat.name)}"
            role="tab"
            aria-selected="${active ? 'true' : 'false'}"
          >
            ${escapeHtml(label)}
          </button>
        `;
      }).join('');
    };

    renderInto('category-chips-desktop', true);
    renderInto('category-chips-mobile', false);
  }

  function renderProductsGrid() {
    const grid = document.getElementById('product-grid');
    if (!grid) return;

    const q = state.searchQuery.trim().toLowerCase();
    const filtered = state.products.filter((p) => {
      const matchCat = state.activeCategory === 'Semua' || p.kategori === state.activeCategory;
      const matchQ = !q ||
        p.nama.toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q) ||
        p.kategori.toLowerCase().includes(q);
      return matchCat && matchQ;
    });
    grid.classList.toggle('is-dense', state.products.length >= 10 || filtered.length >= 10);

    if (filtered.length === 0) {
      grid.innerHTML = `
        <div class="empty-state-card">
          <span class="material-symbols-outlined" style="font-size:36px;opacity:0.5;" aria-hidden="true">search_off</span>
          <p style="margin:8px 0 0;font-weight:600;">Produk tidak ditemukan</p>
          <p style="margin:4px 0 0;font-size:12px;">Ubah kata kunci pencarian atau pilih kategori lain.</p>
        </div>
      `;
      return;
    }

    grid.innerHTML = filtered.map((p) => {
      const qty = state.cart[p.id] || 0;
      const isOut = p.stok <= 0;
      const isLow = p.stok > 0 && p.stok <= 5;
      const iconName = getCategoryIcon(p.kategori);
      const hasImage = isValidImageSrc(p.gambar);

      const thumbContent = hasImage
        ? `<img src="${escapeHtml(p.gambar)}" alt="${escapeHtml(p.nama)}" loading="lazy" onerror="this.style.display='none';this.nextElementSibling.style.display='inline-block';">
           <span class="material-symbols-outlined" style="display:none;" aria-hidden="true">${iconName}</span>`
        : `<span class="material-symbols-outlined" aria-hidden="true">${iconName}</span>`;

      const qtyBadge = qty > 0
        ? `<span class="product-qty-badge tabular-nums">${qty}x</span>`
        : '';

      let stockBadge = '';
      if (isOut) {
        stockBadge = `<span class="product-stock-badge">Habis</span>`;
      } else if (isLow) {
        stockBadge = `<span class="product-stock-badge is-low tabular-nums">Sisa ${p.stok}</span>`;
      }

      const pr = getEffectiveProductPricing(p);
      const promoBadge = pr.isPromoActive
        ? `<span class="product-promo-badge">PROMO</span>`
        : '';
      const priceHtml = pr.isPromoActive
        ? `<div class="product-price-wrap"><span class="price-strike tabular-nums">${formatRp(pr.normalPrice)}</span><span class="product-price tabular-nums">${formatRp(pr.effectivePrice)}</span></div>`
        : `<span class="product-price tabular-nums">${formatRp(pr.effectivePrice)}</span>`;

      return `
        <div
          role="button"
          tabindex="${isOut ? '-1' : '0'}"
          aria-disabled="${isOut ? 'true' : 'false'}"
          data-product-id="${escapeHtml(p.id)}"
          class="product-card ${qty > 0 ? 'in-cart' : ''} ${isOut ? 'is-out' : ''}"
        >
          <div class="product-card-top">
            <div class="product-thumb">
              ${thumbContent}
              ${stockBadge}
              ${promoBadge}
              ${qtyBadge}
            </div>
            <div>
              <h3 class="product-name">${escapeHtml(p.nama)}</h3>
              <p class="product-meta tabular-nums">${escapeHtml(p.id)} • Stok ${p.stok}</p>
            </div>
          </div>
          <div class="product-card-bottom">
            ${priceHtml}
            <span class="product-add-btn" aria-hidden="true">
              <span class="material-symbols-outlined">add</span>
            </span>
          </div>
        </div>
      `;
    }).join('');
  }

  // ========================================================================
  // Rendering: Synchronized Cart (Desktop Panel + Mobile Floating + Drawer)
  // ========================================================================

  function buildCartItemsHtml(entries) {
    if (entries.length === 0) {
      return '<p class="cart-empty-text">Keranjang masih kosong</p>';
    }

    return entries.map(({ product, qty }) => {
      const atMaxStock = qty >= product.stok;
      const pr = getEffectiveProductPricing(product);
      const unitHtml = pr.isPromoActive
        ? `<span class="price-strike">${formatRp(pr.normalPrice)}</span> <strong>${formatRp(pr.effectivePrice)}</strong> • Stok ${product.stok}`
        : `${formatRp(pr.effectivePrice)} • Stok ${product.stok}`;
      return `
        <div class="cart-item-row">
          <div class="cart-item-info">
            <p class="cart-item-name">${escapeHtml(product.nama)}</p>
            <p class="cart-item-unit tabular-nums">${unitHtml}</p>
          </div>
          <div class="cart-item-controls">
            <button type="button" class="qty-btn is-minus" data-cart-action="dec" data-product-id="${escapeHtml(product.id)}" aria-label="Kurangi ${escapeHtml(product.nama)}">
              <span class="material-symbols-outlined" aria-hidden="true">remove</span>
            </button>
            <span class="qty-val tabular-nums">${qty}</span>
            <button type="button" class="qty-btn is-plus" data-cart-action="inc" data-product-id="${escapeHtml(product.id)}" ${atMaxStock ? 'disabled' : ''} aria-label="Tambah ${escapeHtml(product.nama)}">
              <span class="material-symbols-outlined" aria-hidden="true">add</span>
            </button>
            <span class="cart-item-subtotal tabular-nums">${formatRp(pr.effectivePrice * qty)}</span>
          </div>
        </div>
      `;
    }).join('');
  }

  function renderCartAll() {
    const { entries, totalItems, promoSavings, subtotal, voucherDiskon, diskon, total, change } = calculateTotals();
    const itemsHtml = buildCartItemsHtml(entries);

    // 1. Cart items list (Desktop & Mobile Drawer)
    const dList = document.getElementById('desktop-cart-items');
    const mList = document.getElementById('mobile-cart-items');
    if (dList) dList.innerHTML = itemsHtml;
    if (mList) mList.innerHTML = itemsHtml;

    // 2. Item count badges
    const dCount = document.getElementById('desktop-cart-count');
    const mDrawerCount = document.getElementById('mobile-drawer-count');
    const mFloatCount = document.getElementById('mobile-float-count');
    const mFloatTotal = document.getElementById('mobile-float-total');
    if (dCount) dCount.textContent = `${totalItems} item`;
    if (mDrawerCount) mDrawerCount.textContent = `${totalItems} item`;
    if (mFloatCount) mFloatCount.textContent = `${totalItems} item di keranjang`;
    if (mFloatTotal) mFloatTotal.textContent = formatRp(total);

    // 3. Discount mode toggle buttons & applied voucher pill
    document.querySelectorAll('.disc-mode-btn').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.discMode === state.discountMode);
    });
    ['desktop-applied-voucher-bar', 'mobile-applied-voucher-bar'].forEach((id) => {
      const bar = document.getElementById(id);
      if (!bar) return;
      if (state.appliedVoucher) {
        bar.hidden = false;
        bar.innerHTML = `
          <span class="voucher-applied-pill">
            <span class="material-symbols-outlined" aria-hidden="true" style="font-size:15px;">confirmation_number</span>
            <span><strong>${escapeHtml(state.appliedVoucher.kode_voucher)}</strong> (-${formatRp(voucherDiskon)})</span>
          </span>
          <button type="button" class="btn-text-danger" data-remove-voucher>Hapus</button>
        `;
      } else {
        bar.hidden = true;
        bar.innerHTML = '';
      }
    });
    syncNumericInputs(false);

    // 4. Totals & Change
    const setText = (id, text) => {
      const el = document.getElementById(id);
      if (el) el.textContent = text;
    };

    const dPromoRow = document.getElementById('desktop-promo-savings-row');
    const mPromoRow = document.getElementById('mobile-promo-savings-row');
    if (dPromoRow) dPromoRow.hidden = promoSavings <= 0;
    if (mPromoRow) mPromoRow.hidden = promoSavings <= 0;
    setText('desktop-promo-savings-val', `-${formatRp(promoSavings)}`);
    setText('mobile-promo-savings-val', `-${formatRp(promoSavings)}`);

    setText('desktop-subtotal-val', formatRp(subtotal));
    setText('mobile-subtotal-val', formatRp(subtotal));
    setText('desktop-discount-val', `-${formatRp(diskon)}`);
    setText('mobile-discount-val', `-${formatRp(diskon)}`);
    setText('desktop-total-val', formatRp(total));
    setText('mobile-total-val', formatRp(total));

    const changeText = change < 0 ? `Kurang ${formatRp(Math.abs(change))}` : formatRp(change);
    ['desktop-change-val', 'mobile-change-val'].forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.textContent = changeText;
      el.classList.toggle('is-short', change < 0);
    });

    // 5. Payment method buttons & Cash section visibility
    document.querySelectorAll('.pay-method-btn').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.method === state.paymentMethod);
    });
    const isCash = state.paymentMethod === 'Tunai';
    const dCashSec = document.getElementById('desktop-cash-section');
    const mCashSec = document.getElementById('mobile-cash-section');
    if (dCashSec) dCashSec.hidden = !isCash;
    if (mCashSec) mCashSec.hidden = !isCash;
    renderDigitalPaymentPanels(total);

    // 6. Pay buttons (disabled when empty OR submitting)
    const canPay = totalItems > 0 && total > 0 && !state.isSubmitting;
    const payButtons = [
      { btn: document.getElementById('desktop-pay-btn'), label: document.getElementById('desktop-pay-label') },
      { btn: document.getElementById('mobile-pay-btn'), label: document.getElementById('mobile-pay-label') },
    ];

    payButtons.forEach(({ btn, label }) => {
      if (!btn || !label) return;
      btn.disabled = !canPay;
      btn.classList.toggle('is-loading', state.isSubmitting);
      const icon = btn.querySelector('.btn-pay-icon');
      if (state.isSubmitting) {
        if (icon) icon.textContent = 'progress_activity';
        label.textContent = 'Memproses...';
      } else if (totalItems === 0) {
        if (icon) icon.textContent = 'receipt_long';
        label.textContent = 'Keranjang Kosong';
      } else {
        if (icon) icon.textContent = 'receipt_long';
        label.textContent = `Bayar ${formatRp(total)}`;
      }
    });
  }

  function renderAllViews() {
    renderCategoryChips();
    renderProductsGrid();
    renderCartAll();
    renderRiwayatView();
    renderProdukTable();
  }

  // ========================================================================
  // Rendering: Riwayat Hari Ini & Produk Table
  // ========================================================================

  function renderRiwayatView() {
    const txs = state.transactions;
    const totalOmzet = txs.reduce((s, t) => s + Number(t.total_bayar || 0), 0);
    const totalTunai = txs.filter((t) => t.metode_bayar === 'Tunai').reduce((s, t) => s + Number(t.total_bayar || 0), 0);
    const totalQris = txs.filter((t) => t.metode_bayar === 'QRIS').reduce((s, t) => s + Number(t.total_bayar || 0), 0);
    const avgTx = txs.length > 0 ? Math.round(totalOmzet / txs.length) : 0;

    let totalItemsSold = 0;
    const productCounts = new Map();
    txs.forEach((tx) => {
      (tx.items || []).forEach((it) => {
        const q = Number(it.qty || 0);
        totalItemsSold += q;
        const name = it.nama_produk || it.id_produk;
        productCounts.set(name, (productCounts.get(name) || 0) + q);
      });
    });

    let topName = '-';
    let topQty = 0;
    productCounts.forEach((qty, name) => {
      if (qty > topQty) {
        topQty = qty;
        topName = name;
      }
    });

    const setText = (id, text) => {
      const el = document.getElementById(id);
      if (el) el.textContent = text;
    };

    setText('kpi-tx-count', `${txs.length} Transaksi`);
    setText('kpi-omzet', formatRp(totalOmzet));
    setText('kpi-tunai', `Tunai: ${formatRp(totalTunai)}`);
    setText('kpi-qris', `QRIS: ${formatRp(totalQris)}`);
    setText('kpi-avg', formatRp(avgTx));
    setText('kpi-avg-sub', txs.length > 0 ? `Dari ${txs.length} transaksi hari ini` : 'Belum ada transaksi hari ini');
    setText('kpi-items-sold', `${totalItemsSold} pcs`);
    setText('kpi-top-product', topQty > 0 ? `Terlaris: ${topName} (${topQty})` : 'Terlaris: -');

    // Filter chips
    document.querySelectorAll('#tx-filter-chips .filter-chip').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.txFilter === state.txFilter);
    });

    const listEl = document.getElementById('tx-list');
    if (!listEl) return;

    const filtered = state.txFilter === 'Semua'
      ? txs
      : txs.filter((t) => t.metode_bayar === state.txFilter);

    if (filtered.length === 0) {
      listEl.innerHTML = `
        <div class="empty-state-card">
          <span class="material-symbols-outlined" style="font-size:36px;opacity:0.5;" aria-hidden="true">receipt_long</span>
          <p style="margin:8px 0 0;font-weight:600;">Belum ada transaksi</p>
          <p style="margin:4px 0 0;font-size:12px;">Transaksi yang selesai diproses hari ini akan muncul di sini.</p>
        </div>
      `;
      return;
    }

    listEl.innerHTML = filtered.map((tx) => {
      const methodLower = String(tx.metode_bayar || 'Tunai').toLowerCase();
      const badgeClass = methodLower === 'qris'
        ? 'is-qris'
        : methodLower === 'transfer'
          ? 'is-transfer'
          : 'is-tunai';

      const itemsSummary = (tx.items || [])
        .map((it) => `${it.qty}x ${it.nama_produk}`)
        .join(', ');

      return `
        <article class="tx-card">
          <div class="tx-card-left">
            <div class="tx-meta-row">
              <h3 class="tx-id tabular-nums">#${escapeHtml(tx.id_transaksi)}</h3>
              <span class="method-badge ${badgeClass}">${escapeHtml(tx.metode_bayar)}</span>
              <span class="tx-time-cashier tabular-nums">${escapeHtml(extractTimeHHMM(tx.waktu))} • Kasir: ${escapeHtml(tx.kasir)}</span>
            </div>
            <p class="tx-items-summary">${escapeHtml(itemsSummary)}</p>
          </div>
          <div class="tx-card-right">
            <span class="tx-amount tabular-nums">${formatRp(tx.total_bayar)}</span>
            <button type="button" class="btn-receipt-pill" data-open-receipt="${escapeHtml(tx.id_transaksi)}">
              <span class="material-symbols-outlined" aria-hidden="true">receipt_long</span>
              <span>Lihat Struk</span>
            </button>
          </div>
        </article>
      `;
    }).join('');
  }

  function renderProdukTable() {
    const tbody = document.getElementById('produk-table-body');
    if (!tbody) return;

    const q = state.produkSearchQuery.trim().toLowerCase();
    const list = state.products.filter((p) => {
      return !q ||
        p.nama.toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q) ||
        p.kategori.toLowerCase().includes(q);
    });

    if (list.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="10" style="text-align:center;padding:24px;color:var(--on-surface-variant);">
            Tidak ada produk yang cocok.
          </td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = list.map((p) => {
      let pillClass = 'is-ok';
      let pillLabel = 'Tersedia';
      if (p.stok <= 0) {
        pillClass = 'is-empty';
        pillLabel = 'Habis';
      } else if (p.stok <= 5) {
        pillClass = 'is-low';
        pillLabel = 'Menipis';
      }

      const iconName = getCategoryIcon(p.kategori);
      const thumb = isValidImageSrc(p.gambar)
        ? `<img src="${escapeHtml(p.gambar)}" alt="${escapeHtml(p.nama)}" onerror="this.style.display='none';this.nextElementSibling.style.display='inline-block';"><span class="material-symbols-outlined" style="display:none;" aria-hidden="true">${iconName}</span>`
        : `<span class="material-symbols-outlined" aria-hidden="true">${iconName}</span>`;

      const pr = getEffectiveProductPricing(p);
      const hasPromoNum = Number(p.harga_promo || 0) > 0 && Number(p.harga_promo || 0) < p.harga;
      const promoParts = [];
      if (hasPromoNum) {
        const expText = p.promo_exp ? `EXP ${formatShortDate(p.promo_exp)}` : 'Tanpa EXP';
        const statusNote = pr.isPromoActive ? '' : ' (Berakhir)';
        promoParts.push(`<div class="tabular-nums"><strong>${formatRp(p.harga_promo)}</strong><br><span style="font-size:11px;color:var(--on-surface-variant);">${escapeHtml(expText + statusNote)}</span></div>`);
      }
      if (p.voucher_aktif) {
        promoParts.push(`<span class="stock-pill is-ok" style="margin-top:3px;">Voucher ✓</span>`);
      }
      const promoColHtml = promoParts.length > 0 ? promoParts.join('') : '<span style="color:var(--on-surface-variant);">-</span>';

      return `
        <tr>
          <td><span class="table-thumb">${thumb}</span></td>
          <td class="tabular-nums"><strong>${escapeHtml(p.id)}</strong></td>
          <td>${escapeHtml(p.nama)}</td>
          <td>${escapeHtml(p.kategori)}</td>
          <td class="text-right tabular-nums">${formatRp(p.harga_modal)}</td>
          <td class="text-right tabular-nums"><strong>${formatRp(p.harga)}</strong></td>
          <td>${promoColHtml}</td>
          <td class="text-right tabular-nums">${p.stok}</td>
          <td><span class="stock-pill ${pillClass}">${pillLabel}</span></td>
          <td>
            <button type="button" class="btn-edit-sm" data-edit-product="${escapeHtml(p.id)}">
              <span class="material-symbols-outlined" aria-hidden="true">edit</span>
              <span>Edit</span>
            </button>
          </td>
        </tr>
      `;
    }).join('');
  }

  // ========================================================================
  // Admin Modal: Tambah / Edit Produk & Foto Menu
  // ========================================================================

  function updateProdPhotoPreview(imgUrl, category) {
    const preview = document.getElementById('prod-photo-preview');
    if (!preview) return;
    const iconName = getCategoryIcon(category || 'Kopi');
    if (isValidImageSrc(imgUrl)) {
      preview.innerHTML = `
        <img src="${escapeHtml(imgUrl)}" alt="Preview" onerror="this.style.display='none';this.nextElementSibling.style.display='inline-block';">
        <span class="material-symbols-outlined" style="display:none;" aria-hidden="true">${iconName}</span>
      `;
    } else {
      preview.innerHTML = `<span class="material-symbols-outlined" aria-hidden="true">${iconName}</span>`;
    }
  }

  function openProductModal(product = null) {
    const modal = document.getElementById('product-modal');
    if (!modal) return;

    state.editingProductId = product ? product.id : null;
    document.getElementById('product-modal-title').textContent = product ? `Edit Menu (${product.id})` : 'Tambah Menu Baru';

    document.getElementById('prod-id-input').value = product ? product.id : '';
    document.getElementById('prod-cat-input').value = product ? product.kategori : 'Kopi';
    document.getElementById('prod-name-input').value = product ? product.nama : '';
    document.getElementById('prod-cost-input').value = product ? product.harga_modal : 0;
    document.getElementById('prod-price-input').value = product ? product.harga : 0;
    const promoPriceEl = document.getElementById('prod-promo-price-input');
    if (promoPriceEl) promoPriceEl.value = product && product.harga_promo ? product.harga_promo : '';
    const promoExpEl = document.getElementById('prod-promo-exp-input');
    if (promoExpEl) promoExpEl.value = product ? (product.promo_exp || '') : '';
    const voucherCheckEl = document.getElementById('prod-voucher-check');
    if (voucherCheckEl) voucherCheckEl.checked = Boolean(product && product.voucher_aktif);
    document.getElementById('prod-stock-input').value = product ? product.stok : 10;
    document.getElementById('prod-status-input').value = (product && product.status) || 'Aktif';
    document.getElementById('prod-image-url').value = product ? (product.gambar || '') : '';
    const fileInput = document.getElementById('prod-image-file');
    if (fileInput) fileInput.value = '';

    updateProdPhotoPreview(product ? product.gambar : '', product ? product.kategori : 'Kopi');
    modal.showModal();
  }

  function compressImageFileToDataUrl(file, maxW = 320, maxH = 240, quality = 0.75, options = {}) {
    const preserveTransparency = Boolean(options && options.preserveTransparency);
    const isPngLike = /png|webp|svg/i.test(file.type || '') || /\.(png|webp|svg)$/i.test(file.name || '');

    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Format gambar tidak didukung.'));
        img.onload = () => {
          const encodeAt = (tw, th, mime, q) => {
            const scale = Math.min(1, tw / img.width, th / img.height);
            const w = Math.max(1, Math.round(img.width * scale));
            const h = Math.max(1, Math.round(img.height * scale));
            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            ctx.clearRect(0, 0, w, h);
            ctx.drawImage(img, 0, 0, w, h);
            return canvas.toDataURL(mime, q);
          };

          if (preserveTransparency && isPngLike) {
            const sizes = [[maxW, maxH], [140, 140], [110, 110], [88, 88]];
            for (const [sw, sh] of sizes) {
              const pngOut = encodeAt(sw, sh, 'image/png');
              if (pngOut.length <= 46000) {
                resolve(pngOut);
                return;
              }
            }
            const webpOut = encodeAt(maxW, maxH, 'image/webp', 0.85);
            resolve(webpOut);
            return;
          }

          resolve(encodeAt(maxW, maxH, 'image/jpeg', quality));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  async function handleSaveProductSubmit(e) {
    e.preventDefault();
    const saveBtn = document.getElementById('save-product-btn');
    const saveLabel = document.getElementById('save-product-label');
    const saveIcon = saveBtn?.querySelector('.btn-save-prod-icon');

    const id = (document.getElementById('prod-id-input')?.value || '').trim();
    const kategori = (document.getElementById('prod-cat-input')?.value || '').trim() || 'Umum';
    const nama = (document.getElementById('prod-name-input')?.value || '').trim();
    const hargaModal = Math.max(0, Number(document.getElementById('prod-cost-input')?.value) || 0);
    const harga = Math.max(0, Number(document.getElementById('prod-price-input')?.value) || 0);
    const hargaPromo = Math.max(0, Number(document.getElementById('prod-promo-price-input')?.value) || 0);
    const promoExp = (document.getElementById('prod-promo-exp-input')?.value || '').trim();
    const voucherAktif = Boolean(document.getElementById('prod-voucher-check')?.checked);
    const stok = Math.max(0, Math.round(Number(document.getElementById('prod-stock-input')?.value) || 0));
    const status = (document.getElementById('prod-status-input')?.value || 'Aktif').trim();
    const gambar = (document.getElementById('prod-image-url')?.value || '').trim();

    if (!id || !nama) {
      showToast('ID/SKU dan Nama Menu wajib diisi.', 'warning');
      return;
    }

    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.classList.add('is-loading');
    }
    if (saveIcon) saveIcon.textContent = 'progress_activity';
    if (saveLabel) saveLabel.textContent = 'Menyimpan...';

    try {
      let savedProduct = {
        id,
        nama,
        kategori,
        harga_modal: hargaModal,
        harga,
        harga_promo: hargaPromo,
        promo_exp: promoExp,
        voucher_aktif: voucherAktif,
        stok,
        gambar,
        status,
      };

      if (state.mode === 'live' && state.gasUrl) {
        const response = await fetch(state.gasUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({
            action: 'saveProduct',
            admin_pin: activeAuthPin,
            original_id: state.editingProductId || id,
            id_produk: id,
            nama_produk: nama,
            kategori,
            harga_modal: hargaModal,
            harga_jual: harga,
            harga_promo: hargaPromo,
            promo_exp: promoExp,
            voucher_aktif: voucherAktif ? '1' : '0',
            stok,
            gambar_url: gambar,
            status,
          }),
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();
        if (!data || data.status !== 'success') {
          throw new Error((data && data.message) || 'Gagal menyimpan produk ke Sheets.');
        }
        if (data.product) savedProduct = { ...savedProduct, ...data.product };
        showToast(`Menu "${nama}" tersimpan ke Google Sheets!`, 'success');
      } else {
        showToast(`Menu "${nama}" disimpan (Mode Demo).`, 'success');
      }

      const matchIdx = state.products.findIndex(
        (p) => p.id === (state.editingProductId || id) || p.id === id
      );

      if (status.toLowerCase() !== 'aktif') {
        if (matchIdx >= 0) state.products.splice(matchIdx, 1);
        delete state.cart[id];
      } else if (matchIdx >= 0) {
        if (state.editingProductId && state.editingProductId !== id && state.cart[state.editingProductId]) {
          state.cart[id] = state.cart[state.editingProductId];
          delete state.cart[state.editingProductId];
        }
        state.products[matchIdx] = savedProduct;
      } else {
        state.products.push(savedProduct);
      }

      if (state.mode === 'demo') {
        try {
          localStorage.setItem(STORAGE_KEYS.DEMO_PRODUCTS, JSON.stringify(state.products));
        } catch {
          // Ignore storage quota error
        }
      }

      reconcileCartWithStock();
      renderHeaderAndSettings();
      renderAllViews();
      document.getElementById('product-modal')?.close();
    } catch (err) {
      showToast(`Gagal menyimpan menu: ${err.message}`, 'error');
    } finally {
      if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.classList.remove('is-loading');
      }
      if (saveIcon) saveIcon.textContent = 'save';
      if (saveLabel) saveLabel.textContent = 'Simpan Menu';
    }
  }

  // ========================================================================
  // 58mm Thermal Receipt Modal, Print (@media print), & WhatsApp Summary
  // ========================================================================

  function buildReceiptHtml(tx) {
    const storeName = (state.store.nama_toko || 'POS-SHEET').toUpperCase();
    const address = state.store.alamat || '';
    const phone = state.store.telepon || '';
    const dateLine = `${formatReceiptDateTime(tx.waktu)} • ${tx.kasir || 'Kasir'}`;

    const itemLines = (tx.items || []).map((it) => {
      const promoHemat = Number(it.promo_hemat || 0);
      const promoSubLine = promoHemat > 0
        ? `<div class="receipt-line" style="font-size:10px;opacity:0.8;"><span>  Diskon promo menu</span><span>-${formatPlainNum(promoHemat)}</span></div>`
        : '';
      return `
        <div class="receipt-line">
          <span>${it.qty}x ${escapeHtml(it.nama_produk)}</span>
          <span>${formatPlainNum(it.subtotal_item)}</span>
        </div>
        ${promoSubLine}
      `;
    }).join('');

    const promoSavings = Number(tx.promo_savings || 0);
    const diskonNominal = Number(tx.diskon || 0);
    const totalDiscountEarned = Number(tx.total_discount_earned || (promoSavings + diskonNominal));

    const promoSectionLine = promoSavings > 0
      ? `<div class="receipt-line"><span>Hemat Promo Menu</span><span>-${formatPlainNum(promoSavings)}</span></div>`
      : '';
    const voucherNoteTag = tx.voucher_used_code ? ` (${escapeHtml(tx.voucher_used_code)})` : '';
    const earnedDiscountLine = totalDiscountEarned > 0
      ? `<div class="receipt-line is-bold"><span>TOTAL DISKON DIDAPAT</span><span>${formatRp(totalDiscountEarned)}</span></div>`
      : '';

    const cashLines = tx.metode_bayar === 'Tunai'
      ? `
        <div class="receipt-line"><span>Tunai</span><span>${formatPlainNum(tx.uang_diterima)}</span></div>
        <div class="receipt-line"><span>Kembali</span><span>${formatPlainNum(tx.kembalian)}</span></div>
      `
      : `
        <div class="receipt-line"><span>${escapeHtml(tx.metode_bayar)}</span><span>${formatPlainNum(tx.total_bayar)}</span></div>
        <div class="receipt-line"><span>Kembali</span><span>0</span></div>
      `;

    const v = tx.voucher;
    const voucherBoxHtml = v
      ? `
        <div class="receipt-voucher-box">
          <p class="receipt-voucher-title">VOUCHER PEMBELIAN BERIKUTNYA</p>
          <div class="receipt-voucher-product">
            ${isValidImageSrc(v.foto_produk_voucher) ? `<img class="receipt-voucher-img" src="${escapeHtml(v.foto_produk_voucher)}" alt="${escapeHtml(v.nama_produk_voucher || 'Voucher')}">` : ''}
            <div>
              <div style="font-weight:700;">${escapeHtml(v.nama_produk_voucher || 'Semua Produk')}</div>
              <div>Diskon ${v.tipe_diskon === 'percent' ? `${Number(v.nilai_diskon || 0)}%` : formatRp(v.nilai_diskon || 0)}</div>
            </div>
          </div>
          <p class="receipt-voucher-code">${escapeHtml(v.kode_voucher)}</p>
          <p class="receipt-voucher-exp">Berlaku s/d ${escapeHtml(formatShortDate(v.exp_tanggal))}</p>
          ${v.note ? `<p class="receipt-voucher-exp">${escapeHtml(v.note)}</p>` : ''}
        </div>
      `
      : '';

    const receiptLogoHtml = isValidImageSrc(state.store.store_logo)
      ? `<img class="receipt-logo-img" src="${escapeHtml(state.store.store_logo)}" alt="${escapeHtml(storeName)}">`
      : '';

    return `
      <div class="receipt-head">
        ${receiptLogoHtml}
        <p class="receipt-store-name">${escapeHtml(storeName)}</p>
        ${address ? `<p>${escapeHtml(address)}</p>` : ''}
        ${phone ? `<p>${escapeHtml(phone)}</p>` : ''}
        <p>#${escapeHtml(tx.id_transaksi)}</p>
        <p>${escapeHtml(dateLine)}</p>
      </div>
      <div class="receipt-section">
        ${itemLines}
      </div>
      <div class="receipt-section">
        ${promoSectionLine}
        <div class="receipt-line"><span>Subtotal</span><span>${formatPlainNum(tx.subtotal)}</span></div>
        <div class="receipt-line"><span>Diskon${voucherNoteTag}</span><span>-${formatPlainNum(diskonNominal)}</span></div>
        ${earnedDiscountLine}
        <div class="receipt-line is-bold"><span>TOTAL</span><span>${formatRp(tx.total_bayar)}</span></div>
        ${cashLines}
      </div>
      ${voucherBoxHtml}
      <p class="receipt-foot">Terima kasih!</p>
    `;
  }

  const PAPER_CONFIGS = {
    auto: { label: 'Otomatis', pageCss: '@page { size: auto; margin: 6mm; }', cls: '' },
    '58mm': { label: '58mm', pageCss: '@page { size: 58mm auto; margin: 0; }', cls: 'is-paper-58mm' },
    '80mm': { label: '80mm', pageCss: '@page { size: 80mm auto; margin: 0; }', cls: 'is-paper-80mm' },
    B5: { label: 'B5', pageCss: '@page { size: B5 portrait; margin: 10mm; }', cls: 'is-paper-sheet' },
    A5: { label: 'A5', pageCss: '@page { size: A5 portrait; margin: 10mm; }', cls: 'is-paper-sheet' },
    A4: { label: 'A4', pageCss: '@page { size: A4 portrait; margin: 12mm; }', cls: 'is-paper-sheet' },
    letter: { label: 'Letter', pageCss: '@page { size: letter portrait; margin: 12mm; }', cls: 'is-paper-sheet' },
    legal: { label: 'F4 / Legal', pageCss: '@page { size: legal portrait; margin: 12mm; }', cls: 'is-paper-sheet' },
  };

  function applyPrintPaperConfig(sizeKey = 'auto') {
    const key = PAPER_CONFIGS[sizeKey] ? sizeKey : 'auto';
    state.paperSize = key;
    const cfg = PAPER_CONFIGS[key];

    const styleTag = document.getElementById('dynamic-print-page-style');
    if (styleTag) {
      styleTag.textContent = cfg.pageCss;
    }

    const titleEl = document.getElementById('receipt-modal-title');
    if (titleEl) {
      titleEl.textContent = `Struk Pembayaran (${cfg.label})`;
    }

    const modal = document.getElementById('receipt-modal');
    if (modal) {
      modal.classList.toggle('is-wide-paper', cfg.cls === 'is-paper-sheet' || cfg.cls === 'is-paper-80mm');
    }

    const paper = document.getElementById('receipt-paper');
    const printArea = document.getElementById('print-receipt-sheet');
    [paper, printArea].forEach((el) => {
      if (!el) return;
      el.classList.remove('is-paper-58mm', 'is-paper-80mm', 'is-paper-sheet');
      if (cfg.cls) el.classList.add(cfg.cls);
    });

    const modalSelect = document.getElementById('receipt-paper-size-select');
    const settingsSelect = document.getElementById('settings-paper-size-select');
    if (modalSelect && modalSelect.value !== key) modalSelect.value = key;
    if (settingsSelect && settingsSelect.value !== key) settingsSelect.value = key;
  }

  function openReceiptModal(tx) {
    if (!tx) return;
    state.activeReceiptTx = tx;

    const modal = document.getElementById('receipt-modal');
    const desc = document.getElementById('receipt-modal-desc');
    const paper = document.getElementById('receipt-paper');
    const printArea = document.getElementById('print-receipt-sheet');

    const syncNote = tx.syncedToSheets ? 'Tersimpan di Sheets' : 'Mode Demo';
    if (desc) desc.textContent = `Transaksi #${tx.id_transaksi} • ${syncNote}`;

    const html = buildReceiptHtml(tx);
    if (paper) paper.innerHTML = html;
    if (printArea) printArea.innerHTML = html;

    applyPrintPaperConfig(state.paperSize);

    if (modal && !modal.open) {
      modal.showModal();
    }
  }

  function printActiveReceipt() {
    if (!state.activeReceiptTx) return;
    const printArea = document.getElementById('print-receipt-sheet');
    if (printArea) {
      printArea.innerHTML = buildReceiptHtml(state.activeReceiptTx);
    }
    applyPrintPaperConfig(state.paperSize);
    window.print();
  }

  function sendWhatsAppSummary() {
    const tx = state.activeReceiptTx;
    if (!tx) return;

    const promoSavings = Number(tx.promo_savings || 0);
    const totalDisc = Number(tx.total_discount_earned || (promoSavings + Number(tx.diskon || 0)));

    const lines = [
      `*${state.store.nama_toko || 'POS-Sheet'}*`,
      state.store.alamat ? state.store.alamat : null,
      `No: #${tx.id_transaksi}`,
      `Waktu: ${formatReceiptDateTime(tx.waktu)}`,
      `Kasir: ${tx.kasir || 'Kasir'}`,
      '--------------------------------',
      ...(tx.items || []).map((it) => `${it.qty}x ${it.nama_produk} = ${formatRp(it.subtotal_item)}`),
      '--------------------------------',
      promoSavings > 0 ? `Hemat Promo Menu: -${formatRp(promoSavings)}` : null,
      `Subtotal: ${formatRp(tx.subtotal)}`,
      `Diskon${tx.voucher_used_code ? ` (${tx.voucher_used_code})` : ''}: -${formatRp(tx.diskon)}`,
      totalDisc > 0 ? `Total Diskon Didapat: ${formatRp(totalDisc)}` : null,
      `*TOTAL: ${formatRp(tx.total_bayar)}*`,
      `Metode: ${tx.metode_bayar}`,
      tx.metode_bayar === 'Tunai' ? `Tunai: ${formatRp(tx.uang_diterima)}` : null,
      tx.metode_bayar === 'Tunai' ? `Kembalian: ${formatRp(tx.kembalian)}` : null,
      tx.voucher ? '' : null,
      tx.voucher ? `*VOUCHER PEMBELIAN BERIKUTNYA*` : null,
      tx.voucher ? `Kode: *${tx.voucher.kode_voucher}* (${tx.voucher.tipe_diskon === 'percent' ? `${tx.voucher.nilai_diskon}%` : formatRp(tx.voucher.nilai_diskon)})` : null,
      tx.voucher ? `Produk: ${tx.voucher.nama_produk_voucher || '-'} • EXP: ${formatShortDate(tx.voucher.exp_tanggal)}` : null,
      '',
      'Terima kasih sudah berbelanja!',
    ].filter((line) => line !== null);

    const text = lines.join('\n');
    const waUrl = `https://wa.me/?text=${encodeURIComponent(text)}`;
    const win = window.open(waUrl, '_blank', 'noopener,noreferrer');

    if (!win && navigator.clipboard) {
      navigator.clipboard.writeText(text)
        .then(() => showToast('Ringkasan struk disalin ke clipboard.', 'info'))
        .catch(() => showToast('Silakan izinkan popup untuk membuka WhatsApp.', 'warning'));
    }
  }

  // ========================================================================
  // Event Binding
  // ========================================================================

  function bindEvents() {
    // Navigation pills (Desktop + Mobile)
    document.querySelectorAll('.desktop-nav .nav-pill, .mobile-bottom-nav .bottom-nav-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        switchView(btn.dataset.view);
      });
    });

    // Search inputs (Desktop & Mobile synchronized)
    const dSearch = document.getElementById('search-input-desktop');
    const mSearch = document.getElementById('search-input-mobile');
    [dSearch, mSearch].forEach((input) => {
      if (!input) return;
      input.addEventListener('input', (e) => {
        state.searchQuery = e.target.value;
        if (dSearch && e.target !== dSearch) dSearch.value = state.searchQuery;
        if (mSearch && e.target !== mSearch) mSearch.value = state.searchQuery;
        renderProductsGrid();
      });
    });

    // Category chips (event delegation)
    ['category-chips-desktop', 'category-chips-mobile'].forEach((id) => {
      const container = document.getElementById(id);
      if (!container) return;
      container.addEventListener('click', (e) => {
        const chip = e.target.closest('.cat-chip');
        if (!chip) return;
        state.activeCategory = chip.dataset.cat;
        renderCategoryChips();
        renderProductsGrid();
      });
    });

    // Product grid click & keyboard
    const prodGrid = document.getElementById('product-grid');
    if (prodGrid) {
      prodGrid.addEventListener('click', (e) => {
        const card = e.target.closest('.product-card');
        if (!card) return;
        addToCart(card.dataset.productId);
      });
      prodGrid.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          const card = e.target.closest('.product-card');
          if (!card) return;
          e.preventDefault();
          addToCart(card.dataset.productId);
        }
      });
    }

    // Cart +/- buttons (delegation for Desktop & Mobile Drawer)
    ['desktop-cart-items', 'mobile-cart-items'].forEach((id) => {
      const container = document.getElementById(id);
      if (!container) return;
      container.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-cart-action]');
        if (!btn) return;
        const delta = btn.dataset.cartAction === 'inc' ? 1 : -1;
        updateCartQty(btn.dataset.productId, delta);
      });
    });

    // Clear cart
    document.getElementById('desktop-clear-cart')?.addEventListener('click', clearCart);
    document.getElementById('mobile-clear-cart')?.addEventListener('click', clearCart);

    // Discount mode & input
    document.querySelectorAll('.disc-mode-btn').forEach((btn) => {
      btn.addEventListener('click', () => setDiscountMode(btn.dataset.discMode));
    });
    ['desktop-discount-input', 'mobile-discount-input'].forEach((id) => {
      const input = document.getElementById(id);
      if (!input) return;
      input.addEventListener('input', (e) => {
        state.discountValue = Math.max(0, Number(e.target.value) || 0);
        renderCartAll();
      });
    });

    // Payment method selection (delegated across desktop & mobile)
    document.querySelectorAll('.pay-method-btn').forEach((btn) => {
      btn.addEventListener('click', () => setPaymentMethod(btn.dataset.method));
    });

    // Cash input & Quick cash
    ['desktop-cash-input', 'mobile-cash-input'].forEach((id) => {
      const input = document.getElementById(id);
      if (!input) return;
      input.addEventListener('input', (e) => {
        state.cashReceived = Math.max(0, Number(e.target.value) || 0);
        renderCartAll();
      });
    });
    document.querySelectorAll('.quick-cash-btn').forEach((btn) => {
      btn.addEventListener('click', () => setQuickCash(btn.dataset.quickCash));
    });

    // Pay buttons (Desktop & Mobile)
    document.getElementById('desktop-pay-btn')?.addEventListener('click', submitCheckout);
    document.getElementById('mobile-pay-btn')?.addEventListener('click', submitCheckout);

    // Mobile Floating Bar & Drawer
    const drawer = document.getElementById('mobile-cart-drawer');
    document.getElementById('mobile-floating-cart-btn')?.addEventListener('click', () => {
      renderCartAll();
      if (drawer && !drawer.open) drawer.showModal();
    });
    document.getElementById('close-drawer-btn')?.addEventListener('click', () => {
      if (drawer && drawer.open) drawer.close();
    });
    drawer?.addEventListener('click', (e) => {
      if (e.target === drawer) drawer.close();
    });

    // Refresh buttons
    const handleRefresh = () => {
      if (state.mode === 'live' && state.gasUrl) {
        fetchInitialData({ silent: false });
      } else {
        state.lastSyncTime = formatClock();
        renderHeaderAndSettings();
        showToast('Mode Demo aktif. Hubungkan URL Apps Script di Pengaturan untuk sinkronisasi live.', 'info');
      }
    };
    document.getElementById('refresh-btn-desktop')?.addEventListener('click', handleRefresh);
    document.getElementById('refresh-btn-mobile')?.addEventListener('click', handleRefresh);

    // Riwayat filter & open receipt
    document.getElementById('tx-filter-chips')?.addEventListener('click', (e) => {
      const chip = e.target.closest('.filter-chip');
      if (!chip) return;
      state.txFilter = chip.dataset.txFilter;
      renderRiwayatView();
    });
    document.getElementById('tx-list')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-open-receipt]');
      if (!btn) return;
      const txId = btn.dataset.openReceipt;
      const tx = state.transactions.find((t) => t.id_transaksi === txId);
      if (tx) openReceiptModal(tx);
    });

    // Produk search
    document.getElementById('produk-search-input')?.addEventListener('input', (e) => {
      state.produkSearchQuery = e.target.value;
      renderProdukTable();
    });

    // Receipt Modal actions
    const receiptModal = document.getElementById('receipt-modal');
    document.getElementById('close-receipt-btn')?.addEventListener('click', () => {
      if (receiptModal && receiptModal.open) receiptModal.close();
    });
    receiptModal?.addEventListener('click', (e) => {
      if (e.target === receiptModal) receiptModal.close();
    });
    document.getElementById('print-receipt-btn')?.addEventListener('click', printActiveReceipt);
    document.getElementById('whatsapp-receipt-btn')?.addEventListener('click', sendWhatsAppSummary);

    // Cashier Logout / Switch
    const handleLogout = () => {
      clearSession();
      openLoginModal();
    };
    document.getElementById('cashier-pill-btn')?.addEventListener('click', handleLogout);
    document.getElementById('mobile-cashier-btn')?.addEventListener('click', handleLogout);
    document.getElementById('logout-btn-settings')?.addEventListener('click', handleLogout);

    // PIN Login Form & Keypad
    document.getElementById('pin-login-form')?.addEventListener('submit', handlePinLoginSubmit);
    document.querySelector('.pin-keypad')?.addEventListener('click', (e) => {
      const keyBtn = e.target.closest('.pin-key');
      if (!keyBtn) return;
      const pinInput = document.getElementById('login-pin-input');
      if (!pinInput) return;

      const key = keyBtn.dataset.key;
      if (key === 'clear') {
        pinInput.value = '';
      } else if (key === 'backspace') {
        pinInput.value = pinInput.value.slice(0, -1);
      } else {
        pinInput.value += key;
      }
      pinInput.focus();
    });

    // Login modal GAS URL quick saver
    document.getElementById('login-fetch-gas-btn')?.addEventListener('click', async () => {
      const input = document.getElementById('login-gas-url');
      const url = (input?.value || '').trim();
      if (!isValidHttpUrl(url)) {
        showLoginError('Masukkan URL Web App Apps Script yang valid (https://...).');
        return;
      }
      state.gasUrl = url;
      localStorage.setItem(STORAGE_KEYS.GAS_URL, url);
      const ok = await fetchPublicStoreInfo();
      if (ok) {
        const errEl = document.getElementById('login-error-msg');
        if (errEl) errEl.hidden = true;
        showToast('URL Apps Script tersimpan. Masukkan Nama Kasir & PIN dari Sheet Pengaturan.', 'success');
      } else {
        showLoginError('URL tersimpan, namun gagal memeriksa endpoint Apps Script. Pastikan deployment aktif.');
      }
    });

    // Settings GAS form
    document.getElementById('gas-settings-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const input = document.getElementById('gas-url-input');
      const url = (input?.value || '').trim();

      if (!isValidHttpUrl(url)) {
        showToast('URL Web App Apps Script wajib valid (https://...).', 'error');
        return;
      }

      state.gasUrl = url;
      localStorage.setItem(STORAGE_KEYS.GAS_URL, url);
      const ok = await fetchInitialData({ silent: false });
      if (ok) {
        evaluateSessionGate();
      }
    });

    // Admin store profile settings, logo upload, voucher rules, & PIN change forms
    document.getElementById('store-settings-form')?.addEventListener('submit', handleSaveStoreSettings);
    const syncDemoStoreMenuDraft = () => {
      renderSettingsMenuPreview();
      const storeNameVal = (document.getElementById('setting-store-name-input')?.value || '').trim() || state.store.nama_toko;
      const storeAnimVal = (document.getElementById('setting-store-anim-select')?.value || 'store_shimmer').trim();
      const titleVal = (document.getElementById('setting-menu-title-input')?.value || '').trim();
      const subVal = (document.getElementById('setting-menu-subtitle-input')?.value || '').trim();
      const animVal = (document.getElementById('setting-menu-anim-select')?.value || 'float').trim();
      const draftStore = {
        ...state.store,
        nama_toko: storeNameVal,
        store_name_anim: storeAnimVal,
        store_name_size: clampInt(document.getElementById('setting-store-size-range')?.value, 15, 32, 20),
        menu_title: titleVal,
        menu_subtitle: subVal,
        menu_title_anim: animVal,
        menu_title_size: clampInt(document.getElementById('setting-menu-title-size-range')?.value, 15, 36, 22),
        menu_subtitle_size: clampInt(document.getElementById('setting-menu-subtitle-size-range')?.value, 11, 20, 13),
        menu_product_size: clampInt(document.getElementById('setting-product-font-size-range')?.value, 13, 24, 16),
      };
      if (state.mode === 'demo') {
        state.store = draftStore;
        try {
          localStorage.setItem(STORAGE_KEYS.DEMO_STORE, JSON.stringify(state.store));
        } catch { /* ignore */ }
        renderHeaderAndSettings();
        renderQrCodePreview();
      }
      broadcastStoreUpdate(draftStore);
    };
    [
      'setting-store-name-input',
      'setting-menu-title-input',
      'setting-menu-subtitle-input',
      'setting-store-size-range',
      'setting-menu-title-size-range',
      'setting-menu-subtitle-size-range',
      'setting-product-font-size-range',
    ].forEach((id) => {
      document.getElementById(id)?.addEventListener('input', syncDemoStoreMenuDraft);
    });
    document.getElementById('setting-menu-anim-select')?.addEventListener('change', syncDemoStoreMenuDraft);
    document.getElementById('setting-store-anim-select')?.addEventListener('change', syncDemoStoreMenuDraft);
    document.getElementById('reset-menu-font-btn')?.addEventListener('click', () => {
      const defaults = {
        'setting-store-size-range': 20,
        'setting-menu-title-size-range': 22,
        'setting-menu-subtitle-size-range': 13,
        'setting-product-font-size-range': 16,
      };
      Object.entries(defaults).forEach(([id, val]) => {
        const el = document.getElementById(id);
        if (el) el.value = String(val);
      });
      syncDemoStoreMenuDraft();
      showToast('Ukuran font dikembalikan ke standar.', 'info');
    });
    document.getElementById('setting-logo-input')?.addEventListener('input', (e) => {
      const val = e.target.value;
      renderLogoSettingsPreview(val);
      renderSettingsMenuPreview();
      if (state.mode === 'demo') {
        state.store.store_logo = val.trim();
        try {
          localStorage.setItem(STORAGE_KEYS.DEMO_STORE, JSON.stringify(state.store));
        } catch { /* ignore */ }
        renderHeaderAndSettings();
        broadcastStoreUpdate();
      }
    });
    document.getElementById('clear-store-logo-btn')?.addEventListener('click', () => {
      const inp = document.getElementById('setting-logo-input');
      const fileInp = document.getElementById('setting-logo-file');
      if (inp) inp.value = '';
      if (fileInp) fileInp.value = '';
      renderLogoSettingsPreview('');
      renderSettingsMenuPreview();
      if (state.mode === 'demo') {
        state.store.store_logo = '';
        try {
          localStorage.setItem(STORAGE_KEYS.DEMO_STORE, JSON.stringify(state.store));
        } catch { /* ignore */ }
        renderHeaderAndSettings();
        broadcastStoreUpdate();
      }
    });
    document.getElementById('setting-logo-file')?.addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        const dataUrl = await compressImageFileToDataUrl(file, 180, 180, 0.9, { preserveTransparency: true });
        const inp = document.getElementById('setting-logo-input');
        if (inp) inp.value = dataUrl;
        renderLogoSettingsPreview(dataUrl);
        renderSettingsMenuPreview();
        if (state.mode === 'demo') {
          state.store.store_logo = dataUrl;
          try {
            localStorage.setItem(STORAGE_KEYS.DEMO_STORE, JSON.stringify(state.store));
          } catch { /* ignore */ }
          renderHeaderAndSettings();
          broadcastStoreUpdate();
          showToast('Logo PNG berhasil diterapkan!', 'success');
        } else {
          showToast('Logo PNG siap disimpan. Klik "Simpan Profil Toko".', 'info');
        }
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
    document.getElementById('pin-change-form')?.addEventListener('submit', handleChangePinSubmit);
    document.getElementById('voucher-settings-form')?.addEventListener('submit', handleSaveVoucherSettingsSubmit);
    document.getElementById('voucher-exp-mode')?.addEventListener('change', syncVoucherExpWrapVisibility);

    // Voucher code redeem (Desktop & Mobile)
    const bindVoucherApply = (inputId, btnId) => {
      const inp = document.getElementById(inputId);
      const btn = document.getElementById(btnId);
      btn?.addEventListener('click', () => {
        applyVoucherCode(inp?.value || '');
        if (inp) inp.value = '';
      });
      inp?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          applyVoucherCode(inp.value || '');
          inp.value = '';
        }
      });
    };
    bindVoucherApply('desktop-voucher-input', 'desktop-apply-voucher-btn');
    bindVoucherApply('mobile-voucher-input', 'mobile-apply-voucher-btn');

    ['desktop-applied-voucher-bar', 'mobile-applied-voucher-bar'].forEach((id) => {
      document.getElementById(id)?.addEventListener('click', (e) => {
        if (e.target.closest('[data-remove-voucher]')) {
          removeAppliedVoucher();
        }
      });
    });

    // Product Add / Edit Modal & Photo Upload
    const prodModal = document.getElementById('product-modal');
    document.getElementById('add-product-btn')?.addEventListener('click', () => openProductModal(null));
    document.getElementById('produk-table-body')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-edit-product]');
      if (!btn) return;
      const prod = state.products.find((p) => p.id === btn.dataset.editProduct);
      if (prod) openProductModal(prod);
    });
    document.getElementById('close-product-modal-btn')?.addEventListener('click', () => prodModal?.close());
    document.getElementById('cancel-product-btn')?.addEventListener('click', () => prodModal?.close());
    prodModal?.addEventListener('click', (e) => {
      if (e.target === prodModal) prodModal.close();
    });
    document.getElementById('prod-image-url')?.addEventListener('input', (e) => {
      updateProdPhotoPreview(e.target.value, document.getElementById('prod-cat-input')?.value);
    });
    document.getElementById('prod-cat-input')?.addEventListener('input', (e) => {
      updateProdPhotoPreview(document.getElementById('prod-image-url')?.value, e.target.value);
    });
    document.getElementById('prod-clear-photo-btn')?.addEventListener('click', () => {
      const urlInput = document.getElementById('prod-image-url');
      const fileInput = document.getElementById('prod-image-file');
      if (urlInput) urlInput.value = '';
      if (fileInput) fileInput.value = '';
      updateProdPhotoPreview('', document.getElementById('prod-cat-input')?.value);
    });
    document.getElementById('prod-image-file')?.addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        const dataUrl = await compressImageFileToDataUrl(file, 420, 420, 0.88);
        const urlInput = document.getElementById('prod-image-url');
        if (urlInput) urlInput.value = dataUrl;
        updateProdPhotoPreview(dataUrl, document.getElementById('prod-cat-input')?.value);
        showToast('Foto menu siap disimpan.', 'info');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
    document.getElementById('product-form')?.addEventListener('submit', handleSaveProductSubmit);

    // Modern Cash Drawer & ESC/POS Printer Integration
    bindCashDrawerEvents();

    // Barcode Scanner: HID Global Keyboard Wedge, Web Serial COM, Camera, & Beep
    bindBarcodeScannerEvents();

    // Online Orders, Ringtone, QR Code Generator, & Customer Self-Order Mode
    bindOnlineOrderAndCustomerEvents();
  }

  // ========================================================================
  // Online Orders, Ringtone Alert, QR Code Menu, & Customer Self-Order
  // ========================================================================

  const orderBroadcast = typeof BroadcastChannel !== 'undefined'
    ? new BroadcastChannel('pos_sheet_orders')
    : null;

  function unlockAudioContext() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtx) audioCtx = new AudioCtx();
      if (audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => {});
      }
    } catch {
      // Ignore
    }
  }

  function playSequenceWithBoost(notes, waveType = 'sawtooth', baseGain = 0.85, addHarmonic = true) {
    const output = getAudioOutputNode();
    if (!output) return;
    const now = audioCtx.currentTime;

    notes.forEach((n) => {
      const osc1 = audioCtx.createOscillator();
      const filter = audioCtx.createBiquadFilter();
      const g1 = audioCtx.createGain();
      osc1.type = n.wave || waveType;
      osc1.frequency.setValueAtTime(n.freq, now + n.start);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(4200, now + n.start);

      g1.gain.setValueAtTime(0.001, now + n.start);
      g1.gain.linearRampToValueAtTime(baseGain, now + n.start + 0.015);
      g1.gain.exponentialRampToValueAtTime(0.001, now + n.start + n.dur);

      osc1.connect(filter);
      filter.connect(g1);
      g1.connect(output);
      osc1.start(now + n.start);
      osc1.stop(now + n.start + n.dur + 0.03);

      if (addHarmonic) {
        const osc2 = audioCtx.createOscillator();
        const g2 = audioCtx.createGain();
        osc2.type = 'triangle';
        osc2.frequency.setValueAtTime(n.freq * 2, now + n.start);
        g2.gain.setValueAtTime(0.001, now + n.start);
        g2.gain.linearRampToValueAtTime(baseGain * 0.45, now + n.start + 0.015);
        g2.gain.exponentialRampToValueAtTime(0.001, now + n.start + n.dur * 0.85);
        osc2.connect(g2);
        g2.connect(output);
        osc2.start(now + n.start);
        osc2.stop(now + n.start + n.dur + 0.03);
      }
    });
  }

  function playCustomDataAudio(customObj) {
    if (!customObj || !customObj.dataUrl) return false;
    try {
      const audio = new Audio(customObj.dataUrl);
      audio.volume = Math.min(1, Math.max(0.1, state.soundVolume / 100));
      audio.play().catch(() => {});
      return true;
    } catch {
      return false;
    }
  }

  function playOrderRingtone() {
    if (!state.ringtoneEnabled) return;
    try {
      if (state.orderRingtonePreset === 'custom' && playCustomDataAudio(state.orderCustomAudio)) {
        return;
      }
      const preset = state.orderRingtonePreset || 'bell_loud';
      if (preset === 'siren_cashier') {
        playSequenceWithBoost([
          { freq: 1174.66, start: 0.00, dur: 0.14 },
          { freq: 1567.98, start: 0.14, dur: 0.14 },
          { freq: 1174.66, start: 0.30, dur: 0.14 },
          { freq: 1567.98, start: 0.44, dur: 0.18 },
          { freq: 1174.66, start: 0.72, dur: 0.14 },
          { freq: 1567.98, start: 0.86, dur: 0.24 },
        ], 'square', 0.65, false);
      } else if (preset === 'dingdong') {
        playSequenceWithBoost([
          { freq: 987.77, start: 0.00, dur: 0.32 },
          { freq: 783.99, start: 0.30, dur: 0.48 },
          { freq: 987.77, start: 0.88, dur: 0.32 },
          { freq: 783.99, start: 1.18, dur: 0.55 },
        ], 'triangle', 0.95, true);
      } else if (preset === 'melody_upbeat') {
        playSequenceWithBoost([
          { freq: 523.25, start: 0.00, dur: 0.13 },
          { freq: 659.25, start: 0.12, dur: 0.13 },
          { freq: 783.99, start: 0.24, dur: 0.13 },
          { freq: 987.77, start: 0.36, dur: 0.13 },
          { freq: 1046.50, start: 0.48, dur: 0.34 },
          { freq: 783.99, start: 0.88, dur: 0.14 },
          { freq: 1046.50, start: 1.02, dur: 0.42 },
        ], 'sawtooth', 0.82, true);
      } else {
        // bell_loud (default)
        playSequenceWithBoost([
          { freq: 783.99, start: 0.00, dur: 0.16 },
          { freq: 987.77, start: 0.14, dur: 0.16 },
          { freq: 1174.66, start: 0.28, dur: 0.18 },
          { freq: 1567.98, start: 0.44, dur: 0.38 },
          { freq: 783.99, start: 0.92, dur: 0.16 },
          { freq: 987.77, start: 1.06, dur: 0.16 },
          { freq: 1174.66, start: 1.20, dur: 0.18 },
          { freq: 1567.98, start: 1.36, dur: 0.45 },
        ], 'sawtooth', 0.88, true);
      }
    } catch {
      // Ignore Web Audio restriction if user has not interacted yet
    }
  }

  function playPaymentSuccessSound() {
    if (!state.ringtoneEnabled) return;
    try {
      if (state.paySoundPreset === 'custom' && playCustomDataAudio(state.payCustomAudio)) {
        return;
      }
      const preset = state.paySoundPreset || 'kaching';
      if (preset === 'chime_bright') {
        playSequenceWithBoost([
          { freq: 659.25, start: 0.00, dur: 0.13 },
          { freq: 987.77, start: 0.12, dur: 0.14 },
          { freq: 1318.51, start: 0.24, dur: 0.36 },
        ], 'triangle', 0.9, true);
      } else if (preset === 'bell_ting') {
        playSequenceWithBoost([
          { freq: 2093.00, start: 0.00, dur: 0.42 },
        ], 'triangle', 0.9, true);
      } else if (preset === 'fanfare') {
        playSequenceWithBoost([
          { freq: 523.25, start: 0.00, dur: 0.10 },
          { freq: 659.25, start: 0.09, dur: 0.10 },
          { freq: 783.99, start: 0.18, dur: 0.10 },
          { freq: 1046.50, start: 0.27, dur: 0.40 },
        ], 'sawtooth', 0.82, true);
      } else {
        // kaching (default: double metallic register ring)
        playSequenceWithBoost([
          { freq: 1318.51, start: 0.00, dur: 0.09, wave: 'square' },
          { freq: 2093.00, start: 0.08, dur: 0.38, wave: 'triangle' },
          { freq: 2637.02, start: 0.14, dur: 0.36, wave: 'sine' },
        ], 'triangle', 0.9, true);
      }
    } catch {
      // Ignore audio errors
    }
  }

  function startOrderRingtoneLoop() {
    if (!state.ringtoneEnabled) return;
    state.isRinging = true;
    playOrderRingtone();
    if (!state.ringtoneTimerId) {
      state.ringtoneTimerId = setInterval(() => {
        const hasNew = state.onlineOrders.some((o) => o.status === 'Baru');
        if (!hasNew || !state.ringtoneEnabled) {
          stopOrderRingtoneLoop();
          return;
        }
        playOrderRingtone();
      }, 4500);
    }
    updateRingtoneUI();
  }

  function stopOrderRingtoneLoop() {
    state.isRinging = false;
    if (state.ringtoneTimerId) {
      clearInterval(state.ringtoneTimerId);
      state.ringtoneTimerId = null;
    }
    updateRingtoneUI();
  }

  function updateRingtoneUI() {
    const banner = document.getElementById('ringtone-banner');
    const stopBtn = document.getElementById('stop-ringtone-btn');
    const toggleBtn = document.getElementById('ringtone-toggle-btn');
    const toggleLabel = document.getElementById('ringtone-toggle-label');
    const toggleIcon = toggleBtn?.querySelector('.material-symbols-outlined');
    const statusText = document.getElementById('ringtone-status-text');

    const newCount = state.onlineOrders.filter((o) => o.status === 'Baru').length;
    if (banner) banner.classList.toggle('is-ringing', state.isRinging && newCount > 0);
    if (stopBtn) stopBtn.hidden = !state.isRinging;
    if (toggleIcon) toggleIcon.textContent = state.ringtoneEnabled ? 'volume_up' : 'volume_off';
    if (toggleLabel) toggleLabel.textContent = `Dering: ${state.ringtoneEnabled ? 'Aktif' : 'Mati'}`;
    if (statusText) {
      statusText.textContent = newCount > 0
        ? `Ada ${newCount} pesanan online baru menunggu diproses!`
        : 'Nada dering aktif saat ada pesanan masuk dari HP/tablet pelanggan.';
    }

    const dBadge = document.getElementById('online-badge-desktop');
    const mBadge = document.getElementById('online-badge-mobile');
    [dBadge, mBadge].forEach((b) => {
      if (!b) return;
      b.hidden = newCount <= 0;
      b.textContent = newCount > 99 ? '99+' : String(newCount);
    });
  }

  function loadDemoOnlineOrders({ triggerRing = false } = {}) {
    let list = [];
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.DEMO_ONLINE_ORDERS);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) list = parsed;
      }
    } catch {
      list = [];
    }
    applyIncomingOnlineOrders(list, { triggerRing });
  }

  function saveDemoOnlineOrders() {
    try {
      localStorage.setItem(STORAGE_KEYS.DEMO_ONLINE_ORDERS, JSON.stringify(state.onlineOrders));
    } catch {
      // Ignore
    }
    if (orderBroadcast) {
      orderBroadcast.postMessage({ type: 'orders_updated' });
    }
  }

  function applyIncomingOnlineOrders(orders, { triggerRing = false } = {}) {
    const normalized = Array.isArray(orders) ? orders : [];
    const newlyArrived = [];

    normalized.forEach((ord) => {
      if (ord.id_pesanan && !state.knownOrderIds.has(ord.id_pesanan)) {
        state.knownOrderIds.add(ord.id_pesanan);
        if (state.hasInitializedOrders && ord.status === 'Baru') {
          newlyArrived.push(ord);
        }
      }
    });

    state.onlineOrders = normalized;
    state.hasInitializedOrders = true;

    const hasBaru = state.onlineOrders.some((o) => o.status === 'Baru');
    if (!hasBaru && state.isRinging) {
      stopOrderRingtoneLoop();
    }

    if (triggerRing && newlyArrived.length > 0 && !state.isCustomerMode) {
      const latest = newlyArrived[0];
      showToast(`Pesanan online baru dari ${latest.meja} (${latest.nama_pelanggan})!`, 'info');
      startOrderRingtoneLoop();
    }

    updateRingtoneUI();
    renderOnlineOrdersView();
  }

  async function fetchOnlineOrders({ silent = true } = {}) {
    if (state.isCustomerMode || !state.session) return;
    if (state.mode !== 'live' || !state.gasUrl) {
      loadDemoOnlineOrders({ triggerRing: true });
      return;
    }

    try {
      const url = new URL(buildGasGetUrl(state.gasUrl, 'getOnlineOrders'));
      if (activeAuthPin) url.searchParams.set('pin', activeAuthPin);
      const res = await fetch(url.toString(), { method: 'GET' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (data && data.status === 'success' && Array.isArray(data.orders)) {
        applyIncomingOnlineOrders(data.orders, { triggerRing: true });
        if (!silent) showToast('Daftar pesanan online diperbarui.', 'success');
      }
    } catch (err) {
      if (!silent) showToast(`Gagal cek pesanan online: ${err.message}`, 'error');
    }
  }

  async function updateOnlineOrderStatus(orderId, nextStatus, { silent = false } = {}) {
    const target = state.onlineOrders.find((o) => o.id_pesanan === orderId);
    if (target) target.status = nextStatus;

    if (state.mode === 'live' && state.gasUrl) {
      try {
        const res = await fetch(state.gasUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({
            action: 'updateOnlineOrderStatus',
            admin_pin: activeAuthPin,
            id_pesanan: orderId,
            status: nextStatus,
          }),
        });
        const data = await res.json();
        if (!data || data.status !== 'success') {
          throw new Error((data && data.message) || 'Gagal memperbarui status pesanan.');
        }
      } catch (err) {
        if (!silent) showToast(err.message, 'error');
      }
    } else {
      saveDemoOnlineOrders();
    }

    if (!state.onlineOrders.some((o) => o.status === 'Baru')) {
      stopOrderRingtoneLoop();
    }
    updateRingtoneUI();
    renderOnlineOrdersView();
  }

  async function loadOnlineOrderToCashierCart(orderId) {
    const order = state.onlineOrders.find((o) => o.id_pesanan === orderId);
    if (!order) return;

    stopOrderRingtoneLoop();

    let skipped = [];
    state.cart = {};
    (order.items || []).forEach((it) => {
      const prod = state.products.find((p) => p.id === it.id_produk);
      if (!prod || prod.stok <= 0) {
        skipped.push(it.nama_produk || it.id_produk);
        return;
      }
      state.cart[prod.id] = Math.min(prod.stok, Math.max(1, Number(it.qty || 1)));
    });

    state.activeOnlineOrderId = order.id_pesanan;
    state.discountValue = 0;
    state.cashReceived = 0;
    syncNumericInputs(true);

    await updateOnlineOrderStatus(order.id_pesanan, 'Diproses', { silent: true });

    renderProductsGrid();
    renderCartAll();
    switchView('kasir');

    if (skipped.length > 0) {
      showToast(`Pesanan ${order.meja} masuk ke Kasir (stok habis: ${skipped.join(', ')}).`, 'warning');
    } else {
      showToast(`Pesanan ${order.meja} (${order.nama_pelanggan}) siap dibayar di Kasir.`, 'success');
    }
  }

  function renderOnlineOrdersView() {
    const listEl = document.getElementById('online-orders-list');
    if (!listEl) return;

    document.querySelectorAll('#online-order-filters .filter-chip').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.orderFilter === state.onlineOrderFilter);
    });

    const filtered = state.onlineOrders.filter((o) => {
      if (state.onlineOrderFilter === 'Aktif') return o.status === 'Baru' || o.status === 'Diproses';
      if (state.onlineOrderFilter === 'Selesai') return o.status === 'Selesai' || o.status === 'Batal';
      return true;
    });

    if (filtered.length === 0) {
      listEl.innerHTML = `
        <div class="empty-state-card">
          <span class="material-symbols-outlined" style="font-size:36px;opacity:0.5;" aria-hidden="true">qr_code_scanner</span>
          <p style="margin:8px 0 0;font-weight:600;">Belum ada pesanan online</p>
          <p style="margin:4px 0 0;font-size:12px;">Bagikan QR Menu Meja di sebelah kanan agar pelanggan bisa memesan dari HP/tablet.</p>
        </div>
      `;
      return;
    }

    listEl.innerHTML = filtered.map((ord) => {
      const stLower = String(ord.status || 'Baru').toLowerCase();
      const statusCls = stLower === 'baru'
        ? 'is-baru'
        : stLower === 'diproses'
          ? 'is-diproses'
          : stLower === 'batal'
            ? 'is-batal'
            : 'is-selesai';

      const isActive = ord.status === 'Baru' || ord.status === 'Diproses';
      const summary = ord.ringkasan_item || (ord.items || []).map((it) => `${it.qty}x ${it.nama_produk}`).join(', ');

      return `
        <article class="order-card ${ord.status === 'Baru' ? 'is-new' : ''}">
          <div class="order-card-top">
            <div>
              <div class="order-badges">
                <strong class="tabular-nums">#${escapeHtml(ord.id_pesanan)}</strong>
                <span class="order-table-pill">${escapeHtml(ord.meja)}</span>
                <span class="order-status-pill ${statusCls}">${escapeHtml(ord.status)}</span>
              </div>
              <p class="tx-time-cashier tabular-nums" style="margin:4px 0 0;">
                ${escapeHtml(extractTimeHHMM(ord.waktu))} • Pemesan: <strong>${escapeHtml(ord.nama_pelanggan)}</strong>
              </p>
            </div>
            <span class="tx-amount tabular-nums">${formatRp(ord.total_bayar)}</span>
          </div>

          <p class="tx-items-summary" style="color:var(--on-surface);font-weight:500;">${escapeHtml(summary)}</p>
          ${ord.catatan ? `<div class="order-note-box">Catatan: ${escapeHtml(ord.catatan)}</div>` : ''}

          <div class="order-card-footer">
            <span class="field-label-muted">${ord.status === 'Baru' ? 'Menunggu konfirmasi kasir' : `Status: ${escapeHtml(ord.status)}`}</span>
            <div class="settings-btn-row">
              ${isActive ? `
                <button type="button" class="btn-danger-outline-pill" data-order-cancel="${escapeHtml(ord.id_pesanan)}">
                  <span>Tolak</span>
                </button>
                <button type="button" class="btn-primary-pill" data-order-load="${escapeHtml(ord.id_pesanan)}">
                  <span class="material-symbols-outlined" aria-hidden="true">point_of_sale</span>
                  <span>Masukkan ke Kasir</span>
                </button>
              ` : ''}
            </div>
          </div>
        </article>
      `;
    }).join('');
  }

  function buildCustomerMenuUrl() {
    const baseInput = document.getElementById('qr-base-url-input');
    const tableInput = document.getElementById('qr-table-input');
    const rawBase = (baseInput?.value || '').trim() || (window.location.origin + window.location.pathname);
    const meja = (tableInput?.value || '').trim() || 'Meja-01';

    try {
      const u = new URL(rawBase);
      u.searchParams.set('mode', 'order');
      u.searchParams.set('meja', meja);
      if (state.gasUrl) {
        u.searchParams.set('api', state.gasUrl);
      } else {
        if (state.store.nama_toko) u.searchParams.set('sn', state.store.nama_toko);
        if (state.store.store_name_anim) u.searchParams.set('sa', state.store.store_name_anim);
        if (state.store.store_name_size) u.searchParams.set('ss', String(state.store.store_name_size));
        if (state.store.menu_title) u.searchParams.set('mt', state.store.menu_title);
        if (state.store.menu_subtitle) u.searchParams.set('ms', state.store.menu_subtitle);
        if (state.store.menu_title_anim) u.searchParams.set('anim', state.store.menu_title_anim);
        if (state.store.menu_title_size) u.searchParams.set('ts', String(state.store.menu_title_size));
        if (state.store.menu_subtitle_size) u.searchParams.set('msz', String(state.store.menu_subtitle_size));
        if (state.store.menu_product_size) u.searchParams.set('ps', String(state.store.menu_product_size));
        if (isValidHttpUrl(state.store.store_logo)) u.searchParams.set('sl', state.store.store_logo);
      }
      return u.toString();
    } catch {
      return `${window.location.origin}${window.location.pathname}?mode=order&meja=${encodeURIComponent(meja)}`;
    }
  }

  function renderQrCodePreview() {
    const box = document.getElementById('qr-code-box');
    const caption = document.getElementById('qr-table-caption');
    const linkPreview = document.getElementById('qr-link-preview');
    const tableInput = document.getElementById('qr-table-input');
    if (!box) return;

    const meja = (tableInput?.value || '').trim() || 'Order-01';
    const targetUrl = buildCustomerMenuUrl();

    if (caption) caption.textContent = `KODE: ${meja}`;
    if (linkPreview) linkPreview.textContent = targetUrl;

    box.innerHTML = '';
    if (window.QRCode && typeof window.QRCode.toCanvas === 'function') {
      const canvas = document.createElement('canvas');
      window.QRCode.toCanvas(canvas, targetUrl, { width: 196, margin: 1 }, (err) => {
        if (err) {
          box.innerHTML = `<img src="https://api.qrserver.com/v1/create-qr-code/?size=196x196&data=${encodeURIComponent(targetUrl)}" alt="QR Menu ${escapeHtml(meja)}">`;
        } else {
          box.appendChild(canvas);
        }
      });
    } else {
      box.innerHTML = `<img src="https://api.qrserver.com/v1/create-qr-code/?size=196x196&data=${encodeURIComponent(targetUrl)}" alt="QR Menu ${escapeHtml(meja)}">`;
    }
  }

  function downloadQrCode() {
    const tableName = (document.getElementById('qr-table-input')?.value || 'Meja-01').trim();
    const canvas = document.querySelector('#qr-code-box canvas');
    if (canvas) {
      const link = document.createElement('a');
      link.download = `QR-Menu-${tableName}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
      return;
    }
    const img = document.querySelector('#qr-code-box img');
    if (img) {
      window.open(img.src, '_blank', 'noopener,noreferrer');
    }
  }

  function printQrCard() {
    const tableName = (document.getElementById('qr-table-input')?.value || 'Order-01').trim();
    const storeName = (state.store.nama_toko || 'Toko').toUpperCase();
    const canvas = document.querySelector('#qr-code-box canvas');
    const imgSrc = canvas ? canvas.toDataURL('image/png') : (document.querySelector('#qr-code-box img')?.src || '');
    if (!imgSrc) return;

    const printArea = document.getElementById('print-receipt-sheet');
    if (!printArea) return;
    printArea.innerHTML = `
      <div class="receipt-head">
        <p class="receipt-store-name">${escapeHtml(storeName)}</p>
        <p>SCAN UNTUK MEMESAN</p>
      </div>
      <div class="receipt-section" style="align-items:center;padding:10px 0;">
        <img src="${imgSrc}" alt="QR Katalog" style="width:42mm;height:42mm;">
        <p style="margin:6px 0 0;font-weight:700;font-size:13px;">${escapeHtml(tableName)}</p>
      </div>
      <p class="receipt-foot">Pesan langsung dari HP/Tablet Anda</p>
    `;
    window.print();
  }

  // ========================================================================
  // Customer Self-Order Mode (?mode=order)
  // ========================================================================

  function renderCustomerMenu() {
    const storeName = state.store.nama_toko || 'Toko';
    document.title = `Pesan — ${storeName}`;
    applyTypographyVars(document.getElementById('customer-order-shell'), state.store);

    const setEl = (id, text) => {
      const el = document.getElementById(id);
      if (el) el.textContent = text;
    };
    renderBrandLogoInto(document.getElementById('cust-brand-icon'), 'storefront');
    setEl('cust-store-name', storeName);
    applyStoreNameAnimation(document.getElementById('cust-store-name'), state.store.store_name_anim);
    setEl('cust-store-address', state.store.alamat || 'Pesan produk atau layanan dari HP/Tablet');
    setEl('cust-table-badge', state.custTable);

    const bannerEl = document.getElementById('cust-menu-banner');
    const titleEl = document.getElementById('cust-menu-title');
    const subEl = document.getElementById('cust-menu-subtitle');
    applyMenuBannerPresentation(
      bannerEl,
      titleEl,
      subEl,
      state.store.menu_title,
      state.store.menu_subtitle,
      state.store.menu_title_anim
    );

    // Categories
    const categories = getCategoriesWithCounts();
    if (!categories.some((c) => c.name === state.custCategory)) state.custCategory = 'Semua';
    const catEl = document.getElementById('cust-category-chips');
    if (catEl) {
      catEl.innerHTML = categories.map((cat) => `
        <button type="button" class="cat-chip ${cat.name === state.custCategory ? 'is-active' : ''}" data-cust-cat="${escapeHtml(cat.name)}">
          ${escapeHtml(cat.name)}
        </button>
      `).join('');
    }

    // Products
    const grid = document.getElementById('cust-product-grid');
    if (grid) {
      const q = state.custSearchQuery.trim().toLowerCase();
      const filtered = state.products.filter((p) => {
        const matchCat = state.custCategory === 'Semua' || p.kategori === state.custCategory;
        const matchQ = !q || p.nama.toLowerCase().includes(q) || p.kategori.toLowerCase().includes(q);
        return matchCat && matchQ;
      });
      grid.classList.toggle('is-dense', state.products.length >= 10 || filtered.length >= 10);

      if (filtered.length === 0) {
        grid.innerHTML = `<div class="empty-state-card"><p style="margin:0;font-weight:600;">Menu tidak ditemukan</p></div>`;
      } else {
        grid.innerHTML = filtered.map((p) => {
          const qty = state.custCart[p.id] || 0;
          const isOut = p.stok <= 0;
          const iconName = getCategoryIcon(p.kategori);
          const thumbContent = isValidImageSrc(p.gambar)
            ? `<img src="${escapeHtml(p.gambar)}" alt="${escapeHtml(p.nama)}" loading="lazy" onerror="this.style.display='none';this.nextElementSibling.style.display='inline-block';"><span class="material-symbols-outlined" style="display:none;" aria-hidden="true">${iconName}</span>`
            : `<span class="material-symbols-outlined" aria-hidden="true">${iconName}</span>`;

          const pr = getEffectiveProductPricing(p);
          const promoBadge = pr.isPromoActive ? '<span class="product-promo-badge">PROMO</span>' : '';
          const priceHtml = pr.isPromoActive
            ? `<div class="product-price-wrap"><span class="price-strike tabular-nums">${formatRp(pr.normalPrice)}</span><span class="product-price tabular-nums">${formatRp(pr.effectivePrice)}</span></div>`
            : `<span class="product-price tabular-nums">${formatRp(pr.effectivePrice)}</span>`;

          return `
            <div role="button" tabindex="${isOut ? '-1' : '0'}" data-cust-prod="${escapeHtml(p.id)}" class="product-card ${qty > 0 ? 'in-cart' : ''} ${isOut ? 'is-out' : ''}">
              <div class="product-card-top">
                <div class="product-thumb">
                  ${thumbContent}
                  ${isOut ? '<span class="product-stock-badge">Habis</span>' : ''}
                  ${promoBadge}
                  ${qty > 0 ? `<span class="product-qty-badge tabular-nums">${qty}x</span>` : ''}
                </div>
                <div>
                  <h3 class="product-name">${escapeHtml(p.nama)}</h3>
                  <p class="product-meta">${escapeHtml(p.kategori)}</p>
                </div>
              </div>
              <div class="product-card-bottom">
                ${priceHtml}
                <span class="product-add-btn" aria-hidden="true">
                  <span class="material-symbols-outlined">add</span>
                </span>
              </div>
            </div>
          `;
        }).join('');
      }
    }

    renderCustomerCart();
  }

  function renderCustomerCart() {
    const entries = [];
    Object.entries(state.custCart).forEach(([id, qty]) => {
      const p = state.products.find((item) => item.id === id);
      if (p && qty > 0) entries.push({ product: p, qty });
    });

    const totalItems = entries.reduce((s, e) => s + e.qty, 0);
    const totalPrice = entries.reduce((s, e) => s + getEffectiveProductPricing(e.product).effectivePrice * e.qty, 0);

    const setEl = (id, text) => {
      const el = document.getElementById(id);
      if (el) el.textContent = text;
    };
    setEl('cust-float-count', totalItems === 0 ? 'Belum ada item dipilih' : `${totalItems} item dipilih`);
    setEl('cust-float-total', formatRp(totalPrice));
    setEl('cust-float-cta-label', totalItems > 0 ? `Checkout (${totalItems})` : 'Checkout');
    setEl('cust-drawer-count', `${totalItems} item`);
    setEl('cust-drawer-total', formatRp(totalPrice));

    const floatBtn = document.getElementById('cust-floating-btn');
    if (floatBtn) floatBtn.disabled = totalItems === 0;

    const listEl = document.getElementById('cust-cart-items');
    if (listEl) {
      listEl.innerHTML = entries.length === 0
        ? '<p class="cart-empty-text">Pilih produk atau layanan terlebih dahulu</p>'
        : entries.map(({ product, qty }) => {
            const pr = getEffectiveProductPricing(product);
            const unitHtml = pr.isPromoActive
              ? `<span class="price-strike">${formatRp(pr.normalPrice)}</span> <strong>${formatRp(pr.effectivePrice)}</strong>`
              : `${formatRp(pr.effectivePrice)}`;
            return `
              <div class="cart-item-row">
                <div class="cart-item-info">
                  <p class="cart-item-name">${escapeHtml(product.nama)}</p>
                  <p class="cart-item-unit tabular-nums">${unitHtml}</p>
                </div>
                <div class="cart-item-controls">
                  <button type="button" class="qty-btn is-minus" data-cust-qty="dec" data-cust-id="${escapeHtml(product.id)}">
                    <span class="material-symbols-outlined" aria-hidden="true">remove</span>
                  </button>
                  <span class="qty-val tabular-nums">${qty}</span>
                  <button type="button" class="qty-btn is-plus" data-cust-qty="inc" data-cust-id="${escapeHtml(product.id)}" ${qty >= product.stok ? 'disabled' : ''}>
                    <span class="material-symbols-outlined" aria-hidden="true">add</span>
                  </button>
                  <span class="cart-item-subtotal tabular-nums">${formatRp(pr.effectivePrice * qty)}</span>
                </div>
              </div>
            `;
          }).join('');
    }

    const submitBtn = document.getElementById('cust-submit-btn');
    const submitLabel = document.getElementById('cust-submit-label');
    if (submitBtn) submitBtn.disabled = totalItems === 0 || state.custSubmitting;
    if (submitLabel) submitLabel.textContent = state.custSubmitting ? 'Mengirim Pesanan...' : `Checkout & Kirim (${formatRp(totalPrice)})`;
  }

  async function submitCustomerOrder(e) {
    e.preventDefault();
    if (state.custSubmitting) return;

    const entries = [];
    Object.entries(state.custCart).forEach(([id, qty]) => {
      const p = state.products.find((item) => item.id === id);
      if (p && qty > 0) entries.push({ product: p, qty });
    });
    if (entries.length === 0) return;

    const custName = (document.getElementById('cust-name-input')?.value || '').trim() || 'Pelanggan';
    const custTable = (document.getElementById('cust-table-input')?.value || '').trim() || state.custTable;
    const custNote = (document.getElementById('cust-note-input')?.value || '').trim();
    const totalBayar = entries.reduce((s, it) => s + getEffectiveProductPricing(it.product).effectivePrice * it.qty, 0);

    const itemsPayload = entries.map(({ product, qty }) => {
      const pr = getEffectiveProductPricing(product);
      return {
        id_produk: product.id,
        nama_produk: product.nama,
        qty,
        harga_normal: pr.normalPrice,
        harga_satuan: pr.effectivePrice,
        promo_hemat: pr.discountPerUnit * qty,
        subtotal_item: pr.effectivePrice * qty,
      };
    });

    state.custSubmitting = true;
    renderCustomerCart();

    try {
      let createdOrder;

      if (state.mode === 'live' && state.gasUrl) {
        const res = await fetch(state.gasUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({
            action: 'createOnlineOrder',
            meja: custTable,
            nama_pelanggan: custName,
            catatan: custNote,
            items: itemsPayload,
            total_bayar: totalBayar,
          }),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        if (!data || data.status !== 'success') {
          throw new Error((data && data.message) || 'Pesanan gagal dikirim.');
        }
        createdOrder = data.order;
      } else {
        await new Promise((r) => setTimeout(r, 300));
        const now = new Date();
        createdOrder = {
          id_pesanan: `ORD-${getTodayDateKey().replace(/-/g, '')}-${String(now.getTime()).slice(-4)}`,
          waktu: `${getTodayDateKey()} ${now.toTimeString().slice(0, 8)}`,
          meja: custTable,
          nama_pelanggan: custName,
          catatan: custNote,
          items: itemsPayload,
          ringkasan_item: itemsPayload.map((it) => `${it.qty}x ${it.nama_produk}`).join(', '),
          total_bayar: totalBayar,
          status: 'Baru',
        };
        loadDemoOnlineOrders({ triggerRing: false });
        state.onlineOrders.unshift(createdOrder);
        saveDemoOnlineOrders();
      }

      state.custCart = {};
      document.getElementById('cust-order-drawer')?.close();
      renderCustomerMenu();

      const desc = document.getElementById('cust-success-desc');
      const summary = document.getElementById('cust-success-summary');
      const payInfoBox = document.getElementById('cust-payment-info-box');
      if (desc) desc.textContent = `Nomor Pesanan: #${createdOrder.id_pesanan} • ${createdOrder.meja}`;
      if (summary) {
        summary.innerHTML = `
          <strong>${escapeHtml(createdOrder.nama_pelanggan)}</strong><br>
          ${escapeHtml(createdOrder.ringkasan_item)}<br>
          <strong>Total: ${formatRp(createdOrder.total_bayar)}</strong>
        `;
      }
      if (payInfoBox) {
        const hasQris = Boolean(String(state.store.qris_image || '').trim());
        const hasBank = Boolean(String(state.store.bank_account || '').trim() || String(state.store.bank_extra || '').trim());
        if (hasQris || hasBank) {
          payInfoBox.hidden = false;
          payInfoBox.innerHTML = `<strong>Pembayaran Non-Tunai (Opsional):</strong>`;
          if (hasQris) {
            const qrHolder = document.createElement('div');
            renderQrisVisualInto(qrHolder, state.store.qris_image, 150, false);
            payInfoBox.appendChild(qrHolder);
          }
          if (hasBank) {
            const bankDiv = document.createElement('div');
            bankDiv.innerHTML = `
              ${state.store.bank_name ? `<div><strong>${escapeHtml(state.store.bank_name)}</strong>: <span class="tabular-nums">${escapeHtml(state.store.bank_account)}</span> ${state.store.bank_holder ? `(a.n. ${escapeHtml(state.store.bank_holder)})` : ''}</div>` : ''}
              ${state.store.bank_extra ? `<div>${escapeHtml(state.store.bank_extra)}</div>` : ''}
            `;
            payInfoBox.appendChild(bankDiv);
          }
        } else {
          payInfoBox.hidden = true;
        }
      }
      document.getElementById('cust-success-modal')?.showModal();
    } catch (err) {
      showToast(`Gagal mengirim pesanan: ${err.message}`, 'error');
    } finally {
      state.custSubmitting = false;
      renderCustomerCart();
    }
  }

  function loadSoundPreferences() {
    try {
      const savedRing = localStorage.getItem(STORAGE_KEYS.RINGTONE_ENABLED);
      if (savedRing === '0') state.ringtoneEnabled = false;

      const savedVol = Number(localStorage.getItem(STORAGE_KEYS.SOUND_VOLUME));
      if (savedVol >= 30 && savedVol <= 200) state.soundVolume = savedVol;

      const savedOrderPreset = localStorage.getItem(STORAGE_KEYS.ORDER_RINGTONE_PRESET);
      if (savedOrderPreset) state.orderRingtonePreset = savedOrderPreset;

      const savedPayPreset = localStorage.getItem(STORAGE_KEYS.PAY_SOUND_PRESET);
      if (savedPayPreset) state.paySoundPreset = savedPayPreset;

      const rawOrderCustom = localStorage.getItem(STORAGE_KEYS.ORDER_CUSTOM_AUDIO);
      if (rawOrderCustom) state.orderCustomAudio = JSON.parse(rawOrderCustom);

      const rawPayCustom = localStorage.getItem(STORAGE_KEYS.PAY_CUSTOM_AUDIO);
      if (rawPayCustom) state.payCustomAudio = JSON.parse(rawPayCustom);
    } catch {
      // Ignore storage errors
    }

    syncSoundSettingsUI();
  }

  function syncSoundSettingsUI() {
    const volRange = document.getElementById('sound-volume-range');
    const volLabel = document.getElementById('sound-volume-label');
    if (volRange) volRange.value = String(state.soundVolume);
    if (volLabel) volLabel.textContent = `${state.soundVolume}%`;

    const orderSel = document.getElementById('order-ringtone-select');
    const paySel = document.getElementById('pay-sound-select');
    if (orderSel) orderSel.value = state.orderRingtonePreset;
    if (paySel) paySel.value = state.paySoundPreset;

    const orderNameEl = document.getElementById('order-custom-sound-name');
    const payNameEl = document.getElementById('pay-custom-sound-name');
    if (orderNameEl) {
      orderNameEl.textContent = state.orderRingtonePreset === 'custom' && state.orderCustomAudio
        ? `File aktif: ${state.orderCustomAudio.name}`
        : 'Menggunakan nada bawaan.';
    }
    if (payNameEl) {
      payNameEl.textContent = state.paySoundPreset === 'custom' && state.payCustomAudio
        ? `File aktif: ${state.payCustomAudio.name}`
        : 'Menggunakan nada bawaan.';
    }

    if (masterGainNode && audioCtx) {
      masterGainNode.gain.setValueAtTime(Math.max(0.2, (state.soundVolume / 100) * 1.35), audioCtx.currentTime);
    }
  }

  function readAudioFileToDataUrl(file) {
    return new Promise((resolve, reject) => {
      if (file.size > 1500000) {
        reject(new Error('Ukuran file audio maksimal 1.5 MB agar tersimpan di browser.'));
        return;
      }
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Gagal membaca file audio.'));
      reader.onload = () => resolve({ name: file.name, dataUrl: reader.result });
      reader.readAsDataURL(file);
    });
  }

  function bindOnlineOrderAndCustomerEvents() {
    loadSoundPreferences();
    updateRingtoneUI();

    window.addEventListener('storage', (e) => {
      if (state.isCustomerMode && state.mode === 'demo' && e.key === STORAGE_KEYS.DEMO_STORE && e.newValue) {
        try {
          state.store = { ...DEMO_STORE, ...JSON.parse(e.newValue), pin_kasir: '' };
          renderCustomerMenu();
        } catch { /* ignore */ }
      }
    });
    if (orderBroadcast) {
      orderBroadcast.addEventListener('message', (msg) => {
        if (msg?.data?.type === 'store_updated' && state.isCustomerMode && msg.data.store) {
          state.store = { ...state.store, ...msg.data.store, pin_kasir: '' };
          renderCustomerMenu();
        }
      });
    }

    // Volume & Preset Audio Settings
    document.getElementById('sound-volume-range')?.addEventListener('input', (e) => {
      state.soundVolume = Number(e.target.value) || 180;
      localStorage.setItem(STORAGE_KEYS.SOUND_VOLUME, String(state.soundVolume));
      syncSoundSettingsUI();
    });

    document.getElementById('order-ringtone-select')?.addEventListener('change', (e) => {
      state.orderRingtonePreset = e.target.value;
      localStorage.setItem(STORAGE_KEYS.ORDER_RINGTONE_PRESET, state.orderRingtonePreset);
      syncSoundSettingsUI();
      unlockAudioContext();
      playOrderRingtone();
    });

    document.getElementById('pay-sound-select')?.addEventListener('change', (e) => {
      state.paySoundPreset = e.target.value;
      localStorage.setItem(STORAGE_KEYS.PAY_SOUND_PRESET, state.paySoundPreset);
      syncSoundSettingsUI();
      unlockAudioContext();
      playPaymentSuccessSound();
    });

    document.getElementById('settings-test-order-sound')?.addEventListener('click', () => {
      unlockAudioContext();
      playOrderRingtone();
    });

    document.getElementById('settings-test-pay-sound')?.addEventListener('click', () => {
      unlockAudioContext();
      playPaymentSuccessSound();
    });

    document.getElementById('order-ringtone-file')?.addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        const audioObj = await readAudioFileToDataUrl(file);
        state.orderCustomAudio = audioObj;
        state.orderRingtonePreset = 'custom';
        localStorage.setItem(STORAGE_KEYS.ORDER_CUSTOM_AUDIO, JSON.stringify(audioObj));
        localStorage.setItem(STORAGE_KEYS.ORDER_RINGTONE_PRESET, 'custom');
        syncSoundSettingsUI();
        playOrderRingtone();
        showToast(`Nada pesanan diganti ke "${file.name}".`, 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    document.getElementById('pay-sound-file')?.addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        const audioObj = await readAudioFileToDataUrl(file);
        state.payCustomAudio = audioObj;
        state.paySoundPreset = 'custom';
        localStorage.setItem(STORAGE_KEYS.PAY_CUSTOM_AUDIO, JSON.stringify(audioObj));
        localStorage.setItem(STORAGE_KEYS.PAY_SOUND_PRESET, 'custom');
        syncSoundSettingsUI();
        playPaymentSuccessSound();
        showToast(`Nada bayar diganti ke "${file.name}".`, 'success');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    // Unlock audio on first user interaction
    ['pointerdown', 'keydown'].forEach((evt) => {
      document.addEventListener(evt, unlockAudioContext, { once: true });
    });

    // Ringtone controls
    document.getElementById('test-ringtone-btn')?.addEventListener('click', () => {
      unlockAudioContext();
      if (!state.ringtoneEnabled) {
        state.ringtoneEnabled = true;
        localStorage.setItem(STORAGE_KEYS.RINGTONE_ENABLED, '1');
        updateRingtoneUI();
      }
      playOrderRingtone();
      showToast('Memutar nada dering pesanan online...', 'info');
    });

    document.getElementById('stop-ringtone-btn')?.addEventListener('click', stopOrderRingtoneLoop);

    document.getElementById('ringtone-toggle-btn')?.addEventListener('click', () => {
      state.ringtoneEnabled = !state.ringtoneEnabled;
      try {
        localStorage.setItem(STORAGE_KEYS.RINGTONE_ENABLED, state.ringtoneEnabled ? '1' : '0');
      } catch {
        // Ignore
      }
      if (!state.ringtoneEnabled) stopOrderRingtoneLoop();
      updateRingtoneUI();
    });

    document.getElementById('refresh-orders-btn')?.addEventListener('click', () => fetchOnlineOrders({ silent: false }));

    // Order filter & actions
    document.getElementById('online-order-filters')?.addEventListener('click', (e) => {
      const chip = e.target.closest('.filter-chip');
      if (!chip) return;
      state.onlineOrderFilter = chip.dataset.orderFilter;
      renderOnlineOrdersView();
    });

    document.getElementById('online-orders-list')?.addEventListener('click', (e) => {
      const loadBtn = e.target.closest('[data-order-load]');
      if (loadBtn) {
        loadOnlineOrderToCashierCart(loadBtn.dataset.orderLoad);
        return;
      }
      const cancelBtn = e.target.closest('[data-order-cancel]');
      if (cancelBtn) {
        updateOnlineOrderStatus(cancelBtn.dataset.orderCancel, 'Batal');
      }
    });

    // QR Meja Generator
    const baseInput = document.getElementById('qr-base-url-input');
    if (baseInput && !baseInput.value) {
      baseInput.value = window.location.origin + window.location.pathname;
    }
    document.getElementById('qr-table-input')?.addEventListener('input', renderQrCodePreview);
    baseInput?.addEventListener('input', renderQrCodePreview);
    document.getElementById('download-qr-btn')?.addEventListener('click', downloadQrCode);
    document.getElementById('print-qr-btn')?.addEventListener('click', printQrCard);
    document.getElementById('open-customer-preview-btn')?.addEventListener('click', () => {
      window.open(buildCustomerMenuUrl(), '_blank', 'noopener');
    });

    // Real-time sync between browser tabs (Demo Mode)
    window.addEventListener('storage', (e) => {
      if (e.key === STORAGE_KEYS.DEMO_ONLINE_ORDERS && !state.isCustomerMode && state.mode === 'demo') {
        loadDemoOnlineOrders({ triggerRing: true });
      }
    });
    if (orderBroadcast) {
      orderBroadcast.onmessage = (msg) => {
        if (msg?.data?.type === 'orders_updated' && !state.isCustomerMode && state.mode === 'demo') {
          loadDemoOnlineOrders({ triggerRing: true });
        }
      };
    }

    // Customer Self-Order Events (?mode=order)
    document.getElementById('cust-search-input')?.addEventListener('input', (e) => {
      state.custSearchQuery = e.target.value;
      renderCustomerMenu();
    });
    document.getElementById('cust-category-chips')?.addEventListener('click', (e) => {
      const chip = e.target.closest('[data-cust-cat]');
      if (!chip) return;
      state.custCategory = chip.dataset.custCat;
      renderCustomerMenu();
    });
    document.getElementById('cust-product-grid')?.addEventListener('click', (e) => {
      const card = e.target.closest('[data-cust-prod]');
      if (!card) return;
      const id = card.dataset.custProd;
      const prod = state.products.find((p) => p.id === id);
      if (!prod || prod.stok <= 0) return;
      const cur = state.custCart[id] || 0;
      if (cur >= prod.stok) {
        showToast(`Stok ${prod.nama} tersisa ${prod.stok}.`, 'warning');
        return;
      }
      state.custCart[id] = cur + 1;
      renderCustomerMenu();
    });
    const custDrawer = document.getElementById('cust-order-drawer');
    document.getElementById('cust-floating-btn')?.addEventListener('click', () => {
      renderCustomerCart();
      custDrawer?.showModal();
    });
    document.getElementById('cust-close-drawer-btn')?.addEventListener('click', () => custDrawer?.close());
    custDrawer?.addEventListener('click', (e) => {
      if (e.target === custDrawer) custDrawer.close();
    });
    document.getElementById('cust-cart-items')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-cust-qty]');
      if (!btn) return;
      const id = btn.dataset.custId;
      const delta = btn.dataset.custQty === 'inc' ? 1 : -1;
      const prod = state.products.find((p) => p.id === id);
      if (!prod) return;
      const next = (state.custCart[id] || 0) + delta;
      if (next <= 0) delete state.custCart[id];
      else if (next <= prod.stok) state.custCart[id] = next;
      renderCustomerMenu();
    });
    document.getElementById('cust-order-form')?.addEventListener('submit', submitCustomerOrder);
    document.getElementById('cust-cancel-order-btn')?.addEventListener('click', () => {
      state.custCart = {};
      const noteInput = document.getElementById('cust-note-input');
      if (noteInput) noteInput.value = '';
      custDrawer?.close();
      renderCustomerMenu();
      showToast('Pesanan dibatalkan. Pilihan menu telah dikosongkan.', 'info');
    });
    document.getElementById('cust-order-again-btn')?.addEventListener('click', () => {
      document.getElementById('cust-success-modal')?.close();
    });
  }

  // ========================================================================
  // Barcode Scanner Engine (USB/BT HID, Web Serial COM, Camera, Web Audio Beep)
  // ========================================================================

  let audioCtx = null;
  let masterAudioNode = null;
  let masterGainNode = null;

  function getAudioOutputNode() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!audioCtx) audioCtx = new AudioCtx();
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    if (!masterAudioNode) {
      const compressor = audioCtx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-20, audioCtx.currentTime);
      compressor.knee.setValueAtTime(10, audioCtx.currentTime);
      compressor.ratio.setValueAtTime(12, audioCtx.currentTime);
      compressor.attack.setValueAtTime(0.003, audioCtx.currentTime);
      compressor.release.setValueAtTime(0.15, audioCtx.currentTime);

      const masterGain = audioCtx.createGain();
      const volBoost = Math.max(0.2, ((state.soundVolume || 180) / 100) * 1.35);
      masterGain.gain.setValueAtTime(volBoost, audioCtx.currentTime);

      compressor.connect(masterGain);
      masterGain.connect(audioCtx.destination);
      masterAudioNode = compressor;
      masterGainNode = masterGain;
    }
    return masterAudioNode;
  }

  function playBeep(type = 'ok') {
    if (!state.beepEnabled) return;
    try {
      const output = getAudioOutputNode();
      if (!output) return;

      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(output);

      if (type === 'ok') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(1850, now);
        gain.gain.setValueAtTime(0.35, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
        osc.start(now);
        osc.stop(now + 0.095);
      } else {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(360, now);
        osc.frequency.setValueAtTime(260, now + 0.09);
        gain.gain.setValueAtTime(0.4, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
        osc.start(now);
        osc.stop(now + 0.2);
      }
    } catch {
      // Ignore audio block errors
    }
  }

  function updateScannerStatusUI() {
    const pill = document.getElementById('scanner-status-pill');
    const pillText = document.getElementById('scanner-status-text');
    const settingsBadge = document.getElementById('settings-scanner-badge');
    const connectBtn = document.getElementById('connect-serial-btn');
    const disconnectBtn = document.getElementById('disconnect-serial-btn');

    if (pill && pillText) {
      pill.classList.toggle('is-serial', state.serialConnected);
      pillText.textContent = state.serialConnected ? 'Serial COM Aktif' : 'Scanner Siap';
    }
    if (settingsBadge) {
      settingsBadge.textContent = state.serialConnected
        ? 'Serial COM Terhubung + HID Aktif'
        : 'USB/BT HID Otomatis Aktif';
    }
    if (connectBtn) connectBtn.hidden = state.serialConnected;
    if (disconnectBtn) disconnectBtn.hidden = !state.serialConnected;

    const beepBtn = document.getElementById('beep-toggle-btn');
    const beepIcon = beepBtn?.querySelector('.material-symbols-outlined');
    const settingsBeepBtn = document.getElementById('settings-beep-toggle');
    const settingsBeepIcon = settingsBeepBtn?.querySelector('.material-symbols-outlined');
    const settingsBeepLabel = document.getElementById('settings-beep-label');

    if (beepBtn) beepBtn.classList.toggle('is-muted', !state.beepEnabled);
    if (beepIcon) beepIcon.textContent = state.beepEnabled ? 'volume_up' : 'volume_off';
    if (settingsBeepIcon) settingsBeepIcon.textContent = state.beepEnabled ? 'volume_up' : 'volume_off';
    if (settingsBeepLabel) settingsBeepLabel.textContent = `Suara Beep: ${state.beepEnabled ? 'Aktif' : 'Mati'}`;
  }

  function toggleBeepSetting() {
    state.beepEnabled = !state.beepEnabled;
    try {
      localStorage.setItem(STORAGE_KEYS.BEEP_ENABLED, state.beepEnabled ? '1' : '0');
    } catch {
      // Ignore
    }
    updateScannerStatusUI();
    if (state.beepEnabled) playBeep('ok');
  }

  function findProductByBarcode(code) {
    const clean = String(code || '').trim().toLowerCase();
    if (!clean) return null;
    return state.products.find((p) => p.id.trim().toLowerCase() === clean) || null;
  }

  function clearKasirSearchInputs() {
    state.searchQuery = '';
    const dSearch = document.getElementById('search-input-desktop');
    const mSearch = document.getElementById('search-input-mobile');
    if (dSearch) dSearch.value = '';
    if (mSearch) mSearch.value = '';
  }

  function handleScannedBarcode(rawCode, source = 'hid') {
    const code = String(rawCode || '').replace(/[\r\n\t]+/g, '').trim();
    if (!code) return;

    // 1. Jika di layar Pengaturan / Uji Scanner -> tampilkan hasil tes
    const testInput = document.getElementById('barcode-test-input');
    const testResult = document.getElementById('barcode-test-result');
    if (source === 'test' || (state.activeView === 'pengaturan' && document.activeElement === testInput)) {
      const matched = findProductByBarcode(code);
      if (testInput) testInput.value = '';
      if (testResult) {
        testResult.classList.remove('is-match', 'is-miss');
        if (matched) {
          testResult.classList.add('is-match');
          testResult.innerHTML = `<strong>Cocok!</strong> Kode <code>${escapeHtml(code)}</code> → <strong>${escapeHtml(matched.nama)}</strong> (${formatRp(matched.harga)}, Stok: ${matched.stok})`;
          playBeep('ok');
        } else {
          testResult.classList.add('is-miss');
          testResult.innerHTML = `<strong>Terbaca:</strong> <code>${escapeHtml(code)}</code> — belum ada produk dengan ID/SKU ini di tab Produk.`;
          playBeep('error');
        }
      }
      return;
    }

    // 2. Jika modal Tambah/Edit Produk sedang terbuka -> isi kolom ID/SKU
    const prodModal = document.getElementById('product-modal');
    if (prodModal && prodModal.open) {
      const idInput = document.getElementById('prod-id-input');
      const nameInput = document.getElementById('prod-name-input');
      if (idInput) {
        idInput.value = code;
        playBeep('ok');
        showToast(`Barcode terbaca ke ID/SKU: ${code}`, 'info');
        if (nameInput) nameInput.focus();
      }
      return;
    }

    // 3. Mode Kasir normal: cari produk berdasarkan ID/SKU
    const product = findProductByBarcode(code);
    if (!product) {
      playBeep('error');
      showToast(`Barcode / SKU "${code}" tidak ditemukan.`, 'warning');
      return;
    }

    if (product.stok <= 0) {
      playBeep('error');
      showToast(`Stok ${product.nama} habis.`, 'error');
      return;
    }

    const currentQty = state.cart[product.id] || 0;
    if (currentQty >= product.stok) {
      playBeep('error');
      showToast(`Stok ${product.nama} maksimal ${product.stok} pcs.`, 'warning');
      return;
    }

    if (state.activeView !== 'kasir') {
      switchView('kasir');
    }

    if (source === 'search-enter') {
      clearKasirSearchInputs();
    }

    addToCart(product.id);
    playBeep('ok');
    showToast(`Scan: ${product.nama} (+1)`, 'success');
  }

  async function connectSerialScanner() {
    if (!('serial' in navigator)) {
      showToast('Browser ini belum mendukung Web Serial API. Gunakan Chrome/Edge atau mode USB Keyboard.', 'warning');
      return;
    }

    try {
      const baudRate = Number(document.getElementById('serial-baud-select')?.value) || 9600;
      const port = await navigator.serial.requestPort();
      await port.open({ baudRate });

      state.serialPort = port;
      state.serialConnected = true;
      state.serialStopFlag = false;
      updateScannerStatusUI();
      showToast(`Mesin barcode Serial COM terhubung (${baudRate} bps).`, 'success');
      playBeep('ok');

      const decoder = new TextDecoderStream();
      const inputDone = port.readable.pipeTo(decoder.writable).catch(() => {});
      const reader = decoder.readable.getReader();
      state.serialReader = { reader, inputDone };

      let buffer = '';
      while (!state.serialStopFlag) {
        const { value, done } = await reader.read();
        if (done) break;
        if (value) {
          buffer += value;
          const lines = buffer.split(/[\r\n]+/);
          buffer = lines.pop() || '';
          lines.forEach((line) => {
            if (line.trim()) handleScannedBarcode(line.trim(), 'serial');
          });
        }
      }
    } catch (err) {
      if (err && err.name !== 'NotFoundError') {
        showToast(`Gagal koneksi Serial scanner: ${err.message}`, 'error');
      }
      await disconnectSerialScanner(true);
    }
  }

  async function disconnectSerialScanner(silent = false) {
    state.serialStopFlag = true;
    try {
      if (state.serialReader && state.serialReader.reader) {
        await state.serialReader.reader.cancel();
        await state.serialReader.inputDone;
      }
    } catch {
      // Ignore cancel error
    }
    try {
      if (state.serialPort) {
        await state.serialPort.close();
      }
    } catch {
      // Ignore close error
    }
    state.serialReader = null;
    state.serialPort = null;
    state.serialConnected = false;
    updateScannerStatusUI();
    if (!silent) {
      showToast('Koneksi Serial scanner diputuskan.', 'info');
    }
  }

  async function openCameraScanner() {
    const modal = document.getElementById('camera-scan-modal');
    const video = document.getElementById('camera-preview-video');
    const statusEl = document.getElementById('camera-scan-status');
    if (!modal || !video) return;

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      showToast('Kamera tidak tersedia pada browser/perangkat ini.', 'warning');
      return;
    }

    if (!('BarcodeDetector' in window)) {
      showToast('Browser ini belum mendukung deteksi barcode kamera langsung. Gunakan Chrome/Android terbaru atau scanner USB/Bluetooth.', 'warning');
      return;
    }

    modal.showModal();
    if (statusEl) statusEl.textContent = 'Menyalakan kamera...';

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      state.cameraStream = stream;
      video.srcObject = stream;
      await video.play();

      const detector = new window.BarcodeDetector({
        formats: ['ean_13', 'ean_8', 'code_128', 'code_39', 'upc_a', 'upc_e', 'qr_code'],
      });
      if (statusEl) statusEl.textContent = 'Arahkan barcode produk ke kamera...';

      const tick = async () => {
        if (!modal.open || !state.cameraStream) return;
        try {
          if (video.readyState >= 2) {
            const barcodes = await detector.detect(video);
            if (barcodes && barcodes.length > 0) {
              const raw = String(barcodes[0].rawValue || '').trim();
              const now = Date.now();
              if (raw && (raw !== state.lastCameraCode || now - state.lastCameraTime > 1500)) {
                state.lastCameraCode = raw;
                state.lastCameraTime = now;
                handleScannedBarcode(raw, 'camera');
                stopCameraScanner();
                return;
              }
            }
          }
        } catch {
          // Ignore single-frame detection errors
        }
        state.cameraRafId = requestAnimationFrame(tick);
      };
      state.cameraRafId = requestAnimationFrame(tick);
    } catch (err) {
      if (statusEl) statusEl.textContent = `Gagal mengakses kamera: ${err.message}`;
      showToast(`Kamera gagal dibuka: ${err.message}`, 'error');
    }
  }

  function stopCameraScanner() {
    if (state.cameraRafId) {
      cancelAnimationFrame(state.cameraRafId);
      state.cameraRafId = null;
    }
    if (state.cameraStream) {
      state.cameraStream.getTracks().forEach((t) => t.stop());
      state.cameraStream = null;
    }
    const video = document.getElementById('camera-preview-video');
    if (video) video.srcObject = null;
    const modal = document.getElementById('camera-scan-modal');
    if (modal && modal.open) modal.close();
  }

  function bindBarcodeScannerEvents() {
    // Load saved beep preference
    try {
      const savedBeep = localStorage.getItem(STORAGE_KEYS.BEEP_ENABLED);
      if (savedBeep === '0') state.beepEnabled = false;
    } catch {
      // Ignore
    }
    updateScannerStatusUI();

    document.getElementById('beep-toggle-btn')?.addEventListener('click', toggleBeepSetting);
    document.getElementById('settings-beep-toggle')?.addEventListener('click', toggleBeepSetting);
    document.getElementById('connect-serial-btn')?.addEventListener('click', connectSerialScanner);
    document.getElementById('disconnect-serial-btn')?.addEventListener('click', () => disconnectSerialScanner(false));

    document.getElementById('desktop-cam-scan-btn')?.addEventListener('click', openCameraScanner);
    document.getElementById('mobile-cam-scan-btn')?.addEventListener('click', openCameraScanner);
    document.getElementById('close-camera-modal-btn')?.addEventListener('click', stopCameraScanner);
    document.getElementById('camera-scan-modal')?.addEventListener('close', stopCameraScanner);
    document.getElementById('camera-scan-modal')?.addEventListener('click', (e) => {
      if (e.target.id === 'camera-scan-modal') stopCameraScanner();
    });

    // Global HID Keyboard-Wedge Scanner Listener
    let scanBuffer = '';
    let lastKeyTime = 0;
    let bufferResetTimer = null;

    document.addEventListener('keydown', (e) => {
      const loginOverlay = document.getElementById('pin-login-overlay');
      if (loginOverlay && !loginOverlay.hidden) return;

      const receiptModal = document.getElementById('receipt-modal');
      if (receiptModal && receiptModal.open) return;

      const camModal = document.getElementById('camera-scan-modal');
      if (camModal && camModal.open) return;

      const activeEl = document.activeElement;
      const activeId = activeEl ? activeEl.id : '';
      const isTextControl = activeEl && (
        activeEl.tagName === 'INPUT' ||
        activeEl.tagName === 'TEXTAREA' ||
        activeEl.tagName === 'SELECT' ||
        activeEl.isContentEditable
      );

      // Handle Enter inside dedicated search / test / SKU inputs
      if (isTextControl) {
        if (e.key === 'Enter') {
          if (activeId === 'search-input-desktop' || activeId === 'search-input-mobile') {
            const val = activeEl.value.trim();
            if (val) {
              e.preventDefault();
              handleScannedBarcode(val, 'search-enter');
            }
          } else if (activeId === 'barcode-test-input') {
            const val = activeEl.value.trim();
            if (val) {
              e.preventDefault();
              handleScannedBarcode(val, 'test');
            }
          } else if (activeId === 'prod-id-input') {
            // Prevent barcode scanner trailing Enter from submitting product form prematurely
            e.preventDefault();
            playBeep('ok');
            document.getElementById('prod-name-input')?.focus();
          }
        }
        return;
      }

      if (e.ctrlKey || e.metaKey || e.altKey) return;

      const now = Date.now();
      if (e.key === 'Enter' || e.key === 'Tab') {
        if (scanBuffer.length >= 3 && (now - lastKeyTime) < 120) {
          e.preventDefault();
          const code = scanBuffer;
          scanBuffer = '';
          clearTimeout(bufferResetTimer);
          handleScannedBarcode(code, 'hid');
        } else {
          scanBuffer = '';
        }
        return;
      }

      if (e.key.length === 1) {
        if (now - lastKeyTime > 85) {
          scanBuffer = '';
        }
        scanBuffer += e.key;
        lastKeyTime = now;
        clearTimeout(bufferResetTimer);
        bufferResetTimer = setTimeout(() => {
          scanBuffer = '';
        }, 200);
      }
    });
  }

  // ========================================================================
  // Initialization
  // ========================================================================

  async function fetchCustomerCatalog() {
    if (!state.gasUrl) {
      loadDemoModeData();
      return true;
    }

    try {
      let res = await fetch(buildGasGetUrl(state.gasUrl, 'getCustomerCatalog'), { method: 'GET' });
      let data = res.ok ? await res.json() : null;

      // Fallback kompatibilitas jika Code.gs lama belum di-deploy ulang
      if (!data || data.status !== 'success') {
        res = await fetch(buildGasGetUrl(state.gasUrl, 'getInitialData'), { method: 'GET' });
        data = res.ok ? await res.json() : null;
      }

      if (!data || data.status !== 'success') {
        throw new Error((data && data.message) || 'Gagal memuat katalog.');
      }

      state.mode = 'live';
      const s = data.store || {};
      state.store = {
        nama_toko: String(s.nama_toko || 'Toko').trim(),
        alamat: String(s.alamat || '').trim(),
        telepon: String(s.telepon || '').trim(),
        pin_kasir: '', // Jangan simpan PIN admin di mode pelanggan
        store_logo: String(s.store_logo || '').trim(),
        store_name_anim: String(s.store_name_anim || 'store_shimmer').trim(),
        store_name_size: clampInt(s.store_name_size, 15, 32, 20),
        menu_title: String(s.menu_title || 'Selamat Datang! Pilih Menu Favorit Anda').trim(),
        menu_subtitle: String(s.menu_subtitle || '').trim(),
        menu_title_anim: String(s.menu_title_anim || 'float').trim(),
        menu_title_size: clampInt(s.menu_title_size, 15, 36, 22),
        menu_subtitle_size: clampInt(s.menu_subtitle_size, 11, 20, 13),
        menu_product_size: clampInt(s.menu_product_size, 13, 24, 16),
        qris_image: String(s.qris_image || '').trim(),
        bank_name: String(s.bank_name || '').trim(),
        bank_account: String(s.bank_account || '').trim(),
        bank_holder: String(s.bank_holder || '').trim(),
        bank_extra: String(s.bank_extra || '').trim(),
      };
      state.products = (Array.isArray(data.products) ? data.products : []).map((p) => ({
        id: String(p.id || '').trim(),
        nama: String(p.nama || '').trim(),
        kategori: String(p.kategori || 'Umum').trim(),
        harga_modal: 0,
        harga: Number(p.harga || 0),
        harga_promo: Number(p.harga_promo || 0),
        promo_exp: String(p.promo_exp || '').trim(),
        voucher_aktif: Boolean(p.voucher_aktif),
        stok: Math.max(0, Number(p.stok || 0)),
        gambar: String(p.gambar || '').trim(),
      }));
      return true;
    } catch (err) {
      showToast(`Gagal memuat katalog: ${err.message}`, 'error');
      return false;
    }
  }

  async function init() {
    const urlParams = new URLSearchParams(window.location.search);
    const paramApi = urlParams.get('api');
    const paramMode = urlParams.get('mode');
    const paramMeja = urlParams.get('meja');

    state.isCustomerMode = paramMode === 'order';

    if (paramApi && isValidHttpUrl(paramApi)) {
      state.gasUrl = paramApi.trim();
      localStorage.setItem(STORAGE_KEYS.GAS_URL, state.gasUrl);
    } else {
      state.gasUrl = (localStorage.getItem(STORAGE_KEYS.GAS_URL) || DEFAULT_GAS_URL || '').trim();
    }

    // ISOLASI PENUH MODE PELANGGAN: hapus seluruh elemen Kasir/Admin dari DOM
    if (state.isCustomerMode) {
      ['app-shell', 'pin-login-overlay', 'mobile-cart-drawer', 'receipt-modal', 'product-modal', 'camera-scan-modal', 'qris-zoom-modal'].forEach((id) => {
        document.getElementById(id)?.remove();
      });

      if (paramMeja) {
        state.custTable = paramMeja.trim();
        const custTableInput = document.getElementById('cust-table-input');
        if (custTableInput) custTableInput.value = state.custTable;
      }

      bindOnlineOrderAndCustomerEvents();

      if (state.gasUrl) {
        await fetchCustomerCatalog();
        setInterval(async () => {
          if (!document.hidden && state.gasUrl) {
            const ok = await fetchCustomerCatalog();
            if (ok) renderCustomerMenu();
          }
        }, 15000);
      } else {
        let hasLocalDemoStore = false;
        try {
          hasLocalDemoStore = Boolean(localStorage.getItem(STORAGE_KEYS.DEMO_STORE));
        } catch { /* ignore */ }
        loadDemoModeData();
        state.store.pin_kasir = '';
        if (!hasLocalDemoStore) {
          const pAnim = urlParams.get('anim');
          const pStoreAnim = urlParams.get('sa');
          const pTitle = urlParams.get('mt');
          const pSub = urlParams.get('ms');
          const pStore = urlParams.get('sn');
          const pLogo = urlParams.get('sl');
          if (pAnim && VALID_MENU_ANIMS.includes(pAnim)) state.store.menu_title_anim = pAnim;
          if (pStoreAnim && VALID_STORE_ANIMS.includes(pStoreAnim)) state.store.store_name_anim = pStoreAnim;
          if (pTitle !== null) state.store.menu_title = pTitle;
          if (pSub !== null) state.store.menu_subtitle = pSub;
          if (pStore) state.store.nama_toko = pStore;
          if (pLogo && isValidHttpUrl(pLogo)) state.store.store_logo = pLogo;
          if (urlParams.get('ss')) state.store.store_name_size = clampInt(urlParams.get('ss'), 15, 32, 20);
          if (urlParams.get('ts')) state.store.menu_title_size = clampInt(urlParams.get('ts'), 15, 36, 22);
          if (urlParams.get('msz')) state.store.menu_subtitle_size = clampInt(urlParams.get('msz'), 11, 20, 13);
          if (urlParams.get('ps')) state.store.menu_product_size = clampInt(urlParams.get('ps'), 13, 24, 16);
        }
      }

      document.getElementById('customer-order-shell').hidden = false;
      renderCustomerMenu();
      return;
    }

    // MODE ADMIN KASIR: hapus shell pelanggan & pastikan app-shell terkunci sampai PIN terverifikasi ke Google Sheets
    document.getElementById('customer-order-shell')?.remove();
    document.getElementById('app-shell').hidden = true;
    clearSession();

    bindEvents();

    if (state.gasUrl) {
      await fetchPublicStoreInfo();
    } else {
      state.syncStatus = 'error';
    }

    switchView('kasir');
    evaluateSessionGate();

    // Poll online orders every 8s hanya setelah Admin Kasir login terverifikasi
    if (!state.orderPollTimerId) {
      state.orderPollTimerId = setInterval(() => {
        if (state.mode === 'live' && state.gasUrl && state.session && activeAuthPin) {
          fetchOnlineOrders({ silent: true });
        }
      }, 8000);
    }
  }

  // ========================================================================
  // Modern Cash Drawer & ESC/POS Printer Engine (WebUSB / Serial / BLE)
  // ========================================================================

  function buildCashDrawerKickBytes(pinMode = 'both') {
    const pin2 = [0x1B, 0x70, 0x00, 0x19, 0xFA];
    const pin5 = [0x1B, 0x70, 0x01, 0x19, 0xFA];
    if (pinMode === 'pin2') return new Uint8Array(pin2);
    if (pinMode === 'pin5') return new Uint8Array(pin5);
    return new Uint8Array([...pin2, ...pin5]);
  }

  function buildEscPosReceiptBytes(tx) {
    const width = state.paperSize === '80mm' ? 48 : 32;
    const padLine = (left, right) => {
      const l = String(left || '');
      const r = String(right || '');
      const space = Math.max(1, width - l.length - r.length);
      return l.slice(0, width - r.length - 1) + ' '.repeat(space) + r;
    };

    const lines = [];
    const storeName = (state.store.nama_toko || 'TOKO').toUpperCase();
    lines.push('\x1B\x40'); // Init printer
    lines.push('\x1B\x61\x01'); // Center
    lines.push('\x1B\x45\x01' + storeName + '\x1B\x45\x00');
    if (state.store.alamat) lines.push(state.store.alamat);
    if (state.store.telepon) lines.push(state.store.telepon);
    lines.push(`#${tx.id_transaksi}`);
    lines.push(`${formatReceiptDateTime(tx.waktu)} • ${tx.kasir || 'Kasir'}`);
    lines.push('-'.repeat(width));
    lines.push('\x1B\x61\x00'); // Left

    (tx.items || []).forEach((it) => {
      lines.push(padLine(`${it.qty}x ${it.nama_produk}`, formatPlainNum(it.subtotal_item)));
    });
    lines.push('-'.repeat(width));
    lines.push(padLine('Subtotal', formatPlainNum(tx.subtotal)));
    lines.push(padLine('Diskon', `-${formatPlainNum(tx.diskon)}`));
    lines.push('\x1B\x45\x01' + padLine('TOTAL', formatRp(tx.total_bayar)) + '\x1B\x45\x00');
    if (tx.metode_bayar === 'Tunai') {
      lines.push(padLine('Tunai', formatPlainNum(tx.uang_diterima)));
      lines.push(padLine('Kembali', formatPlainNum(tx.kembalian)));
    } else {
      lines.push(padLine(tx.metode_bayar, formatPlainNum(tx.total_bayar)));
      lines.push(padLine('Kembali', '0'));
    }
    lines.push('-'.repeat(width));
    lines.push('\x1B\x61\x01Terima kasih!\n\n\n');
    lines.push('\x1D\x56\x41\x00'); // Partial cut (ignored if printer has no cutter)

    const text = lines.join('\n');
    if (typeof TextEncoder !== 'undefined') {
      return new TextEncoder().encode(text);
    }
    const arr = new Uint8Array(text.length);
    for (let i = 0; i < text.length; i++) arr[i] = text.charCodeAt(i) & 0xff;
    return arr;
  }

  async function sendDrawerBytes(bytes) {
    if (state.drawerTransport === 'usb' && state.drawerUsbDevice) {
      await state.drawerUsbDevice.transferOut(state.drawerUsbEndpoint, bytes);
      return true;
    }

    if (state.drawerTransport === 'serial' && state.drawerSerialPort && state.drawerSerialPort.writable) {
      const writer = state.drawerSerialPort.writable.getWriter();
      try {
        await writer.write(bytes);
      } finally {
        writer.releaseLock();
      }
      return true;
    }

    if (state.drawerTransport === 'ble' && state.drawerBleChar) {
      const chunkSize = 20;
      for (let i = 0; i < bytes.length; i += chunkSize) {
        const chunk = bytes.slice(i, i + chunkSize);
        if (state.drawerBleChar.properties && state.drawerBleChar.properties.writeWithoutResponse) {
          await state.drawerBleChar.writeValueWithoutResponse(chunk);
        } else {
          await state.drawerBleChar.writeValue(chunk);
        }
      }
      return true;
    }

    return false;
  }

  async function openCashDrawer({ reason = 'manual' } = {}) {
    if (state.drawerTransport === 'none') {
      if (reason === 'manual') {
        showToast('Laci belum terhubung langsung. Hubungkan di Pengaturan (USB/Serial/BLE) atau gunakan Cetak Struk driver Windows.', 'info');
      }
      return false;
    }

    try {
      const kick = buildCashDrawerKickBytes(state.drawerPinMode);
      await sendDrawerBytes(kick);
      showToast('Perintah buka laci kasir dikirim!', 'success');
      return true;
    } catch (err) {
      showToast(`Gagal membuka laci kasir: ${err.message}`, 'error');
      return false;
    }
  }

  async function handlePostCheckoutHardware(tx) {
    if (state.drawerTransport === 'none') return;

    const shouldKick =
      state.drawerAutoMode === 'all' ||
      (state.drawerAutoMode === 'cash' && tx.metode_bayar === 'Tunai');

    try {
      if (state.drawerDirectPrint) {
        await sendDrawerBytes(buildEscPosReceiptBytes(tx));
      }
      if (shouldKick) {
        await sendDrawerBytes(buildCashDrawerKickBytes(state.drawerPinMode));
      }
    } catch (err) {
      showToast(`Perintah printer/laci gagal: ${err.message}`, 'warning');
    }
  }

  function updateDrawerStatusUI() {
    const badge = document.getElementById('drawer-conn-badge');
    const disBtn = document.getElementById('disconnect-drawer-btn');
    const usbBtn = document.getElementById('connect-drawer-usb-btn');
    const serBtn = document.getElementById('connect-drawer-serial-btn');
    const bleBtn = document.getElementById('connect-drawer-ble-btn');

    const connected = state.drawerTransport !== 'none';
    if (badge) {
      if (!connected) {
        badge.textContent = 'Mode Driver Printer OS';
      } else {
        const labelMap = { usb: 'USB (WebUSB)', serial: 'Serial / COM', ble: 'Bluetooth BLE' };
        badge.textContent = `${labelMap[state.drawerTransport] || 'Terhubung'}${state.drawerDeviceName ? ` • ${state.drawerDeviceName}` : ''}`;
      }
    }
    if (disBtn) disBtn.hidden = !connected;
    if (usbBtn) usbBtn.disabled = connected;
    if (serBtn) serBtn.disabled = connected;
    if (bleBtn) bleBtn.disabled = connected;
  }

  async function connectDrawerUsb() {
    if (!('usb' in navigator)) {
      showToast('Browser ini belum mendukung WebUSB. Gunakan Chrome/Edge atau mode Serial COM.', 'warning');
      return;
    }
    try {
      const device = await navigator.usb.requestDevice({ filters: [] });
      await device.open();
      if (device.configuration === null && device.configurations.length > 0) {
        await device.selectConfiguration(device.configurations[0].configurationValue);
      }

      let foundIface = null;
      let foundEp = null;
      for (const iface of device.configuration.interfaces) {
        for (const alt of iface.alternates) {
          const outEp = alt.endpoints.find((ep) => ep.direction === 'out' && ep.type === 'bulk');
          if (outEp) {
            foundIface = iface.interfaceNumber;
            foundEp = outEp.endpointNumber;
            break;
          }
        }
        if (foundEp !== null) break;
      }

      if (foundEp === null) {
        await device.close();
        throw new Error('Endpoint output printer/laci USB tidak ditemukan.');
      }

      await device.claimInterface(foundIface);
      state.drawerTransport = 'usb';
      state.drawerUsbDevice = device;
      state.drawerUsbEndpoint = foundEp;
      state.drawerDeviceName = device.productName || 'Printer/Laci USB';
      updateDrawerStatusUI();
      showToast(`Laci/Printer USB terhubung: ${state.drawerDeviceName}`, 'success');
    } catch (err) {
      if (err && err.name !== 'NotFoundError') {
        showToast(`Gagal koneksi WebUSB: ${err.message}`, 'error');
      }
    }
  }

  async function connectDrawerSerial() {
    if (!('serial' in navigator)) {
      showToast('Browser ini belum mendukung Web Serial API. Gunakan Chrome/Edge.', 'warning');
      return;
    }
    try {
      const baudRate = Number(document.getElementById('drawer-serial-baud')?.value) || 9600;
      const port = await navigator.serial.requestPort();
      await port.open({ baudRate });
      state.drawerTransport = 'serial';
      state.drawerSerialPort = port;
      state.drawerDeviceName = `COM (${baudRate} bps)`;
      updateDrawerStatusUI();
      showToast(`Laci/Printer Serial COM terhubung (${baudRate} bps).`, 'success');
    } catch (err) {
      if (err && err.name !== 'NotFoundError') {
        showToast(`Gagal koneksi Serial COM: ${err.message}`, 'error');
      }
    }
  }

  async function connectDrawerBle() {
    if (!('bluetooth' in navigator)) {
      showToast('Browser ini belum mendukung Web Bluetooth. Gunakan Chrome/Edge di desktop atau Android.', 'warning');
      return;
    }
    const PRINTER_SERVICES = [
      '000018f0-0000-1000-8000-00805f9b34fb',
      'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
      '49535343-fe7d-4ae5-8fa9-9fafd205e455',
      '0000ff00-0000-1000-8000-00805f9b34fb',
    ];
    try {
      const device = await navigator.bluetooth.requestDevice({
        acceptAllDevices: true,
        optionalServices: PRINTER_SERVICES,
      });
      const server = await device.gatt.connect();
      let writableChar = null;
      for (const svcUuid of PRINTER_SERVICES) {
        try {
          const svc = await server.getPrimaryService(svcUuid);
          const chars = await svc.getCharacteristics();
          const match = chars.find((c) => c.properties.write || c.properties.writeWithoutResponse);
          if (match) {
            writableChar = match;
            break;
          }
        } catch {
          // Try next service UUID
        }
      }
      if (!writableChar) {
        server.disconnect();
        throw new Error('Karakteristik tulis printer Bluetooth ESC/POS tidak ditemukan.');
      }
      state.drawerTransport = 'ble';
      state.drawerBleDevice = device;
      state.drawerBleChar = writableChar;
      state.drawerDeviceName = device.name || 'Printer Bluetooth';
      updateDrawerStatusUI();
      showToast(`Printer/Laci Bluetooth terhubung: ${state.drawerDeviceName}`, 'success');
    } catch (err) {
      if (err && err.name !== 'NotFoundError') {
        showToast(`Gagal koneksi Bluetooth BLE: ${err.message}`, 'error');
      }
    }
  }

  async function disconnectDrawer() {
    try {
      if (state.drawerUsbDevice) await state.drawerUsbDevice.close();
    } catch { /* ignore */ }
    try {
      if (state.drawerSerialPort) await state.drawerSerialPort.close();
    } catch { /* ignore */ }
    try {
      if (state.drawerBleDevice && state.drawerBleDevice.gatt?.connected) {
        state.drawerBleDevice.gatt.disconnect();
      }
    } catch { /* ignore */ }

    state.drawerTransport = 'none';
    state.drawerDeviceName = '';
    state.drawerUsbDevice = null;
    state.drawerSerialPort = null;
    state.drawerBleDevice = null;
    state.drawerBleChar = null;
    updateDrawerStatusUI();
    showToast('Koneksi laci kasir diputuskan.', 'info');
  }

  function bindCashDrawerEvents() {
    try {
      const savedPin = localStorage.getItem(STORAGE_KEYS.DRAWER_PIN_MODE);
      if (savedPin) state.drawerPinMode = savedPin;
      const savedAuto = localStorage.getItem(STORAGE_KEYS.DRAWER_AUTO_MODE);
      if (savedAuto) state.drawerAutoMode = savedAuto;
      const savedPrint = localStorage.getItem(STORAGE_KEYS.DRAWER_DIRECT_PRINT);
      if (savedPrint === '1') state.drawerDirectPrint = true;
      const savedPaper = localStorage.getItem(STORAGE_KEYS.PAPER_SIZE);
      if (savedPaper && PAPER_CONFIGS[savedPaper]) state.paperSize = savedPaper;
    } catch { /* ignore */ }

    applyPrintPaperConfig(state.paperSize);

    const handlePaperChange = (e) => {
      applyPrintPaperConfig(e.target.value);
      try {
        localStorage.setItem(STORAGE_KEYS.PAPER_SIZE, state.paperSize);
      } catch { /* ignore */ }
    };
    document.getElementById('receipt-paper-size-select')?.addEventListener('change', handlePaperChange);
    document.getElementById('settings-paper-size-select')?.addEventListener('change', handlePaperChange);

    const pinSel = document.getElementById('drawer-pin-select');
    const autoSel = document.getElementById('drawer-auto-mode');
    const printCheck = document.getElementById('drawer-direct-print-check');
    if (pinSel) pinSel.value = state.drawerPinMode;
    if (autoSel) autoSel.value = state.drawerAutoMode;
    if (printCheck) printCheck.checked = state.drawerDirectPrint;

    pinSel?.addEventListener('change', (e) => {
      state.drawerPinMode = e.target.value;
      localStorage.setItem(STORAGE_KEYS.DRAWER_PIN_MODE, state.drawerPinMode);
    });
    autoSel?.addEventListener('change', (e) => {
      state.drawerAutoMode = e.target.value;
      localStorage.setItem(STORAGE_KEYS.DRAWER_AUTO_MODE, state.drawerAutoMode);
    });
    printCheck?.addEventListener('change', (e) => {
      state.drawerDirectPrint = Boolean(e.target.checked);
      localStorage.setItem(STORAGE_KEYS.DRAWER_DIRECT_PRINT, state.drawerDirectPrint ? '1' : '0');
    });

    document.getElementById('connect-drawer-usb-btn')?.addEventListener('click', connectDrawerUsb);
    document.getElementById('connect-drawer-serial-btn')?.addEventListener('click', connectDrawerSerial);
    document.getElementById('connect-drawer-ble-btn')?.addEventListener('click', connectDrawerBle);
    document.getElementById('disconnect-drawer-btn')?.addEventListener('click', disconnectDrawer);
    document.getElementById('test-open-drawer-btn')?.addEventListener('click', () => openCashDrawer({ reason: 'manual' }));
    document.getElementById('quick-open-drawer-btn')?.addEventListener('click', () => openCashDrawer({ reason: 'manual' }));
    document.getElementById('mobile-open-drawer-btn')?.addEventListener('click', () => openCashDrawer({ reason: 'manual' }));

    // Digital Payment (QRIS & Rekening Bank)
    document.getElementById('payment-info-form')?.addEventListener('submit', handleSavePaymentInfoSubmit);
    document.getElementById('qris-image-input')?.addEventListener('input', (e) => {
      renderQrisVisualInto(document.getElementById('qris-settings-preview'), e.target.value, 76, true);
    });
    document.getElementById('clear-qris-btn')?.addEventListener('click', () => {
      const inp = document.getElementById('qris-image-input');
      const fileInp = document.getElementById('qris-image-file');
      if (inp) inp.value = '';
      if (fileInp) fileInp.value = '';
      renderQrisVisualInto(document.getElementById('qris-settings-preview'), '', 76, true);
    });
    document.getElementById('qris-image-file')?.addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        const dataUrl = await compressImageFileToDataUrl(file, 420, 420, 0.88);
        const inp = document.getElementById('qris-image-input');
        if (inp) inp.value = dataUrl;
        renderQrisVisualInto(document.getElementById('qris-settings-preview'), dataUrl, 76, true);
        showToast('Gambar QRIS siap disimpan. Klik "Simpan QRIS & Rekening".', 'info');
      } catch (err) {
        showToast(err.message, 'error');
      }
    });

    document.getElementById('desktop-zoom-qris-btn')?.addEventListener('click', openQrisZoomModal);
    document.getElementById('mobile-zoom-qris-btn')?.addEventListener('click', openQrisZoomModal);
    const zoomModal = document.getElementById('qris-zoom-modal');
    document.getElementById('close-qris-zoom-btn')?.addEventListener('click', () => zoomModal?.close());
    zoomModal?.addEventListener('click', (e) => {
      if (e.target === zoomModal) zoomModal.close();
    });

    // Copy bank account or navigate to Pengaturan from Transfer box
    ['desktop-transfer-info', 'mobile-transfer-info'].forEach((id) => {
      document.getElementById(id)?.addEventListener('click', (e) => {
        const copyBtn = e.target.closest('[data-copy-text]');
        if (copyBtn) {
          const text = copyBtn.dataset.copyText;
          if (navigator.clipboard) {
            navigator.clipboard.writeText(text)
              .then(() => showToast(`No. Rekening ${text} disalin!`, 'success'))
              .catch(() => showToast(`No. Rekening: ${text}`, 'info'));
          }
          return;
        }
        if (e.target.closest('[data-go-payment-settings]')) {
          document.getElementById('mobile-cart-drawer')?.close();
          switchView('pengaturan');
        }
      });
    });

    updateDrawerStatusUI();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
