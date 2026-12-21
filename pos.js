// ==========================================
// KO SOE LOVE PETS v8.7-p4 — POS TERMINAL ENGINE
// Supports Pyidaungsu Myanmar Unicode + EN/MM Language Switcher
// Includes Phase 2 (Shifts & Drawer) + Phase 3 (Suppliers & POs)
// + Phase 4 (Profit & P&L / OpEx & CapEx, Alerts, Delete Supplier/PO)
// ==========================================
const SUPABASE_URL = 'https://moggsrqzhygvavsdcanh.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1vZ2dzcnF6aHlndmF2c2RjYW5oIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQ0NzE0NzYsImV4cCI6MjExMDA0NzQ3Nn0.l8Et78xU1eo6f7UND-0ONHPPJfM_oJ-qEMyKUAZoPIU';

let staffToken = localStorage.getItem('kosoepets_staff_token_v75') || '';
let currentPosLang = localStorage.getItem('kosoepets_pos_lang') || 'en';
let supabaseClient = null;
let currentUser = null;
let userPermissions = {};

let products = [];
let stockMap = {};
let lowThreshold = 15;
let selectedCategory = 'ALL';
let posCart = [];
let salesHistory = [];
let stockMovements = [];
let shopProfile = {
    shop_name: 'Ko Soe Love Pets',
    shop_phone: '+95 9 262 597 117',
    shop_address: '',
    receipt_footer: 'Thank you for shopping with us!\nဝယ်ယူအားပေးမှုအတွက် ကျေးဇူးတင်ပါသည်'
};
let expiryWarnDays1 = 30;
let expiryWarnDays2 = 60;
let pendingSaleIdemKey = null;
let pendingRestockIdemKey = null;
let pendingPoReceiveIdemKey = null;
let currentShift = null;
let currentShiftSummary = null;
let shiftsHistory = [];

// Phase 3 State
let suppliersList = [];
let purchaseOrdersList = [];

// Phase 4 State
let lastPnlData = null;
let lastExpensesList = [];

// v8.8 Sync State
let posChannelsSubscribed = false;
let isLoadingSuppliersAndPos = false;
let v88AlertDismissedSig = '';
let v88CurrentAlertSig = '';

function makeIdempotencyKey(prefix) {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
        return `${prefix}_${window.crypto.randomUUID()}`;
    }
    return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function getExpiryTextStyle(expStr) {
    if (!expStr || !/^\d{4}-\d{2}-\d{2}$/.test(expStr)) return '';
    const diffDays = Math.ceil((new Date(expStr + 'T00:00:00').getTime() - new Date().setHours(0, 0, 0, 0)) / 86400000);
    if (diffDays <= 0) return 'color:#dc2626;font-weight:800;';
    if (diffDays <= expiryWarnDays1) return 'color:#ea580c;font-weight:800;';
    if (diffDays <= expiryWarnDays2) return 'color:#b45309;font-weight:700;';
    return '';
}

const posTranslations = {
    en: {
        pos_title: "Ko Soe Love Pets POS",
        tab_register: "Register",
        tab_restock: "Stock-In / Adjust",
        tab_history: "Sales & Ledger",
        btn_storefront: "Storefront",
        btn_logout: "Logout",
        login_heading: "POS Staff Sign In",
        login_sub: "Sign in with your Ko Soe Love Pets Admin or Sales Team account.",
        ph_username: "Username",
        ph_password: "Password",
        btn_open_pos: "Open POS Register",
        ph_search: "Scan barcode or search SKU (P00001) / Product Name...",
        cat_all: "All Items",
        cat_cats: "Cats",
        cat_dogs: "Dogs",
        cat_acc: "Accessories",
        cat_fish: "Fish",
        cat_bird: "Bird",
        cat_hamster: "Hamster",
        cat_turtle: "Turtle",
        current_receipt: "Current Receipt",
        btn_clear: "Clear",
        empty_cart: "Select items or scan SKU to start sale",
        lbl_channel: "Order Channel",
        opt_instore: "In-Store Walk-in",
        opt_viber: "Viber Paid Order",
        lbl_payment: "Payment Method",
        pay_cash: "Cash (MMK)",
        pay_bank: "Bank Transfer",
        lbl_discount: "Discount (MMK)",
        lbl_cash_received: "Cash Received (MMK)",
        ph_exact_cash: "Leave blank for exact",
        lbl_tx_ref: "Transfer Ref / Last 6 Digits",
        ph_cust_note: "Optional customer name / phone / delivery note...",
        lbl_subtotal: "Subtotal:",
        lbl_discount_line: "Discount:",
        lbl_grand_total: "Grand Total:",
        lbl_change: "Change Due:",
        btn_complete_sale: "Complete Sale & Print Receipt",
        restock_heading: "Inventory Stock-In & Count Adjustment",
        restock_sub: "Updates live website stock immediately and logs every change in the audit ledger.",
        btn_export_stock: "Export Current Stock (CSV)",
        th_product: "Product Name",
        th_category: "Category",
        th_price: "Price",
        th_stock: "Current Stock",
        th_status: "Status",
        th_action: "Action",
        kpi_sales: "Today's Completed Sales",
        kpi_rev: "Today's Revenue (MMK)",
        kpi_split: "In-Store vs. Viber Paid",
        kpi_low: "Low Stock Items",
        receipts_heading: "POS Receipts",
        btn_all_dates: "All Dates",
        btn_export_sales: "Export Sales Report (CSV)",
        th_receipt: "Receipt #",
        th_datetime: "Date / Time",
        th_channel: "Channel",
        th_payment: "Payment",
        th_total: "Grand Total",
        th_cashier: "Cashier",
        ledger_heading: "Stock Movement Ledger (Last 100 Movements)",
        th_time: "Time",
        th_type: "Type",
        th_change: "Change",
        th_before_after: "Before → After",
        th_note: "Ref / Note",
        th_staff: "Staff",
        modal_restock_title: "Update Stock",
        lbl_update_mode: "Update Mode",
        opt_add_stock: "Add Incoming Stock (+ Qty)",
        opt_set_stock: "Set Exact Physical Count (= Qty)",
        lbl_qty: "Quantity",
        lbl_reason: "Reason / Supplier Note",
        ph_restock_note: "e.g. New shipment from supplier",
        btn_save_stock: "Save Stock Update",
        badge_in: "In Stock",
        badge_low: "Low Stock",
        badge_out: "Out of Stock",
        btn_stock_in: "Stock-In / Adjust",
        btn_print: "Print",
        btn_void: "Void",
        btn_view_receipt: "View Receipt →",
        tab_shifts: "Shifts & Drawer",
        shift_open_heading: "Open Register Shift",
        shift_open_sub: "Enter your starting cash float before taking in-store payments.",
        lbl_opening_cash: "Opening Float Cash (MMK)",
        lbl_shift_open_note: "Opening Note (Optional)",
        btn_open_shift: "Open Shift",
        btn_print_z: "Print Z-Report",
        kpi_opening: "Opening Float",
        kpi_cash_sales: "Cash Sales",
        kpi_noncash_sales: "KBZ / Wave / Bank",
        kpi_expected_cash: "Expected Drawer Cash",
        shift_drawer_heading: "Cash Drawer Movement",
        lbl_move_type: "Movement Type",
        lbl_amount_mmk: "Amount (MMK)",
        lbl_reason_required: "Reason (Required)",
        btn_record_drawer: "Record Drawer Movement",
        shift_close_heading: "Close Shift & Reconcile",
        lbl_counted_cash: "Actual Counted Cash in Drawer (MMK)",
        lbl_close_note: "Closing Note (Optional)",
        btn_close_shift: "Close Shift & Save Count",
        shift_moves_heading: "Current Shift Drawer Movements",
        shift_history_heading: "Recent Shift History",
        tab_suppliers: "Suppliers & POs",
        kpi_sup_active: "Active Suppliers",
        kpi_po_open: "Open POs (Draft / Ordered)",
        kpi_po_received: "Received POs",
        kpi_po_landed: "Open PO Value (MMK)",
        po_heading: "Purchase Orders",
        po_sub: "Create supplier orders, track landed cost, and receive stock atomically.",
        btn_refresh: "Refresh",
        btn_new_po: "New PO",
        th_po_no: "PO #",
        th_supplier: "Supplier",
        th_subtotal: "Subtotal",
        th_freight: "Freight / Fees",
        th_landed_total: "Total Landed",
        th_expected: "Expected",
        sup_heading: "Suppliers Directory",
        btn_add_supplier: "Add Supplier",
        th_code: "Code",
        th_phone: "Phone",
        th_lead_time: "Lead (Days)",
        lbl_sup_active: "Active Supplier",
        btn_save_supplier: "Save Supplier",
        btn_create_po: "Create Purchase Order",
        modal_receive_po: "Receive Purchase Order (GRN)",
        btn_confirm_receive: "Confirm Receive & Add Stock",
        tab_pnl: "Profit & P&L",
        btn_alerts: "Alerts",
        btn_view_alerts: "View Alerts",
        btn_dismiss: "Dismiss"
    },
    mm: {
        pos_title: "ကိုစိုး Love Pets POS စနစ်",
        tab_register: "အရောင်းကောင်တာ",
        tab_restock: "ပစ္စည်းအဝင် / လက်ကျန်ပြင်ရန်",
        tab_history: "အရောင်းမှတ်တမ်း",
        btn_storefront: "ဆိုင်စာမျက်နှာ",
        btn_logout: "ထွက်ရန်",
        login_heading: "POS ဝန်ထမ်းအကောင့်ဝင်ရန်",
        login_sub: "Admin သို့မဟုတ် Sales Team အကောင့်ဖြင့် ဝင်ရောက်ပါ။",
        ph_username: "အသုံးပြုသူအမည် (Username)",
        ph_password: "စကားဝှက် (Password)",
        btn_open_pos: "POS စနစ်ဖွင့်မည်",
        ph_search: "SKU ကုဒ် (P00001) သို့မဟုတ် ပစ္စည်းအမည် ရိုက်ရှာပါ...",
        cat_all: "ပစ္စည်းအားလုံး",
        cat_cats: "ကြောင်ပစ္စည်း",
        cat_dogs: "ခွေးပစ္စည်း",
        cat_acc: "အသုံးအဆောင်",
        cat_fish: "ငါးပစ္စည်း",
        cat_bird: "ငှက်ပစ္စည်း",
        cat_hamster: "ဟမ်းစတား",
        cat_turtle: "လိပ်ပစ္စည်း",
        current_receipt: "လက်ရှိဘောက်ချာ",
        btn_clear: "ရှင်းလင်းမည်",
        empty_cart: "အရောင်းစတင်ရန် ပစ္စည်းရွေးချယ်ပါ သို့မဟုတ် SKU ရိုက်ထည့်ပါ",
        lbl_channel: "အရောင်းအမျိုးအစား",
        opt_instore: "ဆိုင်လာဝယ် (In-Store)",
        opt_viber: "Viber ငွေရှင်းပြီးအော်ဒါ",
        lbl_payment: "ငွေပေးချေမှုပုံစံ",
        pay_cash: "ငွေသား (Cash)",
        pay_bank: "ဘဏ်လွှဲ (Bank Transfer)",
        lbl_discount: "လျှော့စျေး (MMK)",
        lbl_cash_received: "လက်ခံရရှိငွေ (MMK)",
        ph_exact_cash: "အတိအကျဆိုလျှင် ဗလာထားပါ",
        lbl_tx_ref: "ငွေလွှဲပြေစာနံပါတ်",
        ph_cust_note: "ဝယ်သူအမည် / ဖုန်းနံပါတ် / မှတ်ချက်...",
        lbl_subtotal: "စုစုပေါင်း:",
        lbl_discount_line: "လျှော့စျေး:",
        lbl_grand_total: "ကျသင့်ငွေ:",
        lbl_change: "ပြန်အမ်းငွေ:",
        btn_complete_sale: "အရောင်းအတည်ပြုပြီး ဘောက်ချာထုတ်မည်",
        restock_heading: "ပစ္စည်းအဝင်ထည့်သွင်းခြင်းနှင့် လက်ကျန်ပြင်ဆင်ခြင်း",
        restock_sub: "ပြင်ဆင်လိုက်သည်နှင့် Website ပေါ်ရှိ လက်ကျန်စာရင်း ချက်ချင်းပြောင်းလဲပါမည်။",
        btn_export_stock: "လက်ကျန်စာရင်း (CSV) ထုတ်ယူရန်",
        th_product: "ပစ္စည်းအမည်",
        th_category: "အမျိုးအစား",
        th_price: "စျေးနှုန်း",
        th_stock: "လက်ကျန်အရေအတွက်",
        th_status: "အခြေအနေ",
        th_action: "လုပ်ဆောင်ချက်",
        kpi_sales: "ယနေ့အရောင်းအရေအတွက်",
        kpi_rev: "ယနေ့ရောင်းရငွေ (MMK)",
        kpi_split: "ဆိုင်ဝယ် / Viber အော်ဒါ",
        kpi_low: "လက်ကျန်နည်းပစ္စည်း",
        receipts_heading: "အရောင်းဘောက်ချာများ",
        btn_all_dates: "ရက်စွဲအားလုံး",
        btn_export_sales: "အရောင်းစာရင်း (CSV) ထုတ်ယူရန်",
        th_receipt: "ဘောက်ချာနံပါတ်",
        th_datetime: "ရက်စွဲ / အချိန်",
        th_channel: "အရောင်းလမ်းကြောင်း",
        th_payment: "ငွေချေစနစ်",
        th_total: "စုစုပေါင်းကျသင့်ငွေ",
        th_cashier: "အရောင်းဝန်ထမ်း",
        ledger_heading: "ပစ္စည်းအဝင်/အထွက် မှတ်တမ်း (နောက်ဆုံး ၁၀၀)",
        th_time: "အချိန်",
        th_type: "အမျိုးအစား",
        th_change: "အပြောင်းအလဲ",
        th_before_after: "ယခင် → ယခု",
        th_note: "မှတ်ချက်",
        th_staff: "ဝန်ထမ်း",
        modal_restock_title: "လက်ကျန်အရေအတွက် ပြင်ဆင်ရန်",
        lbl_update_mode: "ပြင်ဆင်မည့်ပုံစံ",
        opt_add_stock: "ပစ္စည်းအသစ်ထပ်ပေါင်းမည် (+ Qty)",
        opt_set_stock: "လက်ရှိအရေအတွက် အတိအကျသတ်မှတ်မည် (= Qty)",
        lbl_qty: "အရေအတွက်",
        lbl_reason: "အကြောင်းအရင်း / မှတ်ချက်",
        ph_restock_note: "ဥပမာ - ပစ္စည်းအသစ်ရောက်ရှိ",
        btn_save_stock: "သိမ်းဆည်းမည်",
        badge_in: "ပစ္စည်းရှိသည်",
        badge_low: "လက်ကျန်နည်း",
        badge_out: "ပစ္စည်းပြတ်",
        btn_stock_in: "အဝင်ထည့် / ပြင်ရန်",
        btn_print: "Print ထုတ်ရန်",
        btn_void: "ပယ်ဖျက်ရန်",
        btn_view_receipt: "ဘောက်ချာကြည့်ရန် →",
        tab_shifts: "Shift နှင့် ငွေအံဆွဲ",
        shift_open_heading: "Shift အသစ်ဖွင့်ရန်",
        shift_open_sub: "ဆိုင်ရောင်းချမှုမစမီ အစပျိုးငွေ (Opening Float) ထည့်သွင်းပါ။",
        lbl_opening_cash: "အစပျိုးငွေ / Float (MMK)",
        lbl_shift_open_note: "မှတ်ချက် (မထည့်လည်းရသည်)",
        btn_open_shift: "Shift ဖွင့်မည်",
        btn_print_z: "Z-Report ထုတ်ရန်",
        kpi_opening: "အစပျိုးငွေ",
        kpi_cash_sales: "ငွေသားအရောင်း",
        kpi_noncash_sales: "KBZ / Wave / ဘဏ်လွှဲ",
        kpi_expected_cash: "ရှိသင့်သောငွေသား",
        shift_drawer_heading: "ငွေအံဆွဲ အဝင်/အထွက်",
        lbl_move_type: "အမျိုးအစား",
        lbl_amount_mmk: "ပမာဏ (MMK)",
        lbl_reason_required: "အကြောင်းအရင်း (ထည့်ရမည်)",
        btn_record_drawer: "မှတ်တမ်းတင်မည်",
        shift_close_heading: "Shift ပိတ်ပြီး ငွေစာရင်းတိုက်ရန်",
        lbl_counted_cash: "အံဆွဲထဲရှိ အမှန်တကယ်ရေတွက်ငွေ (MMK)",
        lbl_close_note: "ပိတ်သိမ်းမှတ်ချက် (မထည့်လည်းရသည်)",
        btn_close_shift: "Shift ပိတ်ပြီး သိမ်းမည်",
        shift_moves_heading: "လက်ရှိ Shift ငွေအဝင်/အထွက်",
        shift_history_heading: "ယခင် Shift မှတ်တမ်းများ",
        tab_suppliers: "ပေးသွင်းသူနှင့် မှာယူမှုများ",
        kpi_sup_active: "ပေးသွင်းသူအရေအတွက်",
        kpi_po_open: "မပြီးသေးသော PO များ",
        kpi_po_received: "လက်ခံပြီး PO များ",
        kpi_po_landed: "Open PO တန်ဖိုး (MMK)",
        po_heading: "အမှာစာများ (Purchase Orders)",
        po_sub: "ပေးသွင်းသူအမှာစာဖွင့်ခြင်း၊ သယ်ယူခပေါင်းခြင်းနှင့် ပစ္စည်းလက်ခံခြင်း။",
        btn_refresh: "ပြန်လည်ရယူ",
        btn_new_po: "PO အသစ်",
        th_po_no: "PO နံပါတ်",
        th_supplier: "ပေးသွင်းသူ",
        th_subtotal: "ကုန်ကျသင့်ငွေ",
        th_freight: "သယ်ယူခ / အခြားစရိတ်",
        th_landed_total: "စုစုပေါင်းတန်ဖိုး",
        th_expected: "ရောက်မည့်ရက်",
        sup_heading: "ပေးသွင်းသူစာရင်း",
        btn_add_supplier: "ပေးသွင်းသူအသစ်",
        th_code: "ကုဒ်",
        th_phone: "ဖုန်း",
        th_lead_time: "ကြာချိန် (ရက်)",
        lbl_sup_active: "အသုံးပြုနေဆဲ",
        btn_save_supplier: "သိမ်းဆည်းမည်",
        btn_create_po: "PO ဖွင့်မည်",
        modal_receive_po: "ပစ္စည်းလက်ခံရန် (GRN)",
        btn_confirm_receive: "လက်ခံပြီး လက်ကျန်ထည့်မည်",
        tab_pnl: "အမြတ် / အရှုံး (P&L)",
        btn_alerts: "သတိပေးချက်",
        btn_view_alerts: "သတိပေးချက်ကြည့်ရန်",
        btn_dismiss: "ပိတ်မည်"
    }
};

