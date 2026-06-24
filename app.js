// ==========================================
// Lifecare Hospital Reception Portal Code
// ==========================================

// Global App State
let db = {};
let currentUser = null;
let currentTab = 'dashboard';

// Default Database Structure
const DEFAULTS = {
    users: [
        { username: 'admin', password: 'admin', name: 'Dr. Gregory House', role: 'administrator' },
        { username: 'aneeq', password: '12345678', name: 'Aneeq', role: 'administrator' },
        { username: 'receptionist', password: 'receptionist', name: 'Clara Oswald', role: 'receptionist' },
        { username: 'cashier', password: 'cashier', name: 'Richard Hendricks', role: 'cashier' }
    ],
    settings: {
        hospitalName: 'Lifecare General Hospital',
        hospitalSub: 'Leading Medicine. Trusted Care.',
        hospitalLogo: '',
        address: '100 Medical Center Parkway, Suite 400\nSpringfield, IL 62701',
        phone: '+1 (555) 987-6543',
        taxRate: 5.0,
        // Extended configurations
        systemName: 'Lifecare Reception System',
        currencySymbol: '$',
        dateFormat: 'YYYY-MM-DD',
        timezone: 'UTC',
        email: 'info@lifecare.com',
        appointmentDuration: 30,
        appointmentStartTime: '09:00',
        appointmentEndTime: '17:00',
        appointmentDailyMax: 50,
        billingDiscountPolicy: 'No Discount',
        billingAutoInvoice: true,
        labOperatingHours: '08:00 AM - 10:00 PM',
        labTurnaround: '24 hours',
        pharmacyOperatingHours: '24/7',
        pharmacyAlertThreshold: 10,
        pharmacyAutoApproveRefills: false,
        printerDirectPrint: false,
        printerPaperWidth: '80mm',
        printerHeader: 'Thank you for choosing Lifecare!',
        printerFooter: 'Get well soon!',
        notifyWelcomeSMS: false,
        notifyApptAlert: false,
        notifyInvoiceEmail: false,
        smtpHost: 'smtp.lifecare.com',
        smtpPort: 587,
        smsApiKey: '',
        securityPasswordPolicy: 'Min 6 characters',
        securitySessionTimeout: '30 minutes',
        securityAutoLock: false,
        themePrimaryColor: 'Royal Indigo',
        themeFontFamily: 'Outfit'
    },
    departments: ['Diagnostic Medicine', 'General Medicine', 'General Surgery', 'Neurology', 'Pediatrics', 'Cardiology'],
    doctors: [
        { id: 'doc-1', name: 'Dr. Gregory House', department: 'Diagnostic Medicine', fee: 150 },
        { id: 'doc-2', name: 'Dr. John Watson', department: 'General Medicine', fee: 50 },
        { id: 'doc-3', name: 'Dr. Meredith Grey', department: 'General Surgery', fee: 120 },
        { id: 'doc-4', name: 'Dr. Stephen Strange', department: 'Neurology', fee: 200 },
        { id: 'doc-5', name: 'Dr. Leonard McCoy', department: 'Pediatrics', fee: 65 }
    ],
    patients: [],
    appointments: [],
    tokens: [],
    billing: [],
    visitors: [],
    logs: [
        { timestamp: '2026-06-20T08:00:00', user: 'system', role: 'system', action: 'System Database Initialized' }
    ]
};

// ==========================================
// Database Utility Functions
// ==========================================
function loadDatabase() {
    const raw = localStorage.getItem('hospital_db');
    const versionKey = 'hospital_db_reset_v3'; // Bumped version for new schema
    const isReset = localStorage.getItem(versionKey);
    
    if (!raw || !isReset) {
        db = JSON.parse(JSON.stringify(DEFAULTS));
        saveDatabase();
        localStorage.setItem(versionKey, 'true');
    } else {
        db = JSON.parse(raw);
        // Ensure all properties exist in loaded DB
        for (let key in DEFAULTS) {
            if (!db[key]) {
                db[key] = JSON.parse(JSON.stringify(DEFAULTS[key]));
            } else if (key === 'settings') {
                for (let sKey in DEFAULTS.settings) {
                    if (db.settings[sKey] === undefined) {
                        db.settings[sKey] = DEFAULTS.settings[sKey];
                    }
                }
            }
        }
        // Ensure "aneeq" user exists in database
        if (db.users) {
            const aneeqExists = db.users.some(u => u.username === 'aneeq');
            if (!aneeqExists) {
                db.users.push({ username: 'aneeq', password: '12345678', name: 'Aneeq', role: 'administrator' });
                saveDatabase();
            }
        }
    }
}

function saveDatabase() {
    localStorage.setItem('hospital_db', JSON.stringify(db));
}

function logActivity(action) {
    if (!currentUser) return;
    const log = {
        timestamp: new Date().toISOString(),
        user: currentUser.username,
        role: currentUser.role,
        action: action
    };
    db.logs.unshift(log);
    saveDatabase();
    renderLogs();
    renderDashboard();
}

function resetDatabaseToDefaults() {
    if (confirm('Are you absolutely sure you want to reset the database? This deletes all patients, tokens, and invoices.')) {
        db = JSON.parse(JSON.stringify(DEFAULTS));
        saveDatabase();
        logActivity('Database completely reset to factory defaults.');
        alert('Database has been reset.');
        window.location.reload();
    }
}

// ==========================================
// Authentication & Security Manager
// ==========================================
function initAuth() {
    const sessionUser = sessionStorage.getItem('active_user');
    if (sessionUser) {
        currentUser = JSON.parse(sessionUser);
        hideLoginOverlay();
        applyUserRoleRestrictions();
        renderDashboard();
        renderAllTabs();
    } else {
        showLoginOverlay();
    }
    
    document.getElementById('login-form').addEventListener('submit', function(e) {
        e.preventDefault();
        const userVal = document.getElementById('login-username').value.trim().toLowerCase();
        const passVal = document.getElementById('login-password').value;
        
        if (!userVal || !passVal.trim()) {
            const errorElement = document.getElementById('login-error-msg');
            errorElement.textContent = 'Username and password are required';
            errorElement.style.display = 'block';
            return;
        }
        
        const matched = db.users.find(u => u.username === userVal && u.password === passVal);
        if (matched) {
            currentUser = matched;
            sessionStorage.setItem('active_user', JSON.stringify(currentUser));
            hideLoginOverlay();
            applyUserRoleRestrictions();
            logActivity('User logged in successfully');
            renderDashboard();
            renderAllTabs();
            document.getElementById('login-error-msg').style.display = 'none';
            document.getElementById('login-form').reset();
        } else {
            const errorElement = document.getElementById('login-error-msg');
            errorElement.textContent = 'Invalid username or password';
            errorElement.style.display = 'block';
        }
    });
}

function showLoginOverlay() {
    document.getElementById('login-overlay').style.display = 'flex';
}

function hideLoginOverlay() {
    document.getElementById('login-overlay').style.display = 'none';
}



function logout() {
    logActivity('User logged out');
    currentUser = null;
    sessionStorage.removeItem('active_user');
    showLoginOverlay();
}

function applyUserRoleRestrictions() {
    if (!currentUser) return;
    
    // Update user widget info
    document.getElementById('user-display-name').textContent = currentUser.name;
    document.getElementById('user-display-role').textContent = currentUser.role;
    
    // Calculate initials for Avatar
    const names = currentUser.name.split(' ');
    const initials = names.map(n => n[0]).join('').substring(0, 2).toUpperCase();
    document.getElementById('avatar-letters').textContent = initials;
    
    // Hide/show admin tools
    const adminElements = document.querySelectorAll('.admin-only');
    if (currentUser.role === 'administrator') {
        adminElements.forEach(el => el.style.display = 'block');
    } else {
        adminElements.forEach(el => el.style.display = 'none');
        // If receptionist/cashier was on logs or settings, send them to dashboard
        if (currentTab === 'logs' || currentTab === 'settings') {
            switchTab('dashboard');
        }
    }
}

function openChangePasswordModal() {
    openModal('password-modal');
    document.getElementById('password-form').reset();
    document.getElementById('pwd-error-msg').style.display = 'none';
}

document.getElementById('password-form').addEventListener('submit', function(e) {
    e.preventDefault();
    const current = document.getElementById('pwd-current').value;
    const newPwd = document.getElementById('pwd-new').value;
    const confirmPwd = document.getElementById('pwd-confirm').value;
    const errorEl = document.getElementById('pwd-error-msg');
    
    if (currentUser.password !== current) {
        errorEl.textContent = 'Incorrect current password.';
        errorEl.style.display = 'block';
        return;
    }
    
    if (newPwd.length < 4) {
        errorEl.textContent = 'New password must be at least 4 characters long.';
        errorEl.style.display = 'block';
        return;
    }
    
    if (newPwd !== confirmPwd) {
        errorEl.textContent = 'Passwords do not match.';
        errorEl.style.display = 'block';
        return;
    }
    
    // Update in local DB
    const uIdx = db.users.findIndex(u => u.username === currentUser.username);
    if (uIdx !== -1) {
        db.users[uIdx].password = newPwd;
        currentUser.password = newPwd;
        sessionStorage.setItem('active_user', JSON.stringify(currentUser));
        saveDatabase();
        logActivity('Account password changed securely');
        closeModal('password-modal');
        alert('Password updated successfully!');
    }
});

// ==========================================
// Routing / Tab Navigation
// ==========================================
function switchTab(tabId) {
    // Check access restrictions before switching
    if ((tabId === 'logs' || tabId === 'settings') && currentUser.role !== 'administrator') {
        tabId = 'dashboard';
    }
    
    currentTab = tabId;
    
    // Toggle active sidebar menu items
    const menuItems = document.querySelectorAll('.menu-item');
    menuItems.forEach(item => {
        item.classList.remove('active');
        const onclickAttr = item.getAttribute('onclick');
        if (onclickAttr && onclickAttr.includes(`'${tabId}'`)) {
            item.classList.add('active');
        }
    });
    
    // Toggle active view container
    const sections = document.querySelectorAll('.page-section');
    sections.forEach(sec => sec.classList.remove('active'));
    
    const targetSection = document.getElementById(`${tabId}-view`);
    if (targetSection) {
        targetSection.classList.add('active');
    }
    
    // Update topbar title header
    let pageTitle = tabId.charAt(0).toUpperCase() + tabId.slice(1);
    if (tabId === 'logs') pageTitle = 'System Audit Logs';
    if (tabId === 'tokens') pageTitle = 'Live Queue Board';
    document.getElementById('page-title-heading').textContent = pageTitle;
    
    // Reload database elements
    renderTabContent(tabId);
}

function renderAllTabs() {
    renderPatients();
    renderAppointments();
    renderQueueBoard();
    renderBilling();
    renderVisitors();
    renderLogs();
    renderSettings();
}

function renderTabContent(tabId) {
    switch (tabId) {
        case 'dashboard':
            renderDashboard();
            break;
        case 'patients':
            renderPatients();
            break;
        case 'appointments':
            renderAppointments();
            break;
        case 'tokens':
            renderQueueBoard();
            break;
        case 'billing':
            renderBilling();
            break;
        case 'visitors':
            renderVisitors();
            break;
        case 'logs':
            renderLogs();
            break;
        case 'settings':
            renderSettings();
            break;
    }
}

// ==========================================
// Modal Helpers
// ==========================================
function openModal(modalId) {
    document.getElementById(modalId).style.display = 'flex';
}

function closeModal(modalId) {
    document.getElementById(modalId).style.display = 'none';
}

// ==========================================
// Dashboard Visualizer & Stats
// ==========================================
function renderDashboard() {
    // Stats calculation
    document.getElementById('stat-patients').textContent = db.patients.length;
    
    const today = new Date().toISOString().split('T')[0];
    const pendingAppts = db.appointments.filter(a => a.date === today && a.status === 'Scheduled').length;
    document.getElementById('stat-appointments').textContent = pendingAppts;
    
    const activeTokens = db.tokens.filter(t => t.status !== 'Completed').length;
    document.getElementById('stat-tokens').textContent = activeTokens;
    
    const dailyRevenue = db.billing
        .filter(b => b.date === today && b.status === 'Paid')
        .reduce((sum, b) => sum + b.total, 0);
    document.getElementById('stat-revenue').textContent = `$${dailyRevenue.toFixed(2)}`;
    
    const activeVisitors = db.visitors.filter(v => v.status === 'In Hospital').length;
    document.getElementById('stat-visitors').textContent = activeVisitors;
    
    // Department Load Graphic Generator (SVG representation)
    renderDepartmentLoadChart();
    
    // Recent logs feed
    const recentLogsContainer = document.getElementById('dashboard-recent-logs');
    recentLogsContainer.innerHTML = '';
    const sliceLogs = db.logs.slice(0, 5);
    
    sliceLogs.forEach(log => {
        const item = document.createElement('li');
        item.className = 'activity-item';
        
        let iconClass = 'fa-solid fa-circle-info';
        let bgStyle = 'var(--info-light)';
        let colorStyle = 'var(--info)';
        
        if (log.action.includes('logged in')) {
            iconClass = 'fa-solid fa-right-to-bracket';
            bgStyle = 'var(--primary-light)';
            colorStyle = 'var(--primary)';
        } else if (log.action.includes('checked in') || log.action.includes('registered')) {
            iconClass = 'fa-solid fa-user-plus';
            bgStyle = 'var(--accent-light)';
            colorStyle = 'var(--accent)';
        } else if (log.action.includes('Token')) {
            iconClass = 'fa-solid fa-ticket-simple';
            bgStyle = 'var(--warning-light)';
            colorStyle = 'var(--warning)';
        } else if (log.action.includes('Paid')) {
            iconClass = 'fa-solid fa-money-bill-wave';
            bgStyle = 'var(--success-light)';
            colorStyle = 'var(--success)';
        }
        
        const timeFormatted = new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        
        item.innerHTML = `
            <div class="activity-icon" style="background: ${bgStyle}; color: ${colorStyle};">
                <i class="${iconClass}"></i>
            </div>
            <div class="activity-details">
                <div class="activity-text">
                    <span class="activity-user">${log.user}</span> (${log.role}): ${log.action}
                </div>
                <div class="activity-time">${timeFormatted}</div>
            </div>
        `;
        recentLogsContainer.appendChild(item);
    });
}

