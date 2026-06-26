// ================================================================
// 📦 SCRIPT.JS – ऑनलाइन शॉप (Updated with fixes)
// ================================================================

// ---------- GLOBALS ----------
let currentUser = null;
let isSuperAdmin = false;
let currentPage = 'home';
let currentAdminSection = 'dashboard';
let selectedProductId = null;
let selectedOrderId = null;
let selectedComplaintId = null;
let currentLanguage = 'hi'; // 'hi' or 'en'

// ---------- DOM REFS ----------
const $ = id => document.getElementById(id);
const $$ = sel => document.querySelectorAll(sel);

// ---------- SUPER ADMINS ----------
const SUPER_ADMINS = ['nitinshab43@gmail.com']; // Replace with your admin email

// ================================================================
// 🔐 AUTHENTICATION
// ================================================================

async function handleLogin() {
    const email = $('login-email').value.trim();
    const pass = $('login-password').value.trim();
    const errEl = $('login-error');
    errEl.style.display = 'none';
    if (!email || !pass) {
        errEl.textContent = 'Please enter email and password.';
        errEl.style.display = 'block';
        return;
    }
    try {
        await auth.signInWithEmailAndPassword(email, pass);
        closeModal('login-modal');
        $('login-email').value = '';
        $('login-password').value = '';
    } catch (e) {
        errEl.textContent = e.message;
        errEl.style.display = 'block';
    }
}

async function handleLogout() {
    await auth.signOut();
    location.reload();
}

auth.onAuthStateChanged(user => {
    currentUser = user;
    if (user) {
        isSuperAdmin = SUPER_ADMINS.includes(user.email);
        if (isSuperAdmin) {
            showAdminUI();
            loadAllAdminData();
        } else {
            alert('Access restricted to Super Admins only.');
            auth.signOut();
            return;
        }
        $('auth-btn').textContent = '👤 Admin';
        $('auth-btn').onclick = () => toggleAdminPanel();
        $('nav-admin-link').style.display = 'inline-block';
        $('mobile-nav-admin').style.display = 'block';
        $('admin-user-badge').textContent = `👤 ${user.email}`;
    } else {
        isSuperAdmin = false;
        $('auth-btn').textContent = 'Login';
        $('auth-btn').onclick = () => openModal('login-modal');
        $('nav-admin-link').style.display = 'none';
        $('mobile-nav-admin').style.display = 'none';
        hideAdminPanel();
    }
});

// ---------- ADMIN UI TOGGLE ----------
function toggleAdminPanel() {
    const panel = $('admin-panel');
    if (panel.style.display === 'none' || panel.style.display === '') {
        if (isSuperAdmin) showAdminUI();
    } else {
        hideAdminPanel();
    }
}
function showAdminUI() {
    $('admin-panel').style.display = 'block';
    document.body.style.overflow = 'hidden';
    updateAdminStats();
}
function hideAdminPanel() {
    $('admin-panel').style.display = 'none';
    document.body.style.overflow = '';
}
function adminNavigate(section) {
    currentAdminSection = section;
    $$('.admin-section').forEach(el => el.classList.remove('active'));
    const target = $(`admin-${section}`);
    if (target) target.classList.add('active');
    $$('.admin-nav-link').forEach(el => el.classList.remove('active'));
    const link = document.querySelector(`.admin-nav-link[data-admin="${section}"]`);
    if (link) link.classList.add('active');
    const titles = {
        dashboard: '📊 Dashboard',
        products: '📦 Products',
        categories: '📂 Categories',
        orders: '📋 Orders',
        complaints: '📞 Complaints',
        notices: '📢 Notices',
        theme: '🎨 Theme',
        texts: '✏️ Texts',
        settings: '⚙️ Settings'
    };
    $('admin-page-title').textContent = titles[section] || section;
}
document.querySelectorAll('.admin-nav-link').forEach(link => {
    link.addEventListener('click', e => {
        e.preventDefault();
        adminNavigate(link.dataset.admin);
    });
});
$('admin-view-site-btn').addEventListener('click', () => {
    hideAdminPanel();
    navigateTo('home');
});
$('admin-logout-btn').addEventListener('click', handleLogout);

// ================================================================
// 📊 DASHBOARD STATS
// ================================================================

async function updateAdminStats() {
    const products = await db.collection('products').get();
    const orders = await db.collection('orders').get();
    const pending = await db.collection('orders').where('status', '==', 'pending').get();
    const complaints = await db.collection('complaints').get();
    $('admin-stat-products').textContent = products.size;
    $('admin-stat-orders').textContent = orders.size;
    $('admin-stat-pending').textContent = pending.size;
    $('admin-stat-complaints').textContent = complaints.size;
}

// ================================================================
// 🔄 REAL-TIME LISTENERS
// ================================================================

function listenToCollection(collectionName, containerId, renderFn, orderByField = 'createdAt') {
    const container = $(containerId);
    if (!container) return;
    db.collection(collectionName).orderBy(orderByField, 'desc').onSnapshot(snapshot => {
        const items = [];
        snapshot.forEach(doc => items.push({ id: doc.id, ...doc.data() }));
        renderFn(container, items);
        if (isSuperAdmin) updateAdminStats();
    }, error => console.error(`Error listening to ${collectionName}:`, error));
}

// ================================================================
// 📦 PRODUCTS – RENDER
// ================================================================

