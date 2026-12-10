import React, { useState, useRef, useEffect } from 'react';
import { GlobalPipeSpecs, AppSettings } from '../../types';
import { PIPE_SIZES, INSULATION_TYPES } from '../../constants';
import { getInsulationAdvice, analyzeSitePhoto, getLaborEstimation, searchTechnicalLibrary } from '../../services/geminiService';
import { Zap, Clock, Target, Shield, Camera, Library, BookOpen, Quote, Sparkles, AlertTriangle, Upload, ShieldAlert } from 'lucide-react';

interface AdvancedToolsProps {
  pipeSpecs: GlobalPipeSpecs;
  settings: AppSettings;
}

const AdvancedTools: React.FC<AdvancedToolsProps> = ({ pipeSpecs }) => {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'thermal' | 'labor' | 'vision' | 'library'>('thermal');

  // Thermal state
  const [temp, setTemp] = useState(450);
  const [selectedPipeSize, setSelectedPipeSize] = useState(pipeSpecs.nominal || '6');
  const [selectedMaterial, setSelectedMaterial] = useState(INSULATION_TYPES[0]);
  const [advice, setAdvice] = useState<any>(null);

  // Labor estimation state
  const [laborData, setLaborData] = useState<any>(null);
  const [laborInput, setLaborInput] = useState('');

  // Vision state
  const [visualAdvice, setVisualAdvice] = useState<any>(null);
  const [isCapturing, setIsCapturing] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Library state
  const [libQuery, setLibQuery] = useState('');
  const [libResponse, setLibResponse] = useState<any>(null);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsCapturing(false);
  };

  useEffect(() => {
    return () => stopCamera();
  }, []);

  const switchTab = (tab: 'thermal' | 'labor' | 'vision' | 'library') => {
    if (tab !== 'vision') stopCamera();
    setErrorMsg(null);
    setActiveTab(tab);
  };

  const fetchAdvice = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await getInsulationAdvice(temp, `${selectedPipeSize} inch NPS pipe`, selectedMaterial);
      setAdvice(data);
    } catch (e: any) {
      setErrorMsg(e?.message || 'Unable to fetch thermal recommendation.');
    } finally {
      setLoading(false);
    }
  };

  const fetchLaborEstimation = async () => {
    if (!laborInput.trim()) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await getLaborEstimation(laborInput);
      setLaborData(data);
    } catch (e: any) {
      setErrorMsg(e?.message || 'Unable to generate labor estimate.');
    } finally {
      setLoading(false);
    }
  };

  const handleLibrarySearch = async () => {
    if (!libQuery.trim()) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await searchTechnicalLibrary(libQuery);
      setLibResponse(data);
    } catch (e: any) {
      setErrorMsg(e?.message || 'Unable to query technical library.');
    } finally {
      setLoading(false);
    }
  };

  const startCamera = async () => {
    setVisualAdvice(null);
    setErrorMsg(null);
    setIsCapturing(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
    } catch (err: any) {
      stopCamera();
      setErrorMsg(err?.message || 'Camera permission denied or unavailable. Use photo upload instead.');
    }
  };

  const captureAndAnalyze = async () => {
    if (!videoRef.current || !canvasRef.current) return;
    setLoading(true);
    setErrorMsg(null);
    const context = canvasRef.current.getContext('2d');
    canvasRef.current.width = videoRef.current.videoWidth;
    canvasRef.current.height = videoRef.current.videoHeight;
    context?.drawImage(videoRef.current, 0, 0);
    const base64Image = canvasRef.current.toDataURL('image/jpeg', 0.85).split(',')[1];
    stopCamera();
    try {
      const result = await analyzeSitePhoto(base64Image, 'image/jpeg');
      setVisualAdvice(result);
    } catch (e: any) {
      setErrorMsg(e?.message || 'Visual analysis failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    setErrorMsg(null);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const dataUrl = String(reader.result || '');
        const base64 = dataUrl.split(',')[1];
        const result = await analyzeSitePhoto(base64, file.type || 'image/jpeg');
        setVisualAdvice(result);
      } catch (err: any) {
        setErrorMsg(err?.message || 'Visual analysis failed.');
      } finally {
        setLoading(false);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="flex flex-col h-full bg-slate-50">
      <div className="flex bg-white border-b border-slate-200 overflow-x-auto no-scrollbar">
        {[
          { id: 'thermal', label: 'Thermal', icon: <Zap className="w-3 h-3" /> },
          { id: 'labor', label: 'Estimator', icon: <Clock className="w-3 h-3" /> },
          { id: 'vision', label: 'Vision', icon: <Camera className="w-3 h-3" /> },
          { id: 'library', label: 'Library', icon: <Library className="w-3 h-3" /> }
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => switchTab(tab.id as any)}
            className={`flex-none px-6 flex items-center justify-center gap-2 py-4 text-[10px] font-black uppercase tracking-widest transition-all border-b-4 ${activeTab === tab.id ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-400'}`}
          >
            {tab.icon} {tab.label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-6 pb-32 no-scrollbar">
        {errorMsg && (
          <div className="bg-amber-50 border border-amber-200 rounded-3xl p-4 flex items-start gap-3 text-amber-800 shadow-sm">
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-amber-600" />
            <p className="text-xs font-bold leading-relaxed">{errorMsg}</p>
          </div>
        )}

        {activeTab === 'library' && (
          <div className="space-y-6 animate-in fade-in duration-500">
            <div className="bg-white p-8 rounded-[48px] border border-slate-200 shadow-sm space-y-6">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-indigo-50 rounded-2xl flex items-center justify-center text-indigo-600">
                  <BookOpen className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-slate-900 uppercase tracking-tight leading-none">Standard Library</h3>
                  <p className="text-[9px] text-slate-400 font-bold uppercase tracking-widest mt-1">Authorized Citations: A. Dickason</p>
                </div>
              </div>

              <div className="relative">
                <textarea
                  value={libQuery}
                  onChange={e => setLibQuery(e.target.value)}
                  placeholder="Ask about Dickason's methods, SMACNA miter rules, or MICA take-off standards..."
                  className="w-full h-32 bg-slate-50 border border-slate-200 rounded-3xl p-5 text-sm font-bold text-slate-800 outline-none focus:ring-2 focus:ring-indigo-600 resize-none"
                />
                <div className="absolute bottom-4 right-4 text-indigo-200">
                  <Sparkles className="w-5 h-5" />
                </div>
              </div>

              <button
                onClick={handleLibrarySearch}
                disabled={loading || !libQuery.trim()}
                className="w-full py-5 bg-indigo-600 text-white font-black rounded-[24px] text-[10px] uppercase tracking-widest shadow-xl disabled:opacity-50 active:scale-95 transition-all"
              >
                {loading ? 'Consulting Archives...' : 'Query Technical Manual'}
              </button>
            </div>

            {libResponse && (
              <div className="space-y-4 animate-in slide-in-from-bottom-6">
                <div className="bg-slate-900 p-8 rounded-[48px] text-white shadow-2xl space-y-6 border border-white/5">
                  <div className="flex justify-between items-center">
                    <span className="px-3 py-1 bg-white/10 text-indigo-400 rounded-full text-[8px] font-black uppercase tracking-widest">{libResponse.methodUsed}</span>
                    <Quote className="w-5 h-5 text-white/20" />
                  </div>
                  <p className="text-sm font-bold leading-relaxed">{libResponse.answer}</p>
                  <div className="pt-6 border-t border-white/10">
                    <p className="text-[9px] font-black text-indigo-500 uppercase tracking-widest mb-1">Source Reference</p>
                    <p className="text-[11px] font-black italic">{libResponse.citation}</p>
                  </div>
                </div>
                {libResponse.proTip && (
                  <div className="p-6 bg-emerald-50 rounded-3xl border border-emerald-100 flex gap-4">
                    <Zap className="w-5 h-5 text-emerald-600 shrink-0" />
                    <p className="text-[11px] font-bold text-emerald-800 leading-snug">{libResponse.proTip}</p>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {activeTab === 'thermal' && (
          <div className="space-y-6 animate-in fade-in duration-500">
            <div className="bg-gradient-to-br from-indigo-600 to-violet-700 rounded-[40px] p-8 text-white shadow-xl relative overflow-hidden">
              <div className="absolute top-0 right-0 -mt-6 -mr-6 w-32 h-32 bg-white/10 rounded-full blur-3xl"></div>
              <div className="relative z-10 space-y-4">
                <h3 className="text-xl font-black uppercase tracking-tight">Thermal Advisor</h3>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[9px] font-black uppercase tracking-widest text-indigo-200 mb-1">Pipe Size</label>
                    <select
                      value={selectedPipeSize}
                      onChange={e => setSelectedPipeSize(e.target.value)}
                      style={{ colorScheme: 'dark' }}
                      className="w-full bg-slate-900/90 border border-white/25 rounded-xl p-3 text-white font-bold text-xs outline-none"
                    >
                      {PIPE_SIZES.filter(s => s.ips > 0).map(s => (
                        <option key={s.nominal} value={s.nominal} className="bg-slate-900 text-white">{s.nominal}" NPS</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[9px] font-black uppercase tracking-widest text-indigo-200 mb-1">Material</label>
                    <select
                      value={selectedMaterial}
                      onChange={e => setSelectedMaterial(e.target.value)}
                      style={{ colorScheme: 'dark' }}
                      className="w-full bg-slate-900/90 border border-white/25 rounded-xl p-3 text-white font-bold text-xs outline-none"
                    >
                      {INSULATION_TYPES.map(m => (
                        <option key={m} value={m} className="bg-slate-900 text-white">{m}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="relative">
                  <input
                    type="number"
                    value={temp}
                    onChange={e => setTemp(parseInt(e.target.value, 10) || 0)}
                    className="w-full bg-white/10 border border-white/20 rounded-2xl p-5 text-white font-black outline-none focus:bg-white/20 transition-all"
                    placeholder="Operating Temp (°F)"
                  />
                  <span className="absolute right-5 top-1/2 -translate-y-1/2 font-black text-indigo-200">°F</span>
                </div>
                <button onClick={fetchAdvice} disabled={loading} className="w-full py-5 bg-white text-indigo-600 font-black rounded-2xl text-[10px] uppercase tracking-widest shadow-xl active:scale-95 disabled:opacity-50 transition-all">
                  {loading ? 'Consulting Gemini...' : 'Analyze System'}
                </button>
              </div>
            </div>

            {advice && (
              <div className="grid gap-4 animate-in slide-in-from-bottom-4">
                <InfoCard title="Minimum Thickness" value={advice.recommendedThickness} icon={<Target className="text-cyan-500" />} />
                <InfoCard title="Jacket Material" value={advice.jacketingType} icon={<Shield className="text-indigo-500" />} />
                <div className="bg-white p-6 rounded-[32px] border border-slate-200 shadow-sm space-y-2">
                  <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Expansion & Engineering Logic</h4>
                  <p className="text-xs font-bold text-slate-700 leading-relaxed">{advice.expansionAdvice}</p>
                </div>
                {advice.safetyPrecautions && (
                  <div className="bg-rose-50 p-6 rounded-[32px] border border-rose-200 space-y-2">
                    <div className="flex items-center gap-2 text-rose-600">
                      <ShieldAlert className="w-4 h-4" />
                      <h4 className="text-[10px] font-black uppercase tracking-widest">Safety Precautions</h4>
                    </div>
                    <p className="text-xs font-bold text-rose-900 leading-relaxed">{advice.safetyPrecautions}</p>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {activeTab === 'labor' && (
          <div className="space-y-6 animate-in fade-in duration-500">
            <div className="bg-slate-900 rounded-[40px] p-8 text-white shadow-xl space-y-6">
              <h3 className="text-xl font-black uppercase tracking-tight">Labor Estimator</h3>
              <p className="text-xs text-slate-400 font-bold uppercase tracking-widest">Input project take-off (e.g. 500ft of 8" pipe, 20 elbows) for a man-hour breakdown.</p>
              <textarea
                value={laborInput}
                onChange={e => setLaborInput(e.target.value)}
                className="w-full h-32 bg-slate-800 border border-slate-700 rounded-2xl p-4 text-white font-bold text-sm outline-none resize-none focus:ring-2 focus:ring-indigo-500"
                placeholder="List project quantities..."
              />
              <button onClick={fetchLaborEstimation} disabled={loading || !laborInput.trim()} className="w-full py-5 bg-indigo-600 text-white font-black rounded-2xl text-[10px] uppercase tracking-widest shadow-xl active:scale-95 disabled:opacity-50 transition-all">
                {loading ? 'Calculating Man-Hours...' : 'Generate Estimate'}
              </button>
            </div>

            {laborData && (
              <div className="space-y-4 animate-in slide-in-from-bottom-4">
                <div className="bg-white p-8 rounded-[40px] border border-slate-200 shadow-sm flex justify-between items-center">
                  <div>
                    <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Total Labor Estimate</h4>
                    <p className="text-3xl font-black text-slate-900">{laborData.totalHours} <small className="text-xs font-bold text-slate-400 uppercase">hrs</small></p>
                  </div>
                  <span className="px-3 py-1 bg-indigo-50 text-indigo-600 rounded-full text-[8px] font-black uppercase">{laborData.complexityRating} Complexity</span>
                </div>
                <div className="space-y-3">
                  {(laborData.breakdown || []).map((item: any, i: number) => (
                    <div key={i} className="bg-white p-6 rounded-[32px] border border-slate-200 flex justify-between items-center">
                      <div className="flex-1 pr-4">
                        <h5 className="text-[10px] font-black text-slate-900 uppercase tracking-tight">{item.category}</h5>
                        <p className="text-[10px] font-bold text-slate-500 mt-1">{item.notes}</p>
                      </div>
                      <span className="text-lg font-black text-indigo-600">{item.hours}h</span>
                    </div>
                  ))}
                </div>
                <div className="p-6 bg-indigo-50 rounded-3xl border border-indigo-100">
                  <h5 className="text-[10px] font-black text-indigo-600 uppercase tracking-widest mb-2">Crew Recommendation</h5>
                  <p className="text-xs font-bold text-indigo-800 leading-relaxed">{laborData.crewRecommendation}</p>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'vision' && (
          <div className="space-y-6 animate-in fade-in duration-500">
            <input ref={fileInputRef} type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
            <div className="bg-slate-950 rounded-[40px] overflow-hidden shadow-2xl relative border border-slate-800">
              {!isCapturing && !visualAdvice && (
                <div className="p-10 text-center space-y-5">
                  <div className="w-20 h-20 bg-indigo-600 rounded-[32px] mx-auto flex items-center justify-center shadow-2xl">
                    <Camera className="w-10 h-10 text-white" />
                  </div>
                  <h3 className="text-xl font-black text-white uppercase tracking-tight">Field Visual Scan</h3>
                  <p className="text-slate-500 text-xs font-bold uppercase tracking-widest leading-relaxed px-4">Identify insulation systems and receive take-off recommendations from a site photo.</p>
                  <button onClick={startCamera} disabled={loading} className="w-full py-5 bg-white text-slate-900 font-black rounded-3xl text-[10px] uppercase tracking-widest active:scale-95 transition-all">Launch Camera</button>
                  <button onClick={() => fileInputRef.current?.click()} disabled={loading} className="w-full py-4 bg-white/10 text-white font-black rounded-3xl text-[10px] uppercase tracking-widest flex items-center justify-center gap-2 active:scale-95 transition-all">
                    <Upload className="w-4 h-4" /> {loading ? 'Analyzing Photo...' : 'Upload From Gallery'}
                  </button>
                </div>
              )}

              {isCapturing && (
                <div className="relative aspect-[3/4] bg-black">
                  <video ref={videoRef} playsInline className="w-full h-full object-cover" />
                  <canvas ref={canvasRef} className="hidden" />
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <div className="w-48 h-48 border-2 border-indigo-500/30 rounded-full animate-ping"></div>
                  </div>
                  <div className="absolute bottom-10 left-0 right-0 flex justify-center gap-6 px-10">
                    <button onClick={stopCamera} className="w-16 h-16 bg-white/10 backdrop-blur-xl rounded-full flex items-center justify-center text-white text-2xl">✕</button>
                    <button onClick={captureAndAnalyze} disabled={loading} className="w-20 h-20 bg-white rounded-full flex items-center justify-center shadow-2xl border-4 border-indigo-600 active:scale-90 transition-all">
                      {loading ? <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent animate-spin rounded-full"></div> : <div className="w-8 h-8 bg-rose-500 rounded-full"></div>}
                    </button>
                  </div>
                </div>
              )}

              {visualAdvice && (
                <div className="p-8 space-y-6 animate-in fade-in duration-500">
                  <div className="flex justify-between items-center">
                    <h4 className="text-[10px] font-black text-indigo-400 uppercase tracking-widest">Site Analysis Complete</h4>
                    <button onClick={() => setVisualAdvice(null)} className="text-slate-500 font-black text-[10px] uppercase">Reset</button>
                  </div>
                  <div className="space-y-5">
                    <div className="flex flex-wrap gap-2">
                      {(visualAdvice.identifiedSystems || []).map((s: string, i: number) => (
                        <span key={i} className="px-4 py-2 bg-indigo-600/20 text-indigo-400 text-[9px] font-black rounded-xl border border-indigo-500/20 uppercase">{s}</span>
                      ))}
                    </div>
                    {visualAdvice.observations && (
                      <p className="text-xs font-semibold text-slate-300 leading-relaxed">{visualAdvice.observations}</p>
                    )}
                    <div className="space-y-3">
                      <h5 className="text-[8px] font-black text-slate-500 uppercase tracking-widest">Recommendations</h5>
                      <ul className="space-y-2">
                        {(visualAdvice.recommendations || []).map((r: string, i: number) => (
                          <li key={i} className="text-[11px] font-bold text-slate-300 leading-snug">• {r}</li>
                        ))}
                      </ul>
                    </div>
                    {visualAdvice.safetyWarnings?.[0] && (
                      <div className="bg-rose-500/10 border border-rose-500/20 p-5 rounded-3xl">
                        <p className="text-[10px] font-black text-rose-400 leading-relaxed">{visualAdvice.safetyWarnings[0]}</p>
                      </div>
                    )}
                  </div>
                  <button onClick={() => setVisualAdvice(null)} className="w-full py-5 bg-indigo-600 text-white font-black rounded-3xl text-[10px] uppercase tracking-widest shadow-xl">Scan Another Unit</button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

const InfoCard = ({ title, value, icon }: any) => (
  <div className="bg-white p-6 rounded-[32px] border border-slate-200 shadow-sm flex items-center gap-5">
    <div className="w-14 h-14 bg-slate-50 rounded-2xl flex items-center justify-center text-xl shadow-inner">{icon}</div>
    <div>
      <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{title}</h4>
      <p className="text-base font-black text-slate-900">{value}</p>
    </div>
  </div>
);

export default AdvancedTools;