function tPos(key) {
    return (posTranslations[currentPosLang] && posTranslations[currentPosLang][key]) || posTranslations.en[key] || key;
}

function switchPosLanguage() {
    const sel = document.getElementById('posLangSelect');
    if (sel) currentPosLang = sel.value;
    localStorage.setItem('kosoepets_pos_lang', currentPosLang);

    document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        if (posTranslations[currentPosLang][key]) {
            el.innerText = posTranslations[currentPosLang][key];
        }
    });
    document.querySelectorAll('[data-i18n-ph]').forEach(el => {
        const key = el.getAttribute('data-i18n-ph');
        if (posTranslations[currentPosLang][key]) {
            el.placeholder = posTranslations[currentPosLang][key];
        }
    });

    if (!currentUser) return;

    renderPosCatalog();
    renderPosCart();
    renderRestockTable();
    renderDashboardAlertsBadge();
    const histView = document.getElementById('posHistoryView');
    if (histView && !histView.classList.contains('hidden')) {
        fetchPosSalesHistory();
    }
    const supView = document.getElementById('posSuppliersView');
    if (supView && !supView.classList.contains('hidden')) {
        renderSuppliersTable();
        renderPurchaseOrdersTable();
    }
}

function initSupabase() {
    const headers = staffToken ? { 'x-staff-token': staffToken } : {};
    supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        global: { headers }
    });
}

initSupabase();

function showPosToast(msg) {
    const el = document.getElementById('posToast');
    if (!el) return;
    el.innerText = msg;
    el.classList.remove('hidden');
    setTimeout(() => el.classList.add('hidden'), 2600);
}

function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function hasPosPerm(code) {
    if (!currentUser) return false;
    if (currentUser.role === 'SUPER_ADMIN') return true;
    return Boolean(userPermissions && userPermissions[code]);
}

// ==========================================
// 1. AUTHENTICATION (Shares Storefront Session)
// ==========================================
function updateV88TopbarOffset() {
    const bar = document.getElementById('posTopbar');
    if (!bar) return;
    const isSticky = window.getComputedStyle(bar).position === 'sticky';
    const h = isSticky ? Math.ceil(bar.getBoundingClientRect().height) : 0;
    document.documentElement.style.setProperty('--v88-topbar-h', `${h}px`);
}

window.addEventListener('resize', updateV88TopbarOffset);

document.addEventListener('DOMContentLoaded', async () => {
    const topbarEl = document.getElementById('posTopbar');
    if (topbarEl && typeof ResizeObserver !== 'undefined') {
        new ResizeObserver(updateV88TopbarOffset).observe(topbarEl);
    }
    updateV88TopbarOffset();
    const langSel = document.getElementById('posLangSelect');
    if (langSel) langSel.value = currentPosLang;
    switchPosLanguage();

    document.getElementById('posSearchInput').addEventListener('input', renderPosCatalog);
    document.getElementById('posSearchInput').addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            handleBarcodeOrSkuEnter();
        }
    });

    if (staffToken) {
        const { data, error } = await supabaseClient.rpc('rpc_validate_session');
        if (!error && data && data.valid) {
            currentUser = data.user;
            userPermissions = data.permissions || {};
            await activatePosWorkspace();
            return;
        }
    }
    document.getElementById('posLoginGate').classList.remove('hidden');
});

async function posLogin() {
    const username = document.getElementById('posLoginUser').value.trim();
    const password = document.getElementById('posLoginPass').value.trim();
    const errEl = document.getElementById('posLoginError');
    const btn = document.getElementById('posLoginSubmitBtn');

    if (!username || !password) {
        errEl.innerText = currentPosLang === 'mm' ? 'အသုံးပြုသူအမည်နှင့် စကားဝှက် ထည့်သွင်းပါ။' : 'Please enter username and password.';
        return;
    }

    btn.disabled = true;
    errEl.innerText = '';
    try {
        const { data, error } = await supabaseClient.rpc('rpc_staff_login', {
            p_username: username,
            p_password: password,
            p_user_agent: navigator.userAgent
        });
        if (error || !data || !data.success) {
            if (data && data.code === 'ALREADY_LOGGED_IN') {
                errEl.innerText = currentPosLang === 'mm'
                    ? 'ဤအကောင့်သည် အခြားစက်တစ်ခုတွင် ဝင်ရောက်အသုံးပြုနေပါသည်။ ထိုစက်မှ Logout အရင်လုပ်ပါ။'
                    : 'Already logged in on another device. Please logout from the other device first.';
            } else {
                errEl.innerText = (data && data.error) ? data.error : (error ? error.message : 'Login failed.');
            }
            return;
        }
        staffToken = data.token;
        localStorage.setItem('kosoepets_staff_token_v75', staffToken);
        currentUser = data.user;
        userPermissions = data.permissions || {};
        initSupabase();
        await activatePosWorkspace();
    } finally {
        btn.disabled = false;
    }
}

async function posLogout() {
    if (staffToken) {
        try { await supabaseClient.rpc('rpc_staff_logout', { p_user_agent: navigator.userAgent }); } catch (_) {}
    }
    staffToken = '';
    localStorage.removeItem('kosoepets_staff_token_v75');
    currentUser = null;
    userPermissions = {};
    const navTabs = document.getElementById('posNavTabs');
    if (navTabs) {
        navTabs.classList.add('hidden');
        navTabs.hidden = true;
    }
    const alertBanner = document.getElementById('v88AlertBanner');
    if (alertBanner) alertBanner.hidden = true;
    v88AlertDismissedSig = '';
    location.reload();
}

async function activatePosWorkspace() {
    if (!hasPosPerm('pos.sell') && !hasPosPerm('pos.restock') && !hasPosPerm('pos.shift')) {
        if (staffToken) {
            try { await supabaseClient.rpc('rpc_staff_logout', { p_user_agent: navigator.userAgent }); } catch (_) {}
        }
        staffToken = '';
        localStorage.removeItem('kosoepets_staff_token_v75');
        currentUser = null;
        userPermissions = {};
        initSupabase();
        document.getElementById('posLoginError').innerHTML = currentPosLang === 'mm'
            ? 'ဤအကောင့်တွင် POS အသုံးပြုခွင့် (pos.sell / pos.restock) မပါဝင်ပါ။ <a href="index.html" style="color:#4f46e5;text-decoration:underline;">ပင်မစာမျက်နှာ (Storefront) သို့သွားရန်</a>'
            : 'This account has Storefront-only permissions (no POS access). <a href="index.html" style="color:#4f46e5;text-decoration:underline;">Go to Main Website</a>';
        return;
    }

    document.getElementById('posLoginGate').classList.add('hidden');
    const navTabs = document.getElementById('posNavTabs');
    if (navTabs) {
        navTabs.classList.remove('hidden');
        navTabs.hidden = false;
    }
    updateV88TopbarOffset();
    document.getElementById('posLogoutBtn').classList.remove('hidden');

    const chip = document.getElementById('posCashierChip');
    chip.classList.remove('hidden');
    chip.title = `${currentUser.display_name} (${currentUser.role})`;
    chip.innerHTML = `<i class="fa fa-user-check"></i> ${escapeHtml(currentUser.display_name)}`;

    document.getElementById('navRegisterBtn').classList.toggle('hidden', !hasPosPerm('pos.sell'));
    document.getElementById('navRestockBtn').classList.toggle('hidden', !hasPosPerm('pos.restock'));
    document.getElementById('navHistoryBtn').classList.toggle('hidden', !hasPosPerm('pos.history'));
    const navShiftsBtn = document.getElementById('navShiftsBtn');
    if (navShiftsBtn) navShiftsBtn.classList.toggle('hidden', !hasPosPerm('pos.shift') && !hasPosPerm('pos.sell') && !hasPosPerm('pos.history'));
    const navSuppliersBtn = document.getElementById('navSuppliersBtn');
    if (navSuppliersBtn) navSuppliersBtn.classList.toggle('hidden', !hasPosPerm('pos.restock') && !hasPosPerm('pos.po') && !hasPosPerm('pos.history'));
    const shiftChip = document.getElementById('posShiftChip');
    if (shiftChip) shiftChip.classList.remove('hidden');

    // Phase 4 UI toggles (null-safe for backward compatibility)
    const alertsChip = document.getElementById('posAlertsChip');
    if (alertsChip) alertsChip.classList.remove('hidden');
    const navPnlBtn = document.getElementById('navPnlBtn');
    if (navPnlBtn) {
        const canViewPnl = currentUser.role === 'SUPER_ADMIN' || currentUser.role === 'ADMIN' || hasPosPerm('pos.pnl');
        navPnlBtn.classList.toggle('hidden', !canViewPnl);
    }

    await refreshPosData();
    subscribeRealtimeStock();
    resetPosInactivityTimer();

    await loadActiveShift();
    if (hasPosPerm('pos.restock') || hasPosPerm('pos.po') || hasPosPerm('pos.history')) {
        loadSuppliersAndPos();
    }
    if (hasPosPerm('pos.sell')) {
        switchPosTab('register');
    } else if (hasPosPerm('pos.restock')) {
        switchPosTab('restock');
    } else {
        switchPosTab('shifts');
    }
}

function switchPosTab(tab) {
    ['navRegisterBtn', 'navRestockBtn', 'navHistoryBtn', 'navShiftsBtn', 'navSuppliersBtn', 'navPnlBtn'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.classList.remove('active');
    });
    document.getElementById('posRegisterView').classList.add('hidden');
    document.getElementById('posRestockView').classList.add('hidden');
    document.getElementById('posHistoryView').classList.add('hidden');
    const sv = document.getElementById('posShiftsView');
    if (sv) sv.classList.add('hidden');
    const supv = document.getElementById('posSuppliersView');
    if (supv) supv.classList.add('hidden');
    const pnlv = document.getElementById('posPnlView');
    if (pnlv) pnlv.classList.add('hidden');
    const mrb = document.getElementById('mobileReceiptBar');
    if (mrb) mrb.classList.toggle('hidden', tab !== 'register');

    if (tab === 'register') {
        document.getElementById('navRegisterBtn').classList.add('active');
        document.getElementById('posRegisterView').classList.remove('hidden');
        document.getElementById('posSearchInput').focus();
    } else if (tab === 'restock') {
        document.getElementById('navRestockBtn').classList.add('active');
        document.getElementById('posRestockView').classList.remove('hidden');
        renderRestockTable();
    } else if (tab === 'history') {
        document.getElementById('navHistoryBtn').classList.add('active');
        document.getElementById('posHistoryView').classList.remove('hidden');
        fetchPosSalesHistory();
        fetchStockMovements();
    } else if (tab === 'shifts') {
        const btn = document.getElementById('navShiftsBtn');
        if (btn) btn.classList.add('active');
        if (sv) sv.classList.remove('hidden');
        loadActiveShift();
        fetchShiftsHistory();
    } else if (tab === 'suppliers') {
        const btn = document.getElementById('navSuppliersBtn');
        if (btn) btn.classList.add('active');
        if (supv) supv.classList.remove('hidden');
        loadSuppliersAndPos();
    } else if (tab === 'pnl') {
        const btn = document.getElementById('navPnlBtn');
        if (btn) btn.classList.add('active');
        if (pnlv) pnlv.classList.remove('hidden');
        initPnlDefaultDates();
        loadPnlReport();
    }

    const tabIdMap = {
        register: 'navRegisterBtn',
        restock: 'navRestockBtn',
        history: 'navHistoryBtn',
        shifts: 'navShiftsBtn',
        suppliers: 'navSuppliersBtn',
        pnl: 'navPnlBtn'
    };
    const activeTabBtn = document.getElementById(tabIdMap[tab]);
    if (activeTabBtn && typeof activeTabBtn.scrollIntoView === 'function') {
        activeTabBtn.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
    }
    updateV88TopbarOffset();
}