function renderProducts(container, items) {
    if (!items.length) {
        container.innerHTML = '<p class="empty-message">कोई प्रोडक्ट नहीं है।</p>';
        return;
    }
    container.innerHTML = items.map(p => `
        <div class="product-card glass-card" data-category="${p.category || ''}">
            ${p.image ? `<img src="${p.image}" alt="${p.name}" />` : `<div style="height:150px;display:flex;align-items:center;justify-content:center;background:var(--surface);border-radius:12px;font-size:40px;">📦</div>`}
            <h4>${p.name}</h4>
            <div class="category-badge">${p.category || 'General'}</div>
            <div class="price">₹${p.price}</div>
            <p style="font-size:13px;color:var(--text-muted);margin:6px 0;">${p.description || ''}</p>
            <button class="btn btn-primary btn-sm" onclick="openOrderModal('${p.id}')">🛒 Order Now</button>
        </div>
    `).join('');
}

function renderAdminProducts(container, items) {
    if (!items.length) {
        container.innerHTML = '<p class="empty-message">No products.</p>';
        return;
    }
    container.innerHTML = items.map(p => `
        <div class="admin-list-item">
            <div><strong>${p.name}</strong> (₹${p.price}) <span class="badge">${p.category || 'General'}</span></div>
            <div>
                <button class="btn btn-sm btn-outline" onclick="editProduct('${p.id}')">✏️</button>
                <button class="btn btn-sm btn-danger" onclick="deleteProduct('${p.id}')">🗑️</button>
            </div>
        </div>
    `).join('');
}

// ================================================================
// 📂 CATEGORIES – RENDER
// ================================================================

function renderCategories(container, items) {
    if (!items.length) {
        container.innerHTML = '<p class="empty-message">No categories.</p>';
        return;
    }
    container.innerHTML = items.map(c => `
        <div class="admin-list-item">
            <div>${c.icon || '📁'} <strong>${c.name}</strong></div>
            <div>
                <button class="btn btn-sm btn-outline" onclick="editCategory('${c.id}')">✏️</button>
                <button class="btn btn-sm btn-danger" onclick="deleteCategory('${c.id}')">🗑️</button>
            </div>
        </div>
    `).join('');
    // Populate category dropdowns
    const selects = document.querySelectorAll('#product-category, #category-filter');
    selects.forEach(sel => {
        const currentVal = sel.value;
        sel.innerHTML = '<option value="">-- Select --</option>';
        items.forEach(c => {
            sel.innerHTML += `<option value="${c.name}">${c.icon || '📁'} ${c.name}</option>`;
        });
        if (currentVal) sel.value = currentVal;
    });
    // Render chips on home
    const chipsContainer = document.getElementById('categories-container');
    if (chipsContainer) {
        chipsContainer.innerHTML = items.map(c => `
            <div class="category-chip" onclick="filterByCategory('${c.name}')">${c.icon || '📁'} ${c.name}</div>
        `).join('');
    }
}

// ================================================================
// 📋 ORDERS – RENDER (User)
// ================================================================

function renderOrders(container, items) {
    if (!items.length) {
        container.innerHTML = '<p class="empty-message">No orders.</p>';
        return;
    }
    container.innerHTML = items.map(o => `
        <div class="order-item">
            <div><strong>${o.productName || 'Product'}</strong> x ${o.quantity || 1}</div>
            <div>₹${o.totalPrice || 0} | ${o.paymentMethod || 'cash'}</div>
            <div>Status: <span class="status status-${o.status || 'pending'}">${o.status || 'pending'}</span></div>
            <div style="font-size:13px;color:var(--text-muted);">${o.address || ''}</div>
            <div>
                ${o.status === 'pending' ? `<button class="btn btn-sm btn-danger" onclick="cancelOrder('${o.id}')">Cancel Order</button>` : ''}
                <button class="btn btn-sm btn-outline" onclick="viewOrderUser('${o.id}')">View</button>
            </div>
        </div>
    `).join('');
}

// ================================================================
// 📋 ORDERS – RENDER (Admin)
// ================================================================

function renderAdminOrders(container, items) {
    if (!items.length) {
        container.innerHTML = '<p class="empty-message">No orders.</p>';
        return;
    }
    container.innerHTML = items.map(o => `
        <div class="admin-list-item">
            <div><strong>${o.productName || 'Product'}</strong> x${o.quantity || 1} | ₹${o.totalPrice || 0} | ${o.paymentMethod || 'cash'} | <span class="status status-${o.status || 'pending'}">${o.status || 'pending'}</span></div>
            <div>
                <button class="btn btn-sm btn-outline" onclick="viewOrderAdmin('${o.id}')">👁️</button>
                <button class="btn btn-sm btn-success" onclick="updateOrderStatus('${o.id}','approved')">✅</button>
                <button class="btn btn-sm btn-danger" onclick="updateOrderStatus('${o.id}','cancelled')">❌</button>
                <button class="btn btn-sm btn-warning" onclick="updateOrderStatus('${o.id}','delivered')">🚚</button>
            </div>
        </div>
    `).join('');
}

// ================================================================
// 📞 COMPLAINTS – RENDER (Admin)
// ================================================================

function renderAdminComplaints(container, items) {
    if (!items.length) {
        container.innerHTML = '<p class="empty-message">No complaints.</p>';
        return;
    }
    container.innerHTML = items.map(c => `
        <div class="admin-list-item">
            <div><strong>${c.name || 'Unknown'}</strong> - ${c.phone || ''} | ${c.status || 'pending'}</div>
            <div>
                <button class="btn btn-sm btn-outline" onclick="viewComplaintAdmin('${c.id}')">👁️</button>
                <button class="btn btn-sm btn-success" onclick="resolveComplaint('${c.id}')">✅</button>
                <button class="btn btn-sm btn-danger" onclick="rejectComplaint('${c.id}')">❌</button>
            </div>
        </div>
    `).join('');
}

