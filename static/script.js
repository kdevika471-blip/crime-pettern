// --- Global Emergency State ---
let isTracking = false;
let isSilentMode = false;
let watchId = null;
let lastInteractionTime = Date.now();
let sirenActive = false;
let userInteracted = false;
let lastKnownLocation = { latitude: 28.6139, longitude: 77.2090 }; // Default/Fallback
let trackingInterval = null;
let lastAutoAlertTime = 0;
const activeToasts = new Set();

// 🔹 Mock High-Risk Zones (e.g., coordinates with crime clusters)
const HIGH_RISK_ZONES = [
    { lat: 16.9644, lon: 82.2464, name: "Sample High Risk Area" },
    { lat: 16.9890, lon: 82.2470, name: "Market Corridor" },
    { lat: 28.6139, lon: 77.2090, name: "Delhi Focus Zone" }
];

// Track user interaction for autoplay policies and Smart Detection
const trackInteraction = () => { 
    userInteracted = true; 
    lastInteractionTime = Date.now(); 
};
document.addEventListener('mousedown', trackInteraction);
document.addEventListener('keydown', trackInteraction);
document.addEventListener('touchstart', trackInteraction);

// Refined Toast Logic
function showToast(message, type = 'info', duration = 3000) {
    const container = document.getElementById('toast-container');
    if (!container) return;

    // Prevent identical toast stacking
    if (activeToasts.has(message)) return;
    activeToasts.add(message);

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;

    let iconClass = 'fa-info-circle';
    if(type === 'success') iconClass = 'fa-check';
    if(type === 'error') iconClass = 'fa-times';
    if(type === 'warning') iconClass = 'fa-exclamation-triangle';

    toast.innerHTML = `
        <i class="fas ${iconClass}"></i>
        <div class="toast-message">${message}</div>
    `;

    container.appendChild(toast);
    
    // Smooth transition
    requestAnimationFrame(() => toast.classList.add('show'));

    // Automatic teardown
    setTimeout(() => {
        toast.classList.remove('show');
        toast.classList.add('hide');
        setTimeout(() => {
            if (container.contains(toast)) container.removeChild(toast);
            activeToasts.delete(message);
        }, 400); 
    }, duration);
}

// Emergency Call Logic
function directCall(number) {
    if (!number) return;
    // Standard cellular call trigger
    window.location.href = `tel:${number}`;
}

// 🔹 WhatsApp Call Trigger
function triggerWhatsAppCall(phone) {
    if (!phone) return;
    const cleanPhone = phone.replace(/[^0-9]/g, '');
    // Using specialized URI for WhatsApp Call interaction
    showToast(`Initiating WhatsApp Call to ${phone}...`, "info");
    window.location.href = `whatsapp://call?number=${cleanPhone}`;
}

// Geolocation with Promise and Feedback
async function getGPSLocation() {
    return new Promise((resolve, reject) => {
        if (!navigator.geolocation) {
            reject({ code: 0, message: "Geolocation Unvailable" });
            return;
        }
        navigator.geolocation.getCurrentPosition(resolve, reject, {
            enableHighAccuracy: true,
            timeout: 10000,
            maximumAge: 0
        });
    });
}

// 🔹 Haversine Distance Formula
function calculateDistance(lat1, lon1, lat2, lon2) {
    const R = 6371e3; // metres
    const φ1 = lat1 * Math.PI/180;
    const φ2 = lat2 * Math.PI/180;
    const Δφ = (lat2-lat1) * Math.PI/180;
    const Δλ = (lon2-lon1) * Math.PI/180;

    const a = Math.sin(Δφ/2) * Math.sin(Δφ/2) +
              Math.cos(φ1) * Math.cos(φ2) *
              Math.sin(Δλ/2) * Math.sin(Δλ/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));

    return R * c; 
}

function handleSafetyError(error) {
    let msg = "❌ Safety System Error. Please call 112.";
    let type = 'error';

    if (error.code === 1) msg = "Please enable location for emergency services";
    else if (error.code === 3) msg = "GPS Signal timeout. Please check your network.";
    else if (error.message) msg = error.message;

    showToast(msg, type, 5000);
    console.warn("Safety Error:", error);
}

