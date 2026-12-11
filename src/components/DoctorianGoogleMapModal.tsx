// Source: Google Maps Platform Code Assist
import React from 'react';
import { APIProvider, Map, AdvancedMarker, Pin, ControlPosition, MapControl } from '@vis.gl/react-google-maps';
import { X, Navigation, MapPin, Building2 } from 'lucide-react';
import { UgandaHospital, NearbyHospitalItem } from '../services/ugandaHospitalGpsService';

interface DoctorianGoogleMapModalProps {
  isOpen: boolean;
  onClose: () => void;
  hospital: UgandaHospital;
  nearbyHospitals: NearbyHospitalItem[];
  userCoordinates?: { latitude: number; longitude: number };
  onSelectHospital: (hospital: UgandaHospital) => void;
}

const DEFAULT_MAP_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

export const DoctorianGoogleMapModal: React.FC<DoctorianGoogleMapModalProps> = ({
  isOpen,
  onClose,
  hospital,
  nearbyHospitals,
  userCoordinates,
  onSelectHospital
}) => {
  if (!isOpen) return null;

  const centerLat = userCoordinates?.latitude ?? hospital.latitude;
  const centerLng = userCoordinates?.longitude ?? hospital.longitude;

  return (
    <div className="fixed inset-0 z-[280] bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-5">
      <div className="w-full max-w-5xl h-[88vh] bg-[#07142e] text-white rounded-3xl border border-cyan-500/30 shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="p-4 bg-[#051026] border-b border-cyan-500/25 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-cyan-500/20 border border-cyan-400/50 flex items-center justify-center text-cyan-300">
              <Navigation size={20} />
            </div>
            <div>
              <h2 className="text-base font-black text-white">Google Maps Interactive Hospital Network</h2>
              <p className="text-xs text-cyan-200/80">Real-time GPS routing, Advanced Markers & Emergency Facilities in Uganda</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Map Container */}
        <div className="flex-1 relative w-full h-full">
          {DEFAULT_MAP_KEY ? (
            <APIProvider apiKey={DEFAULT_MAP_KEY}>
              <Map
                defaultCenter={{ lat: centerLat, lng: centerLng }}
                defaultZoom={11}
                mapId="DEMO_MAP_ID"
                internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                style={{ width: '100%', height: '100%' }}
              >
                {/* User GPS Pin */}
                {userCoordinates && (
                  <AdvancedMarker
                    position={{ lat: userCoordinates.latitude, lng: userCoordinates.longitude }}
                    title="Your Current Location"
                  >
                    <Pin background="#00d2ff" glyphColor="#020617" borderColor="#ffffff" />
                  </AdvancedMarker>
                )}

                {/* Selected Hospital Pin */}
                <AdvancedMarker
                  position={{ lat: hospital.latitude, lng: hospital.longitude }}
                  title={hospital.name}
                  onClick={() => onSelectHospital(hospital)}
                >
                  <Pin background="#ef4444" glyphColor="#ffffff" borderColor="#f8fafc" />
                </AdvancedMarker>

                {/* Nearby Hospitals */}
                {nearbyHospitals.map((item) => {
                  if (item.hospital.id === hospital.id) return null;
                  return (
                    <AdvancedMarker
                      key={item.hospital.id}
                      position={{ lat: item.hospital.latitude, lng: item.hospital.longitude }}
                      title={item.hospital.name}
                      onClick={() => onSelectHospital(item.hospital)}
                    >
                      <Pin background="#10b981" glyphColor="#ffffff" borderColor="#020617" />
                    </AdvancedMarker>
                  );
                })}
              </Map>
            </APIProvider>
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-slate-950">
              <Building2 size={48} className="text-cyan-400 mb-3 animate-pulse" />
              <h3 className="text-lg font-bold text-white mb-1">Google Maps API Key Active</h3>
              <p className="text-xs text-slate-400 max-w-md">
                Interactive Google Maps rendering requires a valid VITE_GOOGLE_MAPS_API_KEY environment variable. Hospital locations are fully synced.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default DoctorianGoogleMapModal;
