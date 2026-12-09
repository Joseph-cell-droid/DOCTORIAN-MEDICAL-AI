import React, { useState, useRef, useEffect } from 'react';
import {
  Upload,
  ScanLine,
  FileImage,
  AlertTriangle,
  CheckCircle2,
  Stethoscope,
  Camera,
  Volume2,
  VolumeX,
  Languages,
  X,
  RefreshCw
} from 'lucide-react';
import { api } from '../api';
import { DoctorianLoader } from './DoctorianLoader';
import { MedicalDisclaimer } from './common/MedicalDisclaimer';
import { speechEngine } from '../utils/speechEngine';
import { useAppLanguage, translate, getLanguageFontProfile } from '../utils/translations';

interface MedicalImageAnalyzerProps {
  user?: any;
  addToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const MODALITIES = [
  'Medication Label / Prescription Scan',
  'BP / Glucometer Monitor Screen',
  'Malaria mRDT / Urinalysis Test Strip',
  'Chest Radiograph (CXR)',
  'Dermatology / Skin Lesion Photo',
  'Malaria Blood Smear Microscopy',
  'Wound Care Progress Photo'
];

export const MedicalImageAnalyzer: React.FC<MedicalImageAnalyzerProps> = ({ addToast }) => {
  const [currentLanguage, , t] = useAppLanguage();
  const [modality, setModality] = useState(MODALITIES[0]);
  const [clinicalNotes, setClinicalNotes] = useState('');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState('image/png');
  const [analyzing, setAnalyzing] = useState(false);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [translateResult, setTranslateResult] = useState(true);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<{
    analysis: string;
    provider?: string;
    model?: string;
    disclaimer?: string;
  } | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const downscaleDataUrl = (sourceUrl: string, maxEdge = 1280, quality = 0.84): Promise<{ url: string; mime: string }> => {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        const scale = Math.min(1, maxEdge / Math.max(w || 1, h || 1));
        const targetW = Math.max(1, Math.round(w * scale));
        const targetH = Math.max(1, Math.round(h * scale));
        const off = document.createElement('canvas');
        off.width = targetW;
        off.height = targetH;
        const ctx = off.getContext('2d');
        if (!ctx) {
          resolve({ url: sourceUrl, mime: 'image/jpeg' });
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);
        resolve({ url: off.toDataURL('image/jpeg', quality), mime: 'image/jpeg' });
      };
      img.onerror = () => resolve({ url: sourceUrl, mime: 'image/jpeg' });
      img.src = sourceUrl;
    });
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsCameraActive(false);
  };

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
      speechEngine.stopSpeaking();
    };
  }, []);

  const handleStartCamera = async (targetFacing = facingMode) => {
    if (!navigator.mediaDevices?.getUserMedia) {
      addToast?.('Camera capture is not supported in this browser; please upload a photo instead.', 'info');
      return;
    }
    stopCamera();
    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: targetFacing,
            width: { ideal: 1280 },
            height: { ideal: 720 },
            frameRate: { ideal: 30, max: 30 }
          },
          audio: false
        });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      }
      streamRef.current = stream;
      setIsCameraActive(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().catch(() => {});
        }
      });
    } catch {
      addToast?.('Unable to access device camera. Check camera permissions or upload a file.', 'error');
      setIsCameraActive(false);
    }
  };

  const handleFlipCamera = () => {
    const nextMode = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(nextMode);
    if (isCameraActive) {
      void handleStartCamera(nextMode);
    }
  };

  const handleCaptureSnapshot = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;
    const rawW = video.videoWidth || 640;
    const rawH = video.videoHeight || 480;
    const scale = Math.min(1, 1280 / Math.max(rawW, rawH));
    const w = Math.max(1, Math.round(rawW * scale));
    const h = Math.max(1, Math.round(rawH * scale));
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, w, h);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.84);
    setPreviewUrl(dataUrl);
    setMimeType('image/jpeg');
    setAnalysisResult(null);
    stopCamera();
    addToast?.('Optimized snapshot captured. Tap Run Preliminary Image Review to inspect.', 'success');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    stopCamera();
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        void downscaleDataUrl(reader.result, 1280, 0.84).then(({ url, mime }) => {
          setPreviewUrl(url);
          setMimeType(mime);
          setAnalysisResult(null);
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleLoadSample = (kind: 'rx' | 'strip' | 'cxr') => {
    stopCamera();
    if (kind === 'rx') {
      const svgSample = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="300" viewBox="0 0 480 300"><rect width="480" height="300" fill="#f8fafc"/><rect x="30" y="30" width="420" height="240" rx="14" fill="#ffffff" stroke="#0284c7" stroke-width="3"/><text x="52" y="76" fill="#0f172a" font-family="sans-serif" font-size="22" font-weight="bold">COARTEM 20/120 mg (Artemether-Lumefantrine)</text><text x="52" y="114" fill="#334155" font-family="monospace" font-size="16">DOSE: 4 Tablets twice daily x 3 Days after meal</text><text x="52" y="152" fill="#0369a1" font-family="monospace" font-size="15">BATCH: UCG-2026-B8 · EXP: 11/2028</text><text x="52" y="196" fill="#475569" font-family="sans-serif" font-size="14">Keep out of reach of children. Store below 30C.</text></svg>`;
      setPreviewUrl(`data:image/svg+xml;base64,${btoa(svgSample)}`);
      setMimeType('image/png');
      setModality('Medication Label / Prescription Scan');
      setClinicalNotes('Adult fever patient verifying artemether-lumefantrine blister pack instructions & expiry.');
      setAnalysisResult(null);
      return;
    }
    if (kind === 'strip') {
      const svgSample = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="300" viewBox="0 0 480 300"><rect width="480" height="300" fill="#0f172a"/><rect x="70" y="90" width="340" height="120" rx="18" fill="#f1f5f9"/><rect x="195" y="115" width="130" height="70" rx="6" fill="#ffffff" stroke="#cbd5e1"/><rect x="220" y="122" width="6" height="56" fill="#e11d48"/><rect x="275" y="122" width="5" height="56" fill="#fb7185"/><text x="218" y="110" fill="#334155" font-family="monospace" font-size="14" font-weight="bold">C</text><text x="274" y="110" fill="#334155" font-family="monospace" font-size="14" font-weight="bold">T</text><text x="72" y="64" fill="#94a3b8" font-family="sans-serif" font-size="14">Sample Malaria mRDT Cassette (15-min Read)</text></svg>`;
      setPreviewUrl(`data:image/svg+xml;base64,${btoa(svgSample)}`);
      setMimeType('image/png');
      setModality('Malaria mRDT / Urinalysis Test Strip');
      setClinicalNotes('Temperature 38.6C with chills, 15 minutes after buffer added.');
      setAnalysisResult(null);
      return;
    }
    const svgSample = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="320" viewBox="0 0 480 320"><rect width="480" height="320" fill="#0f172a"/><ellipse cx="180" cy="160" rx="68" ry="96" fill="#1e293b" stroke="#64748b" stroke-width="2"/><ellipse cx="300" cy="160" rx="68" ry="96" fill="#1e293b" stroke="#64748b" stroke-width="2"/><rect x="228" y="40" width="24" height="220" rx="8" fill="#334155"/><circle cx="310" cy="185" r="24" fill="#94a3b8" opacity="0.45"/><text x="20" y="28" fill="#94a3b8" font-family="sans-serif" font-size="13">Sample PA Chest Study (Simulation)</text></svg>`;
    setPreviewUrl(`data:image/svg+xml;base64,${btoa(svgSample)}`);
    setMimeType('image/png');
    setModality('Chest Radiograph (CXR)');
    setClinicalNotes('Adult patient with 5-day cough, fever 38.4C, mild right basal crackles.');
    setAnalysisResult(null);
  };

  const handleAnalyze = async () => {
    if (!previewUrl) {
      addToast?.('Capture from camera, upload an image, or load a sample scan first.', 'info');
      return;
    }
    setAnalyzing(true);
    try {
      const result = await api.clinical.analyzeImage({
        imageBase64: previewUrl,
        mimeType: mimeType === 'image/svg+xml' ? 'image/png' : mimeType,
        modality,
        clinicalNotes
      });
      setAnalysisResult(result);
      addToast?.('Preliminary visual review complete.', 'success');
    } catch (err: any) {
      addToast?.(err?.message || 'Unable to analyze clinical image.', 'error');
    } finally {
      setAnalyzing(false);
    }
  };

  const displayedAnalysis = analysisResult
    ? translateResult && !currentLanguage.startsWith('English')
      ? translate(analysisResult.analysis, currentLanguage)
      : analysisResult.analysis
    : '';

  const handleSpeakOutput = () => {
    if (!displayedAnalysis) return;
    if (isSpeaking) {
      speechEngine.stopSpeaking();
      setIsSpeaking(false);
      return;
    }
    const bcp = getLanguageFontProfile(currentLanguage).bcp47 || 'en-US';
    speechEngine.speak(displayedAnalysis, {
      lang: bcp,
      rate: 0.96,
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
      onError: () => setIsSpeaking(false)
    });
  };

  return (
    <div className="max-w-6xl mx-auto p-4 sm:p-6 space-y-6">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-950/50 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
              <ScanLine size={20} />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 dark:text-white">
                {t('Camera Diagnostics & Medical Image Scanner')}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Live camera capture or upload for medication labels, BP/glucose screens, mRDT strips, and radiographs
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleLoadSample('rx')}
              className="px-3 py-2 text-xs font-semibold text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 rounded-lg hover:bg-teal-100 dark:hover:bg-teal-900/50 transition-colors cursor-pointer"
            >
              Sample Med Label
            </button>
            <button
              type="button"
              onClick={() => handleLoadSample('strip')}
              className="px-3 py-2 text-xs font-semibold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 rounded-lg hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition-colors cursor-pointer"
            >
              Sample mRDT Strip
            </button>
            <button
              type="button"
              onClick={() => handleLoadSample('cxr')}
              className="px-3 py-2 text-xs font-semibold text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 rounded-lg hover:bg-sky-100 dark:hover:bg-sky-900/50 transition-colors cursor-pointer"
            >
              Sample Chest X-Ray
            </button>
          </div>
        </div>

        <div className="grid lg:grid-cols-12 gap-6 mt-6">
          <div className="lg:col-span-5 space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Scan Modality / Specimen Type
              </label>
              <select
                value={modality}
                onChange={(e) => setModality(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
              >
                {MODALITIES.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Clinical Context &amp; Vital Signs (Optional)
              </label>
              <textarea
                rows={2}
                value={clinicalNotes}
                onChange={(e) => setClinicalNotes(e.target.value)}
                placeholder="Enter symptoms, fever duration, BP reading, or patient weight..."
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
              />
            </div>

            {/* Live Device Camera Mode vs Upload Dropzone */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={isCameraActive ? stopCamera : () => void handleStartCamera()}
                className={`flex-1 min-h-[40px] px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 border cursor-pointer transition-colors ${
                  isCameraActive
                    ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-700 text-rose-700 dark:text-rose-300'
                    : 'bg-slate-900 dark:bg-cyan-600 text-white border-transparent hover:opacity-95'
                }`}
              >
                {isCameraActive ? <X size={15} /> : <Camera size={15} />}
                <span>{isCameraActive ? 'Close Camera' : 'Open Device Camera'}</span>
              </button>
              <label className="flex-1 min-h-[40px] px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 hover:border-teal-500 cursor-pointer">
                <input type="file" accept="image/*" capture="environment" onChange={handleFileChange} className="hidden" />
                <Upload size={15} />
                <span>Upload / Capture File</span>
              </label>
            </div>

            <canvas ref={canvasRef} className="hidden" />

            {isCameraActive ? (
              <div className="rounded-xl overflow-hidden border border-cyan-500/50 bg-black relative">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full max-h-60 object-cover"
                />
                <div className="p-2.5 bg-slate-950/90 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={handleFlipCamera}
                    className="px-2.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw size={13} />
                    <span>{facingMode === 'environment' ? 'Rear' : 'Front'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCaptureSnapshot}
                    className="px-3.5 py-2 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Camera size={14} />
                    <span>Capture Snapshot</span>
                  </button>
                </div>
              </div>
            ) : (
              <label className="block border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-4 text-center cursor-pointer hover:border-teal-500 transition-colors bg-slate-50 dark:bg-slate-950/60">
                <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
                {previewUrl ? (
                  <div className="space-y-2">
                    <img src={previewUrl} alt="Clinical scan preview" className="max-h-52 mx-auto rounded-lg object-contain" />
                    <span className="text-xs font-medium text-teal-700 dark:text-teal-400 block">
                      Click to replace image or use camera above
                    </span>
                  </div>
                ) : (
                  <div className="space-y-2 py-4">
                    <Upload size={24} className="mx-auto text-slate-400" />
                    <div className="text-sm font-medium text-slate-700 dark:text-slate-300">
                      Capture or upload med pack, BP monitor, or radiograph
                    </div>
                    <div className="text-xs text-slate-500">PNG, JPG, WEBP or Live Camera</div>
                  </div>
                )}
              </label>
            )}

            <button
              type="button"
              onClick={handleAnalyze}
              disabled={analyzing || !previewUrl}
              className="w-full min-h-[44px] py-2.5 px-4 text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 disabled:opacity-50 rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              {analyzing ? <DoctorianLoader size={16} className="text-white" /> : <Stethoscope size={16} />}
              <span>{analyzing ? 'Generating Preliminary Observations...' : 'Run Preliminary Image Review'}</span>
            </button>
          </div>

          <div className="lg:col-span-7 bg-[#F8FAFC] dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between">
            {analysisResult ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                    <CheckCircle2 size={16} className="text-teal-600" />
                    <span>Structured Visual Review</span>
                    <span className="text-xs font-normal text-slate-500">· {analysisResult.provider}</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setTranslateResult((v) => !v)}
                      className={`min-h-[34px] px-2.5 rounded-lg text-xs font-semibold border flex items-center gap-1 cursor-pointer ${
                        translateResult
                          ? 'bg-sky-50 dark:bg-sky-950/40 border-sky-300 dark:border-sky-700 text-sky-700 dark:text-sky-300'
                          : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <Languages size={13} />
                      <span>{translateResult ? currentLanguage : 'English'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleSpeakOutput}
                      className="min-h-[34px] px-2.5 rounded-lg text-xs font-semibold bg-teal-600 hover:bg-teal-500 text-white flex items-center gap-1 cursor-pointer"
                    >
                      {isSpeaking ? <VolumeX size={13} /> : <Volume2 size={13} />}
                      <span>{isSpeaking ? 'Stop Audio' : 'Read Aloud'}</span>
                    </button>
                  </div>
                </div>

                <div className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-line leading-relaxed">
                  {displayedAnalysis}
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center text-center py-12 px-4 space-y-3">
                <FileImage size={32} className="text-slate-400" />
                <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  No image or label scanned yet
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md">
                  Open your device camera, upload a photo, or choose a quick sample case on the left. Doctorian extracts structured clinical observations and reads instructions aloud in {currentLanguage}.
                </p>
              </div>
            )}

            <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800">
              <div className="flex items-start gap-2 text-xs text-amber-700 dark:text-amber-300">
                <AlertTriangle size={14} className="shrink-0 mt-0.5" />
                <span>
                  Automated image observations are preliminary support only and never replace formal pharmacist, radiologist, or physician verification.
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <MedicalDisclaimer variant="banner" />
    </div>
  );
};

export default MedicalImageAnalyzer;