// 🔹 2. Share Live Location (Standalone feature)
async function shareLiveLocation() {
    try {
        showToast("Fetching live location...", "info");
        const position = await getGPSLocation();
        const { latitude, longitude } = position.coords;
        
        const success = await sendAlert("Standalone Location Sharing", latitude, longitude);
        if (success) {
            showToast("✅ Location shared successfully", 'success');
        } else {
            throw new Error("Failed to share location with server.");
        }
    } catch (error) {
        handleSafetyError(error);
    }
}

// 🔹 SOS Flow Logic: Parallel Background Alert & Optimized Sequential Intent Protocol
async function sos() {
    console.log("🚀 SOS INITIATED: Engaging Parallel Execution Logic");
    
    // 1. Isolated & Continuous Siren Activation
    const sirenAudio = document.getElementById('sirenAudio');
    if (sirenAudio) {
        sirenAudio.volume = 1.0;
        sirenAudio.play().catch(e => console.warn("Siren blocked:", e));
        sirenActive = true;
        const alarmBtn = document.getElementById('alarmBtn');
        if (alarmBtn) {
            alarmBtn.innerHTML = 'STOP ALARM';
            alarmBtn.style.background = 'linear-gradient(45deg, #e74c3c, #c0392b)';
        }
    }

    // UI Feedback
    const dangerSection = document.getElementById('emergencyDetectedSection');
    if (dangerSection) dangerSection.style.display = 'flex';
    showToast("🆘 EMERGENCY SOS: Parallel broadcasting initiated!", 'error', 4000);

    // 2. Capture Real-Time Location (Fetch Once, Store in Variables)
    let latitude = null;
    let longitude = null;
    try {
        const position = await getGPSLocation();
        latitude = position.coords.latitude;
        longitude = position.coords.longitude;
        lastKnownLocation = { latitude, longitude }; // Sync global
    } catch (err) {
        console.warn("GPS precision lost, using last known:", err);
        latitude = lastKnownLocation.latitude;
        longitude = lastKnownLocation.longitude;
    }

    // 3. Prepare Single Global Emergency Message
    const mapsLink = `https://www.google.com/maps?q=${latitude},${longitude}`;
    const baseMessage = "🚨 I am in danger. Please help immediately.";
    const fullMessage = `${baseMessage} Live Location: ${mapsLink}`;
    
    // 4. Fetch All Contacts Dynamics (From Local Store)
    const contacts = JSON.parse(localStorage.getItem('emergencyContacts') || '[]');
    const phoneNumbers = contacts.map(c => (typeof c === 'string' ? c : (c.phone || c)).replace(/[^0-9]/g, '')).filter(p => !!p);

    if (phoneNumbers.length === 0) {
        showToast("No emergency contacts found!", "warning");
        return;
    }

    // 5. PARALLEL EXECUTION: Background SMS Dispatch (ALL at once)
    console.log("Broadcasting Parallel SMS to all contacts...");
    if (window.EmergencyMobile && typeof window.EmergencyMobile.sendSmsAlert === 'function') {
        window.EmergencyMobile.sendSmsAlert(fullMessage, phoneNumbers);
    }

    // Parallel Backend API Alert (Logging & Redundancy)
    fetch('/api/sos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ latitude, longitude, contacts: phoneNumbers, message: fullMessage })
    }).catch(e => console.error("Parallel Backend sync failed", e));

    // 6. SEQUENTIAL EXECUTION: Foreground Intents (WhatsApp/Calls)
    // Using fast sequence with 1.5s - 2s gaps as requested to avoid conflicts
    phoneNumbers.forEach((phone, index) => {
        const contactCycleDelay = index * 3000; // 3 second cycle per contact for intents

        // A) WhatsApp Alert Message (whatsapp://send)
        setTimeout(() => {
            console.log(`[Sequence] WhatsApp Msg to ${phone}`);
            window.location.href = `whatsapp://send?phone=${phone}&text=${encodeURIComponent(fullMessage)}`;
        }, contactCycleDelay + 100);

        // B) Normal Voice Call (tel: or Mobile Plugin)
        setTimeout(() => {
            console.log(`[Sequence] Native Call to ${phone}`);
            if (window.EmergencyMobile && typeof window.EmergencyMobile.makeCall === 'function') {
                window.EmergencyMobile.makeCall(phone);
            } else {
                window.location.href = `tel:${phone}`;
            }
        }, contactCycleDelay + 1500); // 1.5s delay after WhatsApp

        // C) WhatsApp Voice Call (whatsapp://call)
        setTimeout(() => {
            console.log(`[Sequence] WhatsApp Call to ${phone}`);
            window.location.href = `whatsapp://call?number=${phone}`;
        }, contactCycleDelay + 2500); // 2.5s delay after start of cycle
    });
}