// ================================================================
// 📢 NOTICES – RENDER (Admin)
// ================================================================

function renderAdminNotices(container, items) {
    if (!items.length) {
        container.innerHTML = '<p class="empty-message">No notices.</p>';
        return;
    }
    container.innerHTML = items.map(n => `
        <div class="admin-list-item">
            <div>${n.text || 'Notice'}</div>
            <div>
                <button class="btn btn-sm btn-outline" onclick="editNotice('${n.id}')">✏️</button>
                <button class="btn btn-sm btn-danger" onclick="deleteNotice('${n.id}')">🗑️</button>
            </div>
        </div>
    `).join('');
}

// ================================================================
// 🚀 LOAD ALL ADMIN DATA
// ================================================================

function loadAllAdminData() {
    listenToCollection('products', 'admin-products-list', renderAdminProducts);
    listenToCollection('categories', 'admin-categories-list', renderCategories);
    listenToCollection('orders', 'admin-orders-list', renderAdminOrders);
    listenToCollection('complaints', 'admin-complaints-list', renderAdminComplaints);
    listenToCollection('notices', 'admin-notices-list', renderAdminNotices);
    // Public
    listenToCollection('products', 'home-products', renderProducts);
    listenToCollection('products', 'products-container', renderProducts);
    listenToCollection('categories', 'categories-container', renderCategories);
    listenToCollection('orders', 'orders-container', renderOrders);
    listenToCollection('notices', 'notice-text', (container, items) => {
        if (items.length) {
            container.textContent = items[0].text || '📢 No notice';
        } else {
            container.textContent = '📢 No notice available';
        }
    });
    loadCategoriesDropdown();
    loadThemeSettings();
    loadAllTexts();
    loadSettings();
}

// ================================================================
// 📦 PRODUCT CRUD
// ================================================================

function showAddProductModal() {
    $('product-modal-title').textContent = 'Add Product';
    $('product-edit-id').value = '';
    $('product-name').value = '';
    $('product-category').value = '';
    $('product-price').value = '';
    $('product-desc').value = '';
    $('product-image').value = '';
    $('product-image-file').value = '';
    openModal('product-modal');
}

function editProduct(id) {
    db.collection('products').doc(id).get().then(doc => {
        if (doc.exists) {
            const data = doc.data();
            $('product-modal-title').textContent = 'Edit Product';
            $('product-edit-id').value = id;
            $('product-name').value = data.name || '';
            $('product-category').value = data.category || '';
            $('product-price').value = data.price || '';
            $('product-desc').value = data.description || '';
            $('product-image').value = data.image || '';
            openModal('product-modal');
        }
    });
}

async function saveProduct() {
    const id = $('product-edit-id').value;
    const name = $('product-name').value.trim();
    const category = $('product-category').value;
    const price = parseFloat($('product-price').value);
    const description = $('product-desc').value.trim();
    let image = $('product-image').value.trim();
    const fileInput = $('product-image-file');
    const file = fileInput.files[0];
    if (!name || !category || !price) {
        alert('Name, Category, and Price required.');
        return;
    }
    try {
        if (file) {
            const storageRef = storage.ref(`products/${Date.now()}_${file.name}`);
            const snap = await storageRef.put(file);
            image = await snap.ref.getDownloadURL();
        }
        const data = { name, category, price, description, image, updatedAt: firebase.firestore.FieldValue.serverTimestamp() };
        if (id) {
            await db.collection('products').doc(id).update(data);
        } else {
            data.createdAt = firebase.firestore.FieldValue.serverTimestamp();
            await db.collection('products').add(data);
        }
        closeModal('product-modal');
    } catch (e) { alert('Error saving product: ' + e.message); }
}

async function deleteProduct(id) {
    if (confirm('Delete this product?')) {
        await db.collection('products').doc(id).delete();
    }
}

// ================================================================
// 📂 CATEGORY CRUD
// ================================================================

function showAddCategoryModal() {
    $('category-modal-title').textContent = 'Add Category';
    $('category-edit-id').value = '';
    $('category-name').value = '';
    $('category-icon').value = '';
    openModal('category-modal');
}

function editCategory(id) {
    db.collection('categories').doc(id).get().then(doc => {
        if (doc.exists) {
            const data = doc.data();
            $('category-modal-title').textContent = 'Edit Category';
            $('category-edit-id').value = id;
            $('category-name').value = data.name || '';
            $('category-icon').value = data.icon || '';
            openModal('category-modal');
        }
    });
}

async function saveCategory() {
    const id = $('category-edit-id').value;
    const name = $('category-name').value.trim();
    const icon = $('category-icon').value.trim();
    if (!name) { alert('Category name required.'); return; }
    const data = { name, icon, updatedAt: firebase.firestore.FieldValue.serverTimestamp() };
    try {
        if (id) {
            await db.collection('categories').doc(id).update(data);
        } else {
            data.createdAt = firebase.firestore.FieldValue.serverTimestamp();
            await db.collection('categories').add(data);
        }
        closeModal('category-modal');
    } catch (e) { alert('Error saving category: ' + e.message); }
}

async function deleteCategory(id) {
    if (confirm('Delete this category?')) {
        await db.collection('categories').doc(id).delete();
    }
}