function renderDepartmentLoadChart() {
    const chartContainer = document.getElementById('dashboard-chart');
    chartContainer.innerHTML = '';
    
    // Group active/all tokens today by physician department
    const deptStats = {};
    
    // Populate departments from doctors
    db.doctors.forEach(d => {
        deptStats[d.department] = 0;
    });
    
    // Count tokens issued today
    db.tokens.forEach(t => {
        const doc = db.doctors.find(d => d.id === t.doctorId);
        if (doc && deptStats[doc.department] !== undefined) {
            deptStats[doc.department]++;
        }
    });
    
    // Find max value for scaling
    const maxVal = Math.max(...Object.values(deptStats), 2); // default min scale of 2
    
    for (let dept in deptStats) {
        const val = deptStats[dept];
        const heightPercent = (val / maxVal) * 80; // keep max at 80% to leave room for labels
        
        const barWrapper = document.createElement('div');
        barWrapper.className = 'chart-bar-wrapper';
        
        barWrapper.innerHTML = `
            <div class="chart-bar" style="height: ${heightPercent}%;">
                <div class="chart-tooltip">${val} Tokens</div>
            </div>
            <div class="chart-label" title="${dept}">${dept.substring(0, 10)}${dept.length > 10 ? '..' : ''}</div>
        `;
        chartContainer.appendChild(barWrapper);
    }
}