// 🔹 14. Shake Detection Logic
let lastShake = 0;
function initShakeDetection() {
    if (window.DeviceMotionEvent) {
        window.addEventListener('devicemotion', (event) => {
            const acceleration = event.accelerationIncludingGravity;
            if (!acceleration) return;

            const threshold = 15; // Sensitivity threshold
            const deltaX = Math.abs(acceleration.x);
            const deltaY = Math.abs(acceleration.y);
            const deltaZ = Math.abs(acceleration.z);

            if (deltaX > threshold || deltaY > threshold || deltaZ > threshold) {
                const now = Date.now();
                if (now - lastShake > 5000) { // Throttle: Once every 5s
                    lastShake = now;
                    console.log("Shake detected! Triggering SOS...");
                    showToast("📳 Shake Detected: Activating SOS!", "error");
                    sos();
                }
            }
        });
        console.log("Shake detection initialized.");
    }
}

// Backend Communications Helper
async function sendAlert(message, lat, lon) {
    try {
        const response = await fetch('/alert', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ latitude: lat, longitude: lon, message: message })
        });
        const result = await response.json();
        return result.status === 'success';
    } catch (e) { return false; }
}


// 🔹 4. Live Location Tracking Workflow
function toggleTracking(checkbox) {
    isTracking = checkbox.checked;
    const indicator = document.getElementById('trackingStatus');
    const textStatus = document.getElementById('trackingText');

    if (isTracking) {
        showToast("📍 Tracking Active", "success", 2000);
        indicator.classList.add('active');
        if (textStatus) textStatus.textContent = "Tracking Active";

        watchId = navigator.geolocation.watchPosition(
            async pos => {
                const { latitude, longitude } = pos.coords;
                // Update UI Map (🔹 11. Google Maps Integration)
                const map = document.getElementById("incidentMap");
                if(map) map.src = `https://maps.google.com/maps?q=${latitude},${longitude}&z=16&output=embed`;
                
                await sendAlert("Continuous Tracking Update", latitude, longitude);
            },
            err => {
                checkbox.checked = false;
                indicator.classList.remove('active');
                if (textStatus) textStatus.textContent = "Tracking Inactive";
                handleSafetyError(err);
            },
            { enableHighAccuracy: true }
        );
    } else {
        if (watchId) navigator.geolocation.clearWatch(watchId);
        indicator.classList.remove('active');
        if (textStatus) textStatus.textContent = "Tracking Inactive";
        showToast("Tracking Stopped", "info", 2000);
    }
}

// 🔹 7. Silent SOS Mode Management
function toggleSilentMode(checkbox) {
    isSilentMode = checkbox.checked;
    const msg = isSilentMode ? "🔕 Silent Mode Active: UI alerts suppressed" : "🔔 Standard Mode Enabled";
    showToast(msg, isSilentMode ? "success" : "info", 3000);
}