// ==========================================
// 2. DATA LOADING & REALTIME SYNC
// ==========================================
async function refreshPosData() {
    const [settingsRes, prodRes, stockRes] = await Promise.all([
        supabaseClient
            .from('store_settings')
            .select('stock_low_threshold, shop_name, shop_address, shop_phone, receipt_footer, expiry_warn_days_1, expiry_warn_days_2')
            .eq('id', 1)
            .single(),
        supabaseClient
            .from('products')
            .select('id, created_at, type, category, name, price, exp, img, specs, is_available, updated_by, updated_at, sku, is_deleted, deleted_by, deleted_at, barcode, show_in_pos, base_unit_name')
            .order('sku', { ascending: true }),
        supabaseClient.from('product_stock').select('*')
    ]);

    if (settingsRes.data) {
        if (settingsRes.data.stock_low_threshold) {
            lowThreshold = Number(settingsRes.data.stock_low_threshold);
            document.getElementById('kpiLowThresh').innerText = lowThreshold;
        }
        shopProfile = {
            shop_name: settingsRes.data.shop_name || 'Ko Soe Love Pets',
            shop_phone: settingsRes.data.shop_phone || '',
            shop_address: settingsRes.data.shop_address || '',
            receipt_footer: settingsRes.data.receipt_footer || ''
        };
        if (settingsRes.data.expiry_warn_days_1) expiryWarnDays1 = Number(settingsRes.data.expiry_warn_days_1);
        if (settingsRes.data.expiry_warn_days_2) expiryWarnDays2 = Number(settingsRes.data.expiry_warn_days_2);
    }

    if (prodRes.error) {
        console.error('Products load failed:', prodRes.error);
        showPosToast('Products error: ' + prodRes.error.message);
    }

    products = prodRes.data || [];
    const nextMap = {};
    for (const row of stockRes.data || []) {
        if (row.product_sku) {
            nextMap[String(row.product_sku).trim().toUpperCase()] = row;
        }
    }
    stockMap = nextMap;

    renderPosCatalog();
    renderRestockTable();
    updateKpiStrip();
    renderDashboardAlertsBadge();
    if (currentUser && (hasPosPerm('pos.restock') || hasPosPerm('pos.po') || hasPosPerm('pos.history'))) {
        loadSuppliersAndPos();
    }
}

function subscribeRealtimeStock() {
    if (posChannelsSubscribed || !supabaseClient) return;
    posChannelsSubscribed = true;

    supabaseClient.channel('pos:live_sync_v88')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'product_stock' }, () => {
            refreshPosData();
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'products' }, () => {
            refreshPosData();
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'store_settings' }, () => {
            refreshPosData();
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'purchase_orders' }, () => {
            if (currentUser && (hasPosPerm('pos.restock') || hasPosPerm('pos.po') || hasPosPerm('pos.history'))) {
                loadSuppliersAndPos();
            }
        })
        .subscribe();
}

function getStockForProduct(prod) {
    if (prod.is_available === false) {
        return { qty: 0, status: 'OUT_OF_STOCK' };
    }
    const sku = prod.sku ? String(prod.sku).trim().toUpperCase() : '';
    const rec = sku ? stockMap[sku] : null;
    if (!rec) return { qty: 0, status: 'OUT_OF_STOCK' };

    const qty = Number(rec.stock_qty || 0);
    let status = 'IN_STOCK';
    if (qty <= 0) status = 'OUT_OF_STOCK';
    else if (qty <= lowThreshold) status = 'LOW_STOCK';
    return { qty, status };
}

// ==========================================
// 3. CATALOG TILE GRID & SKU BARCODE SCANNER
// ==========================================
function setPosCategory(cat, btnEl) {
    selectedCategory = cat;
    document.querySelectorAll('.cat-pill').forEach(b => b.classList.remove('active'));
    btnEl.classList.add('active');
    renderPosCatalog();
}

function renderPosCatalog() {
    const grid = document.getElementById('posProductGrid');
    if (!grid) return;
    const q = document.getElementById('posSearchInput').value.toLowerCase().trim();

    let list = products.filter(p => {
        if (p.show_in_pos === false) return false;
        if (selectedCategory !== 'ALL' && p.type !== selectedCategory) return false;
        if (!q) return true;
        return (
            (p.sku && p.sku.toLowerCase().includes(q)) ||
            (p.barcode && String(p.barcode).toLowerCase().includes(q)) ||
            (p.name && p.name.toLowerCase().includes(q)) ||
            (p.category && p.category.toLowerCase().includes(q))
        );
    });

    if (list.length === 0) {
        grid.innerHTML = `<p style="grid-column:1/-1; text-align:center; color:#64748b; padding:30px;">${currentPosLang === 'mm' ? 'ကိုက်ညီသော ပစ္စည်းမတွေ့ပါ။' : 'No matching products found.'}</p>`;
        return;
    }

    grid.innerHTML = list.map(p => {
        const isDeleted = Boolean(p.is_deleted);
        const st = getStockForProduct(p);
        const disabled = isDeleted || st.status === 'OUT_OF_STOCK' || !p.sku;
        const badgeClass = isDeleted ? 'out' : (st.status === 'IN_STOCK' ? 'in' : (st.status === 'LOW_STOCK' ? 'low' : 'out'));
        const badgeText = isDeleted
            ? '[Deleted]'
            : (st.status === 'OUT_OF_STOCK' ? (currentPosLang === 'mm' ? 'ပြတ် (0)' : 'Out (0)') : (currentPosLang === 'mm' ? `ကျန်: ${st.qty}` : `Stock: ${st.qty}`));

        const expDisplay = (p.exp !== null && p.exp !== undefined && String(p.exp).trim() !== '')
            ? String(p.exp).trim()
            : 'N/A';

        return `
            <div class="pos-item-tile ${disabled ? 'disabled' : ''}" style="${isDeleted ? 'opacity:0.45; background:#fef2f2;' : ''}" onclick="${disabled ? '' : `addPosCartItem(${p.id})`}">
                <div>
                    <div class="pos-tile-top">
                        <span class="sku-tag">${escapeHtml(p.sku || 'NO-SKU')}</span>
                        <span class="stock-badge ${badgeClass}">${badgeText}</span>
                    </div>
                    <img src="${escapeHtml(p.img || '')}" class="pos-tile-img" onerror="this.style.display='none'">
                    <div class="pos-tile-name">${escapeHtml(p.name)}${isDeleted ? `<br><small style="color:#dc2626; font-weight:800;">(@${escapeHtml(p.deleted_by || 'admin')})</small>` : ''}</div>
                </div>
                <div class="pos-tile-bottom">
                    <div class="pos-tile-price">${Number(p.price).toLocaleString()} MMK</div>
                    <div class="pos-tile-exp" style="${getExpiryTextStyle(expDisplay)}">Exp: ${escapeHtml(expDisplay)}</div>
                </div>
            </div>
        `;
    }).join('');
}

function handleBarcodeOrSkuEnter() {
    const input = document.getElementById('posSearchInput');
    const code = input.value.trim().toUpperCase();
    if (!code) return;

    const exact = products.find(p =>
        !p.is_deleted &&
        p.show_in_pos !== false && (
            (p.sku && p.sku.toUpperCase() === code) ||
            (p.barcode && String(p.barcode).trim().toUpperCase() === code)
        )
    );
    if (exact) {
        addPosCartItem(exact.id);
        input.value = '';
        renderPosCatalog();
    }
}

// ==========================================
// 4. POS CART & ATOMIC CHECKOUT
// ==========================================
function addPosCartItem(productId) {
    const prod = products.find(p => Number(p.id) === Number(productId));
    if (!prod) return;
    if (prod.is_deleted) {
        alert(currentPosLang === 'mm' ? 'ဤပစ္စည်းကို ဖျက်ထားပြီးဖြစ်ပါသည်။' : 'This product has been deleted and cannot be sold.');
        return;
    }

    const st = getStockForProduct(prod);
    if (st.status === 'OUT_OF_STOCK') {
        alert(currentPosLang === 'mm' ? `${prod.name} ပစ္စည်းပြတ်နေပါသည်။` : `${prod.name} is Out of Stock.`);
        return;
    }

    const existing = posCart.find(c => Number(c.id) === Number(productId));
    const currentQty = existing ? existing.qty : 0;

    if (currentQty + 1 > st.qty) {
        alert(currentPosLang === 'mm'
            ? `${prod.name} (${prod.sku}) လက်ကျန် ${st.qty} ခုသာ ရှိပါသည်။`
            : `Only ${st.qty} units available for ${prod.name} (${prod.sku}).`);
        return;
    }

    if (existing) {
        existing.qty += 1;
    } else {
        posCart.push({
            id: prod.id,
            sku: prod.sku,
            name: prod.name,
            price: Number(prod.price),
            qty: 1
        });
    }
    pendingSaleIdemKey = null;
    renderPosCart();
}

function changePosCartQty(productId, delta) {
    const item = posCart.find(c => Number(c.id) === Number(productId));
    if (!item) return;

    if (delta > 0) {
        const prod = products.find(p => Number(p.id) === Number(productId));
        const st = prod ? getStockForProduct(prod) : { qty: item.qty };
        if (item.qty + delta > st.qty) {
            alert(currentPosLang === 'mm' ? `အများဆုံးလက်ကျန် ${st.qty} ခုသာ ရှိပါသည်။` : `Maximum stock available is ${st.qty}.`);
            return;
        }
    }

    item.qty += delta;
    if (item.qty <= 0) {
        posCart = posCart.filter(c => Number(c.id) !== Number(productId));
    }
    pendingSaleIdemKey = null;
    renderPosCart();
}

function clearPosCart() {
    pendingSaleIdemKey = null;
    posCart = [];
    document.getElementById('posDiscountInput').value = 0;
    document.getElementById('posCashTendered').value = '';
    document.getElementById('posPaymentRef').value = '';
    document.getElementById('posCustomerNote').value = '';
    renderPosCart();
}

function toggleCashTenderedField() {
    const method = document.getElementById('posPaymentMethod').value;
    const isCash = method === 'CASH';
    document.getElementById('cashTenderedGroup').classList.toggle('hidden', !isCash);
    document.getElementById('posChangeLine').classList.toggle('hidden', !isCash);
    document.getElementById('paymentRefGroup').classList.toggle('hidden', isCash);
    recalcPosTotals();
}

function renderPosCart() {
    const listEl = document.getElementById('posCartList');
    if (!listEl) return;
    if (posCart.length === 0) {
        listEl.innerHTML = `<p style="text-align:center; color:#64748b; padding:35px 0; font-weight:600;">${tPos('empty_cart')}</p>`;
        recalcPosTotals();
        return;
    }

    listEl.innerHTML = posCart.map(item => `
        <div class="pos-cart-row">
            <div>
                <div class="pos-cart-row-title">${escapeHtml(item.name)}</div>
                <div class="pos-cart-row-sub">${escapeHtml(item.sku)} &bull; ${item.price.toLocaleString()} MMK</div>
            </div>
            <div class="qty-box">
                <button type="button" class="qty-btn" onclick="changePosCartQty(${item.id}, -1)">-</button>
                <strong>${item.qty}</strong>
                <button type="button" class="qty-btn" onclick="changePosCartQty(${item.id}, 1)">+</button>
            </div>
            <div style="font-weight:800; font-size:14px; min-width:85px; text-align:right;">
                ${(item.price * item.qty).toLocaleString()}
            </div>
            <button type="button" class="btn-sm danger" onclick="changePosCartQty(${item.id}, -9999)">&times;</button>
        </div>
    `).join('');

    recalcPosTotals();
}

function toggleMobileReceiptDrawer(open) {
    const panel = document.querySelector('.pos-cart-panel');
    if (!panel) return;
    if (open) {
        panel.classList.add('mobile-open');
    } else {
        panel.classList.remove('mobile-open');
    }
}

function recalcPosTotals() {
    const subtotal = posCart.reduce((sum, i) => sum + (i.price * i.qty), 0);
    let discount = Math.max(0, parseInt(document.getElementById('posDiscountInput').value) || 0);
    if (discount > subtotal) discount = subtotal;
    const grandTotal = subtotal - discount;

    document.getElementById('posSubtotalVal').innerText = `${subtotal.toLocaleString()} MMK`;
    document.getElementById('posDiscountVal').innerText = `${discount.toLocaleString()} MMK`;
    document.getElementById('posGrandTotalVal').innerText = `${grandTotal.toLocaleString()} MMK`;

    const tendered = parseInt(document.getElementById('posCashTendered').value);
    const change = (!isNaN(tendered) && tendered >= grandTotal) ? (tendered - grandTotal) : 0;
    document.getElementById('posChangeVal').innerText = `${change.toLocaleString()} MMK`;

    const totalQty = posCart.reduce((sum, i) => sum + i.qty, 0);
    const mBadge = document.getElementById('mobileCartBadge');
    const mTotal = document.getElementById('mobileCartTotal');
    const mSub = document.getElementById('mobileCartSub');
    if (mBadge) mBadge.innerText = totalQty;
    if (mTotal) mTotal.innerText = `${grandTotal.toLocaleString()} MMK`;
    if (mSub) {
        mSub.innerText = totalQty > 0
            ? (currentPosLang === 'mm' ? `${totalQty} မျိုး ရွေးထားပါသည် — နှိပ်၍ ငွေရှင်းပါ` : `${totalQty} item(s) — Tap to review & checkout`)
            : (currentPosLang === 'mm' ? 'ပစ္စည်းမရွေးရသေးပါ' : 'No items selected yet');
    }
}

async function completePosSale() {
    if (posCart.length === 0) {
        alert(currentPosLang === 'mm' ? 'ဘောက်ချာထဲတွင် ပစ္စည်းမရှိသေးပါ။' : 'POS cart is empty.');
        return;
    }

    const channel = document.getElementById('posSaleChannel').value;
    const paymentMethod = document.getElementById('posPaymentMethod').value;
    const paymentRef = document.getElementById('posPaymentRef').value.trim();
    const customerNote = document.getElementById('posCustomerNote').value.trim();
    const discount = Math.max(0, parseInt(document.getElementById('posDiscountInput').value) || 0);
    const cashRaw = document.getElementById('posCashTendered').value.trim();
    const cashTendered = (paymentMethod === 'CASH' && cashRaw !== '' && parseInt(cashRaw) > 0) ? parseInt(cashRaw) : null;

    const btn = document.getElementById('posCompleteSaleBtn');
    btn.disabled = true;

    try {
        if (!pendingSaleIdemKey) pendingSaleIdemKey = makeIdempotencyKey('sale');
        const itemsPayload = posCart.map(c => ({ id: c.id, qty: c.qty }));
        const { data, error } = await supabaseClient.rpc('rpc_complete_pos_sale_v2', {
            p_items: itemsPayload,
            p_sale_channel: channel,
            p_payment_method: paymentMethod,
            p_payment_ref: paymentRef || null,
            p_customer_note: customerNote || null,
            p_discount: discount,
            p_cash_tendered: cashTendered,
            p_shift_id: (currentShift && currentShift.id) ? currentShift.id : null,
            p_idempotency_key: pendingSaleIdemKey,
            p_user_agent: navigator.userAgent
        });

        if (error || !data || !data.success) {
            if (data && data.success === false) pendingSaleIdemKey = null;
            alert('Sale blocked: ' + ((data && data.error) ? data.error : (error ? error.message : 'Unknown error')));
            await refreshPosData();
            return;
        }
        pendingSaleIdemKey = null;

        const receiptSnapshot = {
            receipt_no: data.receipt_no,
            sale_channel: channel,
            payment_method: paymentMethod,
            payment_ref: paymentRef,
            customer_note: customerNote,
            subtotal: data.subtotal,
            discount: data.discount,
            grand_total: data.grand_total,
            cash_tendered: cashTendered,
            change_due: data.change_due || 0,
            cashier_name: currentUser.display_name,
            created_at: new Date().toISOString(),
            items: posCart.map(c => ({
                product_sku: c.sku,
                product_name: c.name,
                unit_price: c.price,
                qty: c.qty,
                line_total: c.price * c.qty
            }))
        };

        showPosToast(data.duplicate ? `Already saved as receipt ${data.receipt_no}.` : `Receipt ${data.receipt_no} completed!`);
        clearPosCart();
        toggleMobileReceiptDrawer(false);
        await refreshPosData();
        await loadActiveShift();
        printPosReceipt(receiptSnapshot);
    } finally {
        btn.disabled = false;
    }
}