// ================================================================
// 📢 NOTICE CRUD
// ================================================================

function showAddNoticeModal() {
    $('notice-modal-title').textContent = 'Add Notice';
    $('notice-edit-id').value = '';
    $('notice-text-input').value = '';
    openModal('notice-modal');
}

function editNotice(id) {
    db.collection('notices').doc(id).get().then(doc => {
        if (doc.exists) {
            const data = doc.data();
            $('notice-modal-title').textContent = 'Edit Notice';
            $('notice-edit-id').value = id;
            $('notice-text-input').value = data.text || '';
            openModal('notice-modal');
        }
    });
}

async function saveNotice() {
    const id = $('notice-edit-id').value;
    const text = $('notice-text-input').value.trim();
    if (!text) { alert('Notice text required.'); return; }
    const data = { text, updatedAt: firebase.firestore.FieldValue.serverTimestamp() };
    try {
        if (id) {
            await db.collection('notices').doc(id).update(data);
        } else {
            data.createdAt = firebase.firestore.FieldValue.serverTimestamp();
            await db.collection('notices').add(data);
        }
        closeModal('notice-modal');
    } catch (e) { alert('Error saving notice: ' + e.message); }
}

async function deleteNotice(id) {
    if (confirm('Delete this notice?')) {
        await db.collection('notices').doc(id).delete();
    }
}

// ================================================================
// 🛒 ORDER PLACEMENT (User)
// ================================================================

function openOrderModal(productId) {
    selectedProductId = productId;
    db.collection('products').doc(productId).get().then(doc => {
        if (doc.exists) {
            const p = doc.data();
            $('order-product-info').innerHTML = `
                <h4>${p.name}</h4>
                <p>Price: ₹${p.price}</p>
                <p>Category: ${p.category || 'General'}</p>
            `;
            $('order-qty').value = 1;
            $('order-name').value = '';
            $('order-phone').value = '';
            $('order-email').value = '';
            $('order-address').value = '';
            $('order-house-photo').value = '';
            $('order-location').value = '';
            $('order-time').value = '';
            $('order-payment').value = 'online';
            $('order-payment-screenshot').value = '';
            togglePaymentQR();
            openModal('order-placement-modal');
        }
    });
}

function togglePaymentQR() {
    const method = $('order-payment').value;
    const qrSection = $('payment-qr-section');
    if (method === 'online') {
        qrSection.style.display = 'block';
        // Load QR from settings
        db.collection('settings').doc('website').get().then(doc => {
            if (doc.exists) {
                const data = doc.data();
                const qrUrl = data.qrCode || 'https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=UPI+Payment+Online+Shop';
                $('qr-code-img').src = qrUrl;
            } else {
                $('qr-code-img').src = 'https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=UPI+Payment+Online+Shop';
            }
        });
    } else {
        qrSection.style.display = 'none';
    }
}

$('order-payment').addEventListener('change', togglePaymentQR);

async function placeOrder() {
    const productId = selectedProductId;
    if (!productId) { alert('Product not selected.'); return; }
    const qty = parseInt($('order-qty').value) || 1;
    const name = $('order-name').value.trim();
    const phone = $('order-phone').value.trim();
    const email = $('order-email').value.trim();
    const address = $('order-address').value.trim();
    const location = $('order-location').value.trim();
    const time = $('order-time').value.trim();
    const paymentMethod = $('order-payment').value;
    let screenshotUrl = '';

    if (!name || !phone || !address) {
        alert('Name, Phone, and Address required.');
        return;
    }

    try {
        const prodDoc = await db.collection('products').doc(productId).get();
        if (!prodDoc.exists) { alert('Product not found.'); return; }
        const product = prodDoc.data();
        const basePrice = product.price || 0;
        const deliveryCharge = parseInt($('settings-delivery-charge').value) || 5;
        const totalPrice = paymentMethod === 'cash' ? (basePrice * qty) + deliveryCharge : basePrice * qty;

        // Upload house photo if any
        const housePhotoFile = $('order-house-photo').files[0];
        let housePhotoUrl = '';
        if (housePhotoFile) {
            const ref = storage.ref(`housephotos/${Date.now()}_${housePhotoFile.name}`);
            const snap = await ref.put(housePhotoFile);
            housePhotoUrl = await snap.ref.getDownloadURL();
        }

        // Upload payment screenshot if online
        if (paymentMethod === 'online') {
            const screenshotFile = $('order-payment-screenshot').files[0];
            if (screenshotFile) {
                const ref = storage.ref(`paymentscreenshots/${Date.now()}_${screenshotFile.name}`);
                const snap = await ref.put(screenshotFile);
                screenshotUrl = await snap.ref.getDownloadURL();
            } else {
                alert('Please upload payment screenshot for online payment.');
                return;
            }
        }

        const deliveryCode = generateDeliveryCode();

        const orderData = {
            productId,
            productName: product.name,
            quantity: qty,
            price: basePrice,
            totalPrice: totalPrice,
            deliveryCharge: paymentMethod === 'cash' ? deliveryCharge : 0,
            paymentMethod,
            screenshot: screenshotUrl,
            housePhoto: housePhotoUrl,
            name,
            phone,
            email,
            address,
            location,
            time,
            deliveryCode,
            status: 'pending',
            userId: currentUser ? currentUser.uid : 'anonymous',
            createdAt: firebase.firestore.FieldValue.serverTimestamp(),
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        };

        await db.collection('orders').add(orderData);
        alert(`✅ Order placed! Your delivery code is: ${deliveryCode}\nPlease share this code with delivery person.`);
        closeModal('order-placement-modal');
        navigateTo('myorders');
    } catch (e) {
        alert('Error placing order: ' + e.message);
    }
}