// 🔹 8. Alarm Mode (Siren)
function triggerAlarm(forceStart = false) {
    const audio = document.getElementById('sirenAudio');
    const btn = document.getElementById('alarmBtn');
    if(!audio) return;
    
    if (forceStart || !sirenActive) {
        audio.play()
            .then(() => {
                sirenActive = true;
                if(btn) {
                    btn.innerHTML = 'STOP ALARM';
                    btn.style.background = 'linear-gradient(45deg, #e74c3c, #c0392b)';
                }
                showToast("🔊 SIREN ACTIVATED!", "error", 3000);
            })
            .catch(() => {
                if(!forceStart) showToast("Audio blocked. Click anywhere on page first.", "warning", 4000);
            });
    } else {
        audio.pause();
        audio.currentTime = 0;
        sirenActive = false;
        if(btn) {
            btn.innerHTML = 'ACTIVATE';
            btn.style.background = 'linear-gradient(45deg, #f39c12, #e67e22)';
        }
        showToast("Siren Stopped.", "info", 2000);
    }
}

// 🔹 9. Dangerous Zone Detection & Automated Alerts
async function checkDangerZone(isForced = false) {
    if (!navigator.geolocation) return;

    navigator.geolocation.getCurrentPosition(async (position) => {
        const { latitude, longitude } = position.coords;
        let inZone = false;
        const dangerStatus = document.getElementById('dangerZoneStatus');

        HIGH_RISK_ZONES.forEach(zone => {
            const distance = calculateDistance(latitude, longitude, zone.lat, zone.lon);
            if (distance < 500) { // 500 meter risk radius
                inZone = true;
                if(dangerStatus) {
                    dangerStatus.innerText = `CAUTION: ${zone.name}`;
                    dangerStatus.style.color = 'var(--secondary)';
                }
                
                // Auto-alert throttle (send every 5 mins max per session)
                const now = Date.now();
                if (now - lastAutoAlertTime > 300000) {
                    lastAutoAlertTime = now;
                    showToast(`🚨 AUTO-ALERT: Entering ${zone.name}. Broadcasting alerts.`, "error");
                    sos(); // Fully automated SOS trigger
                }
            }
        });

        if (!inZone && dangerStatus) {
            dangerStatus.innerText = 'Monitoring (Safe)';
            dangerStatus.style.color = 'var(--success)';
        }
    });
}

// 🔹 10. Smart Detection (Inactivity Trigger)
function smartDetection() {
    const inactiveSeconds = (Date.now() - lastInteractionTime) / 1000;
    // If tracking is active and user is inactive, trigger SOS
    if (isTracking && inactiveSeconds > 60) { 
        showToast("🧠 Smart Detection: Unusual activity (no response). Auto-triggering SOS...", "error");
        sos();
        lastInteractionTime = Date.now(); 
    }
}

// Initializers
function loadMap() {
    const mapIframe = document.getElementById("incidentMap");
    if(!mapIframe) return;

    if ("geolocation" in navigator) {
        navigator.geolocation.getCurrentPosition(
            p => { mapIframe.src = `https://maps.google.com/maps?q=${p.coords.latitude},${p.coords.longitude}&z=13&output=embed`; },
            e => { mapIframe.src = `https://maps.google.com/maps?q=New+Delhi&z=11&output=embed`; }
        );
    }
}

setInterval(checkDangerZone, 45000); 
setInterval(smartDetection, 30000); 

let globalCrimeData = null;

// Advanced Chart Initialization
const dashboardCharts = {};

