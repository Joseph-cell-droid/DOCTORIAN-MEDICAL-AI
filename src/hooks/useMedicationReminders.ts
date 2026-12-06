import { useEffect, useRef } from 'react';
import { api, User } from '../api';
import { useArduinoContext } from '../ArduinoContext';
import {
  evaluateCrossAccountRxAlerts,
  getRxBroadcastChannel,
  hydrateRxFromVaultIfNeeded,
  triggerOfflineCrossAccountAlarm
} from '../utils/prescriptionOfflineEngine';

export const useMedicationReminders = (user: User | null) => {
  const { triggerAlarm } = useArduinoContext();
  const lastCheckedRef = useRef<string | null>(null);
  const lastNotificationIdRef = useRef<string | null>(null);

  useEffect(() => {
    void hydrateRxFromVaultIfNeeded();
    getRxBroadcastChannel();

    const checkReminders = async () => {
      const now = new Date();
      const currentTime = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false });
      const offlineMode =
        typeof navigator !== 'undefined' &&
        (!navigator.onLine || localStorage.getItem('medical_forced_offline') === 'true');

      // 1. Cross-Account Multi-Prescription Expiry & Dose Offline Alarm Check
      try {
        const crossAlerts = evaluateCrossAccountRxAlerts(user);
        const urgentAlerts = crossAlerts.filter((a) => a.severity !== 'Normal' && !a.snoozed && !a.acknowledged);
        if (urgentAlerts.length > 0) {
          const fired = await triggerOfflineCrossAccountAlarm(urgentAlerts, { playSound: true });
          if (fired) {
            try {
              await triggerAlarm('medication');
            } catch {}
          }
        }
      } catch (err) {
        console.warn('[CROSS-ACCOUNT RX ALERTS] Check warning:', err);
      }

      if (!user) return;

      // 2. Legacy Single-Account Medications Check (uses local cache automatically when offline)
      if (lastCheckedRef.current !== currentTime) {
        lastCheckedRef.current = currentTime;
        try {
          const meds = await api.medications.list();
          const dueMeds = meds.filter(
            (m: any) => m.remindersEnabled && m.time === currentTime && !m.takenToday
          );

          if (dueMeds.length > 0) {
            try {
              await triggerAlarm('medication');
            } catch {}
            const names = dueMeds.map((m: any) => m.name).join(', ');
            const message = `REMEDIAL ALERT: Time for your medication: ${names}. Please take your dosage now.`;

            // Only invoke online SMS/Voice/Server endpoints when online
            if (!offlineMode) {
              await Promise.allSettled([
                api.alerts.triggerMedicationAlarm(names, currentTime),
                api.alerts.sendSms(message, undefined, undefined, user.phone),
                api.alerts.makeCall(message, undefined, undefined, user.phone)
              ]);
            }

            // Local Push Notification (works both online & offline)
            if ('Notification' in window && Notification.permission === 'granted') {
              try {
                if ('serviceWorker' in navigator) {
                  const registration = await navigator.serviceWorker.ready;
                  if (registration && 'showNotification' in registration) {
                    await registration.showNotification('Medication Reminder', {
                      body: `Time for your medication: ${names}. Dosage: ${dueMeds.map((m: any) => m.dosage).join(', ')}`,
                      icon: '/logo.png',
                      badge: '/logo.png',
                      tag: `med-reminder-${currentTime}`,
                      renotify: true,
                      vibrate: [200, 100, 200, 100, 200],
                      data: { url: '/?view=meds' }
                    } as any);
                  } else {
                    new Notification('Medication Reminder', {
                      body: `Time for your medication: ${names}. Dosage: ${dueMeds.map((m: any) => m.dosage).join(', ')}`,
                      icon: '/logo.png'
                    });
                  }
                } else {
                  new Notification('Medication Reminder', {
                    body: `Time for your medication: ${names}. Dosage: ${dueMeds.map((m: any) => m.dosage).join(', ')}`,
                    icon: '/logo.png'
                  });
                }
              } catch {
                // Ignore browser notification restrictions
              }
            }
          }
        } catch (err) {
          console.warn('[REMINDERS] Medication check warning:', err);
        }
      }

      // 3. Notifications / Confidential Messaging Check (Online only)
      if (!offlineMode) {
        try {
          const notificationsResponse = await api.notifications.list();
          const latestNotif = notificationsResponse?.[0];

          if (latestNotif && latestNotif.id !== lastNotificationIdRef.current) {
            lastNotificationIdRef.current = latestNotif.id;

            if (latestNotif.type === 'confidential' || latestNotif.title?.toLowerCase().includes('confidential')) {
              await triggerAlarm('test');
              const alertMsg = `CONFIDENTIAL ALERT: You have a new clinical message: ${latestNotif.title}`;
              await api.alerts.sendSms(alertMsg, undefined, undefined, user.phone).catch(() => {});
            }
          }
        } catch {
          // Suppress noisy offline network failures
        }
      }
    };

    const interval = setInterval(() => {
      void checkReminders();
    }, 30000);
    void checkReminders();

    const onRxUpdated = () => {
      void checkReminders();
    };
    window.addEventListener('doctorian-rx-store-updated', onRxUpdated);

    return () => {
      clearInterval(interval);
      window.removeEventListener('doctorian-rx-store-updated', onRxUpdated);
    };
  }, [user, triggerAlarm]);
};