function generateDeliveryCode() {
    return Math.random().toString(36).substring(2, 8).toUpperCase();
}

// ================================================================
// 📋 ORDER MANAGEMENT (User View)
// ================================================================

function viewOrderUser(id) {
    db.collection('orders').doc(id).get().then(doc => {
        if (doc.exists) {
            const o = doc.data();
            alert(`📋 Order Details:\nProduct: ${o.productName}\nQuantity: ${o.quantity}\nTotal: ₹${o.totalPrice}\nStatus: ${o.status}\nDelivery Code: ${o.deliveryCode}\nAddress: ${o.address}`);
        }
    });
}

// ================================================================
// 📋 ORDER MANAGEMENT (Admin)
// ================================================================

function viewOrderAdmin(id) {
    selectedOrderId = id;
    db.collection('orders').doc(id).get().then(doc => {
        if (doc.exists) {
            const o = doc.data();
            $('order-detail-content').innerHTML = `
                <p><strong>Product:</strong> ${o.productName || 'N/A'}</p>
                <p><strong>Quantity:</strong> ${o.quantity || 1}</p>
                <p><strong>Total Price:</strong> ₹${o.totalPrice || 0}</p>
                <p><strong>Payment:</strong> ${o.paymentMethod || 'cash'} ${o.paymentMethod === 'online' ? ' (Screenshot uploaded)' : ''}</p>
                <p><strong>Status:</strong> <span class="status status-${o.status || 'pending'}">${o.status || 'pending'}</span></p>
                <p><strong>Name:</strong> ${o.name || ''}</p>
                <p><strong>Phone:</strong> ${o.phone || ''}</p>
                <p><strong>Address:</strong> ${o.address || ''}</p>
                <p><strong>Location:</strong> ${o.location || ''}</p>
                <p><strong>Time:</strong> ${o.time || ''}</p>
                <p><strong>Delivery Code:</strong> <code>${o.deliveryCode || ''}</code></p>
                ${o.screenshot ? `<p><a href="${o.screenshot}" target="_blank">View Payment Screenshot</a></p>` : ''}
                ${o.housePhoto ? `<p><a href="${o.housePhoto}" target="_blank">View House Photo</a></p>` : ''}
            `;
            $('order-verify-code').value = '';
            openModal('order-modal');
        }
    });
}

async function verifyOrderCode() {
    const code = $('order-verify-code').value.trim().toUpperCase();
    if (!code) { alert('Please enter delivery code.'); return; }
    const doc = await db.collection('orders').doc(selectedOrderId).get();
    if (doc.exists) {
        const o = doc.data();
        if (o.deliveryCode === code) {
            alert('✅ Code verified! Delivery approved.');
            await db.collection('orders').doc(selectedOrderId).update({ status: 'delivered', updatedAt: firebase.firestore.FieldValue.serverTimestamp() });
            closeModal('order-modal');
        } else {
            alert('❌ Wrong code! Order cancelled and user banned.');
            await db.collection('orders').doc(selectedOrderId).update({ status: 'cancelled', banned: true, updatedAt: firebase.firestore.FieldValue.serverTimestamp() });
            closeModal('order-modal');
            if (o.phone) {
                await db.collection('banned').doc(o.phone).set({ phone: o.phone, bannedAt: firebase.firestore.FieldValue.serverTimestamp() });
            }
        }
    }
}

async function updateOrderStatus(id, status) {
    if (confirm(`Mark order as ${status}?`)) {
        await db.collection('orders').doc(id).update({ status, updatedAt: firebase.firestore.FieldValue.serverTimestamp() });
        closeModal('order-modal');
    }
}

// Wrapper for modal button
async function updateOrderStatusFromModal(status) {
    if (selectedOrderId) {
        await updateOrderStatus(selectedOrderId, status);
    }
}

async function cancelOrder(id) {
    if (confirm('Cancel this order?')) {
        await db.collection('orders').doc(id).update({ status: 'cancelled', updatedAt: firebase.firestore.FieldValue.serverTimestamp() });
    }
}

// ================================================================
// 📞 COMPLAINT (User + Admin)
// ================================================================

async function submitComplaint() {
    const name = $('complaint-name').value.trim();
    const phone = $('complaint-phone').value.trim();
    const orderId = $('complaint-orderid').value.trim();
    const description = $('complaint-desc').value.trim();
    let screenshotUrl = '';
    const fileInput = $('complaint-file');
    const file = fileInput.files[0];

    if (!name || !phone || !description) {
        alert('Name, Phone, and Description required.');
        return;
    }
    try {
        if (file) {
            const ref = storage.ref(`complaints/${Date.now()}_${file.name}`);
            const snap = await ref.put(file);
            screenshotUrl = await snap.ref.getDownloadURL();
        }
        const data = {
            name,
            phone,
            orderId,
            description,
            screenshot: screenshotUrl,
            status: 'pending',
            createdAt: firebase.firestore.FieldValue.serverTimestamp(),
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        };
        await db.collection('complaints').add(data);
        alert('✅ Complaint submitted!');
        $('complaint-name').value = '';
        $('complaint-phone').value = '';
        $('complaint-orderid').value = '';
        $('complaint-desc').value = '';
        $('complaint-file').value = '';
        navigateTo('home');
    } catch (e) {
        alert('Error submitting complaint: ' + e.message);
    }
}