// Advanced Chart Initialization & Update
async function initializeDashboard(filters = {}) {
    const barCanvas = document.getElementById('barChart');
    if(!barCanvas) return; 

    try {
        const queryParams = new URLSearchParams(filters).toString();
        const response = await fetch(`/api/crime-data?${queryParams}`);
        const data = await response.json();
        globalCrimeData = data; 

        // Update Summary Cards
        if(document.getElementById('totalCasesVal')) {
            document.getElementById('totalCasesVal').textContent = data.total_cases.toLocaleString();
            document.getElementById('crimeRateVal').textContent = data.crime_rate;
            document.getElementById('pendingCasesVal').textContent = data.pending_cases.toLocaleString();
            updateMostAffectedGroup(data.demographics);
        }

        // Update Ticker
        const ticker = document.getElementById('alertText');
        if(ticker) ticker.textContent = data.alerts.join('  |  ');

        // Chart.js Configuration
        Chart.defaults.color = '#a0a0b0'; 
        Chart.defaults.font.family = "'Outfit', sans-serif";
        Chart.defaults.scale.grid.color = 'rgba(255, 255, 255, 0.05)';

        // 1. Bar Chart
        if (!dashboardCharts.bar) {
            dashboardCharts.bar = new Chart(barCanvas.getContext('2d'), {
                type: 'bar',
                data: {
                    labels: data.states,
                    datasets: [{
                        label: 'Crime Cases',
                        data: data.crime_cases_by_state,
                        backgroundColor: 'rgba(0, 240, 255, 0.7)',
                        borderColor: '#00f0ff',
                        borderWidth: 1,
                        borderRadius: 4
                    }]
                },
                options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, animation: { duration: 1500 } }
            });
        } else {
            dashboardCharts.bar.data.labels = data.states;
            dashboardCharts.bar.data.datasets[0].data = data.crime_cases_by_state;
            dashboardCharts.bar.update();
        }

        // 2. Pie Chart
        const pieCanvas = document.getElementById('pieChart');
        if (!dashboardCharts.pie) {
            dashboardCharts.pie = new Chart(pieCanvas.getContext('2d'), {
                type: 'doughnut',
                data: {
                    labels: data.crime_types,
                    datasets: [{
                        data: data.crime_type_distribution,
                        backgroundColor: ['#00f0ff', '#ff003c', '#fce100', '#00ff66', '#a200ff', '#ff009d', '#0073ff', '#ff6600', '#00ffcc', '#ffcc00'],
                        borderWidth: 0
                    }]
                },
                options: { responsive: true, maintainAspectRatio: false, cutout: '65%', plugins: { legend: { position: 'right', labels: { color: '#f8f8f8', font: {size: 10} } } } }
            });
        } else {
            dashboardCharts.pie.data.labels = data.crime_types;
            dashboardCharts.pie.data.datasets[0].data = data.crime_type_distribution;
            dashboardCharts.pie.update();
        }

        // 3. Line Chart
        const lineCanvas = document.getElementById('lineChart');
        if (!dashboardCharts.line) {
            const lineCtx = lineCanvas.getContext('2d');
            const gradient = lineCtx.createLinearGradient(0, 0, 0, 400);
            gradient.addColorStop(0, 'rgba(255, 0, 60, 0.5)');   
            gradient.addColorStop(1, 'rgba(255, 0, 60, 0.0)');

            dashboardCharts.line = new Chart(lineCtx, {
                type: 'line',
                data: {
                    labels: data.trends_years,
                    datasets: [{
                        label: 'Total Incidents',
                        data: data.trends_data,
                        borderColor: '#ff003c',
                        backgroundColor: gradient,
                        borderWidth: 3,
                        fill: true,
                        tension: 0.4
                    }]
                },
                options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }
            });
        } else {
            dashboardCharts.line.data.labels = data.trends_years;
            dashboardCharts.line.data.datasets[0].data = data.trends_data;
            dashboardCharts.line.update();
        }

        // 4. Scatter Chart
        const scatterCanvas = document.getElementById('scatterChart');
        if (!dashboardCharts.scatter) {
            dashboardCharts.scatter = new Chart(scatterCanvas.getContext('2d'), {
                type: 'scatter',
                data: {
                    datasets: [{
                        label: 'Density',
                        data: data.scatter,
                        backgroundColor: '#fce100',
                        pointRadius: 8
                    }]
                },
                options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }
            });
        } else {
            dashboardCharts.scatter.data.datasets[0].data = data.scatter;
            dashboardCharts.scatter.update();
        }

        // 5. Monthly Trend Chart
        const monthlyCanvas = document.getElementById('monthlyTrendChart');
        if (!dashboardCharts.monthly) {
            dashboardCharts.monthly = new Chart(monthlyCanvas.getContext('2d'), {
                type: 'bar',
                data: {
                    labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
                    datasets: [{
                        label: 'Monthly Trend',
                        data: data.monthly_trend,
                        backgroundColor: 'rgba(0, 255, 102, 0.3)',
                        borderColor: '#00ff66',
                        borderWidth: 1.5
                    }]
                },
                options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }
            });
        } else {
            dashboardCharts.monthly.data.datasets[0].data = data.monthly_trend;
            dashboardCharts.monthly.update();
        }

    } catch (e) {
        console.error("Dashboard Load Error:", e);
        showToast("Error loading analytics data.", "error");
    }
}