// ==========================================
// 5. THERMAL 80MM / A5 PRINTABLE RECEIPT (WITH PYIDAUNGSU FONT)
// ==========================================
function printPosReceipt(sale) {
    const win = window.open('', '_blank', 'width=440,height=760');
    if (!win) {
        alert('Please allow pop-ups in your browser to print the POS receipt.');
        return;
    }

    const dtStr = new Date(sale.created_at).toLocaleString();
    const rowsHtml = (sale.items || []).map(i => `
        <tr>
            <td>${escapeHtml(i.product_name)}<br><small style="color:#666;">${escapeHtml(i.product_sku)} x ${i.qty} @ ${Number(i.unit_price).toLocaleString()}</small></td>
            <td style="text-align:right; font-weight:700;">${Number(i.line_total).toLocaleString()}</td>
        </tr>
    `).join('');

    const cashLines = (sale.payment_method === 'CASH' && sale.cash_tendered !== null && sale.cash_tendered !== undefined)
        ? `<div><span>Cash Tendered:</span><span>${Number(sale.cash_tendered).toLocaleString()} MMK</span></div>
           <div><span>Change Due:</span><span>${Number(sale.change_due || 0).toLocaleString()} MMK</span></div>`
        : '';

    win.document.write(`
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="UTF-8">
            <title>${escapeHtml(sale.receipt_no)}</title>
            <style>
                @font-face {
                    font-family: 'Pyidaungsu';
                    src: local('Pyidaungsu'), url('https://cdn.jsdelivr.net/gh/mgyway/pyidaungsu-font@master/Pyidaungsu-2.5.3_Regular.ttf') format('truetype');
                }
                body { font-family: 'Pyidaungsu', 'Padauk', 'Noto Sans Myanmar', sans-serif; width: 300px; margin: 0 auto; padding: 14px; color: #111; font-size: 13px; line-height: 1.5; }
                .center { text-align: center; }
                .divider { border-top: 1px dashed #333; margin: 8px 0; }
                table { width: 100%; border-collapse: collapse; }
                td { padding: 4px 0; vertical-align: top; }
                .totals div { display: flex; justify-content: space-between; padding: 2px 0; }
                .grand { font-size: 16px; font-weight: 800; border-top: 1px dashed #333; padding-top: 5px; margin-top: 4px; }
                @media print { body { width: 100%; padding: 0; } }
            </style>
        </head>
        <body>
            <div class="center">
                <strong style="font-size:17px;">${escapeHtml(shopProfile.shop_name || 'Ko Soe Love Pets')}</strong><br>
                ${shopProfile.shop_phone ? `${escapeHtml(shopProfile.shop_phone)}<br>` : ''}
                ${shopProfile.shop_address ? `${escapeHtml(shopProfile.shop_address)}<br>` : ''}
                TikTok: @ko.soe1376
            </div>
            <div class="divider"></div>
            <div>
                Receipt: <strong>${escapeHtml(sale.receipt_no)}</strong><br>
                Date: ${dtStr}<br>
                Channel: ${escapeHtml(sale.sale_channel)}<br>
                Payment: ${escapeHtml(sale.payment_method)}${sale.payment_ref ? ` (${escapeHtml(sale.payment_ref)})` : ''}<br>
                Cashier: ${escapeHtml(sale.cashier_name)}
                ${sale.customer_note ? `<br>Note: ${escapeHtml(sale.customer_note)}` : ''}
            </div>
            <div class="divider"></div>
            <table><tbody>${rowsHtml}</tbody></table>
            <div class="divider"></div>
            <div class="totals">
                <div><span>Subtotal:</span><span>${Number(sale.subtotal).toLocaleString()} MMK</span></div>
                <div><span>Discount:</span><span>-${Number(sale.discount).toLocaleString()} MMK</span></div>
                <div class="grand"><span>TOTAL:</span><span>${Number(sale.grand_total).toLocaleString()} MMK</span></div>
                ${cashLines}
            </div>
            <div class="divider"></div>
            <div class="center" style="margin-top:8px;">
                ${escapeHtml(shopProfile.receipt_footer || 'Thank you for shopping with us!').replace(/\n/g, '<br>')}
            </div>
            <script>window.onload = function() { setTimeout(function(){ window.print(); }, 350); };<\/script>
        </body>
        </html>
    `);
    win.document.close();
}

// ==========================================
// 6. RESTOCK / INVENTORY ADJUSTMENT
// ==========================================
function renderRestockTable() {
    const tbody = document.getElementById('posRestockTableBody');
    if (!tbody) return;

    tbody.innerHTML = products.map(p => {
        const isDeleted = Boolean(p.is_deleted);
        const st = getStockForProduct(p);
        const badgeClass = isDeleted ? 'out' : (st.status === 'IN_STOCK' ? 'in' : (st.status === 'LOW_STOCK' ? 'low' : 'out'));
        const label = isDeleted ? `Deleted (@${escapeHtml(p.deleted_by || 'admin')})` : (st.status === 'IN_STOCK' ? tPos('badge_in') : (st.status === 'LOW_STOCK' ? tPos('badge_low') : tPos('badge_out')));

        return `
            <tr style="${isDeleted ? 'opacity:0.5; background:#fff1f2;' : ''}">
                <td><code>${escapeHtml(p.sku || '-')}</code></td>
                <td><strong>${escapeHtml(p.name)}</strong></td>
                <td>${escapeHtml(p.type)} / ${escapeHtml(p.category)}</td>
                <td>${Number(p.price).toLocaleString()} MMK</td>
                <td><strong style="font-size:16px;">${isDeleted ? '-' : st.qty}</strong></td>
                <td><span class="stock-badge ${badgeClass}">${label}</span></td>
                <td>
                    ${isDeleted
                        ? `<span style="color:#b91c1c; font-weight:800; font-size:12px;"><i class="fa fa-ban"></i> Archived</span>`
                        : `<button type="button" class="btn-sm primary" onclick="openRestockModal(${p.id})" ${!p.sku ? 'disabled' : ''}><i class="fa fa-plus-circle"></i> ${tPos('btn_stock_in')}</button>`
                    }
                </td>
            </tr>
        `;
    }).join('');
}

function openRestockModal(productId) {
    const prod = products.find(p => Number(p.id) === Number(productId));
    if (!prod) return;
    const st = getStockForProduct(prod);

    pendingRestockIdemKey = null;
    document.getElementById('restockProductId').value = prod.id;
    document.getElementById('restockProductLabel').innerText = `${prod.name} [${prod.sku}] — ${currentPosLang === 'mm' ? 'လက်ရှိလက်ကျန်' : 'Current Stock'}: ${st.qty} ${prod.base_unit_name || 'Unit'}`;
    document.getElementById('restockMode').value = 'ADD';
    document.getElementById('restockQtyInput').value = 10;
    document.getElementById('restockNoteInput').value = '';
    document.getElementById('restockModal').classList.add('open');
}

function closeRestockModal() {
    document.getElementById('restockModal').classList.remove('open');
}

async function submitRestock() {
    const productId = Number(document.getElementById('restockProductId').value);
    const mode = document.getElementById('restockMode').value;
    const qty = Number(document.getElementById('restockQtyInput').value);
    const note = document.getElementById('restockNoteInput').value.trim();
    const btn = document.getElementById('saveRestockBtn');

    if (isNaN(qty) || qty < 0 || (mode === 'ADD' && qty === 0)) {
        alert('Please enter a valid quantity.');
        return;
    }

    const prod = products.find(p => Number(p.id) === productId);
    if (!pendingRestockIdemKey) pendingRestockIdemKey = makeIdempotencyKey('rst');

    btn.disabled = true;
    try {
        const { data, error } = await supabaseClient.rpc('rpc_restock_with_guard', {
            p_product_id: productId,
            p_mode: mode,
            p_qty: qty,
            p_unit_multiplier: 1,
            p_unit_name: (prod && prod.base_unit_name) ? prod.base_unit_name : 'Unit',
            p_note: note || null,
            p_idempotency_key: pendingRestockIdemKey,
            p_user_agent: navigator.userAgent
        });

        if (error || !data || !data.success) {
            if (data && data.success === false) pendingRestockIdemKey = null;
            alert('Stock update failed: ' + ((data && data.error) ? data.error : (error ? error.message : 'Error')));
            return;
        }

        pendingRestockIdemKey = null;
        closeRestockModal();
        showPosToast(data.duplicate
            ? `Already applied (${data.qty_before} → ${data.qty_after})`
            : `Stock updated (${data.qty_before} → ${data.qty_after})`);
        await refreshPosData();
    } finally {
        btn.disabled = false;
    }
}

// ==========================================
// 7. SALES HISTORY, VOID & CSV/EXCEL EXPORTS
// ==========================================
function updateKpiStrip() {
    let lowCount = 0;
    products.forEach(p => {
        if (p.is_deleted) return;
        const st = getStockForProduct(p);
        if (st.status === 'LOW_STOCK') lowCount++;
    });
    document.getElementById('kpiLowStockCount').innerText = lowCount;
}

async function fetchPosSalesHistory() {
    const dateFilter = document.getElementById('salesFilterDate').value;
    const { data, error } = await supabaseClient
        .from('pos_sales')
        .select('*, pos_sale_items(*)')
        .order('id', { ascending: false })
        .limit(300);

    if (error) {
        console.error(error);
        return;
    }

    let list = data || [];
    const todayStr = new Date().toLocaleDateString('en-CA');
    let todayCount = 0;
    let todayRev = 0;
    let inStoreCount = 0;
    let viberCount = 0;

    list.forEach(s => {
        const localDate = new Date(s.created_at).toLocaleDateString('en-CA');
        if (localDate === todayStr && s.status === 'COMPLETED') {
            todayCount++;
            todayRev += Number(s.grand_total || 0);
            if (s.sale_channel === 'VIBER_ORDER') viberCount++;
            else inStoreCount++;
        }
    });

    document.getElementById('kpiTodayCount').innerText = todayCount;
    document.getElementById('kpiTodayRevenue').innerText = `${todayRev.toLocaleString()} MMK`;
    document.getElementById('kpiChannelSplit').innerText = `${inStoreCount} / ${viberCount}`;

    if (dateFilter) {
        list = list.filter(s => new Date(s.created_at).toLocaleDateString('en-CA') === dateFilter);
    }
    salesHistory = list;

    const isAdmin = currentUser && (currentUser.role === 'SUPER_ADMIN' || currentUser.role === 'ADMIN');
    const tbody = document.getElementById('posSalesTableBody');

    if (salesHistory.length === 0) {
        tbody.innerHTML = '<tr><td colspan="8" style="text-align:center; color:#64748b;">No sales receipts recorded yet.</td></tr>';
        return;
    }

    tbody.innerHTML = salesHistory.map(s => {
        const dt = new Date(s.created_at).toLocaleString();
        const isVoid = s.status === 'VOIDED';
        const voidBtn = (isAdmin && !isVoid)
            ? `<button type="button" class="btn-sm danger" onclick="voidPosReceipt(${s.id}, '${escapeHtml(s.receipt_no)}')">${tPos('btn_void')}</button>`
            : '';

        return `
            <tr style="${isVoid ? 'opacity:0.55;' : ''}">
                <td><code><strong>${escapeHtml(s.receipt_no)}</strong></code></td>
                <td><small>${dt}</small></td>
                <td>${escapeHtml(s.sale_channel)}</td>
                <td>${escapeHtml(s.payment_method)}</td>
                <td><strong>${Number(s.grand_total).toLocaleString()} MMK</strong></td>
                <td>${escapeHtml(s.cashier_name)}</td>
                <td><strong style="color:${isVoid ? '#dc2626' : '#16a34a'};">${escapeHtml(s.status)}</strong></td>
                <td style="display:flex; gap:6px;">
                    <button type="button" class="btn-sm" onclick="reprintSaleById(${s.id})"><i class="fa fa-print"></i> ${tPos('btn_print')}</button>
                    ${voidBtn}
                </td>
            </tr>
        `;
    }).join('');
}

function reprintSaleById(saleId) {
    const sale = salesHistory.find(s => Number(s.id) === Number(saleId));
    if (!sale) return;
    printPosReceipt({
        ...sale,
        items: sale.pos_sale_items || []
    });
}

async function voidPosReceipt(saleId, receiptNo) {
    const reason = prompt(`Enter reason to VOID receipt ${receiptNo} (stock will be restored automatically):`, 'Customer return / entry mistake');
    if (reason === null) return;

    const { data, error } = await supabaseClient.rpc('rpc_void_pos_sale_v2', {
        p_sale_id: saleId,
        p_reason: reason,
        p_user_agent: navigator.userAgent
    });

    if (error || !data || !data.success) {
        alert('Void failed: ' + ((data && data.error) ? data.error : (error ? error.message : 'Error')));
        return;
    }

    showPosToast(`Receipt ${receiptNo} voided & stock restored.`);
    await refreshPosData();
    await fetchPosSalesHistory();
    await fetchStockMovements();
}

function resetMovementFilters() {
    ['movFilterSearch', 'movFilterActor', 'movFilterRef', 'movFilterFrom', 'movFilterTo'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = '';
    });
    const tEl = document.getElementById('movFilterType');
    if (tEl) tEl.value = 'ALL';
    const dEl = document.getElementById('movFilterDir');
    if (dEl) dEl.value = 'ALL';
    fetchStockMovements();
}

async function fetchStockMovements() {
    const val = (id) => (document.getElementById(id)?.value || '').trim() || null;
    const { data, error } = await supabaseClient.rpc('rpc_get_stock_movements_filtered', {
        p_limit: 200,
        p_offset: 0,
        p_search: val('movFilterSearch'),
        p_movement_type: val('movFilterType') || 'ALL',
        p_direction: val('movFilterDir') || 'ALL',
        p_actor: val('movFilterActor'),
        p_reference: val('movFilterRef'),
        p_date_from: val('movFilterFrom'),
        p_date_to: val('movFilterTo')
    });

    const tbody = document.getElementById('posMovementsTableBody');
    const badge = document.getElementById('movTotalBadge');
    if (error || !data || !data.success) {
        if (badge) badge.innerText = '';
        if (tbody) tbody.innerHTML = `<tr><td colspan="8" style="text-align:center; color:#dc2626;">${escapeHtml((data && data.error) || (error ? error.message : 'Failed to load movements'))}</td></tr>`;
        return;
    }

    stockMovements = data.rows || [];
    if (badge) badge.innerText = `(${stockMovements.length} of ${data.total ?? stockMovements.length})`;

    if (stockMovements.length === 0) {
        tbody.innerHTML = '<tr><td colspan="8" style="text-align:center; color:#64748b;">No stock movements match these filters.</td></tr>';
        return;
    }

    tbody.innerHTML = stockMovements.map(m => {
        const dt = new Date(m.created_at).toLocaleString();
        const sign = m.qty_change > 0 ? `+${m.qty_change}` : `${m.qty_change}`;
        const color = m.qty_change > 0 ? '#16a34a' : '#dc2626';
        const bc = m.product_barcode ? `<br><small style="color:#64748b;">${escapeHtml(m.product_barcode)}</small>` : '';

        return `
            <tr>
                <td><small>${dt}</small></td>
                <td><code>${escapeHtml(m.product_sku)}</code>${bc}</td>
                <td>${escapeHtml(m.product_name)}</td>
                <td><strong>${escapeHtml(m.movement_type)}</strong></td>
                <td><strong style="color:${color};">${sign}</strong></td>
                <td>${m.qty_before} &rarr; <strong>${m.qty_after}</strong></td>
                <td><small>${escapeHtml(m.reference_no || '')} ${escapeHtml(m.note || '')}</small></td>
                <td>${escapeHtml(m.actor_name)}</td>
            </tr>
        `;
    }).join('');
}