// Admin complaint actions
function viewComplaintAdmin(id) {
    selectedComplaintId = id;
    db.collection('complaints').doc(id).get().then(doc => {
        if (doc.exists) {
            const c = doc.data();
            $('complaint-detail-content').innerHTML = `
                <p><strong>Name:</strong> ${c.name || ''}</p>
                <p><strong>Phone:</strong> ${c.phone || ''}</p>
                <p><strong>Order ID:</strong> ${c.orderId || 'N/A'}</p>
                <p><strong>Description:</strong> ${c.description || ''}</p>
                <p><strong>Status:</strong> ${c.status || 'pending'}</p>
                ${c.screenshot ? `<p><a href="${c.screenshot}" target="_blank">View Attachment</a></p>` : ''}
            `;
            openModal('complaint-modal');
        }
    });
}

async function resolveComplaint(id) {
    if (confirm('Mark this complaint as resolved?')) {
        await db.collection('complaints').doc(id).update({ status: 'resolved', updatedAt: firebase.firestore.FieldValue.serverTimestamp() });
        closeModal('complaint-modal');
    }
}
async function rejectComplaint(id) {
    if (confirm('Reject this complaint?')) {
        await db.collection('complaints').doc(id).update({ status: 'rejected', updatedAt: firebase.firestore.FieldValue.serverTimestamp() });
        closeModal('complaint-modal');
    }
}
// Wrappers for modal
async function resolveComplaintFromModal() {
    if (selectedComplaintId) await resolveComplaint(selectedComplaintId);
}
async function rejectComplaintFromModal() {
    if (selectedComplaintId) await rejectComplaint(selectedComplaintId);
}

// ================================================================
// 🔍 SEARCH & FILTER
// ================================================================

function filterProducts() {
    const search = $('product-search').value.toLowerCase();
    const category = $('category-filter').value;
    const container = $('products-container');
    const items = container.querySelectorAll('.product-card');
    items.forEach(el => {
        const name = el.querySelector('h4')?.textContent?.toLowerCase() || '';
        const cat = el.dataset.category || '';
        const match = name.includes(search) && (category === 'all' || cat === category);
        el.style.display = match ? '' : 'none';
    });
}

function filterByCategory(cat) {
    $('category-filter').value = cat;
    navigateTo('products');
    // Wait for page to load then filter
    setTimeout(filterProducts, 300);
}

async function loadCategoriesDropdown() {
    const snap = await db.collection('categories').get();
    const select = $('category-filter');
    select.innerHTML = '<option value="all">सभी कैटेगरी</option>';
    snap.forEach(doc => {
        const c = doc.data();
        select.innerHTML += `<option value="${c.name}">${c.icon || '📁'} ${c.name}</option>`;
    });
}

// ================================================================
// 🎨 THEME CUSTOMIZER
// ================================================================

async function loadThemeSettings() {
    try {
        const doc = await db.collection('settings').doc('theme').get();
        if (doc.exists) {
            const data = doc.data();
            applyTheme(data);
            if (data.primary) $('theme-primary').value = data.primary;
            if (data.secondary) $('theme-secondary').value = data.secondary;
            if (data.background) $('theme-bg').value = data.background;
            if (data.cardStyle) $('theme-card-style').value = data.cardStyle;
            if (data.mode) $('theme-mode').value = data.mode;
        }
    } catch (e) { console.error('Error loading theme:', e); }
}

function applyTheme(data) {
    const root = document.documentElement;
    if (data.primary) root.style.setProperty('--primary', data.primary);
    if (data.secondary) root.style.setProperty('--secondary', data.secondary);
    if (data.background) root.style.setProperty('--bg', data.background);
    if (data.cardStyle) {
        document.body.classList.remove('card-glass', 'card-solid', 'card-outline');
        document.body.classList.add(`card-${data.cardStyle}`);
    }
    if (data.mode) {
        document.body.classList.remove('dark-mode', 'light-mode');
        document.body.classList.add(`${data.mode}-mode`);
    }
}

async function saveThemeSettings() {
    const primary = $('theme-primary').value;
    const secondary = $('theme-secondary').value;
    const background = $('theme-bg').value;
    const cardStyle = $('theme-card-style').value;
    const mode = $('theme-mode').value;
    const data = { primary, secondary, background, cardStyle, mode, updatedAt: firebase.firestore.FieldValue.serverTimestamp() };
    try {
        await db.collection('settings').doc('theme').set(data, { merge: true });
        applyTheme(data);
        alert('Theme saved!');
    } catch (e) { alert('Error saving theme: ' + e.message); }
}

function applyPreset(primary, secondary, bg) {
    document.documentElement.style.setProperty('--primary', primary);
    document.documentElement.style.setProperty('--secondary', secondary);
    document.documentElement.style.setProperty('--bg', bg);
    const data = { primary, secondary, background: bg, updatedAt: firebase.firestore.FieldValue.serverTimestamp() };
    db.collection('settings').doc('theme').set(data, { merge: true })
        .then(() => {
            $('theme-primary').value = primary;
            $('theme-secondary').value = secondary;
            $('theme-bg').value = bg;
            alert('Theme preset applied!');
        })
        .catch(e => alert('Error: ' + e.message));
}

// ================================================================
// ✏️ TEXTS MANAGEMENT
// ================================================================