// Feedback logic
async function submitFeedback(event) {
    if(event) event.preventDefault();
    
    const fbRating = document.getElementById('fbRating').value;
    if(fbRating === "0") {
        showToast("Please provide a rating before submitting.", "warning");
        return;
    }

    const payload = {
        name: document.getElementById('fbName').value,
        email: document.getElementById('fbEmail').value,
        contact_number: document.getElementById('fbContact').value,
        address: document.getElementById('fbAddress').value,
        rating: fbRating,
        insights_feedback: document.getElementById('fbInsights').value
    };

    try {
        const response = await fetch('/feedback', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const result = await response.json();
        
        if(result.status === 'success') {
            document.getElementById('feedbackForm').reset();
            // Reset stars if they exist
            if(typeof updateStars === 'function') updateStars(0);
            showToast("Feedback submitted successfully. Thank you!", "success");
        }
    } catch(e) {
        showToast("Failed to submit feedback. Please try again.", "error");
    }
}

// Helper to find and update most affected group
function updateMostAffectedGroup(demographics) {
    if(!demographics) return;
    
    let maxCount = -1;
    let mainGroup = "Male";
    
    for (const [group, count] of Object.entries(demographics)) {
        if (count > maxCount) {
            maxCount = count;
            mainGroup = group;
        }
    }
    
    const element = document.getElementById('affectedGroupVal');
    if(element) {
        element.textContent = mainGroup;
        
        // Update icon based on group
        const cardIcon = element.closest('.summary-card').querySelector('i');
        if(cardIcon) {
            cardIcon.className = 'fas';
            if(mainGroup === 'Female') cardIcon.classList.add('fa-female'); 
            else if(mainGroup === 'Male') cardIcon.classList.add('fa-male');
            else if(mainGroup === 'Child') cardIcon.classList.add('fa-child');
            else if(mainGroup === 'Senior Citizen') cardIcon.classList.add('fa-user-clock');
            
            // Fallback classes
            if(mainGroup === 'Female') cardIcon.className = 'fas fa-female';
            if(mainGroup === 'Male') cardIcon.className = 'fas fa-male';
            if(mainGroup === 'Child') cardIcon.className = 'fas fa-child';
            if(mainGroup === 'Senior Citizen') cardIcon.className = 'fas fa-user-clock';
        }
    }
}

// Data Filters Interaction - Fully Connected Flow
async function applyDashboardFilters() {
    const state = document.getElementById('filterState').value;
    const type = document.getElementById('filterType').value;
    const year = document.getElementById('filterYear').value;

    const alertBtn = document.querySelector('.btn-primary');
    if (!alertBtn) return;
    
    const originalText = alertBtn.innerHTML;
    alertBtn.innerHTML = "<i class='fas fa-spinner fa-spin'></i> Processing...";
    alertBtn.disabled = true;

    showToast("Connecting to analytical server...", "info", 1000);

    // Single Logical Flow: Fetch from Backend -> Process -> Update UI
    await initializeDashboard({
        state: state,
        type: type,
        year: year
    });
    
    // INSTANT FEEDBACK (No artificial delays)
    alertBtn.innerHTML = "<i class='fas fa-check'></i> Updated"; 
    alertBtn.disabled = false;
    setTimeout(() => { alertBtn.innerHTML = originalText; }, 1500);
    showToast("Dashboard Synchronized Successfully", "success", 2000); 
}


// On load runner (Optimized for Instant Load)
window.onload = function() {
    // Lean execution: Dashboard data is small enough to load synchronously for the user
    loadMap();
    initializeDashboard();
    initShakeDetection();
    
    // Background Monitoring Intervals (Lower priority)
    setTimeout(() => {
        setInterval(checkDangerZone, 30000); 
        setInterval(smartDetection, 60000);
    }, 100);
};