// ==========================================
// Patient Directory Operations
// ==========================================
function renderPatients() {
    const tbody = document.getElementById('patients-table-body');
    tbody.innerHTML = '';
    
    db.patients.forEach(p => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td><strong>${p.id}</strong></td>
            <td><strong>${p.name}</strong></td>
            <td>${p.age} / ${p.gender}</td>
            <td><span class="badge ${p.blood !== 'Unknown' ? 'badge-info' : 'badge-warning'}">${p.blood}</span></td>
            <td>${p.phone}</td>
            <td>${p.regDate}</td>
            <td style="text-align: right;">
                <button class="btn btn-secondary btn-sm" onclick="openEditPatientModal('${p.id}')">
                    <i class="fa-solid fa-pen-to-square"></i> Edit
                </button>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

function filterPatientsTable() {
    const query = document.getElementById('patient-search-input').value.toLowerCase();
    const rows = document.getElementById('patients-table-body').querySelectorAll('tr');
    
    rows.forEach(row => {
        const text = row.textContent.toLowerCase();
        if (text.includes(query)) {
            row.style.display = '';
        } else {
            row.style.display = 'none';
        }
    });
}

// ==========================================
// Patient Webcam & Print Card Operations
// ==========================================
let webcamStream = null;
let saveAndPrintRequired = false;
let currentPatientStep = 1; // Track Wizard Step

function startWebcam() {
    const video = document.getElementById('patient-camera');
    const preview = document.getElementById('patient-photo-preview');
    const placeholder = document.getElementById('webcam-placeholder-overlay');
    
    const btnStart = document.getElementById('btn-start-camera');
    const btnCapture = document.getElementById('btn-capture-photo');
    const btnRetake = document.getElementById('btn-retake-photo');
    
    navigator.mediaDevices.getUserMedia({ video: { width: 320, height: 240 } })
        .then(stream => {
            webcamStream = stream;
            video.srcObject = stream;
            video.style.display = 'block';
            if (preview) preview.style.display = 'none';
            if (placeholder) placeholder.style.display = 'none';
            
            if (btnStart) btnStart.style.display = 'none';
            if (btnCapture) btnCapture.style.display = 'inline-block';
            if (btnRetake) btnRetake.style.display = 'none';
        })
        .catch(err => {
            console.error("Webcam error:", err);
            alert("Could not access webcam. Please make sure camera permissions are granted or use the file upload option.");
        });
}

function captureSnapshot() {
    const video = document.getElementById('patient-camera');
    const canvas = document.getElementById('patient-canvas');
    const preview = document.getElementById('patient-photo-preview');
    const photoDataInput = document.getElementById('patient-photo-data');
    
    const btnCapture = document.getElementById('btn-capture-photo');
    const btnRetake = document.getElementById('btn-retake-photo');
    
    if (video && webcamStream) {
        const context = canvas.getContext('2d');
        canvas.width = 320;
        canvas.height = 240;
        context.drawImage(video, 0, 0, 320, 240);
        
        const dataUrl = canvas.toDataURL('image/jpeg');
        photoDataInput.value = dataUrl;
        
        if (preview) {
            preview.src = dataUrl;
            preview.style.display = 'block';
        }
        video.style.display = 'none';
        
        if (btnCapture) btnCapture.style.display = 'none';
        if (btnRetake) btnRetake.style.display = 'inline-block';
        
        stopWebcam();
        updatePatientPreview();
    }
}

function retakeSnapshot() {
    document.getElementById('patient-photo-data').value = '';
    startWebcam();
}

function stopWebcam() {
    if (webcamStream) {
        webcamStream.getTracks().forEach(track => track.stop());
        webcamStream = null;
    }
}

function handleImageUpload(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = function(e) {
        const dataUrl = e.target.result;
        
        const preview = document.getElementById('patient-photo-preview');
        const placeholder = document.getElementById('webcam-placeholder-overlay');
        const video = document.getElementById('patient-camera');
        const photoDataInput = document.getElementById('patient-photo-data');
        
        const btnStart = document.getElementById('btn-start-camera');
        const btnCapture = document.getElementById('btn-capture-photo');
        const btnRetake = document.getElementById('btn-retake-photo');
        
        stopWebcam();
        
        if (photoDataInput) photoDataInput.value = dataUrl;
        if (preview) {
            preview.src = dataUrl;
            preview.style.display = 'block';
        }
        if (video) video.style.display = 'none';
        if (placeholder) placeholder.style.display = 'none';
        
        if (btnStart) btnStart.style.display = 'inline-block';
        if (btnCapture) btnCapture.style.display = 'none';
        if (btnRetake) btnRetake.style.display = 'none';
        
        updatePatientPreview();
    };
    reader.readAsDataURL(file);
}

function resetWebcamWidget() {
    stopWebcam();
    
    const video = document.getElementById('patient-camera');
    const preview = document.getElementById('patient-photo-preview');
    const placeholder = document.getElementById('webcam-placeholder-overlay');
    const photoDataInput = document.getElementById('patient-photo-data');
    
    const btnStart = document.getElementById('btn-start-camera');
    const btnCapture = document.getElementById('btn-capture-photo');
    const btnRetake = document.getElementById('btn-retake-photo');
    
    if (video) video.style.display = 'none';
    if (preview) {
        preview.style.display = 'none';
        preview.src = '';
    }
    if (placeholder) placeholder.style.display = 'flex';
    if (photoDataInput) photoDataInput.value = '';
    
    if (btnStart) btnStart.style.display = 'inline-block';
    if (btnCapture) btnCapture.style.display = 'none';
    if (btnRetake) btnRetake.style.display = 'none';
    
    const fileInput = document.getElementById('patient-file-input');
    if (fileInput) fileInput.value = '';
    
    updatePatientPreview();
}

function closePatientModal() {
    stopWebcam();
    closeModal('patient-modal');
}

function calculateAgeFromDOB() {
    const dobValue = document.getElementById('patient-dob').value;
    if (!dobValue) return;
    
    const dob = new Date(dobValue);
    const today = new Date();
    
    let age = today.getFullYear() - dob.getFullYear();
    const m = today.getMonth() - dob.getMonth();
    
    if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) {
        age--;
    }
    
    document.getElementById('patient-age').value = Math.max(0, age);
    updatePatientPreview();
}

function updatePatientDoctorInfo() {
    const docId = document.getElementById('patient-doctor').value;
    const deptInput = document.getElementById('patient-doctor-dept');
    const feeDisplay = document.getElementById('patient-fee-display');
    
    if (!docId) {
        if (deptInput) deptInput.value = 'N/A';
        if (feeDisplay) feeDisplay.textContent = '$0.00';
        updatePatientPreview();
        return;
    }
    
    const doctor = db.doctors.find(d => d.id === docId);
    if (doctor) {
        if (deptInput) deptInput.value = doctor.department;
        if (feeDisplay) feeDisplay.textContent = `$${doctor.fee.toFixed(2)}`;
    }
    updatePatientPreview();
}

function setSavePrintAction(isPrint) {
    saveAndPrintRequired = isPrint;
}

// Wizard Step Navigation & Real-time Update Logic
function updatePatientPreview() {
    const firstName = document.getElementById('patient-first-name').value.trim();
    const lastName = document.getElementById('patient-last-name').value.trim();
    const fullName = (firstName || lastName) ? `${firstName} ${lastName}`.trim() : "New Patient";
    
    const cnic = document.getElementById('patient-cnic').value.trim() || "-----";
    const gender = document.getElementById('patient-gender').value || "--";
    const age = document.getElementById('patient-age').value.trim() || "--";
    const blood = document.getElementById('patient-blood').value || "Unknown";
    const phone = document.getElementById('patient-phone').value.trim() || "-----";
    const idVal = document.getElementById('patient-form-id-display').value || "PT-XXXX";
    
    // Update elements
    document.getElementById('preview-card-name').textContent = fullName;
    document.getElementById('preview-card-cnic').textContent = cnic;
    document.getElementById('preview-card-age-gender').textContent = `${age} / ${gender}`;
    document.getElementById('preview-card-blood').textContent = blood;
    document.getElementById('preview-card-phone').textContent = phone;
    document.getElementById('preview-card-id').textContent = idVal;
    
    // Photo Preview
    const photoData = document.getElementById('patient-photo-data').value;
    const previewAvatar = document.getElementById('preview-card-avatar');
    if (photoData) {
        previewAvatar.src = photoData;
    } else {
        previewAvatar.src = "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='%239ca3af'><path d='M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z'/></svg>";
    }
    
    // Doctor Section preview
    const docId = document.getElementById('patient-doctor').value;
    const docSection = document.getElementById('preview-card-doctor-section');
    if (docId) {
        const doctor = db.doctors.find(d => d.id === docId);
        if (doctor) {
            document.getElementById('preview-card-doc-name').textContent = doctor.name;
            document.getElementById('preview-card-doc-fee').textContent = `$${doctor.fee.toFixed(2)}`;
            docSection.style.display = 'flex';
        } else {
            docSection.style.display = 'none';
        }
    } else {
        docSection.style.display = 'none';
    }
}

function validatePatientStep(step) {
    if (step === 1) {
        const firstName = document.getElementById('patient-first-name').value.trim();
        const lastName = document.getElementById('patient-last-name').value.trim();
        const cnic = document.getElementById('patient-cnic').value.trim();
        const ageVal = document.getElementById('patient-age').value.trim();
        const gender = document.getElementById('patient-gender').value;
        
        if (!cnic) {
            alert("CNIC / National ID is required.");
            document.getElementById('patient-cnic').focus();
            return false;
        }
        if (cnic.length < 5) {
            alert("Please enter a valid CNIC / National ID.");
            document.getElementById('patient-cnic').focus();
            return false;
        }
        if (!firstName) {
            alert("First Name is required.");
            document.getElementById('patient-first-name').focus();
            return false;
        }
        if (!lastName) {
            alert("Last Name is required.");
            document.getElementById('patient-last-name').focus();
            return false;
        }
        if (!gender) {
            alert("Gender is required.");
            document.getElementById('patient-gender').focus();
            return false;
        }
        if (!ageVal || parseInt(ageVal) < 0 || parseInt(ageVal) > 150) {
            alert("Please enter a valid Age (0-150).");
            document.getElementById('patient-age').focus();
            return false;
        }
        return true;
    }
    
    if (step === 2) {
        const phone = document.getElementById('patient-phone').value.trim();
        const photoData = document.getElementById('patient-photo-data').value;
        
        if (!phone) {
            alert("Contact Number is required.");
            document.getElementById('patient-phone').focus();
            return false;
        }
        if (!photoData) {
            alert("Patient photo is required! Please capture a webcam snapshot or upload an image file.");
            return false;
        }
        return true;
    }
    
    return true;
}

function navigatePatientStep(direction) {
    if (direction === 1) {
        if (!validatePatientStep(currentPatientStep)) {
            return;
        }
    }
    
    currentPatientStep += direction;
    if (currentPatientStep < 1) currentPatientStep = 1;
    if (currentPatientStep > 3) currentPatientStep = 3;
    
    updatePatientWizardUI();
}

function updatePatientWizardUI() {
    // Hide all step content sections
    document.getElementById('patient-form-step-1').style.display = 'none';
    document.getElementById('patient-form-step-2').style.display = 'none';
    document.getElementById('patient-form-step-3').style.display = 'none';
    
    // Show the active step content section
    document.getElementById(`patient-form-step-${currentPatientStep}`).style.display = 'block';
    
    // Step icons definition
    const stepIcons = {
        1: '<i class="fa-solid fa-user"></i>',
        2: '<i class="fa-solid fa-phone"></i>',
        3: '<i class="fa-solid fa-user-doctor"></i>'
    };
    
    // Update Progress Nodes
    for (let i = 1; i <= 3; i++) {
        const stepNode = document.getElementById(`patient-step-indicator-${i}`);
        const stepNumNode = stepNode.querySelector('.step-num');
        stepNode.classList.remove('active', 'completed');
        
        if (i < currentPatientStep) {
            stepNode.classList.add('completed');
            stepNumNode.innerHTML = '<i class="fa-solid fa-check"></i>';
        } else if (i === currentPatientStep) {
            stepNode.classList.add('active');
            stepNumNode.innerHTML = stepIcons[i];
        } else {
            stepNumNode.textContent = i;
        }
    }
    
    // Update Progress Lines
    const lines = document.querySelectorAll('.wizard-progress .wizard-step-line');
    lines.forEach((line, index) => {
        line.classList.remove('active', 'completed');
        if (index + 1 < currentPatientStep) {
            line.classList.add('completed');
        } else if (index + 1 === currentPatientStep) {
            line.classList.add('active');
        }
    });
    
    // Button Visibility
    const btnClear = document.getElementById('btn-patient-clear');
    const btnPrev = document.getElementById('btn-patient-prev');
    const btnNext = document.getElementById('btn-patient-next');
    const btnSave = document.getElementById('btn-patient-save');
    const btnSavePrint = document.getElementById('btn-patient-save-print');
    
    if (currentPatientStep === 1) {
        if (btnClear) btnClear.style.display = 'inline-block';
        if (btnPrev) btnPrev.style.display = 'none';
        if (btnNext) btnNext.style.display = 'inline-block';
        if (btnSave) btnSave.style.display = 'none';
        if (btnSavePrint) btnSavePrint.style.display = 'none';
    } else if (currentPatientStep === 2) {
        if (btnClear) btnClear.style.display = 'none';
        if (btnPrev) btnPrev.style.display = 'inline-block';
        if (btnNext) btnNext.style.display = 'inline-block';
        if (btnSave) btnSave.style.display = 'none';
        if (btnSavePrint) btnSavePrint.style.display = 'none';
    } else if (currentPatientStep === 3) {
        if (btnClear) btnClear.style.display = 'none';
        if (btnPrev) btnPrev.style.display = 'inline-block';
        if (btnNext) btnNext.style.display = 'none';
        if (btnSave) btnSave.style.display = 'inline-block';
        if (btnSavePrint) btnSavePrint.style.display = 'inline-block';
    }
}

function clearPatientForm() {
    document.getElementById('patient-form').reset();
    resetWebcamWidget();
    const deptInput = document.getElementById('patient-doctor-dept');
    if (deptInput) deptInput.value = 'N/A';
    const feeDisplay = document.getElementById('patient-fee-display');
    if (feeDisplay) feeDisplay.textContent = '$0.00';
    
    const nextIdNo = db.patients.length > 0 ? Math.max(...db.patients.map(p => parseInt(p.id.split('-')[1]))) + 1 : 1001;
    document.getElementById('patient-form-id-display').value = `PT-${nextIdNo}`;
    
    currentPatientStep = 1;
    updatePatientWizardUI();
    updatePatientPreview();
}

function openNewPatientModal() {
    document.getElementById('patient-modal-title').textContent = 'Register New Patient';
    document.getElementById('patient-form-id').value = '';
    document.getElementById('patient-form').reset();
    
    const nextIdNo = db.patients.length > 0 ? Math.max(...db.patients.map(p => parseInt(p.id.split('-')[1]))) + 1 : 1001;
    document.getElementById('patient-form-id-display').value = `PT-${nextIdNo}`;
    
    populatePatientAndDoctorSelects();
    resetWebcamWidget();
    
    const deptInput = document.getElementById('patient-doctor-dept');
    if (deptInput) deptInput.value = 'N/A';
    const feeDisplay = document.getElementById('patient-fee-display');
    if (feeDisplay) feeDisplay.textContent = '$0.00';
    
    currentPatientStep = 1;
    updatePatientWizardUI();
    updatePatientPreview();
    
    openModal('patient-modal');
}

function openEditPatientModal(id) {
    const patient = db.patients.find(p => p.id === id);
    if (!patient) return;
    
    document.getElementById('patient-modal-title').textContent = 'Edit Patient Profile';
    document.getElementById('patient-form-id').value = patient.id;
    document.getElementById('patient-form-id-display').value = patient.id;
    
    const nameParts = (patient.name || '').trim().split(/\s+/);
    const firstName = nameParts[0] || '';
    const lastName = nameParts.slice(1).join(' ') || '';
    
    document.getElementById('patient-first-name').value = firstName;
    document.getElementById('patient-last-name').value = lastName;
    document.getElementById('patient-father-husband').value = patient.fatherHusband || '';
    document.getElementById('patient-gender').value = patient.gender || 'Male';
    document.getElementById('patient-dob').value = patient.dob || '';
    document.getElementById('patient-age').value = patient.age || 0;
    document.getElementById('patient-cnic').value = patient.cnic || '';
    document.getElementById('patient-blood').value = patient.blood || 'Unknown';
    document.getElementById('patient-phone').value = patient.phone || '';
    document.getElementById('patient-address').value = patient.address || '';
    document.getElementById('patient-emergency').value = patient.emergency || '';
    
    populatePatientAndDoctorSelects();
    
    document.getElementById('patient-doctor').value = '';
    const deptInput = document.getElementById('patient-doctor-dept');
    if (deptInput) deptInput.value = 'N/A';
    const feeDisplay = document.getElementById('patient-fee-display');
    if (feeDisplay) feeDisplay.textContent = '$0.00';
    
    resetWebcamWidget();
    if (patient.photo) {
        document.getElementById('patient-photo-data').value = patient.photo;
        const preview = document.getElementById('patient-photo-preview');
        if (preview) {
            preview.src = patient.photo;
            preview.style.display = 'block';
        }
        const placeholder = document.getElementById('webcam-placeholder-overlay');
        if (placeholder) placeholder.style.display = 'none';
        
        const btnStart = document.getElementById('btn-start-camera');
        if (btnStart) btnStart.style.display = 'inline-block';
    }
    
    currentPatientStep = 1;
    updatePatientWizardUI();
    updatePatientPreview();
    
    openModal('patient-modal');
}

document.getElementById('patient-form').addEventListener('submit', function(e) {
    e.preventDefault();
    const id = document.getElementById('patient-form-id').value;
    
    // Final validation checks for all steps
    if (!validatePatientStep(1)) {
        currentPatientStep = 1;
        updatePatientWizardUI();
        return;
    }
    if (!validatePatientStep(2)) {
        currentPatientStep = 2;
        updatePatientWizardUI();
        return;
    }
    
    const firstName = document.getElementById('patient-first-name').value.trim();
    const lastName = document.getElementById('patient-last-name').value.trim();
    const fullName = `${firstName} ${lastName}`;
    
    const photoData = document.getElementById('patient-photo-data').value;
    
    const details = {
        name: fullName,
        firstName: firstName,
        lastName: lastName,
        fatherHusband: document.getElementById('patient-father-husband').value.trim(),
        gender: document.getElementById('patient-gender').value,
        dob: document.getElementById('patient-dob').value,
        age: parseInt(document.getElementById('patient-age').value) || 0,
        cnic: document.getElementById('patient-cnic').value.trim(),
        blood: document.getElementById('patient-blood').value,
        phone: document.getElementById('patient-phone').value.trim(),
        address: document.getElementById('patient-address').value.trim(),
        emergency: document.getElementById('patient-emergency').value.trim(),
        photo: photoData
    };
    
    let savedPatientId = id;
    
    if (id) {
        // Edit Mode
        const idx = db.patients.findIndex(p => p.id === id);
        if (idx !== -1) {
            db.patients[idx] = { ...db.patients[idx], ...details };
            logActivity(`Updated Patient Profile ${id} (${details.name})`);
        }
    } else {
        // Create Mode
        const nextIdNo = db.patients.length > 0 ? Math.max(...db.patients.map(p => parseInt(p.id.split('-')[1]))) + 1 : 1001;
        const newPatient = {
            id: `PT-${nextIdNo}`,
            ...details,
            regDate: new Date().toISOString().split('T')[0]
        };
        db.patients.push(newPatient);
        logActivity(`Registered New Patient ${newPatient.id} (${newPatient.name})`);
        savedPatientId = newPatient.id;
    }
    
    // Auto booked token if doctor selected
    const docId = document.getElementById('patient-doctor').value;
    let generatedTokenId = null;
    
    if (docId) {
        const doctor = db.doctors.find(d => d.id === docId);
        const deptPrefix = doctor ? doctor.department.substring(0, 4).toUpperCase() : 'GEN';
        
        const nextTokenVal = db.tokens.length > 0 ? Math.max(...db.tokens.map(t => parseInt(t.tokenNo.split('-')[1]) || 100)) + 1 : 101;
        const tokenNo = `${deptPrefix}-${nextTokenVal}`;
        const nextTokenId = db.tokens.length > 0 ? Math.max(...db.tokens.map(t => parseInt(t.id.split('-')[1]))) + 1 : 5001;
        
        const newToken = {
            id: `TK-${nextTokenId}`,
            appointmentId: null,
            patientId: savedPatientId,
            doctorId: docId,
            symptoms: 'Initial Registration Booking',
            tokenNo: tokenNo,
            status: 'Waiting',
            timestamp: new Date().toISOString()
        };
        
        db.tokens.push(newToken);
        logActivity(`Created Walk-in Token ${tokenNo} for Patient ${savedPatientId}`);
        generatedTokenId = newToken.id;
    }
    
    saveDatabase();
    stopWebcam();
    closeModal('patient-modal');
    renderPatients();
    renderDashboard();
    renderAppointments(); // rebuild patient lists
    renderQueueBoard();
    
    if (saveAndPrintRequired) {
        triggerPatientCardPrint(savedPatientId, generatedTokenId);
    }
});

function triggerPatientCardPrint(patientId, tokenId) {
    const patient = db.patients.find(p => p.id === patientId);
    if (!patient) return;
    
    const photoSrc = patient.photo || '';
    const logoHTML = db.settings.hospitalLogo 
        ? `<div style="display: flex; align-items: center; justify-content: center; gap: 10px; margin-bottom: 4px;">
               <img src="${db.settings.hospitalLogo}" style="max-height: 30px; max-width: 100px; object-fit: contain;">
               <div class="card-hospital-name" style="margin: 0;">${db.settings.hospitalName}</div>
           </div>`
        : `<div class="card-hospital-name">${db.settings.hospitalName}</div>`;

    let combinedHTML = `
        <div class="patient-card-print">
            <div class="card-print-header">
                ${logoHTML}
                <div class="card-title-sub">Patient Identification Card</div>
            </div>
            <div class="card-print-body">
                <div class="card-photo-col">
                    <img src="${photoSrc}" class="card-print-photo" alt="Photo">
                </div>
                <div class="card-info-col">
                    <div class="card-info-row">
                        <span class="card-label">Patient ID:</span>
                        <span class="card-value font-bold">${patient.id}</span>
                    </div>
                    <div class="card-info-row">
                        <span class="card-label">Full Name:</span>
                        <span class="card-value font-bold">${patient.name}</span>
                    </div>
                    <div class="card-info-row">
                        <span class="card-label">Father/Husband:</span>
                        <span class="card-value">${patient.fatherHusband || 'N/A'}</span>
                    </div>
                    <div class="card-info-row">
                        <span class="card-label">CNIC / ID:</span>
                        <span class="card-value">${patient.cnic || 'N/A'}</span>
                    </div>
                    <div class="card-info-row">
                        <span class="card-label">Age/Gender:</span>
                        <span class="card-value">${patient.age} Yrs / ${patient.gender}</span>
                    </div>
                    <div class="card-info-row">
                        <span class="card-label">Blood Type:</span>
                        <span class="card-value font-bold">${patient.blood}</span>
                    </div>
                    <div class="card-info-row">
                        <span class="card-label">Reg Date:</span>
                        <span class="card-value">${patient.regDate}</span>
                    </div>
                </div>
            </div>
            <div class="card-print-footer">
                Please present this card at Lifecare Reception Desk.
            </div>
        </div>
    `;
    
    if (tokenId) {
        const token = db.tokens.find(t => t.id === tokenId);
        if (token) {
            const doctor = db.doctors.find(d => d.id === token.doctorId);
            const timestampFormatted = new Date(token.timestamp).toLocaleString();
            
            combinedHTML += `
                <div class="receipt-divider" style="border-bottom: 2px dashed black; margin: 20px 0;"></div>
                
                <div class="receipt-preview" style="border: none; box-shadow: none; padding: 0; margin-top: 10px;">
                    <div class="receipt-header" style="margin-bottom: 10px;">
                        ${db.settings.hospitalLogo ? `<img src="${db.settings.hospitalLogo}" style="max-height: 40px; max-width: 120px; object-fit: contain; margin-bottom: 6px; display: block; margin-left: auto; margin-right: auto;">` : ''}
                        <div class="receipt-title">${db.settings.hospitalName}</div>
                        <div class="receipt-subtitle">Consultation Queue Slip</div>
                    </div>
                    
                    <div class="receipt-info-row">
                        <span>Date/Time:</span>
                        <span>${timestampFormatted}</span>
                    </div>
                    <div class="receipt-info-row">
                        <span>Patient ID:</span>
                        <span>${patient.id}</span>
                    </div>
                    <div class="receipt-info-row">
                        <span>Patient Name:</span>
                        <span>${patient.name}</span>
                    </div>
                    
                    <div class="receipt-divider"></div>
                    
                    <div class="receipt-token-box" style="border: 2px solid black; padding: 10px 0;">
                        <div class="receipt-token-num" style="font-size: 2rem;">${token.tokenNo}</div>
                        <div class="receipt-token-label">Queue Token</div>
                    </div>
                    
                    <div class="receipt-info-row">
                        <span>Consulting Doctor:</span>
                        <span>${doctor.name}</span>
                    </div>
                    <div class="receipt-info-row">
                        <span>Department:</span>
                        <span>${doctor.department}</span>
                    </div>
                    <div class="receipt-info-row">
                        <span>Fee:</span>
                        <span>$${doctor.fee.toFixed(2)}</span>
                    </div>
                    
                    <div class="receipt-footer">
                        <p>Please wait for your token call.</p>
                        <p>Lifecare Queueing Solutions</p>
                    </div>
                </div>
            `;
        }
    }
    
    document.getElementById('print-modal-content').innerHTML = combinedHTML;
    document.getElementById('print-container').innerHTML = combinedHTML;
    
    openModal('print-preview-modal');
}

// ==========================================
// Appointment Management Operations
// ==========================================
function populatePatientAndDoctorSelects() {
    const aptPatientSel = document.getElementById('appointment-patient');
    const walkPatientSel = document.getElementById('walkin-patient');
    const visitPatientSel = document.getElementById('visitor-patient');
    const billPatientSel = document.getElementById('billing-patient');
    const patientDocSel = document.getElementById('patient-doctor');
    
    if (db.patients) {
        const patientOptsHTML = db.patients.map(p => `<option value="${p.id}">${p.name} (${p.id})</option>`).join('');
        if (aptPatientSel) aptPatientSel.innerHTML = patientOptsHTML;
        if (walkPatientSel) walkPatientSel.innerHTML = patientOptsHTML;
        if (visitPatientSel) visitPatientSel.innerHTML = patientOptsHTML;
        if (billPatientSel) billPatientSel.innerHTML = patientOptsHTML;
    }
    
    const aptDocSel = document.getElementById('appointment-doctor');
    const walkDocSel = document.getElementById('walkin-doctor');
    
    if (db.doctors) {
        const docOptsHTML = db.doctors.map(d => `<option value="${d.id}">${d.name} (${d.department})</option>`).join('');
        if (aptDocSel) aptDocSel.innerHTML = docOptsHTML;
        if (walkDocSel) walkDocSel.innerHTML = docOptsHTML;
        if (patientDocSel) {
            patientDocSel.innerHTML = '<option value="">-- None (Registration Only) --</option>' + docOptsHTML;
        }
    }
    
    if (aptDocSel) updateAppointmentFeeLabel();
}

function updateAppointmentFeeLabel() {
    const docId = document.getElementById('appointment-doctor').value;
    const doc = db.doctors.find(d => d.id === docId);
    if (doc) {
        document.getElementById('appointment-fee-display').textContent = `$${doc.fee.toFixed(2)}`;
    }
}

function renderAppointments() {
    populatePatientAndDoctorSelects();
    
    const tbody = document.getElementById('appointments-table-body');
    tbody.innerHTML = '';
    
    db.appointments.forEach(a => {
        const patient = db.patients.find(p => p.id === a.patientId);
        const doctor = db.doctors.find(d => d.id === a.doctorId);
        
        if (!patient || !doctor) return;
        
        let statusBadge = 'badge-warning';
        if (a.status === 'Checked-In') statusBadge = 'badge-info';
        if (a.status === 'Completed') statusBadge = 'badge-success';
        if (a.status === 'Cancelled') statusBadge = 'badge-danger';
        
        // Disable "Check In" button if already checked in or cancelled
        const isQueued = db.tokens.some(t => t.appointmentId === a.id);
        const isCheckInDisabled = (a.status === 'Checked-In' || a.status === 'Completed' || a.status === 'Cancelled' || isQueued);
        
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td><strong>${a.id}</strong></td>
            <td><strong>${patient.name}</strong><br><span style="font-size: 0.75rem; color: var(--text-muted)">${patient.id} | ${patient.phone}</span></td>
            <td><strong>${doctor.name}</strong><br><span style="font-size: 0.75rem; color: var(--text-muted)">${doctor.department}</span></td>
            <td>${a.date} at ${a.time}</td>
            <td><span class="badge ${statusBadge}">${a.status}</span></td>
            <td style="text-align: right;">
                <button class="btn btn-accent btn-sm" onclick="checkInAppointment('${a.id}')" ${isCheckInDisabled ? 'disabled' : ''}>
                    <i class="fa-solid fa-ticket-simple"></i> Check-In & Queue
                </button>
            </td>
            <td style="text-align: right;">
                <div class="btn-group">
                    <button class="btn btn-secondary btn-sm" onclick="openEditAppointmentModal('${a.id}')" ${a.status === 'Completed' ? 'disabled' : ''}>
                        <i class="fa-solid fa-pen-to-square"></i> Reschedule
                    </button>
                    <button class="btn btn-danger btn-sm" onclick="cancelAppointment('${a.id}')" ${isCheckInDisabled ? 'disabled' : ''}>
                        Cancel
                    </button>
                </div>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

function filterAppointmentsTable() {
    const query = document.getElementById('appointment-search-input').value.toLowerCase();
    const filterStatus = document.getElementById('appointment-filter-status').value;
    const rows = document.getElementById('appointments-table-body').querySelectorAll('tr');
    
    rows.forEach(row => {
        const text = row.textContent.toLowerCase();
        const matchesQuery = text.includes(query);
        const matchesStatus = filterStatus === "" || text.includes(filterStatus.toLowerCase());
        
        if (matchesQuery && matchesStatus) {
            row.style.display = '';
        } else {
            row.style.display = 'none';
        }
    });
}

function selectAppointmentTimeSlot(timeString) {
    const select = document.getElementById('appointment-time');
    if (select) select.value = timeString;
    
    const pills = document.querySelectorAll('.time-pill');
    pills.forEach(pill => {
        pill.classList.remove('active');
        if (pill.getAttribute('data-value') === timeString) {
            pill.classList.add('active');
        }
    });
}

function openNewAppointmentModal() {
    document.getElementById('appointment-modal-title').textContent = 'Book Doctor Appointment';
    document.getElementById('appointment-form-id').value = '';
    document.getElementById('appointment-date').value = new Date().toISOString().split('T')[0];
    
    // Select first slot by default
    selectAppointmentTimeSlot('09:00 AM');
    
    openModal('appointment-modal');
}

function openEditAppointmentModal(id) {
    const appt = db.appointments.find(a => a.id === id);
    if (!appt) return;
    
    document.getElementById('appointment-modal-title').textContent = 'Reschedule Appointment';
    document.getElementById('appointment-form-id').value = appt.id;
    document.getElementById('appointment-patient').value = appt.patientId;
    document.getElementById('appointment-doctor').value = appt.doctorId;
    document.getElementById('appointment-date').value = appt.date;
    
    // Select matching time slot pill
    selectAppointmentTimeSlot(appt.time);
    
    updateAppointmentFeeLabel();
    openModal('appointment-modal');
}

document.getElementById('appointment-form').addEventListener('submit', function(e) {
    e.preventDefault();
    const id = document.getElementById('appointment-form-id').value;
    
    const details = {
        patientId: document.getElementById('appointment-patient').value,
        doctorId: document.getElementById('appointment-doctor').value,
        date: document.getElementById('appointment-date').value,
        time: document.getElementById('appointment-time').value
    };
    
    if (id) {
        // Edit Mode
        const idx = db.appointments.findIndex(a => a.id === id);
        if (idx !== -1) {
            db.appointments[idx] = { ...db.appointments[idx], ...details };
            logActivity(`Rescheduled Appointment ${id}`);
        }
    } else {
        // Create Mode
        const nextIdNo = db.appointments.length > 0 ? Math.max(...db.appointments.map(a => parseInt(a.id.split('-')[1]))) + 1 : 2001;
        const newAppt = {
            id: `AP-${nextIdNo}`,
            ...details,
            status: 'Scheduled'
        };
        db.appointments.push(newAppt);
        logActivity(`Booked Appointment ${newAppt.id} for Patient ${details.patientId}`);
    }
    
    saveDatabase();
    closeModal('appointment-modal');
    renderAppointments();
    renderDashboard();
});

function checkInAppointment(id) {
    const appt = db.appointments.find(a => a.id === id);
    if (!appt) return;
    
    appt.status = 'Checked-In';
    
    // Generate Token
    const doctor = db.doctors.find(d => d.id === appt.doctorId);
    const deptPrefix = doctor ? doctor.department.substring(0, 4).toUpperCase() : 'GEN';
    
    const nextTokenVal = db.tokens.length > 0 ? Math.max(...db.tokens.map(t => parseInt(t.tokenNo.split('-')[1]) || 100)) + 1 : 101;
    const tokenNo = `${deptPrefix}-${nextTokenVal}`;
    
    const nextTokenId = db.tokens.length > 0 ? Math.max(...db.tokens.map(t => parseInt(t.id.split('-')[1]))) + 1 : 5001;
    
    const newToken = {
        id: `TK-${nextTokenId}`,
        appointmentId: appt.id,
        patientId: appt.patientId,
        doctorId: appt.doctorId,
        symptoms: 'Scheduled Consultation',
        tokenNo: tokenNo,
        status: 'Waiting',
        timestamp: new Date().toISOString()
    };
    
    db.tokens.push(newToken);
    logActivity(`Appointment ${appt.id} checked-in. Generated Queue Token ${tokenNo}`);
    saveDatabase();
    
    renderAppointments();
    renderQueueBoard();
    renderDashboard();
    
    // Display print receipt prompt for this token
    triggerTokenPrintSlip(newToken.id);
}

function cancelAppointment(id) {
    if (confirm('Cancel this appointment slot?')) {
        const appt = db.appointments.find(a => a.id === id);
        if (appt) {
            appt.status = 'Cancelled';
            logActivity(`Cancelled Appointment ${id}`);
            saveDatabase();
            renderAppointments();
            renderDashboard();
        }
    }
}

// ==========================================
// Queue Token & Call Operations
// ==========================================
function openWalkinTokenModal() {
    populatePatientAndDoctorSelects();
    document.getElementById('walkin-token-form').reset();
    openModal('walkin-token-modal');
}

document.getElementById('walkin-token-form').addEventListener('submit', function(e) {
    e.preventDefault();
    const patientId = document.getElementById('walkin-patient').value;
    const doctorId = document.getElementById('walkin-doctor').value;
    const symptoms = document.getElementById('walkin-symptoms').value.trim();
    
    const doctor = db.doctors.find(d => d.id === doctorId);
    const deptPrefix = doctor ? doctor.department.substring(0, 4).toUpperCase() : 'GEN';
    
    const nextTokenVal = db.tokens.length > 0 ? Math.max(...db.tokens.map(t => parseInt(t.tokenNo.split('-')[1]) || 100)) + 1 : 101;
    const tokenNo = `${deptPrefix}-${nextTokenVal}`;
    
    const nextTokenId = db.tokens.length > 0 ? Math.max(...db.tokens.map(t => parseInt(t.id.split('-')[1]))) + 1 : 5001;
    
    const newToken = {
        id: `TK-${nextTokenId}`,
        appointmentId: null,
        patientId: patientId,
        doctorId: doctorId,
        symptoms: symptoms,
        tokenNo: tokenNo,
        status: 'Waiting',
        timestamp: new Date().toISOString()
    };
    
    db.tokens.push(newToken);
    logActivity(`Created Walk-in Token ${tokenNo} for Patient ${patientId}`);
    saveDatabase();
    
    closeModal('walkin-token-modal');
    renderQueueBoard();
    renderDashboard();
    
    triggerTokenPrintSlip(newToken.id);
});

function renderQueueBoard() {
    const listWaiting = document.getElementById('queue-list-waiting');
    const listCalling = document.getElementById('queue-list-calling');
    const listConsulting = document.getElementById('queue-list-consulting');
    const listBilling = document.getElementById('queue-list-billing');
    
    // Clear all
    listWaiting.innerHTML = '';
    listCalling.innerHTML = '';
    listConsulting.innerHTML = '';
    listBilling.innerHTML = '';
    
    let counts = { Waiting: 0, Calling: 0, Consulting: 0, Billing: 0 };
    
    db.tokens.forEach(t => {
        const patient = db.patients.find(p => p.id === t.patientId);
        const doctor = db.doctors.find(d => d.id === t.doctorId);
        
        if (!patient || !doctor) return;
        
        const card = document.createElement('div');
        card.className = `queue-ticket-card ${t.status === 'Calling' ? 'calling' : ''}`;
        
        let actionBtnHTML = '';
        if (t.status === 'Waiting') {
            counts.Waiting++;
            actionBtnHTML = `
                <button class="btn btn-primary btn-sm btn-sm" onclick="callTokenQueue('${t.id}')">
                    <i class="fa-solid fa-bullhorn"></i> Call
                </button>
            `;
        } else if (t.status === 'Calling') {
            counts.Calling++;
            actionBtnHTML = `
                <div style="display: flex; gap: 4px;">
                    <button class="btn btn-warning btn-sm" onclick="callTokenQueue('${t.id}')" title="Recall Voice Notification">
                        <i class="fa-solid fa-volume-high"></i> Re-Call
                    </button>
                    <button class="btn btn-success btn-sm" onclick="startConsultation('${t.id}')">
                        Start
                    </button>
                </div>
            `;
        } else if (t.status === 'Consulting') {
            counts.Consulting++;
            actionBtnHTML = `
                <button class="btn btn-danger btn-sm" onclick="completeConsultation('${t.id}')">
                    Checkout / Bill
                </button>
            `;
        } else if (t.status === 'Completed') {
            counts.Billing++;
            // Check if patient invoice exists and is unpaid
            const billExists = db.billing.some(b => b.patientId === t.patientId && b.status === 'Unpaid');
            actionBtnHTML = `
                <button class="btn btn-secondary btn-sm" onclick="triggerTokenPrintSlip('${t.id}')">
                    <i class="fa-solid fa-print"></i> Slip
                </button>
            `;
        }
        
        card.innerHTML = `
            <div class="queue-ticket-header">
                <span class="queue-ticket-no">${t.tokenNo}</span>
                <span style="font-size: 0.75rem; color: var(--text-muted)">${doctor.department.substring(0, 12)}</span>
            </div>
            <div class="queue-ticket-patient">${patient.name}</div>
            <div class="queue-ticket-meta">
                <span>Dr. ${doctor.name.split(' ').pop()}</span>
                <span>${new Date(t.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
            </div>
            <div style="margin-top: 8px; display: flex; justify-content: flex-end;">
                ${actionBtnHTML}
            </div>
        `;
        
        if (t.status === 'Waiting') listWaiting.appendChild(card);
        else if (t.status === 'Calling') listCalling.appendChild(card);
        else if (t.status === 'Consulting') listConsulting.appendChild(card);
        else if (t.status === 'Completed') listBilling.appendChild(card);
    });
    
    // Update badge counts
    document.getElementById('queue-count-waiting').textContent = counts.Waiting;
    document.getElementById('queue-count-calling').textContent = counts.Calling;
    document.getElementById('queue-count-consulting').textContent = counts.Consulting;
    document.getElementById('queue-count-billing').textContent = counts.Billing;
}

// Speech Calling Feature (WOW factor using Web Speech API)
function callTokenQueue(id) {
    const token = db.tokens.find(t => t.id === id);
    if (!token) return;
    
    token.status = 'Calling';
    saveDatabase();
    renderQueueBoard();
    
    const patient = db.patients.find(p => p.id === token.patientId);
    const doctor = db.doctors.find(d => d.id === token.doctorId);
    
    if (patient && doctor) {
        logActivity(`Calling Token ${token.tokenNo} in queue`);
        
        // Voice Announcement text
        const text = `Token number ${token.tokenNo.replace('-', ' ')}. ${patient.name}. Please proceed to room of Dr. ${doctor.name}. Department of ${doctor.department}.`;
        
        if ('speechSynthesis' in window) {
            // Cancel current speaker queue
            window.speechSynthesis.cancel();
            
            const utterance = new SpeechSynthesisUtterance(text);
            utterance.rate = 0.9; // normal speed
            utterance.pitch = 1.0;
            
            // Choose English premium voice if possible
            const voices = window.speechSynthesis.getVoices();
            const engVoice = voices.find(v => v.lang.startsWith('en') && v.name.includes('Google'));
            if (engVoice) utterance.voice = engVoice;
            
            window.speechSynthesis.speak(utterance);
            
            // Pulse sound feedback
            const voiceIndicator = document.getElementById('voice-indicator');
            voiceIndicator.innerHTML = '<i class="fa-solid fa-volume-high animate-bounce" style="color: var(--warning);"></i>';
            utterance.onend = () => {
                voiceIndicator.innerHTML = '<i class="fa-solid fa-volume-high" style="color: var(--success);"></i>';
            };
        }
    }
}

function startConsultation(id) {
    const token = db.tokens.find(t => t.id === id);
    if (!token) return;
    
    token.status = 'Consulting';
    logActivity(`Consultation started for Token ${token.tokenNo}`);
    saveDatabase();
    renderQueueBoard();
}

function completeConsultation(id) {
    const token = db.tokens.find(t => t.id === id);
    if (!token) return;
    
    token.status = 'Completed';
    logActivity(`Completed consultation for Token ${token.tokenNo}. Awaiting checkout bill.`);
    
    // Update appointment status to Completed if associated
    if (token.appointmentId) {
        const appt = db.appointments.find(a => a.id === token.appointmentId);
        if (appt) appt.status = 'Completed';
    }
    
    saveDatabase();
    renderQueueBoard();
    renderDashboard();
    
    // Open billing modal autofilled
    openNewBillingModal();
    document.getElementById('billing-patient').value = token.patientId;
    checkPatientQueueForBilling();
}

// ==========================================
// Billing & Payment Operations
// ==========================================
function renderBilling() {
    const tbody = document.getElementById('billing-table-body');
    tbody.innerHTML = '';
    
    db.billing.forEach(b => {
        const patient = db.patients.find(p => p.id === b.patientId);
        if (!patient) return;
        
        const isPaid = b.status === 'Paid';
        const badgeClass = isPaid ? 'badge-success' : 'badge-danger';
        
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td><strong>${b.id}</strong></td>
            <td><strong>${patient.name}</strong><br><span style="font-size: 0.75rem; color: var(--text-muted)">${patient.id}</span></td>
            <td><strong>$${b.total.toFixed(2)}</strong></td>
            <td><span class="badge ${badgeClass}">${b.status}</span></td>
            <td>${b.type}</td>
            <td>${b.date}</td>
            <td style="text-align: right;">
                <div class="btn-group">
                    <button class="btn btn-secondary btn-sm" onclick="triggerInvoicePrint('${b.id}')">
                        <i class="fa-solid fa-print"></i> Receipt
                    </button>
                    <button class="btn btn-accent btn-sm" onclick="collectPayment('${b.id}')" ${isPaid ? 'disabled' : ''}>
                        <i class="fa-solid fa-cash-register"></i> Collect
                    </button>
                </div>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

function filterBillingTable() {
    const query = document.getElementById('billing-search-input').value.toLowerCase();
    const filterStatus = document.getElementById('billing-filter-status').value;
    const rows = document.getElementById('billing-table-body').querySelectorAll('tr');
    
    rows.forEach(row => {
        const text = row.textContent.toLowerCase();
        const matchesQuery = text.includes(query);
        const matchesStatus = filterStatus === "" || text.includes(filterStatus.toLowerCase());
        
        if (matchesQuery && matchesStatus) {
            row.style.display = '';
        } else {
            row.style.display = 'none';
        }
    });
}

function openNewBillingModal() {
    populatePatientAndDoctorSelects();
    document.getElementById('billing-form').reset();
    document.getElementById('billing-suggest-box').style.display = 'none';
    
    recalculateInvoiceTotal();
    openModal('billing-modal');
}

function checkPatientQueueForBilling() {
    const patientId = document.getElementById('billing-patient').value;
    
    // Find if patient has completed consultation tokens that don't have invoices
    const completedTokens = db.tokens.filter(t => t.patientId === patientId && t.status === 'Completed');
    const suggestBox = document.getElementById('billing-suggest-box');
    
    if (completedTokens.length > 0) {
        const t = completedTokens[0];
        const doc = db.doctors.find(d => d.id === t.doctorId);
        
        suggestBox.style.display = 'flex';
        document.getElementById('billing-suggest-text').textContent = ` Walk-in/Appt consultation check-out found with Dr. ${doc.name} (Fee: $${doc.fee}).`;
        // Attach token metadata
        suggestBox.setAttribute('data-token-id', t.id);
        suggestBox.setAttribute('data-fee', doc.fee);
    } else {
        suggestBox.style.display = 'none';
    }
}

function autoFillBillingFromQueue() {
    const suggestBox = document.getElementById('billing-suggest-box');
    const fee = parseFloat(suggestBox.getAttribute('data-fee')) || 0;
    
    document.getElementById('billing-consultation').value = fee;
    document.getElementById('billing-pharmacy').value = 25; // default sample meds charge
    document.getElementById('billing-lab').value = 0;
    document.getElementById('billing-discount').value = 0;
    
    recalculateInvoiceTotal();
    suggestBox.style.display = 'none';
}

function recalculateInvoiceTotal() {
    const consultation = parseFloat(document.getElementById('billing-consultation').value) || 0;
    const pharmacy = parseFloat(document.getElementById('billing-pharmacy').value) || 0;
    const lab = parseFloat(document.getElementById('billing-lab').value) || 0;
    const discount = parseFloat(document.getElementById('billing-discount').value) || 0;
    
    const subtotal = consultation + pharmacy + lab;
    const taxRate = db.settings.taxRate || 0;
    const tax = subtotal * (taxRate / 100);
    const total = Math.max(0, subtotal + tax - discount);
    
    document.getElementById('bill-subtotal-disp').textContent = `$${subtotal.toFixed(2)}`;
    document.getElementById('bill-tax-disp').textContent = `$${tax.toFixed(2)}`;
    document.getElementById('bill-total-disp').textContent = `$${total.toFixed(2)}`;
}

document.getElementById('billing-form').addEventListener('submit', function(e) {
    e.preventDefault();
    
    const patientId = document.getElementById('billing-patient').value;
    const consultation = parseFloat(document.getElementById('billing-consultation').value) || 0;
    const pharmacy = parseFloat(document.getElementById('billing-pharmacy').value) || 0;
    const lab = parseFloat(document.getElementById('billing-lab').value) || 0;
    const discount = parseFloat(document.getElementById('billing-discount').value) || 0;
    
    const status = document.getElementById('billing-status').value;
    let type = document.getElementById('billing-type').value;
    if (status === 'Unpaid') type = 'N/A';
    
    const subtotal = consultation + pharmacy + lab;
    const tax = subtotal * ((db.settings.taxRate || 0) / 100);
    const total = Math.max(0, subtotal + tax - discount);
    
    const nextInvIdVal = db.billing.length > 0 ? Math.max(...db.billing.map(b => parseInt(b.id.split('-')[1]))) + 1 : 3001;
    const invoiceId = `INV-${nextInvIdVal}`;
    
    const newInvoice = {
        id: invoiceId,
        patientId: patientId,
        subtotal: subtotal,
        tax: tax,
        discount: discount,
        total: total,
        status: status,
        type: type,
        date: new Date().toISOString().split('T')[0],
        consultationFee: consultation,
        pharmacyFee: pharmacy,
        labFee: lab
    };
    
    db.billing.push(newInvoice);
    logActivity(`Generated Invoice ${invoiceId} for Patient ${patientId}. Amount: $${total.toFixed(2)} (${status})`);
    
    // If there was an active token, clean up and remove from completed queue board
    const suggestBox = document.getElementById('billing-suggest-box');
    const tokenId = suggestBox.getAttribute('data-token-id');
    if (tokenId) {
        // Remove token from queue board as it is checked out and billed
        db.tokens = db.tokens.filter(t => t.id !== tokenId);
    }
    
    saveDatabase();
    closeModal('billing-modal');
    renderBilling();
    renderQueueBoard();
    renderDashboard();
    
    // Display invoice printer
    triggerInvoicePrint(newInvoice.id);
});

function collectPayment(id) {
    const inv = db.billing.find(b => b.id === id);
    if (!inv) return;
    
    const paymentMethod = prompt('Enter Payment Method (Cash, Card, UPI):', 'Cash');
    if (!paymentMethod) return;
    
    inv.status = 'Paid';
    inv.type = paymentMethod;
    
    logActivity(`Collected payment of $${inv.total.toFixed(2)} for Invoice ${inv.id} via ${paymentMethod}`);
    saveDatabase();
    renderBilling();
    renderDashboard();
}

// ==========================================
// Visitor Registry Operations
// ==========================================
function renderVisitors() {
    const tbody = document.getElementById('visitors-table-body');
    tbody.innerHTML = '';
    
    db.visitors.forEach(v => {
        const patient = db.patients.find(p => p.id === v.patientId);
        if (!patient) return;
        
        const isHere = v.status === 'In Hospital';
        const badgeClass = isHere ? 'badge-success' : 'badge-secondary';
        
        const checkInTime = new Date(v.checkIn).toLocaleString();
        const checkOutTime = v.checkOut ? new Date(v.checkOut).toLocaleString() : '--';
        
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td><strong>${v.passNo}</strong></td>
            <td><strong>${v.name}</strong><br><span style="font-size: 0.75rem; color: var(--text-muted)">${v.phone}</span></td>
            <td>${patient.name} (${patient.id})</td>
            <td>${v.relation} - ${v.purpose}</td>
            <td style="font-size: 0.8rem;">${checkInTime}</td>
            <td style="font-size: 0.8rem;">${checkOutTime}</td>
            <td><span class="badge ${badgeClass}">${v.status}</span></td>
            <td style="text-align: right;">
                <div class="btn-group">
                    <button class="btn btn-secondary btn-sm" onclick="triggerVisitorPassPrint('${v.passNo}')">
                        <i class="fa-solid fa-print"></i> Pass
                    </button>
                    <button class="btn btn-danger btn-sm" onclick="checkOutVisitor('${v.passNo}')" ${!isHere ? 'disabled' : ''}>
                        Check Out
                    </button>
                </div>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

function filterVisitorsTable() {
    const query = document.getElementById('visitor-search-input').value.toLowerCase();
    const filterStatus = document.getElementById('visitor-filter-status').value;
    const rows = document.getElementById('visitors-table-body').querySelectorAll('tr');
    
    rows.forEach(row => {
        const text = row.textContent.toLowerCase();
        const matchesQuery = text.includes(query);
        const matchesStatus = filterStatus === "" || text.includes(filterStatus.toLowerCase());
        
        if (matchesQuery && matchesStatus) {
            row.style.display = '';
        } else {
            row.style.display = 'none';
        }
    });
}

function openNewVisitorModal() {
    populatePatientAndDoctorSelects();
    document.getElementById('visitor-form').reset();
    
    // Auto-generate Visitor pass number
    const nextPassVal = db.visitors.length > 0 ? Math.max(...db.visitors.map(v => parseInt(v.passNo.split('-')[1]))) + 1 : 8001;
    document.getElementById('visitor-pass-no').value = `VP-${nextPassVal}`;
    
    openModal('visitor-modal');
}

document.getElementById('visitor-form').addEventListener('submit', function(e) {
    e.preventDefault();
    
    const passNo = document.getElementById('visitor-pass-no').value;
    const newVisitor = {
        passNo: passNo,
        name: document.getElementById('visitor-name').value.trim(),
        phone: document.getElementById('visitor-phone').value.trim(),
        patientId: document.getElementById('visitor-patient').value,
        relation: document.getElementById('visitor-relation').value.trim(),
        purpose: document.getElementById('visitor-purpose').value,
        checkIn: new Date().toISOString(),
        checkOut: null,
        status: 'In Hospital'
    };
    
    db.visitors.unshift(newVisitor);
    logActivity(`Visitor ${newVisitor.name} checked in. Pass issued: ${passNo}`);
    saveDatabase();
    
    closeModal('visitor-modal');
    renderVisitors();
    renderDashboard();
    
    triggerVisitorPassPrint(passNo);
});

function checkOutVisitor(passNo) {
    const visitor = db.visitors.find(v => v.passNo === passNo);
    if (visitor) {
        visitor.status = 'Checked Out';
        visitor.checkOut = new Date().toISOString();
        logActivity(`Visitor ${visitor.name} checked out (Pass ${passNo})`);
        saveDatabase();
        renderVisitors();
        renderDashboard();
    }
}

// ==========================================
// Settings & Administration Panel
// ==========================================
let currentSettingsTab = 'general';

function switchSettingsTab(tabId) {
    currentSettingsTab = tabId;
    
    // Toggle active settings menu items
    const menuItems = document.querySelectorAll('.settings-menu-item');
    menuItems.forEach(item => {
        item.classList.remove('active');
        const onclickAttr = item.getAttribute('onclick');
        if (onclickAttr && onclickAttr.includes(`'${tabId}'`)) {
            item.classList.add('active');
        }
    });

    // Toggle active settings view container
    const sections = document.querySelectorAll('.settings-section');
    sections.forEach(sec => sec.classList.remove('active'));

    const targetSection = document.getElementById(`settings-sect-${tabId}`);
    if (targetSection) {
        targetSection.classList.add('active');
    }
    
    // Trigger render for that specific settings tab
    renderSettingsTab(tabId);
}

function renderSettings() {
    renderSettingsTab(currentSettingsTab);
}

function renderSettingsTab(tabId) {
    if (!currentUser) return;
    
    switch (tabId) {
        case 'general':
            document.getElementById('settings-system-name').value = db.settings.systemName || '';
            document.getElementById('settings-currency-symbol').value = db.settings.currencySymbol || '$';
            document.getElementById('settings-date-format').value = db.settings.dateFormat || 'YYYY-MM-DD';
            document.getElementById('settings-timezone').value = db.settings.timezone || 'UTC';
            break;
            
        case 'hospital':
            document.getElementById('settings-hospital-name').value = db.settings.hospitalName || '';
            document.getElementById('settings-hospital-sub').value = db.settings.hospitalSub || '';
            document.getElementById('settings-hospital-email').value = db.settings.email || '';
            document.getElementById('settings-hospital-phone').value = db.settings.phone || '';
            document.getElementById('settings-hospital-address').value = db.settings.address || '';
            
            const logoPreview = document.getElementById('settings-hospital-logo-preview');
            const logoPlaceholder = document.getElementById('settings-hospital-logo-placeholder');
            const clearLogoBtn = document.getElementById('btn-clear-hospital-logo');
            const fileInput = document.getElementById('settings-hospital-logo');
            
            if (fileInput) fileInput.value = '';
            
            if (db.settings.hospitalLogo) {
                if (logoPreview) {
                    logoPreview.src = db.settings.hospitalLogo;
                    logoPreview.style.display = 'block';
                }
                if (logoPlaceholder) logoPlaceholder.style.display = 'none';
                if (clearLogoBtn) clearLogoBtn.style.display = 'inline-flex';
            } else {
                if (logoPreview) {
                    logoPreview.src = '';
                    logoPreview.style.display = 'none';
                }
                if (logoPlaceholder) logoPlaceholder.style.display = 'block';
                if (clearLogoBtn) clearLogoBtn.style.display = 'none';
            }
            break;
            
        case 'users':
            renderSettingsUsers();
            break;
            
        case 'departments':
            renderSettingsDepts();
            break;
            
        case 'doctors':
            renderSettingsDoctors();
            break;
            
        case 'appointments':
            document.getElementById('settings-appt-duration').value = db.settings.appointmentDuration || 30;
            document.getElementById('settings-appt-start').value = db.settings.appointmentStartTime || '09:00';
            document.getElementById('settings-appt-end').value = db.settings.appointmentEndTime || '17:00';
            document.getElementById('settings-appt-max').value = db.settings.appointmentDailyMax || 50;
            break;
            
        case 'billing':
            document.getElementById('settings-tax-rate').value = db.settings.taxRate || 0;
            document.getElementById('settings-billing-discount').value = db.settings.billingDiscountPolicy || 'No Discount';
            document.getElementById('settings-billing-auto-invoice').checked = db.settings.billingAutoInvoice !== false;
            break;
            
        case 'laboratory':
            document.getElementById('settings-lab-hours').value = db.settings.labOperatingHours || '';
            document.getElementById('settings-lab-turnaround').value = db.settings.labTurnaround || '24 hours';
            break;
            
        case 'pharmacy':
            document.getElementById('settings-pharmacy-hours').value = db.settings.pharmacyOperatingHours || '';
            document.getElementById('settings-pharmacy-threshold').value = db.settings.pharmacyAlertThreshold || 10;
            document.getElementById('settings-pharmacy-auto-refill').checked = !!db.settings.pharmacyAutoApproveRefills;
            break;
            
        case 'printer':
            document.getElementById('settings-printer-width').value = db.settings.printerPaperWidth || '80mm';
            document.getElementById('settings-printer-header').value = db.settings.printerHeader || '';
            document.getElementById('settings-printer-footer').value = db.settings.printerFooter || '';
            document.getElementById('settings-printer-direct').checked = !!db.settings.printerDirectPrint;
            break;
            
        case 'notifications':
            document.getElementById('settings-smtp-host').value = db.settings.smtpHost || '';
            document.getElementById('settings-smtp-port').value = db.settings.smtpPort || 587;
            document.getElementById('settings-sms-key').value = db.settings.smsApiKey || '';
            document.getElementById('settings-notify-welcome').checked = !!db.settings.notifyWelcomeSMS;
            document.getElementById('settings-notify-appt').checked = !!db.settings.notifyApptAlert;
            document.getElementById('settings-notify-invoice').checked = !!db.settings.notifyInvoiceEmail;
            break;
            
        case 'database':
            renderSettingsDatabaseStats();
            break;
            
        case 'security':
            document.getElementById('settings-security-pwd-policy').value = db.settings.securityPasswordPolicy || 'Min 6 characters';
            document.getElementById('settings-security-timeout').value = db.settings.securitySessionTimeout || '30 minutes';
            document.getElementById('settings-security-autolock').checked = !!db.settings.securityAutoLock;
            break;
            
        case 'theme':
            document.getElementById('settings-theme-primary').value = db.settings.themePrimaryColor || 'Royal Indigo';
            document.getElementById('settings-theme-font').value = db.settings.themeFontFamily || 'Outfit';
            break;
            
        case 'audit':
            renderSettingsLogs();
            break;
            
        case 'maintenance':
            renderSettingsMaintenance();
            break;
    }
}

function renderSettingsUsers() {
    const tbody = document.getElementById('users-list-settings');
    if (!tbody) return;
    tbody.innerHTML = '';
    db.users.forEach(u => {
        const tr = document.createElement('tr');
        const isSelf = currentUser && currentUser.username === u.username;
        tr.innerHTML = `
            <td><strong>${u.username}</strong></td>
            <td>${u.name}</td>
            <td><span class="badge badge-info">${u.role}</span></td>
            <td>
                <button class="btn-logout" title="Delete User" onclick="deleteUserSettings('${u.username}')" ${isSelf ? 'disabled style="opacity:0.3; cursor:not-allowed;"' : ''}>
                    <i class="fa-solid fa-trash-can"></i>
                </button>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

function deleteUserSettings(username) {
    if (confirm(`Are you sure you want to delete user "${username}"?`)) {
        db.users = db.users.filter(u => u.username !== username);
        logActivity(`Deleted portal user account: ${username}`);
        saveDatabase();
        renderSettingsUsers();
    }
}

function renderSettingsDepts() {
    const tbody = document.getElementById('depts-list-settings');
    if (!tbody) return;
    tbody.innerHTML = '';
    if (!db.departments) db.departments = ['Diagnostic Medicine', 'General Medicine', 'General Surgery', 'Neurology', 'Pediatrics', 'Cardiology'];
    db.departments.forEach(dept => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td><strong>${dept}</strong></td>
            <td>
                <button class="btn-logout" title="Delete Department" onclick="deleteDeptSettings('${dept}')">
                    <i class="fa-solid fa-trash-can"></i>
                </button>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

function deleteDeptSettings(dept) {
    if (confirm(`Are you sure you want to delete department "${dept}"?`)) {
        db.departments = db.departments.filter(d => d !== dept);
        logActivity(`Deleted medical department: ${dept}`);
        saveDatabase();
        renderSettingsDepts();
        if (currentSettingsTab === 'doctors') {
            renderSettingsDoctors();
        }
    }
}

function renderSettingsDoctors() {
    const deptSelect = document.getElementById('doctor-new-dept');
    if (deptSelect) {
        deptSelect.innerHTML = '';
        if (!db.departments) db.departments = ['Diagnostic Medicine', 'General Medicine', 'General Surgery', 'Neurology', 'Pediatrics', 'Cardiology'];
        db.departments.forEach(dept => {
            const opt = document.createElement('option');
            opt.value = dept;
            opt.textContent = dept;
            deptSelect.appendChild(opt);
        });
    }

    const tbody = document.getElementById('doctors-list-settings');
    if (!tbody) return;
    tbody.innerHTML = '';
    db.doctors.forEach(d => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td><strong>${d.name}</strong></td>
            <td>${d.department}</td>
            <td>$${d.fee.toFixed(2)}</td>
            <td>
                <button class="btn-logout" title="Remove Doctor" onclick="removeDoctorSettings('${d.id}')">
                    <i class="fa-solid fa-trash-can"></i>
                </button>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

function removeDoctorSettings(id) {
    if (confirm('Delete this physician from registry?')) {
        const doc = db.doctors.find(d => d.id === id);
        if (doc) {
            db.doctors = db.doctors.filter(d => d.id !== id);
            logActivity(`Deleted Doctor Profile: ${doc.name}`);
            saveDatabase();
            renderSettingsDoctors();
            populatePatientAndDoctorSelects();
            renderDashboard();
        }
    }
}

function renderSettingsDatabaseStats() {
    const dbStr = localStorage.getItem('hospital_db') || '';
    const sizeKB = (dbStr.length * 2) / 1024;
    const sizeLabel = document.getElementById('db-stat-size');
    if (sizeLabel) sizeLabel.textContent = `${sizeKB.toFixed(2)} KB`;
    
    const logsLabel = document.getElementById('db-stat-logs');
    if (logsLabel) logsLabel.textContent = db.logs.length;
}

function renderSettingsLogs() {
    const tbody = document.getElementById('logs-table-body-settings');
    if (!tbody) return;
    tbody.innerHTML = '';
    db.logs.forEach(l => {
        const tr = document.createElement('tr');
        const ts = new Date(l.timestamp).toLocaleString();
        tr.innerHTML = `
            <td style="font-size: 0.8rem; color: var(--text-muted)">${ts}</td>
            <td><strong>${l.user}</strong></td>
            <td><span class="badge badge-info" style="font-size: 0.7rem;">${l.role}</span></td>
            <td>${l.action}</td>
        `;
        tbody.appendChild(tr);
    });
}

function filterSettingsLogsTable() {
    const query = document.getElementById('logs-search-input-settings').value.toLowerCase();
    const rows = document.getElementById('logs-table-body-settings').querySelectorAll('tr');
    rows.forEach(row => {
        const text = row.textContent.toLowerCase();
        row.style.display = text.includes(query) ? '' : 'none';
    });
}

function renderSettingsMaintenance() {
    const dbStr = localStorage.getItem('hospital_db') || '';
    const sizeBytes = dbStr.length * 2;
    const maxBytes = 5 * 1024 * 1024; // 5MB
    const percent = Math.min((sizeBytes / maxBytes) * 100, 100);
    
    const percentNum = document.getElementById('storage-percent-num');
    if (percentNum) percentNum.textContent = `${percent.toFixed(2)}%`;
    
    const percentBar = document.getElementById('storage-percent-bar');
    if (percentBar) percentBar.style.width = `${percent}%`;
}

function exportDatabaseBackup() {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(db, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", "hospital_db_backup.json");
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    logActivity('Exported full database backup file');
}

function importDatabaseBackup() {
    const fileInput = document.getElementById('restoreFileInput');
    if (!fileInput.files || fileInput.files.length === 0) {
        alert('Please select a valid hospital_db_backup.json file first.');
        return;
    }
    
    const file = fileInput.files[0];
    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const parsed = JSON.parse(e.target.result);
            if (!parsed.settings || !parsed.users || !parsed.doctors) {
                throw new Error('Invalid database format. Missing required fields.');
            }
            
            if (confirm('Restore from backup? This will overwrite all active database registers!')) {
                db = parsed;
                saveDatabase();
                alert('Database restored successfully! Reloading...');
                window.location.reload();
            }
        } catch(err) {
            alert('Failed to parse database backup file: ' + err.message);
        }
    };
    reader.readAsText(file);
}

function purgeRegistryData() {
    if (confirm('WARNING: This will completely delete all registered patients, appointments, billing invoices, and tokens. Are you sure?')) {
        db.patients = [];
        db.appointments = [];
        db.tokens = [];
        db.billing = [];
        db.visitors = [];
        db.logs = [
            { timestamp: new Date().toISOString(), user: currentUser.username, role: currentUser.role, action: 'Registry data purged' }
        ];
        saveDatabase();
        alert('All patient registers and token queues have been deleted.');
        window.location.reload();
    }
}

function clearSystemCacheData() {
    logActivity('Cleared temporary application assets cache');
    alert('Temporary system asset cache cleared successfully!');
}

// Bind Settings forms submit listeners
function initSettingsForms() {
    const formGeneral = document.getElementById('form-settings-general');
    if (formGeneral) {
        formGeneral.addEventListener('submit', function(e) {
            e.preventDefault();
            db.settings.systemName = document.getElementById('settings-system-name').value.trim();
            db.settings.currencySymbol = document.getElementById('settings-currency-symbol').value;
            db.settings.dateFormat = document.getElementById('settings-date-format').value;
            db.settings.timezone = document.getElementById('settings-timezone').value;
            saveDatabase();
            logActivity('Updated General System Settings');
            alert('General settings saved successfully!');
            const brandSpan = document.querySelector('.nav-brand span');
            if (brandSpan) brandSpan.textContent = db.settings.systemName;
        });
    }

    const formHospital = document.getElementById('settings-hospital-form');
    if (formHospital) {
        // Bind file input change listener
        const fileInput = document.getElementById('settings-hospital-logo');
        if (fileInput) {
            fileInput.addEventListener('change', function(event) {
                const file = event.target.files[0];
                if (!file) return;
                
                const reader = new FileReader();
                reader.onload = function(e) {
                    const dataUrl = e.target.result;
                    const preview = document.getElementById('settings-hospital-logo-preview');
                    const placeholder = document.getElementById('settings-hospital-logo-placeholder');
                    const clearBtn = document.getElementById('btn-clear-hospital-logo');
                    
                    if (preview) {
                        preview.src = dataUrl;
                        preview.style.display = 'block';
                    }
                    if (placeholder) placeholder.style.display = 'none';
                    if (clearBtn) clearBtn.style.display = 'inline-flex';
                };
                reader.readAsDataURL(file);
            });
        }

        // Bind clear button click listener
        const clearBtn = document.getElementById('btn-clear-hospital-logo');
        if (clearBtn) {
            clearBtn.addEventListener('click', function() {
                const fileInput = document.getElementById('settings-hospital-logo');
                const preview = document.getElementById('settings-hospital-logo-preview');
                const placeholder = document.getElementById('settings-hospital-logo-placeholder');
                
                if (fileInput) fileInput.value = '';
                if (preview) {
                    preview.src = '';
                    preview.style.display = 'none';
                }
                if (placeholder) placeholder.style.display = 'block';
                clearBtn.style.display = 'none';
            });
        }

        formHospital.addEventListener('submit', function(e) {
            e.preventDefault();
            db.settings.hospitalName = document.getElementById('settings-hospital-name').value.trim();
            db.settings.hospitalSub = document.getElementById('settings-hospital-sub').value.trim();
            db.settings.email = document.getElementById('settings-hospital-email').value.trim();
            db.settings.phone = document.getElementById('settings-hospital-phone').value.trim();
            db.settings.address = document.getElementById('settings-hospital-address').value.trim();
            
            const logoPreview = document.getElementById('settings-hospital-logo-preview');
            db.settings.hospitalLogo = (logoPreview && logoPreview.style.display !== 'none') ? logoPreview.src : '';

            saveDatabase();
            updateNavbarBrandLogo();
            logActivity('Updated Hospital Information Profile');
            alert('Hospital information saved successfully!');
            renderDashboard();
        });
    }

    const formUser = document.getElementById('add-user-form');
    if (formUser) {
        formUser.addEventListener('submit', function(e) {
            e.preventDefault();
            const username = document.getElementById('user-new-username').value.trim().toLowerCase();
            const passVal = document.getElementById('user-new-password').value;
            const name = document.getElementById('user-new-name').value.trim();
            const role = document.getElementById('user-new-role').value;

            const exists = db.users.some(u => u.username === username);
            if (exists) {
                alert('Username already exists. Please choose another username.');
                return;
            }

            const newUser = { username, password: passVal, name, role };
            db.users.push(newUser);
            saveDatabase();
            logActivity(`Created new portal user account: ${username} (${role})`);
            alert(`User account "${username}" registered successfully!`);
            document.getElementById('add-user-form').reset();
            renderSettingsUsers();
        });
    }

    const formDept = document.getElementById('add-dept-form');
    if (formDept) {
        formDept.addEventListener('submit', function(e) {
            e.preventDefault();
            const deptName = document.getElementById('dept-new-name').value.trim();
            if (!db.departments) db.departments = ['Diagnostic Medicine', 'General Medicine', 'General Surgery', 'Neurology', 'Pediatrics', 'Cardiology'];
            
            const exists = db.departments.some(d => d.toLowerCase() === deptName.toLowerCase());
            if (exists) {
                alert('Department already exists.');
                return;
            }

            db.departments.push(deptName);
            saveDatabase();
            logActivity(`Added new medical department: ${deptName}`);
            alert(`Department "${deptName}" added successfully!`);
            document.getElementById('add-dept-form').reset();
            renderSettingsDepts();
            if (currentSettingsTab === 'doctors') {
                renderSettingsDoctors();
            }
        });
    }

    const formDoctor = document.getElementById('add-doctor-form');
    if (formDoctor) {
        formDoctor.addEventListener('submit', function(e) {
            e.preventDefault();
            const name = document.getElementById('doctor-new-name').value.trim();
            const dept = document.getElementById('doctor-new-dept').value;
            const fee = parseFloat(document.getElementById('doctor-new-fee').value) || 0;

            const nextDocVal = db.doctors.length > 0 ? Math.max(...db.doctors.map(d => parseInt(d.id.split('-')[1]))) + 1 : 1;
            const newDoc = {
                id: `doc-${nextDocVal}`,
                name: name,
                department: dept,
                fee: fee
            };

            db.doctors.push(newDoc);
            logActivity(`Added Physician Profile: ${name} (${dept})`);
            saveDatabase();

            document.getElementById('add-doctor-form').reset();
            renderSettingsDoctors();
            populatePatientAndDoctorSelects();
            renderDashboard();
            alert(`Physician Profile "${name}" added successfully!`);
        });
    }

    const formAppt = document.getElementById('form-settings-appointments');
    if (formAppt) {
        formAppt.addEventListener('submit', function(e) {
            e.preventDefault();
            db.settings.appointmentDuration = parseInt(document.getElementById('settings-appt-duration').value) || 30;
            db.settings.appointmentStartTime = document.getElementById('settings-appt-start').value;
            db.settings.appointmentEndTime = document.getElementById('settings-appt-end').value;
            db.settings.appointmentDailyMax = parseInt(document.getElementById('settings-appt-max').value) || 50;
            saveDatabase();
            logActivity('Updated Appointment Slots configurations');
            alert('Appointment settings saved successfully!');
        });
    }

    const formBilling = document.getElementById('form-settings-billing');
    if (formBilling) {
        formBilling.addEventListener('submit', function(e) {
            e.preventDefault();
            db.settings.taxRate = parseFloat(document.getElementById('settings-tax-rate').value) || 0;
            db.settings.billingDiscountPolicy = document.getElementById('settings-billing-discount').value;
            db.settings.billingAutoInvoice = document.getElementById('settings-billing-auto-invoice').checked;
            saveDatabase();
            logActivity('Updated Finance and Billing configurations');
            alert('Billing settings saved successfully!');
            renderDashboard();
        });
    }

    const formLab = document.getElementById('form-settings-lab');
    if (formLab) {
        formLab.addEventListener('submit', function(e) {
            e.preventDefault();
            db.settings.labOperatingHours = document.getElementById('settings-lab-hours').value.trim();
            db.settings.labTurnaround = document.getElementById('settings-lab-turnaround').value;
            saveDatabase();
            logActivity('Updated Laboratory settings');
            alert('Laboratory configurations saved successfully!');
        });
    }

    const formPharmacy = document.getElementById('form-settings-pharmacy');
    if (formPharmacy) {
        formPharmacy.addEventListener('submit', function(e) {
            e.preventDefault();
            db.settings.pharmacyOperatingHours = document.getElementById('settings-pharmacy-hours').value.trim();
            db.settings.pharmacyAlertThreshold = parseInt(document.getElementById('settings-pharmacy-threshold').value) || 10;
            db.settings.pharmacyAutoApproveRefills = document.getElementById('settings-pharmacy-auto-refill').checked;
            saveDatabase();
            logActivity('Updated Pharmacy settings');
            alert('Pharmacy configurations saved successfully!');
        });
    }

    const formPrinter = document.getElementById('form-settings-printer');
    if (formPrinter) {
        formPrinter.addEventListener('submit', function(e) {
            e.preventDefault();
            db.settings.printerPaperWidth = document.getElementById('settings-printer-width').value;
            db.settings.printerHeader = document.getElementById('settings-printer-header').value.trim();
            db.settings.printerFooter = document.getElementById('settings-printer-footer').value.trim();
            db.settings.printerDirectPrint = document.getElementById('settings-printer-direct').checked;
            saveDatabase();
            logActivity('Updated Thermal Printer configurations');
            alert('Printer settings saved successfully!');
        });
    }

    const formNotify = document.getElementById('form-settings-notify');
    if (formNotify) {
        formNotify.addEventListener('submit', function(e) {
            e.preventDefault();
            db.settings.smtpHost = document.getElementById('settings-smtp-host').value.trim();
            db.settings.smtpPort = parseInt(document.getElementById('settings-smtp-port').value) || 587;
            db.settings.smsApiKey = document.getElementById('settings-sms-key').value.trim();
            db.settings.notifyWelcomeSMS = document.getElementById('settings-notify-welcome').checked;
            db.settings.notifyApptAlert = document.getElementById('settings-notify-appt').checked;
            db.settings.notifyInvoiceEmail = document.getElementById('settings-notify-invoice').checked;
            saveDatabase();
            logActivity('Updated Notification API & SMTP Mail settings');
            alert('Notification settings saved successfully!');
        });
    }

    const formSecurity = document.getElementById('form-settings-security');
    if (formSecurity) {
        formSecurity.addEventListener('submit', function(e) {
            e.preventDefault();
            db.settings.securityPasswordPolicy = document.getElementById('settings-security-pwd-policy').value;
            db.settings.securitySessionTimeout = document.getElementById('settings-security-timeout').value;
            db.settings.securityAutoLock = document.getElementById('settings-security-autolock').checked;
            saveDatabase();
            logActivity('Updated Portal Security configurations');
            alert('Security configurations saved successfully!');
        });
    }

    const formTheme = document.getElementById('form-settings-theme');
    if (formTheme) {
        formTheme.addEventListener('submit', function(e) {
            e.preventDefault();
            db.settings.themePrimaryColor = document.getElementById('settings-theme-primary').value;
            db.settings.themeFontFamily = document.getElementById('settings-theme-font').value;
            saveDatabase();
            logActivity('Updated Theme configurations');
            alert('Theme appearance settings saved! Refreshed fonts and palettes will be applied.');
        });
    }
}

function updateNavbarBrandLogo() {
    const brandLogo = document.getElementById('nav-brand-logo');
    const defaultIcon = document.getElementById('nav-brand-default-icon');
    if (db.settings && db.settings.hospitalLogo) {
        if (brandLogo) {
            brandLogo.src = db.settings.hospitalLogo;
            brandLogo.style.display = 'block';
        }
        if (defaultIcon) {
            defaultIcon.style.display = 'none';
        }
    } else {
        if (brandLogo) {
            brandLogo.src = '';
            brandLogo.style.display = 'none';
        }
        if (defaultIcon) {
            defaultIcon.style.display = 'inline-block';
        }
    }
}

function renderLogs() {
    const tbody = document.getElementById('logs-table-body');
    tbody.innerHTML = '';
    
    db.logs.forEach(l => {
        const tr = document.createElement('tr');
        const ts = new Date(l.timestamp).toLocaleString();
        
        tr.innerHTML = `
            <td style="font-size: 0.8rem; color: var(--text-muted)">${ts}</td>
            <td><strong>${l.user}</strong></td>
            <td><span class="badge badge-info" style="font-size: 0.7rem;">${l.role}</span></td>
            <td>${l.action}</td>
        `;
        tbody.appendChild(tr);
    });
}

function filterLogsTable() {
    const query = document.getElementById('logs-search-input').value.toLowerCase();
    const rows = document.getElementById('logs-table-body').querySelectorAll('tr');
    
    rows.forEach(row => {
        const text = row.textContent.toLowerCase();
        if (text.includes(query)) {
            row.style.display = '';
        } else {
            row.style.display = 'none';
        }
    });
}

function clearActivityLogs() {
    if (confirm('Purge all security audit records?')) {
        db.logs = [
            { timestamp: new Date().toISOString(), user: currentUser.username, role: currentUser.role, action: 'Audit Logs database purged' }
        ];
        saveDatabase();
        renderLogs();
        renderDashboard();
    }
}

// ==========================================
// Thermal Print Slip Generator Logic
// ==========================================
function triggerTokenPrintSlip(tokenId) {
    const token = db.tokens.find(t => t.id === tokenId);
    if (!token) return;
    
    const patient = db.patients.find(p => p.id === token.patientId);
    const doctor = db.doctors.find(d => d.id === token.doctorId);
    
    const timestampFormatted = new Date(token.timestamp).toLocaleString();
    
    const templateHTML = `
        <div class="receipt-preview">
            <div class="receipt-header">
                ${db.settings.hospitalLogo ? `<img src="${db.settings.hospitalLogo}" style="max-height: 40px; max-width: 120px; object-fit: contain; margin-bottom: 6px; display: block; margin-left: auto; margin-right: auto;">` : ''}
                <div class="receipt-title">${db.settings.hospitalName}</div>
                <div class="receipt-subtitle">${db.settings.hospitalSub}</div>
                <div class="receipt-subtitle">${db.settings.phone}</div>
            </div>
            
            <div class="receipt-info-row">
                <span>Date/Time:</span>
                <span>${timestampFormatted}</span>
            </div>
            <div class="receipt-info-row">
                <span>Patient ID:</span>
                <span>${patient.id}</span>
            </div>
            <div class="receipt-info-row">
                <span>Patient Name:</span>
                <span>${patient.name}</span>
            </div>
            
            <div class="receipt-divider"></div>
            
            <div class="receipt-token-box">
                <div class="receipt-token-num">${token.tokenNo}</div>
                <div class="receipt-token-label">Queue Token</div>
            </div>
            
            <div class="receipt-info-row">
                <span>Consulting Doctor:</span>
                <span>${doctor.name}</span>
            </div>
            <div class="receipt-info-row">
                <span>Department:</span>
                <span>${doctor.department}</span>
            </div>
            <div class="receipt-info-row">
                <span>Symptoms/Note:</span>
                <span>${token.symptoms}</span>
            </div>
            
            <div class="receipt-footer">
                <p>Please wait for your token call.</p>
                <p>Lifecare Queueing Solutions</p>
            </div>
        </div>
    `;
    
    // Set preview modals contents
    document.getElementById('print-modal-content').innerHTML = templateHTML;
    // Set immediate physical print layout
    document.getElementById('print-container').innerHTML = templateHTML;
    
    openModal('print-preview-modal');
}

function triggerInvoicePrint(invoiceId) {
    const inv = db.billing.find(b => b.id === invoiceId);
    if (!inv) return;
    
    const patient = db.patients.find(p => p.id === inv.patientId);
    if (!patient) return;
    
    const subtotal = inv.subtotal || 0;
    const tax = inv.tax || 0;
    const discount = inv.discount || 0;
    const grandTotal = inv.total || 0;
    
    const templateHTML = `
        <div class="receipt-preview">
            <div class="receipt-header">
                ${db.settings.hospitalLogo ? `<img src="${db.settings.hospitalLogo}" style="max-height: 40px; max-width: 120px; object-fit: contain; margin-bottom: 6px; display: block; margin-left: auto; margin-right: auto;">` : ''}
                <div class="receipt-title">${db.settings.hospitalName}</div>
                <div class="receipt-subtitle">${db.settings.hospitalSub}</div>
                <div class="receipt-subtitle">${db.settings.address.replace('\n', '<br>')}</div>
            </div>
            
            <div class="receipt-info-row">
                <span>Invoice ID:</span>
                <span>${inv.id}</span>
            </div>
            <div class="receipt-info-row">
                <span>Date:</span>
                <span>${inv.date}</span>
            </div>
            <div class="receipt-info-row">
                <span>Patient ID:</span>
                <span>${patient.id}</span>
            </div>
            <div class="receipt-info-row">
                <span>Patient Name:</span>
                <span>${patient.name}</span>
            </div>
            
            <div class="receipt-divider"></div>
            
            <div class="receipt-title" style="font-size: 0.9rem; text-align: center;">Payment Details</div>
            
            <table class="receipt-items-table">
                <thead>
                    <tr style="border-bottom: 1px dashed black;">
                        <th style="text-align: left; text-transform: none; padding: 2px 0;">Description</th>
                        <th style="text-align: right; text-transform: none; padding: 2px 0;">Price</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td>Consultation Fee</td>
                        <td style="text-align: right;">$${(inv.consultationFee || 0).toFixed(2)}</td>
                    </tr>
                    <tr>
                        <td>Pharmacy Charges</td>
                        <td style="text-align: right;">$${(inv.pharmacyFee || 0).toFixed(2)}</td>
                    </tr>
                    <tr>
                        <td>Laboratory Fee</td>
                        <td style="text-align: right;">$${(inv.labFee || 0).toFixed(2)}</td>
                    </tr>
                </tbody>
            </table>
            
            <div class="receipt-divider"></div>
            
            <div class="receipt-info-row">
                <span>Subtotal:</span>
                <span>$${subtotal.toFixed(2)}</span>
            </div>
            <div class="receipt-info-row">
                <span>Tax (${db.settings.taxRate}%):</span>
                <span>$${tax.toFixed(2)}</span>
            </div>
            <div class="receipt-info-row">
                <span>Discount Applied:</span>
                <span>-$${discount.toFixed(2)}</span>
            </div>
            <div class="receipt-info-row" style="font-weight: 700;">
                <span>Total Amount Paid:</span>
                <span>$${grandTotal.toFixed(2)}</span>
            </div>
            
            <div class="receipt-divider"></div>
            
            <div class="receipt-info-row">
                <span>Payment Status:</span>
                <span style="font-weight: 700; text-transform: uppercase;">${inv.status}</span>
            </div>
            <div class="receipt-info-row">
                <span>Payment Mode:</span>
                <span>${inv.type}</span>
            </div>
            
            <div class="receipt-footer">
                <p>Thank you for choosing Lifecare.</p>
                <p>Get well soon!</p>
            </div>
        </div>
    `;
    
    document.getElementById('print-modal-content').innerHTML = templateHTML;
    document.getElementById('print-container').innerHTML = templateHTML;
    
    openModal('print-preview-modal');
}

function triggerVisitorPassPrint(passNo) {
    const visitor = db.visitors.find(v => v.passNo === passNo);
    if (!visitor) return;
    
    const patient = db.patients.find(p => p.id === visitor.patientId);
    if (!patient) return;
    
    const checkInTime = new Date(visitor.checkIn).toLocaleString();
    
    const templateHTML = `
        <div class="receipt-preview">
            <div class="receipt-header">
                ${db.settings.hospitalLogo ? `<img src="${db.settings.hospitalLogo}" style="max-height: 40px; max-width: 120px; object-fit: contain; margin-bottom: 6px; display: block; margin-left: auto; margin-right: auto;">` : ''}
                <div class="receipt-title">${db.settings.hospitalName}</div>
                <div class="receipt-subtitle">Security Visitor Pass</div>
            </div>
            
            <div class="receipt-token-box" style="border: 2px dashed black;">
                <div class="receipt-token-num" style="font-size: 1.8rem;">${visitor.passNo}</div>
                <div class="receipt-token-label">Visitor Clearance</div>
            </div>
            
            <div class="receipt-info-row">
                <span>Visitor Name:</span>
                <span>${visitor.name}</span>
            </div>
            <div class="receipt-info-row">
                <span>Contact Phone:</span>
                <span>${visitor.phone}</span>
            </div>
            <div class="receipt-info-row">
                <span>Patient to Visit:</span>
                <span>${patient.name}</span>
            </div>
            <div class="receipt-info-row">
                <span>Relationship:</span>
                <span>${visitor.relation}</span>
            </div>
            <div class="receipt-info-row">
                <span>Purpose of Visit:</span>
                <span>${visitor.purpose}</span>
            </div>
            
            <div class="receipt-divider"></div>
            
            <div class="receipt-info-row">
                <span>Check-In Entry:</span>
                <span>${checkInTime}</span>
            </div>
            
            <div class="receipt-footer">
                <p>Please wear this pass visibly at all times.</p>
                <p>Return to desk during check-out.</p>
            </div>
        </div>
    `;
    
    document.getElementById('print-modal-content').innerHTML = templateHTML;
    document.getElementById('print-container').innerHTML = templateHTML;
    
    openModal('print-preview-modal');
}

// ==========================================
// App Initialization
// ==========================================
window.onload = function() {
    loadDatabase();
    initAuth();
    initSettingsForms();
    updateNavbarBrandLogo();
    
    const brandSpan = document.querySelector('.nav-brand span');
    if (brandSpan && db.settings.systemName) {
        brandSpan.textContent = db.settings.systemName;
    }
    
    // Register Dark/Light Theme toggler
    const themeBtn = document.getElementById('theme-btn');
    const rootElement = document.documentElement;
    
    // Check saved theme
    const savedTheme = localStorage.getItem('hospital_theme') || 'light';
    rootElement.setAttribute('data-theme', savedTheme);
    updateThemeIcon(savedTheme);
    
    themeBtn.addEventListener('click', function() {
        const currentTheme = rootElement.getAttribute('data-theme');
        const nextTheme = currentTheme === 'light' ? 'dark' : 'light';
        
        rootElement.setAttribute('data-theme', nextTheme);
        localStorage.setItem('hospital_theme', nextTheme);
        updateThemeIcon(nextTheme);
        logActivity(`Interface display switched to ${nextTheme} mode`);
    });
    
    // Initial loading of speech voices (Web Speech API async loader)
    if ('speechSynthesis' in window) {
        window.speechSynthesis.onvoiceschanged = function() {
            // trigger voice preload
            window.speechSynthesis.getVoices();
        };
    }
};

function updateThemeIcon(theme) {
    const icon = document.getElementById('theme-btn').querySelector('i');
    if (theme === 'dark') {
        icon.className = 'fa-solid fa-sun';
    } else {
        icon.className = 'fa-solid fa-moon';
    }
}