async function loadAllTexts() {
    try {
        const doc = await db.collection('settings').doc('texts').get();
        if (doc.exists) {
            const data = doc.data();
            const fields = ['text-shop-name', 'text-shop-tagline', 'text-hero-title', 'text-hero-subtitle', 'text-hero-badge', 'text-footer-copyright'];
            fields.forEach(fid => {
                const el = $(fid);
                if (el && data[fid] !== undefined) el.value = data[fid];
            });
            applyTexts(data);
        }
    } catch (e) { console.error('Error loading texts:', e); }
}

function applyTexts(data) {
    if (data['text-shop-name']) {
        document.querySelectorAll('.logo-title, .footer-title').forEach(el => el.textContent = data['text-shop-name']);
        document.getElementById('shop-name').textContent = data['text-shop-name'];
    }
    if (data['text-shop-tagline']) {
        document.querySelectorAll('.logo-sub').forEach(el => el.textContent = data['text-shop-tagline']);
        document.getElementById('shop-tagline').textContent = data['text-shop-tagline'];
    }
    if (data['text-hero-title']) {
        const h1 = document.querySelector('.hero-title');
        if (h1) h1.innerHTML = data['text-hero-title'];
    }
    if (data['text-hero-subtitle']) {
        const p = document.querySelector('.hero-subtitle');
        if (p) p.textContent = data['text-hero-subtitle'];
    }
    if (data['text-hero-badge']) {
        const badge = document.getElementById('hero-badge');
        if (badge) badge.textContent = data['text-hero-badge'];
    }
    if (data['text-footer-copyright']) {
        document.getElementById('footer-copyright').textContent = data['text-footer-copyright'];
    }
}

async function saveAllTexts() {
    const fields = ['text-shop-name', 'text-shop-tagline', 'text-hero-title', 'text-hero-subtitle', 'text-hero-badge', 'text-footer-copyright'];
    const data = {};
    fields.forEach(fid => {
        const el = $(fid);
        if (el) data[fid] = el.value;
    });
    try {
        await db.collection('settings').doc('texts').set(data, { merge: true });
        applyTexts(data);
        alert('Texts saved!');
    } catch (e) { alert('Error saving texts: ' + e.message); }
}

// ================================================================
// ⚙️ SETTINGS (Delivery charge, QR, logo, social, etc.)
// ================================================================

async function loadSettings() {
    try {
        const doc = await db.collection('settings').doc('website').get();
        if (doc.exists) {
            const data = doc.data();
            $('settings-delivery-charge').value = data.deliveryCharge || 5;
            $('settings-logo-image').value = data.logoImageUrl || '';
            $('settings-hero-image').value = data.heroImageUrl || '';
            $('settings-qr-code').value = data.qrCode || '';
            $('settings-youtube').value = data.youtubeLink || '';
            $('settings-telegram').value = data.telegramLink || '';
            applySettings(data);
        }
    } catch (e) { console.error('Error loading settings:', e); }
}

function applySettings(data) {
    // Logo
    const logoArea = document.getElementById('logo-area');
    if (data.logoImageUrl) {
        logoArea.innerHTML = `<img src="${data.logoImageUrl}" alt="Logo" style="height:40px;object-fit:contain;" />`;
    }
    // Hero image
    const heroContainer = document.getElementById('hero-image-container');
    if (data.heroImageUrl) {
        heroContainer.innerHTML = `<img src="${data.heroImageUrl}" alt="Hero" style="max-width:100%;max-height:300px;border-radius:var(--radius);" />`;
    }
    // Social
    const socialContainer = document.getElementById('footer-social');
    let html = '';
    if (data.youtubeLink) html += `<a href="${data.youtubeLink}" target="_blank">▶️</a>`;
    if (data.telegramLink) html += `<a href="${data.telegramLink}" target="_blank">✈️</a>`;
    socialContainer.innerHTML = html;
}

async function saveSettings() {
    const data = {
        deliveryCharge: parseInt($('settings-delivery-charge').value) || 5,
        logoImageUrl: $('settings-logo-image').value.trim(),
        heroImageUrl: $('settings-hero-image').value.trim(),
        qrCode: $('settings-qr-code').value.trim(),
        youtubeLink: $('settings-youtube').value.trim(),
        telegramLink: $('settings-telegram').value.trim(),
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
    };
    try {
        await db.collection('settings').doc('website').set(data, { merge: true });
        applySettings(data);
        alert('Settings saved!');
    } catch (e) { alert('Error saving settings: ' + e.message); }
}

// ================================================================
// 🌐 LANGUAGE TOGGLE
// ================================================================

