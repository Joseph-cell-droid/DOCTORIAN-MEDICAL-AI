import React, { useState, useEffect, useCallback } from 'react';
import {
  Radio,
  Wifi,
  WifiOff,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  ArrowRightLeft,
  CheckCircle2,
  Clock
} from 'lucide-react';
import { getOutboxItems } from '../utils/offlineVault';
import { flushNeuralOutbox } from '../utils/neuralClient';
import {
  getCommOutbox,
  getOfflineP2PPeers,
  flushCommOutbox,
  loadCachedRoomList
} from '../utils/offlineCommServer';
import { getInMemoryAuthToken } from '../api';

export const OfflineMeshSyncHub: React.FC<{
  onShowToast?: (msg: string, type: 'success' | 'info' | 'error') => void;
}> = ({ onShowToast }) => {
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined'
      ? navigator.onLine && localStorage.getItem('medical_forced_offline') !== 'true'
      : true
  );
  const [isSyncing, setIsSyncing] = useState(false);
  const [commQueuedCount, setCommQueuedCount] = useState(0);
  const [clinicalQueuedCount, setClinicalQueuedCount] = useState(0);
  const [p2pPeers, setP2pPeers] = useState<Array<{ id: string; label: string; state: string; connectedAt?: string }>>([]);
  const [roomCount, setRoomCount] = useState(0);
  const [lastSyncAt, setLastSyncAt] = useState<string>('Ready');

  const refreshMetrics = useCallback(() => {
    const online =
      typeof navigator !== 'undefined' &&
      navigator.onLine &&
      localStorage.getItem('medical_forced_offline') !== 'true';
    setIsOnline(online);
    setCommQueuedCount(getCommOutbox().length);
    setClinicalQueuedCount(getOutboxItems().length);
    setP2pPeers(getOfflineP2PPeers());
    setRoomCount(loadCachedRoomList().length);
  }, []);

  useEffect(() => {
    refreshMetrics();
    const events = [
      'online',
      'offline',
      'offline_forced_changed',
      'doctorian-comm-outbox-changed',
      'doctorian-comm-synced',
      'doctorian-p2p-changed',
      'offline_actions_synced'
    ];
    events.forEach((ev) => window.addEventListener(ev, refreshMetrics));
    const timer = window.setInterval(refreshMetrics, 4000);
    return () => {
      events.forEach((ev) => window.removeEventListener(ev, refreshMetrics));
      window.clearInterval(timer);
    };
  }, [refreshMetrics]);

  const totalPending = commQueuedCount + clinicalQueuedCount;

  const handleTriggerMeshSync = async () => {
    refreshMetrics();
    if (!isOnline) {
      onShowToast?.(
        `Device offline: ${totalPending} queued item(s) remain safely encrypted in IndexedDB & will auto-sync on reconnect.`,
        'info'
      );
      return;
    }

    setIsSyncing(true);
    try {
      const [commRes, neuralSynced] = await Promise.all([
        flushCommOutbox(getInMemoryAuthToken()),
        flushNeuralOutbox()
      ]);
      const totalSynced = (commRes?.synced || 0) + (neuralSynced || 0);
      setLastSyncAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
      refreshMetrics();
      if (totalSynced > 0) {
        onShowToast?.(
          `Synchronized ${totalSynced} offline record(s) & message(s) cleanly with Doctorian Server.`,
          'success'
        );
      } else {
        onShowToast?.('All offline vaults and communication queues are already up to date.', 'info');
      }
    } catch {
      onShowToast?.('Server unreachable — queued items remain protected locally.', 'error');
    } finally {
      setIsSyncing(false);
    }
  };

  return (
    <div className="space-y-5 text-left">
      <div className="p-4 rounded-3xl bg-gradient-to-r from-emerald-950/60 via-teal-950/40 to-blue-950/60 border border-emerald-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xl">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-600 text-white flex items-center justify-center shadow-lg shadow-emerald-600/30 shrink-0">
            <Radio size={24} />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="text-base font-black text-white tracking-tight">
                Offline Store-and-Forward &amp; P2P Communication Sync
              </h4>
              <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full border flex items-center gap-1 ${
                isOnline
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                  : 'bg-amber-500/20 text-amber-300 border-amber-500/40'
              }`}>
                {isOnline ? <Wifi size={10} /> : <WifiOff size={10} />}
                <span>{isOnline ? 'Server Reconciler Ready' : 'Autonomous Offline Queue Active'}</span>
              </span>
            </div>
            <p className="text-xs text-slate-300 mt-0.5">
              Buffers messages, ward room broadcasts, and clinical dispatches locally when offline, supports zero-internet WebRTC LAN links, and auto-reconciles cleanly on reconnect.
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={isSyncing}
          onClick={() => void handleTriggerMeshSync()}
          className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-black uppercase tracking-wider shadow-lg shadow-emerald-600/30 flex items-center gap-2 cursor-pointer transition-all active:scale-95 disabled:opacity-50 shrink-0"
        >
          {isSyncing ? <RefreshCw size={14} className="animate-spin" /> : <ArrowRightLeft size={14} />}
          <span>{isSyncing ? 'Syncing Outbox...' : 'Sync Outbox Now'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-4 rounded-3xl bg-slate-900 border border-slate-800 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black uppercase text-slate-400">Queued Offline Outbox</span>
            <Clock size={15} className={totalPending > 0 ? 'text-amber-400' : 'text-emerald-400'} />
          </div>
          <p className="text-2xl font-black text-white font-mono">{totalPending} Pending</p>
          <p className="text-[11px] text-slate-400">
            {commQueuedCount} chat/room messages · {clinicalQueuedCount} clinical/order signals in IndexedDB.
          </p>
        </div>

        <div className="p-4 rounded-3xl bg-slate-900 border border-slate-800 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black uppercase text-slate-400">Zero-Internet P2P &amp; Tabs</span>
            <CheckCircle2 size={15} className="text-cyan-400" />
          </div>
          <p className="text-2xl font-black text-white font-mono">
            {p2pPeers.filter((p) => p.state === 'connected').length} LAN P2P
          </p>
          <p className="text-[11px] text-slate-400">
            Cross-tab BroadcastChannel + {roomCount} cached ward rooms always available offline.
          </p>
        </div>

        <div className="p-4 rounded-3xl bg-slate-900 border border-slate-800 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black uppercase text-slate-400">Idempotent Sync Status</span>
            <ShieldCheck size={16} className="text-emerald-400" />
          </div>
          <p className="text-2xl font-black text-white font-mono">{lastSyncAt}</p>
          <p className="text-[11px] text-slate-400">
            Client ID deduplication guarantees zero duplicate messages across reconnects.
          </p>
        </div>
      </div>

      <div className="p-5 rounded-3xl bg-slate-900 border border-slate-800 space-y-3">
        <div className="flex items-center justify-between border-b pb-2 border-slate-800">
          <h5 className="text-xs font-black uppercase tracking-wider text-slate-300">
            Active Direct Offline Peer Connections (WebRTC LAN)
          </h5>
          <span className="text-[10px] font-mono text-emerald-400">
            Pair devices offline in Communication Server &rarr; Offline P2P Relay
          </span>
        </div>

        {p2pPeers.length === 0 ? (
          <p className="text-xs text-slate-400 py-4 text-center">
            No direct LAN WebRTC peers paired yet. Open Server Communication Hub &rarr; Offline P2P &amp; Outbox to link a nearby device without internet.
          </p>
        ) : (
          <div className="space-y-2.5">
            {p2pPeers.map((peer) => (
              <div
                key={peer.id}
                className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-slate-800 border border-slate-700 text-emerald-400 flex items-center justify-center shrink-0">
                    <Smartphone size={16} />
                  </div>
                  <div>
                    <h6 className="text-xs font-bold text-white">{peer.label}</h6>
                    <p className="text-[10px] text-slate-400 font-mono">
                      Peer ID: {peer.id} · Zero-Internet DataChannel
                    </p>
                  </div>
                </div>
                <span className={`text-[10px] px-2.5 py-1 rounded-lg font-mono uppercase font-bold ${
                  peer.state === 'connected'
                    ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                    : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                }`}>
                  {peer.state}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