function downloadCsvFile(filename, rows) {
    const csvContent = '\ufeff' + rows.map(r => r.map(cell => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
}

function exportStockCsv() {
    const rows = [['Product ID', 'Product Name', 'Category', 'Price (MMK)', 'Stock Qty', 'Stock Status', 'Exported At']];
    const nowStr = new Date().toLocaleString();
    products.forEach(p => {
        const st = getStockForProduct(p);
        rows.push([p.sku || '', p.name, `${p.type}/${p.category}`, p.price, st.qty, st.status, nowStr]);
    });
    downloadCsvFile(`KoSoeLovePets_Stock_${new Date().toISOString().slice(0, 10)}.csv`, rows);
}

function exportSalesCsv() {
    const rows = [['Receipt No', 'Date Time', 'Channel', 'Payment Method', 'Payment Ref', 'Subtotal (MMK)', 'Discount (MMK)', 'Grand Total (MMK)', 'Status', 'Cashier', 'Note']];
    salesHistory.forEach(s => {
        rows.push([
            s.receipt_no,
            new Date(s.created_at).toLocaleString(),
            s.sale_channel,
            s.payment_method,
            s.payment_ref || '',
            s.subtotal,
            s.discount,
            s.grand_total,
            s.status,
            s.cashier_name,
            s.customer_note || ''
        ]);
    });
    downloadCsvFile(`KoSoeLovePets_Sales_${new Date().toISOString().slice(0, 10)}.csv`, rows);
}

// ==========================================
// 8. 7-MINUTE INACTIVITY AUTO-SIGNOUT & BROWSER CLOSURE HANDLER
// ==========================================
let posIdleTimer = null;
let lastPosTouchMs = 0;
let isInternalPosNavigation = false;

function resetPosInactivityTimer() {
    if (!currentUser || !staffToken) return;
    clearTimeout(posIdleTimer);
    posIdleTimer = setTimeout(async () => {
        if (!currentUser) return;
        alert(currentPosLang === 'mm'
            ? 'လှုပ်ရှားမှုမရှိသည်မှာ ၇ မိနစ် ကျော်သွားပါသဖြင့် အလိုအလျောက် Sign Out ဖြစ်သွားပါသည်။'
            : 'Signed out automatically after 7 minutes of inactivity.');
        await posLogout();
    }, 420000);

    const now = Date.now();
    if (now - lastPosTouchMs > 60000 && supabaseClient) {
        lastPosTouchMs = now;
        supabaseClient.rpc('rpc_touch_session').then(({ data }) => {
            if (data && data.expired && currentUser) {
                clearTimeout(posIdleTimer);
                posLogout();
            }
        }).catch(() => {});
    }
}

['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll'].forEach(evt => {
    window.addEventListener(evt, resetPosInactivityTimer, { passive: true });
});

document.addEventListener('click', (e) => {
    const link = e.target.closest('a[href="index.html"]');
    if (link) {
        isInternalPosNavigation = true;
        sessionStorage.setItem('kosoepets_nav_switch', String(Date.now()));
    }
});

const POS_TAB_ID = 'tab_' + Math.random().toString(36).slice(2);
function registerPosTabPresence() {
    if (!staffToken) return;
    try {
        const tabs = JSON.parse(localStorage.getItem('kosoepets_open_tabs') || '{}');
        tabs[POS_TAB_ID] = Date.now();
        localStorage.setItem('kosoepets_open_tabs', JSON.stringify(tabs));
    } catch (_) {}
}
function unregisterPosTabPresence() {
    try {
        const tabs = JSON.parse(localStorage.getItem('kosoepets_open_tabs') || '{}');
        delete tabs[POS_TAB_ID];
        const now = Date.now();
        const remaining = Object.keys(tabs).filter(k => (now - tabs[k]) < 450000);
        localStorage.setItem('kosoepets_open_tabs', JSON.stringify(tabs));
        return remaining.length;
    } catch (_) {
        return 0;
    }
}
setInterval(registerPosTabPresence, 15000);
registerPosTabPresence();

window.addEventListener('pagehide', () => {
    if (!currentUser || !staffToken || isInternalPosNavigation) return;
    const navTs = Number(sessionStorage.getItem('kosoepets_nav_switch') || 0);
    if (Date.now() - navTs < 3000) return;
    const remainingTabs = unregisterPosTabPresence();
    if (remainingTabs > 0) return;

    const tokenToClose = staffToken;
    localStorage.removeItem('kosoepets_staff_token_v75');
    try {
        fetch(`${SUPABASE_URL}/rest/v1/rpc/rpc_beacon_logout`, {
            method: 'POST',
            keepalive: true,
            headers: {
                'Content-Type': 'application/json',
                'apikey': SUPABASE_ANON_KEY,
                'Authorization': `Bearer ${SUPABASE_ANON_KEY}`
            },
            body: JSON.stringify({ p_token: tokenToClose, p_user_agent: navigator.userAgent })
        });
    } catch (_) {}
});

// ==========================================
// 9. PHASE 2: REGISTER SHIFTS & CASH DRAWER
// ==========================================
function updateShiftChipUI() {
    const chip = document.getElementById('posShiftChip');
    if (!chip) return;
    if (currentShift && currentShift.status === 'OPEN') {
        chip.style.background = '#dcfce7';
        chip.style.color = '#166534';
        chip.innerHTML = `<i class="fa fa-circle" style="font-size:8px;vertical-align:middle;margin-right:4px;"></i> ${escapeHtml(currentShift.shift_no)}`;
    } else {
        chip.style.background = '#fef3c7';
        chip.style.color = '#92400e';
        chip.innerHTML = `<i class="fa fa-door-closed" style="margin-right:4px;"></i> No Shift`;
    }
}

async function loadActiveShift() {
    if (!supabaseClient || !currentUser) return;
    const { data, error } = await supabaseClient.rpc('rpc_get_shift_summary', { p_shift_id: null });
    if (error || !data || !data.success) {
        console.warn('Shift summary error:', error ? error.message : (data && data.error));
        return;
    }

    currentShift = data.shift || null;
    currentShiftSummary = currentShift ? data : null;
    updateShiftChipUI();

    const openCard = document.getElementById('shiftOpenCard');
    const activeWrap = document.getElementById('shiftActiveWrap');
    if (!openCard || !activeWrap) return;

    const canManageShift = hasPosPerm('pos.shift');
    const openBtn = document.getElementById('openShiftBtn');
    const addMoveBtn = document.getElementById('addDrawerMoveBtn');
    const closeBtn = document.getElementById('closeShiftBtn');
    if (openBtn) openBtn.disabled = !canManageShift;
    if (addMoveBtn) addMoveBtn.disabled = !canManageShift;
    if (closeBtn) closeBtn.disabled = !canManageShift;

    if (!currentShift) {
        openCard.classList.remove('hidden');
        activeWrap.classList.add('hidden');
        return;
    }

    openCard.classList.add('hidden');
    activeWrap.classList.remove('hidden');

    document.getElementById('activeShiftTitle').innerText = currentShift.shift_no;
    document.getElementById('activeShiftMeta').innerText =
        `Opened by ${currentShift.opened_by_name} (@${currentShift.opened_by_username}) at ${new Date(currentShift.opened_at).toLocaleString()}` +
        (currentShift.open_note ? ` • Note: ${currentShift.open_note}` : '');

    const fmt = (n) => `${Number(n || 0).toLocaleString()} MMK`;
    document.getElementById('shiftKpiOpening').innerText = fmt(currentShift.opening_cash);
    document.getElementById('shiftKpiCashSales').innerText = fmt(data.cash_sales);
    document.getElementById('shiftKpiNonCashSales').innerText = fmt(data.noncash_sales);
    document.getElementById('shiftKpiExpected').innerText = fmt(data.expected_cash);

    document.getElementById('shiftMiniCashIn').innerText = fmt(data.cash_in);
    document.getElementById('shiftMiniCashOut').innerText = fmt(data.cash_out);
    document.getElementById('shiftMiniSafeDrop').innerText = fmt(data.safe_drop);
    document.getElementById('shiftMiniSaleCount').innerText = data.completed_sale_count || 0;
    document.getElementById('shiftMiniVoidCount').innerText = data.voided_count || 0;

    document.getElementById('shiftCloseExpectedVal').innerText = fmt(data.expected_cash);
    recalcShiftVariance();

    const moves = Array.isArray(data.movements) ? data.movements : [];
    const tbody = document.getElementById('shiftMovementsTableBody');
    if (moves.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; color:#64748b;">No drawer movements recorded yet.</td></tr>';
    } else {
        tbody.innerHTML = moves.map(m => {
            const isIn = m.movement_type === 'CASH_IN';
            const color = isIn ? '#16a34a' : (m.movement_type === 'SAFE_DROP' ? '#d97706' : '#dc2626');
            const sign = isIn ? '+' : '-';
            return `
                <tr>
                    <td><small>${new Date(m.created_at).toLocaleString()}</small></td>
                    <td><strong style="color:${color};">${escapeHtml(m.movement_type)}</strong></td>
                    <td><strong style="color:${color};">${sign}${Number(m.amount).toLocaleString()} MMK</strong></td>
                    <td>${escapeHtml(m.reason)}</td>
                    <td>${escapeHtml(m.actor_name)}</td>
                </tr>
            `;
        }).join('');
    }
}

function recalcShiftVariance() {
    const varEl = document.getElementById('shiftCloseVarianceVal');
    if (!varEl || !currentShiftSummary) return;
    const expected = Number(currentShiftSummary.expected_cash || 0);
    const raw = document.getElementById('shiftCountedCashInput').value.trim();
    if (raw === '') {
        varEl.innerText = '—';
        varEl.style.color = '#64748b';
        return;
    }
    const counted = parseInt(raw, 10) || 0;
    const diff = counted - expected;
    const sign = diff > 0 ? '+' : '';
    varEl.innerText = `${sign}${diff.toLocaleString()} MMK`;
    varEl.style.color = diff === 0 ? '#16a34a' : (diff < 0 ? '#dc2626' : '#2563eb');
}

async function openPosShift() {
    if (!hasPosPerm('pos.shift')) {
        alert('Permission denied: pos.shift required.');
        return;
    }
    const cash = parseInt(document.getElementById('shiftOpeningCashInput').value, 10);
    const note = document.getElementById('shiftOpenNoteInput').value.trim();
    if (isNaN(cash) || cash < 0) {
        alert('Opening float cash must be 0 or greater.');
        return;
    }
    const btn = document.getElementById('openShiftBtn');
    btn.disabled = true;
    try {
        const { data, error } = await supabaseClient.rpc('rpc_open_shift', {
            p_opening_cash: cash,
            p_note: note || null,
            p_user_agent: navigator.userAgent
        });
        if (error || !data || !data.success) {
            alert('Could not open shift: ' + ((data && data.error) ? data.error : (error ? error.message : 'Error')));
            return;
        }
        document.getElementById('shiftOpenNoteInput').value = '';
        showPosToast(`Shift ${data.shift.shift_no} opened!`);
        await loadActiveShift();
        await fetchShiftsHistory();
    } finally {
        btn.disabled = false;
    }
}

async function submitDrawerMovement() {
    if (!currentShift || !hasPosPerm('pos.shift')) return;
    const type = document.getElementById('drawerMoveType').value;
    const amount = parseInt(document.getElementById('drawerMoveAmount').value, 10);
    const reason = document.getElementById('drawerMoveReason').value.trim();
    if (isNaN(amount) || amount <= 0) {
        alert('Amount must be greater than 0.');
        return;
    }
    if (!reason) {
        alert('Reason is required for cash drawer movements.');
        return;
    }
    const btn = document.getElementById('addDrawerMoveBtn');
    btn.disabled = true;
    try {
        const { data, error } = await supabaseClient.rpc('rpc_add_drawer_movement', {
            p_shift_id: currentShift.id,
            p_movement_type: type,
            p_amount: amount,
            p_reason: reason,
            p_user_agent: navigator.userAgent
        });
        if (error || !data || !data.success) {
            alert('Drawer movement failed: ' + ((data && data.error) ? data.error : (error ? error.message : 'Error')));
            return;
        }
        document.getElementById('drawerMoveAmount').value = '';
        document.getElementById('drawerMoveReason').value = '';
        showPosToast(`${type} recorded: ${amount.toLocaleString()} MMK`);
        await loadActiveShift();
    } finally {
        btn.disabled = false;
    }
}

async function closePosShift() {
    if (!currentShift || !hasPosPerm('pos.shift')) return;
    const raw = document.getElementById('shiftCountedCashInput').value.trim();
    if (raw === '' || isNaN(parseInt(raw, 10)) || parseInt(raw, 10) < 0) {
        alert('Please enter the actual counted cash amount (0 or greater).');
        return;
    }
    const counted = parseInt(raw, 10);
    const note = document.getElementById('shiftCloseNoteInput').value.trim();
    if (!confirm(`Close shift ${currentShift.shift_no} with counted cash ${counted.toLocaleString()} MMK?`)) return;

    const btn = document.getElementById('closeShiftBtn');
    btn.disabled = true;
    try {
        const closedShiftId = currentShift.id;
        const { data, error } = await supabaseClient.rpc('rpc_close_shift', {
            p_shift_id: closedShiftId,
            p_counted_cash: counted,
            p_note: note || null,
            p_user_agent: navigator.userAgent
        });
        if (error || !data || !data.success) {
            alert('Could not close shift: ' + ((data && data.error) ? data.error : (error ? error.message : 'Error')));
            return;
        }
        document.getElementById('shiftCountedCashInput').value = '';
        document.getElementById('shiftCloseNoteInput').value = '';
        showPosToast(`Shift ${data.shift_no} closed! Variance: ${Number(data.variance).toLocaleString()} MMK`);
        await loadActiveShift();
        await fetchShiftsHistory();
        await printShiftZReportById(closedShiftId);
    } finally {
        btn.disabled = false;
    }
}

async function fetchShiftsHistory() {
    const tbody = document.getElementById('shiftsHistoryTableBody');
    if (!tbody || !supabaseClient) return;
    const { data, error } = await supabaseClient.rpc('rpc_list_shifts', { p_limit: 50 });
    if (error || !data || !data.success) {
        tbody.innerHTML = '<tr><td colspan="9" style="text-align:center; color:#dc2626;">Failed to load shifts.</td></tr>';
        return;
    }
    shiftsHistory = data.shifts || [];
    if (shiftsHistory.length === 0) {
        tbody.innerHTML = '<tr><td colspan="9" style="text-align:center; color:#64748b;">No shifts recorded yet.</td></tr>';
        return;
    }
    tbody.innerHTML = shiftsHistory.map(s => {
        const isOpen = s.status === 'OPEN';
        const vColor = s.variance === null || s.variance === undefined ? '#64748b' : (Number(s.variance) === 0 ? '#16a34a' : (Number(s.variance) < 0 ? '#dc2626' : '#2563eb'));
        const vText = s.variance === null || s.variance === undefined ? '—' : `${Number(s.variance) > 0 ? '+' : ''}${Number(s.variance).toLocaleString()}`;
        return `
            <tr>
                <td><code><strong>${escapeHtml(s.shift_no)}</strong></code></td>
                <td><small>${new Date(s.opened_at).toLocaleString()}<br>${escapeHtml(s.opened_by_name)}</small></td>
                <td><small>${s.closed_at ? `${new Date(s.closed_at).toLocaleString()}<br>${escapeHtml(s.closed_by_name || '')}` : '—'}</small></td>
                <td>${Number(s.opening_cash || 0).toLocaleString()}</td>
                <td>${s.expected_cash !== null && s.expected_cash !== undefined ? Number(s.expected_cash).toLocaleString() : '—'}</td>
                <td>${s.counted_cash !== null && s.counted_cash !== undefined ? Number(s.counted_cash).toLocaleString() : '—'}</td>
                <td><strong style="color:${vColor};">${vText}</strong></td>
                <td><span class="stock-badge ${isOpen ? 'in' : 'out'}" style="${isOpen ? '' : 'background:#e2e8f0;color:#334155;'}">${escapeHtml(s.status)}</span></td>
                <td><button type="button" class="btn-sm" onclick="printShiftZReportById('${escapeHtml(s.id)}')"><i class="fa fa-print"></i> Z-Report</button></td>
            </tr>
        `;
    }).join('');
}

function printActiveShiftZReport() {
    if (currentShiftSummary) printShiftZReport(currentShiftSummary);
}

async function printShiftZReportById(shiftId) {
    const { data, error } = await supabaseClient.rpc('rpc_get_shift_summary', { p_shift_id: shiftId });
    if (error || !data || !data.success || !data.shift) {
        alert('Could not load shift report.');
        return;
    }
    printShiftZReport(data);
}

function printShiftZReport(sum) {
    const s = sum.shift;
    const win = window.open('', '_blank', 'width=440,height=760');
    if (!win) {
        alert('Please allow pop-ups in your browser to print the Z-Report.');
        return;
    }
    const fmt = (n) => `${Number(n || 0).toLocaleString()} MMK`;
    const isClosed = s.status === 'CLOSED';
    const expected = isClosed ? s.expected_cash : sum.expected_cash;
    const movesHtml = (sum.movements || []).map(m => `
        <div style="display:flex;justify-content:space-between;font-size:12px;">
            <span>${escapeHtml(m.movement_type)}: ${escapeHtml(m.reason)}</span>
            <span>${m.movement_type === 'CASH_IN' ? '+' : '-'}${Number(m.amount).toLocaleString()}</span>
        </div>
    `).join('');

    win.document.write(`
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="UTF-8">
            <title>Z-Report ${escapeHtml(s.shift_no)}</title>
            <style>
                @font-face {
                    font-family: 'Pyidaungsu';
                    src: local('Pyidaungsu'), url('https://cdn.jsdelivr.net/gh/mgyway/pyidaungsu-font@master/Pyidaungsu-2.5.3_Regular.ttf') format('truetype');
                }
                body { font-family: 'Pyidaungsu', 'Padauk', 'Noto Sans Myanmar', sans-serif; width: 300px; margin: 0 auto; padding: 14px; color: #111; font-size: 13px; line-height: 1.5; }
                .center { text-align: center; }
                .divider { border-top: 1px dashed #333; margin: 8px 0; }
                .row { display: flex; justify-content: space-between; padding: 2px 0; }
                .bold { font-weight: 800; }
                @media print { body { width: 100%; padding: 0; } }
            </style>
        </head>
        <body>
            <div class="center">
                <strong style="font-size:16px;">${escapeHtml(shopProfile.shop_name || 'Ko Soe Love Pets')}</strong><br>
                <strong>SHIFT Z-REPORT</strong><br>
                ${escapeHtml(s.shift_no)} (${escapeHtml(s.status)})
            </div>
            <div class="divider"></div>
            <div>
                Opened: ${new Date(s.opened_at).toLocaleString()}<br>
                By: ${escapeHtml(s.opened_by_name)}<br>
                ${s.closed_at ? `Closed: ${new Date(s.closed_at).toLocaleString()}<br>By: ${escapeHtml(s.closed_by_name || '')}` : ''}
            </div>
            <div class="divider"></div>
            <div class="row"><span>Opening Float:</span><span>${fmt(s.opening_cash)}</span></div>
            <div class="row"><span>Cash Sales (${sum.completed_sale_count || 0}):</span><span>${fmt(sum.cash_sales)}</span></div>
            <div class="row"><span>Non-Cash Sales:</span><span>${fmt(sum.noncash_sales)}</span></div>
            <div class="row"><span>Voided Sales:</span><span>${sum.voided_count || 0} (${fmt(sum.voided_cash)})</span></div>
            <div class="divider"></div>
            <div class="row"><span>Cash In:</span><span>+${fmt(sum.cash_in)}</span></div>
            <div class="row"><span>Cash Out:</span><span>-${fmt(sum.cash_out)}</span></div>
            <div class="row"><span>Safe Drop:</span><span>-${fmt(sum.safe_drop)}</span></div>
            ${movesHtml ? `<div style="margin-top:4px;">${movesHtml}</div>` : ''}
            <div class="divider"></div>
            <div class="row bold"><span>Expected Cash:</span><span>${fmt(expected)}</span></div>
            ${isClosed ? `
                <div class="row bold"><span>Counted Cash:</span><span>${fmt(s.counted_cash)}</span></div>
                <div class="row bold"><span>Variance:</span><span>${Number(s.variance) > 0 ? '+' : ''}${fmt(s.variance)}</span></div>
            ` : ''}
            ${s.close_note ? `<div class="divider"></div><div>Note: ${escapeHtml(s.close_note)}</div>` : ''}
            <script>window.onload = function() { setTimeout(function(){ window.print(); }, 300); };<\/script>
        </body>
        </html>
    `);
    win.document.close();
}

// ==========================================
// 10. PHASE 3: SUPPLIERS & PURCHASE ORDERS
// ==========================================
async function loadSuppliersAndPos() {
    if (!supabaseClient || !currentUser || isLoadingSuppliersAndPos) return;
    isLoadingSuppliersAndPos = true;
    try {
        const { data, error } = await supabaseClient.rpc('rpc_list_suppliers_and_pos');
        if (error) {
            console.error('rpc_list_suppliers_and_pos error:', error);
            showPosToast('Failed to load suppliers & POs.');
            return;
        }

        suppliersList = (data && Array.isArray(data.suppliers)) ? data.suppliers : [];
        purchaseOrdersList = (data && Array.isArray(data.purchase_orders))
            ? data.purchase_orders
            : ((data && Array.isArray(data.pos)) ? data.pos : []);

        const activeSupCount = suppliersList.filter(s => s.is_active !== false).length;
        const openPos = purchaseOrdersList.filter(p => ['DRAFT', 'ORDERED'].includes(String(p.status || '').toUpperCase()));
        const receivedPos = purchaseOrdersList.filter(p => String(p.status || '').toUpperCase() === 'RECEIVED');
        const openPoValue = openPos.reduce((sum, p) => sum + Number(p.total_landed_cost || p.subtotal || 0), 0);

        const kSup = document.getElementById('kpiActiveSuppliers');
        const kOpen = document.getElementById('kpiOpenPos');
        const kRecv = document.getElementById('kpiReceivedPos');
        const kVal = document.getElementById('kpiOpenPoValue');
        if (kSup) kSup.innerText = activeSupCount;
        if (kOpen) kOpen.innerText = openPos.length;
        if (kRecv) kRecv.innerText = receivedPos.length;
        if (kVal) kVal.innerText = `${openPoValue.toLocaleString()} MMK`;

        const badge = document.getElementById('navOpenPoBadge');
        if (badge) {
            badge.innerText = openPos.length;
            badge.hidden = openPos.length === 0;
            badge.classList.toggle('hidden', openPos.length === 0);
        }

        renderSuppliersTable();
        renderPurchaseOrdersTable();
        renderDashboardAlertsBadge();
    } finally {
        isLoadingSuppliersAndPos = false;
    }
}

function renderSuppliersTable() {
    const tbody = document.getElementById('posSuppliersTableBody');
    if (!tbody) return;
    const q = (document.getElementById('supSearchInput')?.value || '').toLowerCase().trim();
    const isAdmin = currentUser && (currentUser.role === 'SUPER_ADMIN' || currentUser.role === 'ADMIN');

    const rows = suppliersList.filter(s => {
        if (!q) return true;
        return (
            (s.name && s.name.toLowerCase().includes(q)) ||
            (s.supplier_code && s.supplier_code.toLowerCase().includes(q)) ||
            (s.phone && s.phone.toLowerCase().includes(q)) ||
            (s.email && s.email.toLowerCase().includes(q))
        );
    });

    if (rows.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; color:#64748b;">No suppliers found.</td></tr>';
        return;
    }

    tbody.innerHTML = rows.map(s => {
        const active = s.is_active !== false;
        return `
            <tr>
                <td><code>${escapeHtml(s.supplier_code || '-')}</code></td>
                <td><strong>${escapeHtml(s.name)}</strong>${s.address ? `<br><small style="color:#64748b;">${escapeHtml(s.address)}</small>` : ''}</td>
                <td>${escapeHtml(s.phone || '—')}</td>
                <td>${escapeHtml(s.email || '—')}</td>
                <td>${s.lead_time_days ?? '—'}</td>
                <td><span class="stock-badge ${active ? 'in' : 'out'}">${active ? 'Active' : 'Inactive'}</span></td>
                <td>
                    <div style="display:flex; gap:5px; flex-wrap:wrap;">
                        <button type="button" class="btn-sm" onclick="openSupplierModal('${escapeHtml(s.id)}')"><i class="fa fa-pen"></i> Edit</button>
                        ${isAdmin ? `<button type="button" class="btn-sm danger" onclick="deleteSupplierRecord('${escapeHtml(s.id)}')"><i class="fa fa-trash"></i> Delete</button>` : ''}
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

function openSupplierModal(supplierId) {
    const sup = supplierId ? suppliersList.find(s => String(s.id) === String(supplierId)) : null;
    document.getElementById('supplierModalTitle').innerText = sup ? `Edit Supplier (${sup.supplier_code || ''})` : tPos('btn_add_supplier');
    document.getElementById('supIdInput').value = sup ? sup.id : '';
    document.getElementById('supNameInput').value = sup ? (sup.name || '') : '';
    document.getElementById('supPhoneInput').value = sup ? (sup.phone || '') : '';
    document.getElementById('supEmailInput').value = sup ? (sup.email || '') : '';
    document.getElementById('supAddressInput').value = sup ? (sup.address || '') : '';
    document.getElementById('supLeadTimeInput').value = (sup && sup.lead_time_days !== null && sup.lead_time_days !== undefined) ? sup.lead_time_days : 3;
    document.getElementById('supNotesInput').value = sup ? (sup.notes || '') : '';
    document.getElementById('supActiveInput').checked = sup ? (sup.is_active !== false) : true;
    document.getElementById('supplierModal').classList.add('open');
}

function closeSupplierModal() {
    document.getElementById('supplierModal').classList.remove('open');
}

async function saveSupplierRecord() {
    const id = document.getElementById('supIdInput').value.trim() || null;
    const name = document.getElementById('supNameInput').value.trim();
    if (!name) {
        alert('Supplier name is required.');
        return;
    }
    const leadRaw = document.getElementById('supLeadTimeInput').value.trim();
    const btn = document.getElementById('saveSupplierBtn');
    btn.disabled = true;
    try {
        const { data, error } = await supabaseClient.rpc('rpc_save_supplier', {
            p_id: id,
            p_name: name,
            p_phone: document.getElementById('supPhoneInput').value.trim() || null,
            p_email: document.getElementById('supEmailInput').value.trim() || null,
            p_address: document.getElementById('supAddressInput').value.trim() || null,
            p_lead_time_days: leadRaw !== '' ? parseInt(leadRaw, 10) : null,
            p_notes: document.getElementById('supNotesInput').value.trim() || null,
            p_is_active: document.getElementById('supActiveInput').checked
        });
        if (error || (data && data.success === false)) {
            alert('Save supplier failed: ' + ((data && data.error) ? data.error : (error ? error.message : 'Error')));
            return;
        }
        closeSupplierModal();
        showPosToast(id ? 'Supplier updated!' : 'Supplier added!');
        await loadSuppliersAndPos();
    } finally {
        btn.disabled = false;
    }
}

function renderPurchaseOrdersTable() {
    const tbody = document.getElementById('posPurchaseOrdersTableBody');
    if (!tbody) return;
    const filter = (document.getElementById('poFilterStatus')?.value || 'ALL').toUpperCase();
    const isAdmin = currentUser && (currentUser.role === 'SUPER_ADMIN' || currentUser.role === 'ADMIN');

    const rows = filter === 'ALL'
        ? purchaseOrdersList
        : purchaseOrdersList.filter(p => String(p.status || '').toUpperCase() === filter);

    if (rows.length === 0) {
        tbody.innerHTML = '<tr><td colspan="8" style="text-align:center; color:#64748b;">No purchase orders found.</td></tr>';
        return;
    }

    tbody.innerHTML = rows.map(po => {
        const st = String(po.status || '').toUpperCase();
        const badgeCls = st === 'RECEIVED' ? 'in' : (st === 'CANCELLED' ? 'out' : 'low');
        const fees = Number(po.freight_cost || 0) + Number(po.other_fees || 0);
        const totalLanded = Number(po.total_landed_cost || (Number(po.subtotal || 0) + fees));
        return `
            <tr>
                <td><code><strong>${escapeHtml(po.po_no || po.id)}</strong></code></td>
                <td>${escapeHtml(po.supplier_name || '—')}</td>
                <td><span class="stock-badge ${badgeCls}">${escapeHtml(st)}</span></td>
                <td>${Number(po.subtotal || 0).toLocaleString()} MMK</td>
                <td>${fees.toLocaleString()} MMK</td>
                <td><strong>${totalLanded.toLocaleString()} MMK</strong></td>
                <td><small>${escapeHtml(po.expected_date || '—')}</small></td>
                <td>
                    <div style="display:flex; gap:5px; flex-wrap:wrap;">
                        ${st === 'DRAFT' ? `<button type="button" class="btn-sm" onclick="changePoStatus('${escapeHtml(po.id)}', 'ORDERED')">Order</button>` : ''}
                        ${['DRAFT', 'ORDERED'].includes(st) ? `<button type="button" class="btn-sm primary" onclick="openPoReceiveModal('${escapeHtml(po.id)}')">Receive</button>` : ''}
                        ${['DRAFT', 'ORDERED'].includes(st) ? `<button type="button" class="btn-sm danger" onclick="changePoStatus('${escapeHtml(po.id)}', 'CANCELLED')">Cancel</button>` : ''}
                        <button type="button" class="btn-sm" onclick="printPoSlipById('${escapeHtml(po.id)}')"><i class="fa fa-print"></i> ${tPos('btn_print')}</button>
                        ${(isAdmin && ['DRAFT', 'CANCELLED'].includes(st)) ? `<button type="button" class="btn-sm danger" onclick="deletePoRecord('${escapeHtml(po.id)}')"><i class="fa fa-trash"></i> Delete</button>` : ''}
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

function openPoCreateModal() {
    const activeSups = suppliersList.filter(s => s.is_active !== false);
    if (activeSups.length === 0) {
        alert('Please add at least one active supplier first.');
        return;
    }
    const sel = document.getElementById('poSupplierSelect');
    sel.innerHTML = activeSups.map(s => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.supplier_code || '')} ${escapeHtml(s.name)}</option>`).join('');
    document.getElementById('poExpectedDateInput').value = '';
    document.getElementById('poFreightInput').value = 0;
    document.getElementById('poOtherFeesInput').value = 0;
    document.getElementById('poNoteInput').value = '';
    document.getElementById('poDraftLinesWrap').innerHTML = '';
    addPoDraftLine();
    recalcPoDraftTotal();
    document.getElementById('poCreateModal').classList.add('open');
}

function closePoCreateModal() {
    document.getElementById('poCreateModal').classList.remove('open');
}

function addPoDraftLine() {
    const wrap = document.getElementById('poDraftLinesWrap');
    if (!wrap) return;
    const activeProducts = products.filter(p => !p.is_deleted);
    const row = document.createElement('div');
    row.className = 'po-draft-line';
    row.style.cssText = 'display:grid; grid-template-columns:2fr 0.8fr 0.8fr 1fr auto; gap:6px; margin-bottom:6px; align-items:center;';

    const opts = activeProducts.map(p =>
        `<option value="${p.id}" data-sku="${escapeHtml(p.sku || '')}" data-name="${escapeHtml(p.name)}" data-unit="${escapeHtml(p.base_unit_name || 'pcs')}" data-cost="${Number(p.cost_price || 0)}">${escapeHtml(p.sku || '')} — ${escapeHtml(p.name)}</option>`
    ).join('');

    row.innerHTML = `
        <select class="po-line-prod" style="padding:6px; border:1px solid #cbd5e1; border-radius:6px;">${opts}</select>
        <input type="text" class="po-line-unit" placeholder="Unit" value="pcs" style="padding:6px; border:1px solid #cbd5e1; border-radius:6px;">
        <input type="number" class="po-line-qty" min="1" step="any" value="1" oninput="recalcPoDraftTotal()" style="padding:6px; border:1px solid #cbd5e1; border-radius:6px;">
        <input type="number" class="po-line-cost" min="0" step="any" value="0" oninput="recalcPoDraftTotal()" style="padding:6px; border:1px solid #cbd5e1; border-radius:6px;">
        <button type="button" class="btn-sm danger" onclick="this.parentElement.remove(); recalcPoDraftTotal();">&times;</button>
    `;

    const sel = row.querySelector('.po-line-prod');
    const syncDefaults = () => {
        const opt = sel.options[sel.selectedIndex];
        if (!opt) return;
        row.querySelector('.po-line-unit').value = opt.getAttribute('data-unit') || 'pcs';
        row.querySelector('.po-line-cost').value = opt.getAttribute('data-cost') || 0;
        recalcPoDraftTotal();
    };
    sel.addEventListener('change', syncDefaults);
    wrap.appendChild(row);
    syncDefaults();
}

function recalcPoDraftTotal() {
    let subtotal = 0;
    document.querySelectorAll('#poDraftLinesWrap .po-draft-line').forEach(row => {
        const qty = Number(row.querySelector('.po-line-qty').value || 0);
        const cost = Number(row.querySelector('.po-line-cost').value || 0);
        subtotal += qty * cost;
    });
    const freight = Number(document.getElementById('poFreightInput')?.value || 0);
    const otherFees = Number(document.getElementById('poOtherFeesInput')?.value || 0);
    const subEl = document.getElementById('poDraftSubtotal');
    const grandEl = document.getElementById('poDraftGrandTotal');
    if (subEl) subEl.innerText = `${subtotal.toLocaleString()} MMK`;
    if (grandEl) grandEl.innerText = `${(subtotal + freight + otherFees).toLocaleString()} MMK`;
}

async function submitCreatePurchaseOrder() {
    const supplierId = document.getElementById('poSupplierSelect').value;
    if (!supplierId) {
        alert('Please select a supplier.');
        return;
    }

    const items = [];
    document.querySelectorAll('#poDraftLinesWrap .po-draft-line').forEach(row => {
        const sel = row.querySelector('.po-line-prod');
        const opt = sel.options[sel.selectedIndex];
        const qty = Number(row.querySelector('.po-line-qty').value || 0);
        const cost = Number(row.querySelector('.po-line-cost').value || 0);
        if (sel.value && qty > 0) {
            items.push({
                product_id: Number(sel.value),
                product_sku: opt ? opt.getAttribute('data-sku') : '',
                product_name: opt ? opt.getAttribute('data-name') : '',
                unit_name: row.querySelector('.po-line-unit').value.trim() || 'pcs',
                multiplier_to_base: 1,
                ordered_qty: qty,
                qty: qty,
                unit_cost: cost
            });
        }
    });

    if (items.length === 0) {
        alert('Please add at least one item with quantity greater than 0.');
        return;
    }

    const payload = {
        supplier_id: supplierId,
        expected_date: document.getElementById('poExpectedDateInput').value || null,
        freight_cost: Number(document.getElementById('poFreightInput').value || 0),
        other_fees: Number(document.getElementById('poOtherFeesInput').value || 0),
        note: document.getElementById('poNoteInput').value.trim() || null,
        items
    };

    const btn = document.getElementById('createPoBtn');
    btn.disabled = true;
    try {
        const { data, error } = await supabaseClient.rpc('rpc_create_purchase_order', { p_payload: payload });
        if (error || (data && data.success === false)) {
            alert('Create PO failed: ' + ((data && data.error) ? data.error : (error ? error.message : 'Error')));
            return;
        }
        closePoCreateModal();
        showPosToast('Purchase order created!');
        await loadSuppliersAndPos();
    } finally {
        btn.disabled = false;
    }
}

async function changePoStatus(poId, newStatus) {
    const note = prompt(`Optional note for changing status to ${newStatus}:`) || null;
    const { data, error } = await supabaseClient.rpc('rpc_update_po_status', {
        p_po_id: poId,
        p_new_status: newStatus,
        p_note: note,
        p_user_agent: navigator.userAgent
    });
    if (error || (data && data.success === false)) {
        alert('Status update failed: ' + ((data && data.error) ? data.error : (error ? error.message : 'Error')));
        return;
    }
    showPosToast(`PO status updated to ${newStatus}.`);
    await loadSuppliersAndPos();
}

function openPoReceiveModal(poId) {
    const po = purchaseOrdersList.find(p => String(p.id) === String(poId));
    if (!po) return;
    pendingPoReceiveIdemKey = null;
    document.getElementById('receivePoIdInput').value = po.id;
    document.getElementById('receivePoLabel').innerText = `${po.po_no || po.id} — ${po.supplier_name || ''}`;
    document.getElementById('receivePoFreightInput').value = Number(po.freight_cost || 0);
    document.getElementById('receivePoOtherFeesInput').value = Number(po.other_fees || 0);
    document.getElementById('receivePoNoteInput').value = '';
    document.getElementById('receivePoUpdateCostInput').checked = true;
    document.getElementById('poReceiveModal').classList.add('open');
}

function closePoReceiveModal() {
    document.getElementById('poReceiveModal').classList.remove('open');
}

async function submitReceivePurchaseOrder() {
    const poId = document.getElementById('receivePoIdInput').value;
    if (!poId) return;
    const freight = Number(document.getElementById('receivePoFreightInput').value || 0);
    const otherFees = Number(document.getElementById('receivePoOtherFeesInput').value || 0);
    const updateCost = document.getElementById('receivePoUpdateCostInput').checked;
    const note = document.getElementById('receivePoNoteInput').value.trim() || null;

    if (!pendingPoReceiveIdemKey) pendingPoReceiveIdemKey = makeIdempotencyKey('grn');
    const btn = document.getElementById('confirmReceivePoBtn');
    btn.disabled = true;
    try {
        const { data, error } = await supabaseClient.rpc('rpc_receive_purchase_order', {
            p_po_id: poId,
            p_freight_cost: freight,
            p_other_fees: otherFees,
            p_update_product_cost: updateCost,
            p_note: note,
            p_idempotency_key: pendingPoReceiveIdemKey,
            p_user_agent: navigator.userAgent
        });
        if (error || (data && data.success === false)) {
            if (data && data.success === false) pendingPoReceiveIdemKey = null;
            alert('Receive PO failed: ' + ((data && data.error) ? data.error : (error ? error.message : 'Error')));
            return;
        }
        pendingPoReceiveIdemKey = null;
        closePoReceiveModal();
        showPosToast('PO received & stock updated!');
        await refreshPosData();
        await loadSuppliersAndPos();
    } finally {
        btn.disabled = false;
    }
}

function printPoSlipById(poId) {
    const po = purchaseOrdersList.find(p => String(p.id) === String(poId));
    if (!po) return;
    const win = window.open('', '_blank', 'width=440,height=760');
    if (!win) {
        alert('Please allow pop-ups in your browser to print the PO / GRN slip.');
        return;
    }
    const items = Array.isArray(po.items) ? po.items : [];
    const rowsHtml = items.map(i => `
        <tr>
            <td>${escapeHtml(i.product_name || i.product_sku || i.product_id)}<br><small style="color:#666;">${escapeHtml(i.ordered_qty)} ${escapeHtml(i.unit_name || '')} @ ${Number(i.landed_unit_cost || i.unit_cost || 0).toLocaleString()}</small></td>
            <td style="text-align:right; font-weight:700;">${Number(i.line_subtotal || (Number(i.ordered_qty || 0) * Number(i.unit_cost || 0))).toLocaleString()}</td>
        </tr>
    `).join('');

    win.document.write(`
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="UTF-8">
            <title>${escapeHtml(po.po_no || 'PO')}</title>
            <style>
                @font-face {
                    font-family: 'Pyidaungsu';
                    src: local('Pyidaungsu'), url('https://cdn.jsdelivr.net/gh/mgyway/pyidaungsu-font@master/Pyidaungsu-2.5.3_Regular.ttf') format('truetype');
                }
                body { font-family: 'Pyidaungsu', 'Padauk', 'Noto Sans Myanmar', sans-serif; width: 300px; margin: 0 auto; padding: 14px; color: #111; font-size: 13px; line-height: 1.5; }
                .center { text-align: center; }
                .divider { border-top: 1px dashed #333; margin: 8px 0; }
                table { width: 100%; border-collapse: collapse; }
                td { padding: 4px 0; vertical-align: top; }
                .row { display: flex; justify-content: space-between; padding: 2px 0; }
                .bold { font-weight: 800; }
                @media print { body { width: 100%; padding: 0; } }
            </style>
        </head>
        <body>
            <div class="center">
                <strong style="font-size:16px;">${escapeHtml(shopProfile.shop_name || 'Ko Soe Love Pets')}</strong><br>
                <strong>${po.status === 'RECEIVED' ? 'GOODS RECEIPT NOTE (GRN)' : 'PURCHASE ORDER'}</strong><br>
                ${escapeHtml(po.po_no || po.id)} (${escapeHtml(po.status)})
            </div>
            <div class="divider"></div>
            <div>
                Supplier: ${escapeHtml(po.supplier_name || '-')}<br>
                Expected: ${escapeHtml(po.expected_date || '-')}<br>
                ${po.received_at ? `Received: ${new Date(po.received_at).toLocaleString()}<br>` : ''}
                ${po.note ? `Note: ${escapeHtml(po.note)}` : ''}
            </div>
            <div class="divider"></div>
            <table><tbody>${rowsHtml || '<tr><td colspan="2">No line items returned.</td></tr>'}</tbody></table>
            <div class="divider"></div>
            <div class="row"><span>Subtotal:</span><span>${Number(po.subtotal || 0).toLocaleString()} MMK</span></div>
            <div class="row"><span>Freight:</span><span>${Number(po.freight_cost || 0).toLocaleString()} MMK</span></div>
            <div class="row"><span>Other Fees:</span><span>${Number(po.other_fees || 0).toLocaleString()} MMK</span></div>
            <div class="row bold"><span>Total Landed:</span><span>${Number(po.total_landed_cost || po.subtotal || 0).toLocaleString()} MMK</span></div>
            <script>window.onload = function() { setTimeout(function(){ window.print(); }, 300); };<\/script>
        </body>
        </html>
    `);
    win.document.close();
}

// ==========================================
// 11. PHASE 4: ALERTS, P&L REPORTING & DELETE
// ==========================================
function getLocalIsoDate(dateObj = new Date()) {
    return dateObj.toLocaleDateString('en-CA');
}

// --- A. Delete Supplier & Purchase Order ---
async function deleteSupplierRecord(supplierId) {
    const sup = suppliersList.find(s => String(s.id) === String(supplierId));
    const label = sup ? `${sup.supplier_code || ''} ${sup.name}`.trim() : supplierId;
    if (!confirm(`Permanently delete supplier "${label}"?\n\nNote: Suppliers linked to Purchase Orders cannot be deleted (deactivate them instead).`)) return;

    const { data, error } = await supabaseClient.rpc('rpc_delete_supplier', {
        p_supplier_id: String(supplierId)
    });
    if (error || !data || !data.success) {
        alert('Delete supplier blocked: ' + ((data && data.error) ? data.error : (error ? error.message : 'Error')));
        return;
    }
    showPosToast(`Deleted supplier: ${label}`);
    await loadSuppliersAndPos();
}

async function deletePoRecord(poId) {
    const po = purchaseOrdersList.find(p => String(p.id) === String(poId));
    const label = po ? (po.po_no || po.id) : poId;
    if (!confirm(`Permanently delete Purchase Order "${label}"?\n\nOnly DRAFT or CANCELLED POs can be deleted.`)) return;

    const { data, error } = await supabaseClient.rpc('rpc_delete_purchase_order', {
        p_po_id: String(poId)
    });
    if (error || !data || !data.success) {
        alert('Delete PO blocked: ' + ((data && data.error) ? data.error : (error ? error.message : 'Error')));
        return;
    }
    showPosToast(`Deleted PO: ${label}`);
    await loadSuppliersAndPos();
}

// --- B. Dashboard Alerts (Low Stock, Expiry, Pending POs) ---
function computeDashboardAlerts() {
    const outOfStock = [];
    const lowStock = [];
    const expired = [];
    const expiringSoon = [];
    const todayMs = new Date().setHours(0, 0, 0, 0);
    const todayStr = getLocalIsoDate();

    products.forEach(p => {
        if (p.is_deleted) return;
        const st = getStockForProduct(p);
        if (st.status === 'OUT_OF_STOCK') outOfStock.push({ ...p, stock_qty: st.qty });
        else if (st.status === 'LOW_STOCK') lowStock.push({ ...p, stock_qty: st.qty });

        const expStr = p.exp ? String(p.exp).trim() : '';
        if (/^\d{4}-\d{2}-\d{2}$/.test(expStr)) {
            const diffDays = Math.ceil((new Date(expStr + 'T00:00:00').getTime() - todayMs) / 86400000);
            if (diffDays <= 0) expired.push({ ...p, exp: expStr, diffDays, stock_qty: st.qty });
            else if (diffDays <= expiryWarnDays2) expiringSoon.push({ ...p, exp: expStr, diffDays, stock_qty: st.qty });
        }
    });

    const pendingPos = purchaseOrdersList
        .filter(po => ['DRAFT', 'ORDERED'].includes(String(po.status || '').toUpperCase()))
        .map(po => ({
            ...po,
            isOverdue: Boolean(po.expected_date && String(po.expected_date) < todayStr)
        }));

    expiringSoon.sort((a, b) => a.diffDays - b.diffDays);
    expired.sort((a, b) => a.diffDays - b.diffDays);
    const total = outOfStock.length + lowStock.length + expired.length + expiringSoon.length + pendingPos.length;
    const hasCritical = outOfStock.length > 0 || expired.length > 0 || pendingPos.some(p => p.isOverdue);

    return { outOfStock, lowStock, expired, expiringSoon, pendingPos, total, hasCritical };
}

function renderDashboardAlertsBadge() {
    const chip = document.getElementById('posAlertsChip');
    const badge = document.getElementById('posAlertsBadge');
    const banner = document.getElementById('v88AlertBanner');
    const bannerText = document.getElementById('v88AlertBannerText');
    const a = computeDashboardAlerts();

    if (chip && badge) {
        badge.innerText = a.total;
        if (a.total === 0) {
            chip.style.background = '#dcfce7';
            chip.style.color = '#166534';
        } else if (a.hasCritical) {
            chip.style.background = '#fee2e2';
            chip.style.color = '#991b1b';
        } else {
            chip.style.background = '#fef3c7';
            chip.style.color = '#92400e';
        }
    }

    if (!banner || !bannerText) return;
    if (!currentUser || a.total === 0) {
        v88CurrentAlertSig = '';
        v88AlertDismissedSig = '';
        banner.hidden = true;
        return;
    }

    const overdueCount = a.pendingPos.filter(po => po.isOverdue).length;
    v88CurrentAlertSig = `${a.expired.length}|${a.expiringSoon.length}|${a.outOfStock.length}|${a.lowStock.length}|${a.pendingPos.length}|${overdueCount}`;

    const parts = [];
    if (currentPosLang === 'mm') {
        if (a.expired.length) parts.push(`သက်တမ်းကုန် ${a.expired.length}`);
        if (a.expiringSoon.length) parts.push(`သက်တမ်းကုန်ခါနီး ${a.expiringSoon.length}`);
        if (a.outOfStock.length) parts.push(`ပစ္စည်းပြတ် ${a.outOfStock.length}`);
        if (a.lowStock.length) parts.push(`လက်ကျန်နည်း ${a.lowStock.length}`);
        if (a.pendingPos.length) parts.push(`Pending PO ${a.pendingPos.length}${overdueCount ? ` (Overdue ${overdueCount})` : ''}`);
        bannerText.textContent = `သတိပေးချက်များ: ${parts.join(' • ')}`;
    } else {
        if (a.expired.length) parts.push(`${a.expired.length} Expired`);
        if (a.expiringSoon.length) parts.push(`${a.expiringSoon.length} Expiring Soon`);
        if (a.outOfStock.length) parts.push(`${a.outOfStock.length} Out of Stock`);
        if (a.lowStock.length) parts.push(`${a.lowStock.length} Low Stock`);
        if (a.pendingPos.length) parts.push(`${a.pendingPos.length} Pending PO${a.pendingPos.length > 1 ? 's' : ''}${overdueCount ? ` (${overdueCount} overdue)` : ''}`);
        bannerText.textContent = `Alerts: ${parts.join(' • ')}`;
    }

    banner.hidden = (v88CurrentAlertSig === v88AlertDismissedSig);
    updateV88TopbarOffset();
}

function dismissV88AlertBanner() {
    v88AlertDismissedSig = v88CurrentAlertSig;
    const banner = document.getElementById('v88AlertBanner');
    if (banner) banner.hidden = true;
}

function openAlertsModal() {
    const body = document.getElementById('alertsModalBody');
    const modal = document.getElementById('alertsModal');
    if (!body || !modal) return;
    const a = computeDashboardAlerts();

    if (a.total === 0) {
        body.innerHTML = '<p style="text-align:center; color:#16a34a; font-weight:700; padding:24px;">All clear — no low stock, expiry, or pending PO alerts.</p>';
        modal.classList.add('open');
        return;
    }

    const section = (title, color, count, rowsHtml, actionBtn = '') => {
        if (count === 0) return '';
        return `
            <div style="border:1px solid #e2e8f0; border-left:4px solid ${color}; border-radius:8px; padding:12px; margin-bottom:12px;">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                    <strong style="color:${color};">${title} (${count})</strong>
                    ${actionBtn}
                </div>
                <div style="font-size:13px; max-height:180px; overflow-y:auto;">${rowsHtml}</div>
            </div>
        `;
    };

    const goRestock = `<button type="button" class="btn-sm" onclick="closeAlertsModal(); switchPosTab('restock');">Open Stock-In</button>`;
    const goPos = `<button type="button" class="btn-sm" onclick="closeAlertsModal(); switchPosTab('suppliers');">Open POs</button>`;

    body.innerHTML =
        section('Expired Products', '#dc2626', a.expired.length,
            a.expired.map(p => `<div style="padding:3px 0;"><code>${escapeHtml(p.sku || '-')}</code> ${escapeHtml(p.name)} — <strong>Exp: ${escapeHtml(p.exp)}</strong> (${p.diffDays}d) | Stock: ${p.stock_qty}</div>`).join(''),
            goRestock) +
        section(`Expiring Soon (≤ ${expiryWarnDays2}d)`, '#d97706', a.expiringSoon.length,
            a.expiringSoon.map(p => `<div style="padding:3px 0;"><code>${escapeHtml(p.sku || '-')}</code> ${escapeHtml(p.name)} — <strong style="color:${p.diffDays <= expiryWarnDays1 ? '#ea580c' : '#b45309'};">${p.diffDays}d left (${escapeHtml(p.exp)})</strong> | Stock: ${p.stock_qty}</div>`).join(''),
            goRestock) +
        section('Out of Stock', '#dc2626', a.outOfStock.length,
            a.outOfStock.map(p => `<div style="padding:3px 0;"><code>${escapeHtml(p.sku || '-')}</code> ${escapeHtml(p.name)} — <strong>0 left</strong></div>`).join(''),
            goRestock) +
        section(`Low Stock (≤ ${lowThreshold})`, '#ea580c', a.lowStock.length,
            a.lowStock.map(p => `<div style="padding:3px 0;"><code>${escapeHtml(p.sku || '-')}</code> ${escapeHtml(p.name)} — <strong>${p.stock_qty} left</strong></div>`).join(''),
            goRestock) +
        section('Pending Purchase Orders', '#2563eb', a.pendingPos.length,
            a.pendingPos.map(po => `<div style="padding:3px 0;"><code>${escapeHtml(po.po_no || po.id)}</code> ${escapeHtml(po.supplier_name || '-')} — <strong>${escapeHtml(po.status)}</strong>${po.expected_date ? ` | Exp: ${escapeHtml(po.expected_date)}` : ''}${po.isOverdue ? ' <span style="color:#dc2626;font-weight:800;">[OVERDUE]</span>' : ''}</div>`).join(''),
            goPos);

    modal.classList.add('open');
}

function closeAlertsModal() {
    const modal = document.getElementById('alertsModal');
    if (modal) modal.classList.remove('open');
}

// --- C. Profit & P&L + OpEx / CapEx ---
function initPnlDefaultDates() {
    const f = document.getElementById('pnlDateFrom');
    const t = document.getElementById('pnlDateTo');
    const expDate = document.getElementById('expDateInput');
    const today = getLocalIsoDate();
    if (f && !f.value) f.value = today.slice(0, 8) + '01';
    if (t && !t.value) t.value = today;
    if (expDate && !expDate.value) expDate.value = today;
}

function setPnlPreset(preset) {
    const f = document.getElementById('pnlDateFrom');
    const t = document.getElementById('pnlDateTo');
    if (!f || !t) return;
    const now = new Date();
    const today = getLocalIsoDate(now);
    if (preset === 'today') {
        f.value = today;
        t.value = today;
    } else if (preset === '7d') {
        const start = new Date(now.getTime() - 6 * 86400000);
        f.value = getLocalIsoDate(start);
        t.value = today;
    } else {
        f.value = today.slice(0, 8) + '01';
        t.value = today;
    }
    loadPnlReport();
}

async function loadPnlReport() {
    initPnlDefaultDates();
    const fromEl = document.getElementById('pnlDateFrom');
    const toEl = document.getElementById('pnlDateTo');
    if (!fromEl || !toEl) return;
    const dateFrom = fromEl.value;
    const dateTo = toEl.value;

    const [pnlRes, expRes] = await Promise.all([
        supabaseClient.rpc('rpc_get_pnl_report', { p_date_from: dateFrom, p_date_to: dateTo }),
        supabaseClient.rpc('rpc_list_expenses', { p_date_from: dateFrom, p_date_to: dateTo })
    ]);

    if (pnlRes.error || !pnlRes.data || !pnlRes.data.success) {
        console.error('rpc_get_pnl_report error:', pnlRes.error || pnlRes.data);
        showPosToast('P&L load failed: ' + ((pnlRes.data && pnlRes.data.error) || (pnlRes.error ? pnlRes.error.message : 'Error')));
        return;
    }

    lastPnlData = pnlRes.data;
    const s = pnlRes.data.summary || {};
    const fmt = (n) => `${Number(n || 0).toLocaleString()} MMK`;
    const setText = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.innerText = val;
    };

    setText('pnlSaleCount', s.sale_count || 0);
    setText('pnlDiscountVal', fmt(s.total_discount));
    setText('pnlKpiRevenue', fmt(s.net_revenue));
    setText('pnlKpiCogs', fmt(s.cogs));
    setText('pnlUnitsSold', Number(s.units_sold || 0).toLocaleString());
    setText('pnlKpiGrossProfit', fmt(s.gross_profit));
    setText('pnlKpiMargin', `${Number(s.gross_margin_pct || 0)}%`);
    setText('pnlKpiOpex', fmt(s.opex_total));
    const npEl = document.getElementById('pnlKpiNetProfit');
    if (npEl) {
        npEl.innerText = fmt(s.net_operating_profit);
        npEl.style.color = Number(s.net_operating_profit || 0) >= 0 ? '#16a34a' : '#dc2626';
    }
    setText('pnlKpiCapex', fmt(s.capex_total));
    setText('pnlCashAfterCapex', fmt(s.net_cash_after_capex));

    const missing = Array.isArray(pnlRes.data.missing_cost_skus) ? pnlRes.data.missing_cost_skus : [];
    const warn = document.getElementById('pnlMissingCostBanner');
    if (warn) {
        if (missing.length > 0) {
            warn.classList.remove('hidden');
            warn.innerHTML = `<strong>Warning:</strong> ${missing.length} sold SKU(s) have no <code>cost_price</code> set (margin assumes 0 cost): ${escapeHtml(missing.join(', '))}. Set cost via PO receive or Supabase.`;
        } else {
            warn.classList.add('hidden');
        }
    }

    const pBody = document.getElementById('pnlProductTableBody');
    if (pBody) {
        const byProd = Array.isArray(pnlRes.data.by_product) ? pnlRes.data.by_product : [];
        if (byProd.length === 0) {
            pBody.innerHTML = '<tr><td colspan="7" style="text-align:center; color:#64748b; padding:16px;">No completed sales in this date range.</td></tr>';
        } else {
            pBody.innerHTML = byProd.map(r => `
                <tr style="border-bottom:1px solid #f1f5f9;">
                    <td style="padding:8px;"><code>${escapeHtml(r.sku)}</code></td>
                    <td style="padding:8px;">${escapeHtml(r.product_name)}${r.missing_cost ? ' <small style="color:#b45309;">[No Cost]</small>' : ''}</td>
                    <td style="padding:8px;">${Number(r.qty_sold || 0).toLocaleString()}</td>
                    <td style="padding:8px;">${fmt(r.gross_sales)}</td>
                    <td style="padding:8px;">${fmt(r.cogs)}</td>
                    <td style="padding:8px;"><strong style="color:${Number(r.gross_profit || 0) >= 0 ? '#16a34a' : '#dc2626'};">${fmt(r.gross_profit)}</strong></td>
                    <td style="padding:8px;"><strong>${Number(r.margin_pct || 0)}%</strong></td>
                </tr>
            `).join('');
        }
    }

    const eBody = document.getElementById('pnlExpensesTableBody');
    if (expRes.error || !expRes.data || !expRes.data.success) {
        lastExpensesList = [];
        console.error('rpc_list_expenses error:', expRes.error || expRes.data);
        if (eBody) {
            eBody.innerHTML = `<tr><td colspan="7" style="text-align:center; color:#dc2626; padding:16px;">${escapeHtml((expRes.data && expRes.data.error) || (expRes.error ? expRes.error.message : 'Failed to load expenses.'))}</td></tr>`;
        }
    } else {
        lastExpensesList = Array.isArray(expRes.data.rows) ? expRes.data.rows : [];
        if (eBody) {
            if (lastExpensesList.length === 0) {
                eBody.innerHTML = '<tr><td colspan="7" style="text-align:center; color:#64748b; padding:16px;">No OpEx / CapEx entries in this date range.</td></tr>';
            } else {
                eBody.innerHTML = lastExpensesList.map(e => `
                    <tr style="border-bottom:1px solid #f1f5f9;">
                        <td style="padding:8px;"><small>${escapeHtml(e.expense_date)}</small></td>
                        <td style="padding:8px;"><span class="stock-badge ${e.entry_type === 'CAPEX' ? 'low' : 'out'}">${escapeHtml(e.entry_type)}</span></td>
                        <td style="padding:8px;">${escapeHtml(e.category)}</td>
                        <td style="padding:8px;">${escapeHtml(e.description)}</td>
                        <td style="padding:8px;"><strong>${fmt(e.amount)}</strong></td>
                        <td style="padding:8px;"><small>${escapeHtml(e.payment_method || '')} ${escapeHtml(e.reference_no || '')}</small></td>
                        <td style="padding:8px;">
                            <button type="button" class="btn-sm danger" onclick="deleteExpenseRecord(${Number(e.id)})">&times;</button>
                        </td>
                    </tr>
                `).join('');
            }
        }
    }
}

async function submitExpenseRecord() {
    const entryType = document.getElementById('expTypeInput').value;
    const category = document.getElementById('expCategoryInput').value.trim();
    const desc = document.getElementById('expDescInput').value.trim();
    const amount = Number(document.getElementById('expAmountInput').value);
    const expDate = document.getElementById('expDateInput').value || getLocalIsoDate();
    const payMethod = document.getElementById('expPayMethodInput').value;
    const refNo = document.getElementById('expRefInput').value.trim() || null;

    if (!category || !desc || !(amount > 0)) {
        alert('Please enter category, description, and an amount greater than 0.');
        return;
    }

    const btn = document.getElementById('saveExpenseBtn');
    btn.disabled = true;
    try {
        const { data, error } = await supabaseClient.rpc('rpc_save_expense', {
            p_entry_type: entryType,
            p_category: category,
            p_description: desc,
            p_amount: amount,
            p_expense_date: expDate,
            p_payment_method: payMethod,
            p_reference_no: refNo,
            p_actor_name: currentUser ? currentUser.display_name : 'Staff'
        });
        if (error || !data || !data.success) {
            alert('Save expense failed: ' + ((data && data.error) ? data.error : (error ? error.message : 'Error')));
            return;
        }
        document.getElementById('expCategoryInput').value = '';
        document.getElementById('expDescInput').value = '';
        document.getElementById('expAmountInput').value = '';
        document.getElementById('expRefInput').value = '';
        showPosToast(`${entryType} saved: ${amount.toLocaleString()} MMK`);
        await loadPnlReport();
    } finally {
        btn.disabled = false;
    }
}

async function deleteExpenseRecord(id) {
    if (!confirm('Delete this expense/CapEx record?')) return;
    const { data, error } = await supabaseClient.rpc('rpc_delete_expense', { p_id: Number(id) });
    if (error || !data || !data.success) {
        alert('Delete failed: ' + ((data && data.error) ? data.error : (error ? error.message : 'Error')));
        return;
    }
    showPosToast('Expense entry deleted.');
    await loadPnlReport();
}

function exportPnlCsv() {
    if (!lastPnlData) {
        alert('Load a P&L report first.');
        return;
    }
    const s = lastPnlData.summary || {};
    const rows = [
        ['Ko Soe Love Pets — Profit & P&L Report', `${lastPnlData.date_from} to ${lastPnlData.date_to}`],
        [],
        ['SUMMARY METRIC', 'VALUE'],
        ['Completed Sales', s.sale_count],
        ['Units Sold', s.units_sold],
        ['Gross Sales (MMK)', s.gross_sales],
        ['Discounts (MMK)', s.total_discount],
        ['Net Revenue (MMK)', s.net_revenue],
        ['COGS (MMK)', s.cogs],
        ['Gross Profit (MMK)', s.gross_profit],
        ['Gross Margin (%)', s.gross_margin_pct],
        ['Operating Expenses / OpEx (MMK)', s.opex_total],
        ['Net Operating Profit (MMK)', s.net_operating_profit],
        ['CapEx (MMK)', s.capex_total],
        ['Net Cash After CapEx (MMK)', s.net_cash_after_capex],
        [],
        ['SKU', 'Product', 'Qty Sold', 'Line Sales (MMK)', 'COGS (MMK)', 'Gross Profit (MMK)', 'Margin (%)']
    ];
    (lastPnlData.by_product || []).forEach(r => {
        rows.push([r.sku, r.product_name, r.qty_sold, r.gross_sales, r.cogs, r.gross_profit, r.margin_pct]);
    });
    rows.push([], ['EXPENSE DATE', 'TYPE', 'CATEGORY', 'DESCRIPTION', 'AMOUNT (MMK)', 'PAYMENT METHOD', 'REF']);
    lastExpensesList.forEach(e => {
        rows.push([e.expense_date, e.entry_type, e.category, e.description, e.amount, e.payment_method || '', e.reference_no || '']);
    });
    downloadCsvFile(`KoSoeLovePets_PnL_${lastPnlData.date_from}_to_${lastPnlData.date_to}.csv`, rows);
}