const translations = {
    hi: {
        shop_name: "Kirana Store",
        shop_tagline: "आपका अपना स्टोर",
        nav_home: "🏠 Home",
        nav_products: "📦 Products",
        nav_orders: "📋 My Orders",
        nav_complaint: "📞 Complaint",
        nav_admin: "⚙️ Admin",
        login_btn: "Login",
        hero_badge: "🏷️ आज की खास पेशकश",
        hero_title: "स्वागत है <span class='gradient-text'>आपके स्टोर</span> में",
        hero_subtitle: "हर दिन नए ऑफर, फ्री डिलीवरी, और बेहतरीन सामान",
        shop_now: "🛍️ अभी खरीदें",
        categories_title: "📂 कैटेगरी",
        popular_products: "🔥 लोकप्रिय प्रोडक्ट",
        complaint_btn: "📞 शिकायत",
        all_products: "📦 सभी प्रोडक्ट",
        products_sub: "कैटेगरी के अनुसार छाँटें",
        all_categories: "सभी कैटेगरी",
        my_orders: "📋 मेरे ऑर्डर",
        orders_sub: "आपके सभी ऑर्डर यहाँ दिखेंगे",
        complaint_title: "📞 शिकायत दर्ज करें",
        complaint_sub: "किसी भी समस्या के लिए हमें बताएं",
        complaint_name: "आपका नाम",
        complaint_phone: "फोन नंबर",
        complaint_orderid: "ऑर्डर ID (अगर है)",
        complaint_desc: "शिकायत विवरण",
        complaint_file: "स्क्रीनशॉट (अगर है)",
        submit_complaint: "📤 शिकायत सबमिट करें",
        footer_title: "Kirana Store",
        footer_copyright: "© 2026 Kirana Store. All rights reserved."
    },
    en: {
        shop_name: "Kirana Store",
        shop_tagline: "Your Own Store",
        nav_home: "🏠 Home",
        nav_products: "📦 Products",
        nav_orders: "📋 My Orders",
        nav_complaint: "📞 Complaint",
        nav_admin: "⚙️ Admin",
        login_btn: "Login",
        hero_badge: "🏷️ Today's Special",
        hero_title: "Welcome to <span class='gradient-text'>Your Store</span>",
        hero_subtitle: "New offers every day, free delivery, and great products",
        shop_now: "🛍️ Shop Now",
        categories_title: "📂 Categories",
        popular_products: "🔥 Popular Products",
        complaint_btn: "📞 Complaint",
        all_products: "📦 All Products",
        products_sub: "Filter by category",
        all_categories: "All Categories",
        my_orders: "📋 My Orders",
        orders_sub: "All your orders will appear here",
        complaint_title: "📞 Submit Complaint",
        complaint_sub: "Tell us about any issue",
        complaint_name: "Your Name",
        complaint_phone: "Phone Number",
        complaint_orderid: "Order ID (if any)",
        complaint_desc: "Complaint Description",
        complaint_file: "Screenshot (if any)",
        submit_complaint: "📤 Submit Complaint",
        footer_title: "Kirana Store",
        footer_copyright: "© 2026 Kirana Store. All rights reserved."
    }
};

function toggleLanguage() {
    currentLanguage = currentLanguage === 'hi' ? 'en' : 'hi';
    applyLanguage(currentLanguage);
    localStorage.setItem('lang', currentLanguage);
}

function applyLanguage(lang) {
    const t = translations[lang];
    document.querySelectorAll('[data-translate]').forEach(el => {
        const key = el.dataset.translate;
        if (t[key]) {
            // For hero title (which may contain HTML), use innerHTML
            if (key === 'hero_title') {
                el.innerHTML = t[key];
            } else {
                el.textContent = t[key];
            }
        }
    });
    // Update button labels (if needed)
    const authBtn = $('auth-btn');
    if (authBtn && !authBtn.dataset.translate) {
        // If login button not having data-translate, we handle separately
    }
    // Update placeholder texts etc.
    const searchInput = $('product-search');
    if (searchInput) {
        searchInput.placeholder = lang === 'hi' ? '🔍 प्रोडक्ट खोजें...' : '🔍 Search products...';
    }
}

// Load saved language
const savedLang = localStorage.getItem('lang') || 'hi';
currentLanguage = savedLang;
applyLanguage(currentLanguage);

// Toggle button
$('lang-toggle').addEventListener('click', toggleLanguage);

// ================================================================
// 🧭 PAGE NAVIGATION
// ================================================================

function navigateTo(page) {
    currentPage = page;
    $$('.page').forEach(el => el.classList.remove('active'));
    const target = $(`page-${page}`);
    if (target) target.classList.add('active');
    $$('.nav-link').forEach(el => el.classList.remove('active'));
    const link = document.querySelector(`.nav-link[data-page="${page}"]`);
    if (link) link.classList.add('active');
    closeMobileNav();
    hideAdminPanel();
}

document.querySelectorAll('.nav-link[data-page]').forEach(link => {
    link.addEventListener('click', e => {
        e.preventDefault();
        navigateTo(link.dataset.page);
    });
});
$('mobile-menu-btn').addEventListener('click', () => {
    $('mobile-nav').classList.toggle('open');
});
function closeMobileNav() {
    $('mobile-nav').classList.remove('open');
}

// ================================================================
// 🎨 MODAL HELPERS
// ================================================================

function openModal(id) {
    const modal = $(id);
    if (modal) modal.style.display = 'flex';
}
function closeModal(id) {
    const modal = $(id);
    if (modal) modal.style.display = 'none';
}
document.querySelectorAll('.modal').forEach(modal => {
    modal.addEventListener('click', e => {
        if (e.target === modal) closeModal(modal.id);
    });
});

// ================================================================
// 🌓 THEME TOGGLE (public)
// ================================================================

$('theme-toggle').addEventListener('click', () => {
    const currentMode = document.body.classList.contains('dark-mode') ? 'dark' : 'light';
    const newMode = currentMode === 'dark' ? 'light' : 'dark';
    db.collection('settings').doc('theme').set({ mode: newMode }, { merge: true })
        .then(() => applyTheme({ mode: newMode }))
        .catch(e => console.error('Error toggling theme:', e));
});

// ================================================================
// 🚀 INIT
// ================================================================

loadCategoriesDropdown();
loadThemeSettings();
loadAllTexts();
loadSettings();
updateAdminStats();

console.log('✅ Online Shop script loaded!');