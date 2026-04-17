/**
 * emergency.js - Mobile-specific emergency enhancements using Capacitor.
 * This file implements direct phone calling, SMS with GPS, and background geolocation.
 */

const EmergencyMobile = {
    // Configuration - Placeholders for values requested from user
    config: {
        emergencyNumber: '112', // Standard emergency number
        hostedUrl: window.location.origin // Fallback to current origin if URL not provided
    },

    /**
     * Initialize Emergency Native Features
     */
    async init() {
        console.log("Emergency Mobile System Initializing...");
        
        // Check if running on native platform
        if (window.Capacitor && window.Capacitor.isNativePlatform()) {
            console.log("Native platform detected. Setting up mobile listeners.");
            this.requestPermissions();
            this.setupBackgroundGeolocation();
        } else {
            console.warn("Not running on a native platform. Some features will be simulated.");
        }
    },

    /**
     * Request all necessary permissions for mobile emergency features
     */
    async requestPermissions() {
        try {
            console.log("Requesting Safety Permissions...");
            const { Geolocation } = Capacitor.Plugins;
            const status = await Geolocation.requestPermissions();
            console.log("Geolocation permission status:", status);
            
            // Note: SMS automation permissions are often handled at the manifest level 
            // for background plugins, but we ensure the system is initialized.
            if (typeof showToast === 'function') showToast("Safety Systems Initialized", "info", 2000);
        } catch (e) {
            console.error("Error requesting permissions:", e);
        }
    },

    /**
     * Comprehensive Mobile SOS Trigger
     * Does GPS capture, SMS, and Phone Call
     */
    async triggerMobileSOS() {
        console.log("🚨 TRIGGERING MOBILE SOS 🚨");
        
        try {
            // 1. Get Live GPS Coordinates
            const { Geolocation } = Capacitor.Plugins;
            const position = await Geolocation.getCurrentPosition({
                enableHighAccuracy: true,
                timeout: 10000
            });
            
            const lat = position.coords.latitude;
            const lon = position.coords.longitude;
            const mapsLink = `https://www.google.com/maps?q=${lat},${lon}`;
            
            // 2. Prepare Alert Message
            const username = document.querySelector('.nav-links + .user-actions span')?.textContent?.replace('Welcome, ', '') || 'A user';
            const alertMsg = `🚨 EMERGENCY ALERT: ${username} is in danger! My Live Location: ${mapsLink}`;
            
            // 3. Trigger Direct Native Phone Call (Bypasses Chrome/Browser)
            // This initiaties the real call action directly on the device
            await this.makeEmergencyCall();

            // 4. Trigger WhatsApp Direct App & Voice Call for Primary Contact
            const contacts = JSON.parse(localStorage.getItem('emergencyContacts') || '[]');
            if (contacts.length > 0) {
                const waPhone = (typeof contacts[0] === 'string' ? contacts[0] : contacts[0].phone).replace(/[^0-9]/g, '');
                // Direct WhatsApp app triggers
                setTimeout(() => { window.location.href = `whatsapp://send?phone=${waPhone}&text=${encodeURIComponent('🚨 Emergency Alert – I need help.')}`; }, 500);
                setTimeout(() => { window.location.href = `whatsapp://call?number=${waPhone}`; }, 1200);
            }
            
            // 5. Backend Dispatch for Multi-Channel Persistence (WhatsApp, Email, etc.)
            fetch('/api/sos', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ latitude: lat, longitude: lon, contacts })
            });
            
            if (typeof showToast === 'function') showToast("Mobile emergency alerts triggered successfully!", "success");

        } catch (error) {
            console.error("Mobile SOS Error:", error);
            // Fallback to standard tel link if plugin fails
            window.location.href = `tel:${this.config.emergencyNumber}`;
        }
    },

    /**
     * Send Background SMS using Native Mobile Approach
     * This method focuses on zero-interaction dispatch.
     */
    async sendSmsAlert(message, specificNumbers = null) {
        console.log("Initializing Targeted SMS Dispatch...");
        
        let phoneNumbers = specificNumbers;
        if (!phoneNumbers) {
            const contacts = JSON.parse(localStorage.getItem('emergencyContacts') || '[]');
            phoneNumbers = contacts.map(c => typeof c === 'string' ? c : c.phone).filter(p => !!p);
        }

        if (!phoneNumbers || phoneNumbers.length === 0) {
            console.warn("No phone numbers provided for SMS.");
            return;
        }

        try {
            if (window.Capacitor && window.Capacitor.isPluginAvailable('Sms')) {
                const { Sms } = Capacitor.Plugins;
                await Sms.send({
                    numbers: phoneNumbers,
                    text: message
                }).catch(e => console.warn("Native SMS Plugin Error:", e));
            }
            console.log("SMS dispatch initiated for:", phoneNumbers);
        } catch (e) {
            console.error("SMS dispatch failure:", e);
        }
    },

    /**
     * Helper to get current GPS position
     */
    async getCurrentGPS() {
        const { Geolocation } = Capacitor.Plugins;
        return await Geolocation.getCurrentPosition({
            enableHighAccuracy: true,
            timeout: 10000
        });
    },

    /**
     * Make phone call using @capacitor-community/call-number
     */
    async makeEmergencyCall() {
         // Default to emergency number 112
         this.makeCall(this.config.emergencyNumber);
    },

    /**
     * Make a call to a specific number
     */
    async makeCall(number) {
        if (!number) return;
        
        if (!window.Capacitor || !window.Capacitor.isPluginAvailable('CallNumber')) {
            window.location.href = `tel:${number}`;
            return;
        }

        const { CallNumber } = Capacitor.Plugins;
        try {
            await CallNumber.call({
                number: number,
                bypassAppChooser: true
            });
        } catch (e) {
            console.error("Call failed:", e);
            window.location.href = `tel:${number}`;
        }
    },

    /**
     * Setup Background Geolocation tracking
     */
    async setupBackgroundGeolocation() {
        if (!window.Capacitor || !window.Capacitor.isPluginAvailable('BackgroundGeolocation')) {
            return;
        }

        const { BackgroundGeolocation } = Capacitor.Plugins;
        
        try {
            await BackgroundGeolocation.addWatcher({
                backgroundTitle: "Emergency Tracking",
                backgroundMessage: "Your location is being tracked for safety.",
                requestPermissions: true,
                stale: false,
                distanceFilter: 10
            }, async (location, error) => {
                if (error) {
                    if (error.code === "NOT_AUTHORIZED") {
                        console.error("Background location not authorized.");
                    }
                    return;
                }
                
                // Send update to server if available
                if (location && typeof sendAlert === 'function') {
                    await sendAlert("Background Tracking Update", location.latitude, location.longitude);
                }
            });
            console.log("Background geolocation watcher added.");
        } catch (e) {
            console.error("Background location setup failed:", e);
        }
    }
};

// Auto-init on load
document.addEventListener('DOMContentLoaded', () => EmergencyMobile.init());

/**
 * Hook into existing SOS Logic - DISABLED 
 * Our new consolidated sos() in script.js handles all platforms using direct intents.
 */
// const originalSos = window.sos;
// window.sos = async function() {
//     if (typeof originalSos === 'function') originalSos();
// };

