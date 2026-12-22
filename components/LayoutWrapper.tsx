import { t } from '../utils/i18n';
import React,{ useEffect,useRef,useState } from 'react';
import { FeatureFlags,Project,SavedItem,Tab,UiThemeMode } from '../types';
import { AppThemeDefinition,APP_THEMES,getPairedOppositeThemeId } from '../utils/appThemes';
import { triggerHaptic } from '../utils/haptics';
import { findMatchingProjectItems } from '../utils/qrLookup';
import { APP_VERSION,ICONS } from '../constants';
import { AdvancedSubToolKey } from '../utils/dashboardConfig';
import {
Home,
Menu,
X,
Activity,
ShieldCheck,
Flame,
Snowflake,
HardHat,
Briefcase,
ChevronDown,
Check,
FolderPlus,
StickyNote,
PackageCheck,
Calculator,
Sun,
Moon,
QrCode,
Camera
} from 'lucide-react';

interface LayoutWrapperProps {
  children: React.ReactNode;
  activeTab: Tab;
  setActiveTab: (tab: Tab, subTool?: AdvancedSubToolKey) => void;
  title: string;
  themeColor?: string;
  uiTheme?: UiThemeMode;
  appTheme?: AppThemeDefinition;
  onToggleUiTheme?: () => void;
  hapticEnabled?: boolean;
  projects?: Project[];
  activeProjectId?: string;
  onSelectActiveProject?: (projectId: string) => void;
  onJumpToItem?: (projectId: string, item: SavedItem) => void;
  features?: Partial<FeatureFlags>;
  settings?: { language?: 'en' | 'fr' | 'es'; workspaceMode?: 'full' | 'field' };
}

const LayoutWrapper: React.FC<LayoutWrapperProps> = ({
  children,
  activeTab,
  setActiveTab,
  title,
  themeColor = '#0f172a',
  uiTheme = 'daylight',
  appTheme = APP_THEMES[0],
  onToggleUiTheme,
  hapticEnabled = true,
  projects = [],
  activeProjectId,
  onSelectActiveProject,
  onJumpToItem,
  features,
  settings,
}) => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isMgmtExpanded, setIsMgmtExpanded] = useState(false);
  const [isProjectPickerOpen, setIsProjectPickerOpen] = useState(false);
  const [isQrLookupOpen, setIsQrLookupOpen] = useState(false);
  const [qrQuery, setQrQuery] = useState('');
  const [qrScanError, setQrScanError] = useState<string | null>(null);
  const [isLiveScanning, setIsLiveScanning] = useState(false);
  const [themeToast, setThemeToast] = useState<string | null>(null);
  const themeToastTimerRef = useRef<number | null>(null);
  const liveVideoRef = useRef<HTMLVideoElement | null>(null);
  const liveStreamRef = useRef<MediaStream | null>(null);
  const scanRafRef = useRef<number | null>(null);
  const qrSessionRef = useRef<number>(0);

  const stopLiveQrScan = () => {
    qrSessionRef.current += 1;
    if (scanRafRef.current) {
      cancelAnimationFrame(scanRafRef.current);
      scanRafRef.current = null;
    }
    if (liveStreamRef.current) {
      liveStreamRef.current.getTracks().forEach((t) => t.stop());
      liveStreamRef.current = null;
    }
    setIsLiveScanning(false);
  };

  useEffect(() => {
    if (!isQrLookupOpen) stopLiveQrScan();
    return () => stopLiveQrScan();
  }, [isQrLookupOpen]);

  useEffect(() => {
    return () => {
      if (themeToastTimerRef.current) window.clearTimeout(themeToastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!isMenuOpen && !isProjectPickerOpen && !isQrLookupOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsMenuOpen(false);
        setIsProjectPickerOpen(false);
        setIsQrLookupOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isMenuOpen, isProjectPickerOpen, isQrLookupOpen]);

  const startLiveQrScan = async () => {
    setQrScanError(null);
    const Detector = (window as any).BarcodeDetector;
    if (!Detector || !navigator.mediaDevices?.getUserMedia) {
      setQrScanError('Live camera viewfinder is unavailable here — use photo snap or type the tag.');
      return;
    }
    const sessionId = ++qrSessionRef.current;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      // Guard against modal closing or unmount while getUserMedia was pending
      if (qrSessionRef.current !== sessionId) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      liveStreamRef.current = stream;
      setIsLiveScanning(true);
      const detector = new Detector({ formats: ['qr_code', 'code_128', 'code_39'] });
      let lastDetectTs = 0;
      scanRafRef.current = requestAnimationFrame(async () => {
        if (qrSessionRef.current !== sessionId) return;
        if (liveVideoRef.current) {
          liveVideoRef.current.srcObject = stream;
          await liveVideoRef.current.play().catch(() => {});
        }
        const tick = async (now: number) => {
          if (qrSessionRef.current !== sessionId || !liveVideoRef.current || !liveStreamRef.current) return;
          if (now - lastDetectTs >= 180) {
            lastDetectTs = now;
            try {
              if (liveVideoRef.current.readyState >= 2) {
                const codes = await detector.detect(liveVideoRef.current);
                if (qrSessionRef.current !== sessionId) return;
                if (codes && codes[0]?.rawValue) {
                  triggerHaptic('success', hapticEnabled);
                  setQrQuery(codes[0].rawValue);
                  stopLiveQrScan();
                  return;
                }
              }
            } catch {}
          }
          scanRafRef.current = requestAnimationFrame(tick);
        };
        scanRafRef.current = requestAnimationFrame(tick);
      });
    } catch {
      stopLiveQrScan();
      setQrScanError('Camera permission denied — use photo snap or type the tag.');
    }
  };

  const qrMatches = qrQuery.trim() ? findMatchingProjectItems(qrQuery, projects) : [];

  const handleScanQrPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setQrScanError(null);
    const Detector = (window as any).BarcodeDetector;
    if (!Detector) {
      setQrScanError('Camera QR decoder unavailable on this browser — type the equipment or line tag below.');
      e.target.value = '';
      return;
    }
    try {
      const detector = new Detector({ formats: ['qr_code', 'code_128', 'code_39'] });
      const bitmap = await createImageBitmap(file);
      const codes = await detector.detect(bitmap);
      if (codes && codes[0]?.rawValue) {
        setQrQuery(codes[0].rawValue);
      } else {
        setQrScanError('No QR code detected in photo — try clearer lighting or type the tag.');
      }
    } catch {
      setQrScanError('Could not scan QR image — type the tag below instead.');
    } finally {
      e.target.value = '';
    }
  };
  const isHome = activeTab === Tab.HOME;

  const activeProjects = projects.filter(p => p.status !== 'archived');
  const activeProject = activeProjects.find(p => p.id === activeProjectId) || activeProjects[0];

  // Primary Tradesman Navigation (top-level)
  const tradesNavItems = [
    { id: Tab.HOME, label: t(settings?.language, 'nav.home'), shortLabel: 'Home', icon: <Home className="w-5 h-5" />, enabled: true },
    { id: Tab.LAYOUT, label: t(settings?.language, 'nav.layouts'), shortLabel: 'Layouts', icon: ICONS.LAYOUT, enabled: features?.layoutLab !== false },
    { id: Tab.INSULATION, label: t(settings?.language, 'nav.takeoff'), shortLabel: 'Take-Off', icon: ICONS.INSULATION, enabled: true },
    { id: Tab.ADVANCED, label: t(settings?.language, 'nav.field'), shortLabel: 'Field', icon: ICONS.ADVANCED, enabled: features?.thermalAi !== false },
    { id: Tab.NOTEPAD, label: t(settings?.language, 'nav.notepad'), shortLabel: 'Notepad', icon: <StickyNote className="w-5 h-5" />, enabled: true },
  ].filter(item => item.enabled);

  // Persistent thumb-reachable 4-tab Tradesman bottom bar (never includes Management)
  const bottomTradesTabs = tradesNavItems.filter(item => item.id !== Tab.HOME);

  const handleNav = (tab: Tab, subTool?: AdvancedSubToolKey) => {
    triggerHaptic('tap', hapticEnabled);
    setActiveTab(tab, subTool);
    setIsMenuOpen(false);
  };

  return (
    <div
      data-app-theme={appTheme.id}
      data-ui-theme={appTheme.mode}
      className="flex flex-col h-[100dvh] w-full bg-slate-950 overflow-hidden relative"
    >
      {/* Sidebar Navigation Drawer */}
      <div
        className={`fixed inset-0 z-[200] transition-opacity duration-300 ${isMenuOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'}`}
      >
        <div
          className="absolute inset-0 bg-slate-950/80 backdrop-blur-md"
          onClick={() => setIsMenuOpen(false)}
        />
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
          className={`absolute inset-y-0 left-0 w-4/5 max-w-xs bg-slate-900 border-r border-white/10 shadow-2xl transition-transform duration-300 ease-out flex flex-col ${isMenuOpen ? 'translate-x-0' : '-translate-x-full'}`}
        >
          <div className="p-5 pb-6 flex justify-between items-start border-b border-white/10 bg-slate-950/50">
            <div className="space-y-1">
              <h2 className="text-xl font-black text-white tracking-tight uppercase leading-none">
                INSULATION <span className="text-orange-500">PRO</span>
              </h2>
              <div className="flex items-center gap-2">
                <HardHat className="w-3.5 h-3.5 text-slate-400" />
                <p className="text-[11px] font-bold text-slate-400 tracking-wide">Heat &amp; Frost v{APP_VERSION}</p>
              </div>
            </div>
            <button type="button" aria-label="Close navigation menu" onClick={() => setIsMenuOpen(false)} className="w-11 h-11 bg-white/5 rounded-xl text-slate-300 flex items-center justify-center">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-1.5 no-scrollbar">
            <p className="px-2 pb-1 text-[11px] font-black uppercase tracking-wider text-orange-400">
              Tradesman Tools
            </p>
            {tradesNavItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleNav(item.id)}
                  className={`w-full min-h-[48px] flex items-center justify-between px-4 py-3 rounded-xl transition-all duration-200 group ${isActive ? 'bg-orange-600 text-white shadow-lg shadow-orange-900/40' : 'text-slate-300 hover:bg-white/5'}`}
                >
                  <div className="flex items-center gap-3.5">
                    <div className={`${isActive ? 'text-white' : 'text-slate-400 group-hover:text-orange-400'}`}>
                      {item.icon}
                    </div>
                    <span className="text-xs font-bold tracking-wide">{item.label}</span>
                  </div>
                  {isActive && <div className="w-2 h-2 bg-white rounded-full" />}
                </button>
              );
            })}

            {/* Management & Estimating Accordion (Buried One Level Below) */}
            <div className="pt-3 mt-3 border-t border-white/10 space-y-1.5">
              <button
                type="button"
                onClick={() => setIsMgmtExpanded((v) => !v)}
                className="w-full min-h-[48px] flex items-center justify-between px-4 py-3 rounded-xl bg-white/5 hover:bg-white/10 text-slate-200 transition-all"
              >
                <div className="flex items-center gap-3">
                  <Briefcase className="w-4 h-4 text-indigo-400" />
                  <span className="text-xs font-bold tracking-wide">Management &amp; PM</span>
                </div>
                <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${isMgmtExpanded ? 'rotate-180' : ''}`} />
              </button>

              {isMgmtExpanded && (
                <div className="pl-2 space-y-1 animate-in fade-in">
                  <button
                    type="button"
                    onClick={() => handleNav(Tab.PROJECTS)}
                    className={`w-full min-h-[44px] flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-all ${activeTab === Tab.PROJECTS ? 'bg-indigo-600 text-white' : 'text-slate-300 hover:bg-white/5'}`}
                  >
                    {ICONS.PROJECTS}
                    <span className="text-xs font-bold">Projects &amp; BOM</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNav(Tab.ADVANCED, 'receiving')}
                    className="w-full min-h-[44px] flex items-center gap-3 px-3 py-2.5 rounded-xl text-left text-slate-300 hover:bg-white/5 transition-all"
                  >
                    <PackageCheck className="w-4 h-4 text-cyan-400" />
                    <span className="text-xs font-bold">Material Receiving</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNav(Tab.ADVANCED, 'labor')}
                    className="w-full min-h-[44px] flex items-center gap-3 px-3 py-2.5 rounded-xl text-left text-slate-300 hover:bg-white/5 transition-all"
                  >
                    <Calculator className="w-4 h-4 text-amber-400" />
                    <span className="text-xs font-bold">Labor &amp; Estimating</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNav(Tab.SETTINGS)}
                    className={`w-full min-h-[44px] flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-all ${activeTab === Tab.SETTINGS ? 'bg-indigo-600 text-white' : 'text-slate-300 hover:bg-white/5'}`}
                  >
                    {ICONS.SETTINGS}
                    <span className="text-xs font-bold">Settings &amp; Dashboard</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="p-4 bg-slate-950/50 border-t border-white/10 space-y-3">
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-400">
              <div className="flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5 text-orange-500" />
                <span>High Temp</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Snowflake className="w-3.5 h-3.5 text-blue-400" />
                <span>Cryo</span>
              </div>
            </div>
            <div className="bg-white/5 px-3.5 py-2.5 rounded-xl border border-white/5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-500" />
                <span className="text-[11px] font-bold text-slate-300">MICA Standards</span>
              </div>
              <Activity className="w-3.5 h-3.5 text-orange-500 opacity-60" />
            </div>
          </div>
        </div>
      </div>

      {/* Active Project Switcher Modal */}
      {isProjectPickerOpen && (
        <div
          className="fixed inset-0 z-[220] bg-slate-950/80 backdrop-blur-md flex items-end sm:items-center justify-center p-4"
          onClick={() => setIsProjectPickerOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Active Job selector"
            className="bg-slate-900 w-full max-w-sm rounded-2xl border border-white/10 p-5 space-y-4 shadow-2xl animate-in slide-in-from-bottom-10"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-black text-white uppercase tracking-wider">Active Job</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Auto-saves drafts &amp; one-tap logs go here
                </p>
              </div>
              <button
                type="button"
                aria-label="Close Active Job modal"
                onClick={() => setIsProjectPickerOpen(false)}
                className="w-11 h-11 rounded-xl bg-white/5 text-slate-300 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 max-h-64 overflow-y-auto no-scrollbar">
              {activeProjects.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-6 font-bold">
                  No active jobs yet
                </p>
              ) : (
                activeProjects.map((proj) => {
                  const isCurrent = proj.id === activeProject?.id;
                  return (
                    <button
                      key={proj.id}
                      onClick={() => {
                        onSelectActiveProject?.(proj.id);
                        setIsProjectPickerOpen(false);
                      }}
                      className={`w-full text-left p-3.5 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                        isCurrent
                          ? 'bg-emerald-500/15 border-emerald-500/40 text-white'
                          : 'bg-slate-800/70 border-white/5 text-slate-300 hover:border-white/20'
                      }`}
                    >
                      <div className="overflow-hidden">
                        <p className="text-xs font-black truncate">{proj.name}</p>
                        <p className="text-[11px] text-slate-400 truncate mt-0.5">
                          {proj.client} • {proj.items.length} {proj.items.length === 1 ? 'item' : 'items'}
                          {proj.specPreset?.thickness ? ` • ${proj.specPreset.thickness}" spec` : ''}
                        </p>
                      </div>
                      {isCurrent && (
                        <span className="w-7 h-7 rounded-lg bg-emerald-500 text-slate-950 flex items-center justify-center shrink-0">
                          <Check className="w-4 h-4" />
                        </span>
                      )}
                    </button>
                  );
                })
              )}
            </div>

            <button
              onClick={() => {
                setIsProjectPickerOpen(false);
                setActiveTab(Tab.PROJECTS);
              }}
              className="w-full min-h-[46px] py-3 rounded-xl bg-indigo-600 text-white text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 active:scale-95 transition-all"
            >
              <FolderPlus className="w-4 h-4" /> Open Management / Jobs
            </button>
          </div>
        </div>
      )}

      {/* QR Sticker & Equipment Tag Quick-Jump Modal */}
      {isQrLookupOpen && (
        <div
          className="fixed inset-0 z-[225] bg-slate-950/80 backdrop-blur-md flex items-end sm:items-center justify-center p-4"
          onClick={() => setIsQrLookupOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="QR Sticker and Equipment Tag Jump"
            className="bg-slate-900 w-full max-w-sm rounded-2xl border border-white/10 p-5 space-y-4 shadow-2xl animate-in slide-in-from-bottom-10"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-black text-white uppercase tracking-wider">QR Sticker / Tag Jump</h3>
                <p className="text-xs text-slate-400 mt-0.5">Scan a field sticker or type a line/valve tag</p>
              </div>
              <button
                type="button"
                aria-label="Close QR lookup modal"
                onClick={() => setIsQrLookupOpen(false)}
                className="w-11 h-11 rounded-xl bg-white/5 text-slate-300 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={qrQuery}
                onChange={(e) => setQrQuery(e.target.value)}
                placeholder='Tag or code (e.g. FV-201, 6" Steam)'
                className="flex-1 h-11 bg-slate-800 border border-white/10 rounded-xl px-3 text-xs font-bold text-white outline-none focus:border-orange-500"
              />
              <label className="w-11 h-11 rounded-xl bg-orange-600 text-white flex items-center justify-center cursor-pointer active:scale-95 transition-all shrink-0" title="Scan QR via Camera">
                <Camera className="w-4 h-4" />
                <input type="file" accept="image/*" capture="environment" onChange={handleScanQrPhoto} className="hidden" />
              </label>
            </div>

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={isLiveScanning ? stopLiveQrScan : startLiveQrScan}
                className={`flex-1 min-h-[40px] rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                  isLiveScanning
                    ? 'bg-rose-600 text-white'
                    : 'bg-slate-800 border border-white/10 text-cyan-300'
                }`}
              >
                <QrCode className="w-4 h-4" />
                {isLiveScanning ? 'Stop Live Camera' : 'Live Camera Viewfinder'}
              </button>
            </div>
            {isLiveScanning && (
              <div className="rounded-xl overflow-hidden border border-orange-500/40 bg-black relative">
                <video ref={liveVideoRef} playsInline muted className="w-full h-44 object-cover" />
                <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                  <div className="w-28 h-28 border-2 border-orange-400 rounded-xl shadow-[0_0_0_999px_rgba(0,0,0,0.35)]" />
                </div>
              </div>
            )}
            {qrScanError && <p className="text-xs text-amber-300">{qrScanError}</p>}

            <div className="space-y-2 max-h-60 overflow-y-auto no-scrollbar">
              {qrQuery.trim() && qrMatches.length === 0 && (
                <p className="text-xs text-slate-400 text-center py-4">No matching saved items found.</p>
              )}
              {qrMatches.map((m) => (
                <button
                  key={`${m.project.id}-${m.item.id}`}
                  type="button"
                  onClick={() => {
                    onJumpToItem?.(m.project.id, m.item);
                    setIsQrLookupOpen(false);
                  }}
                  className="w-full text-left p-3 rounded-xl bg-slate-800/80 hover:bg-slate-800 border border-white/10 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-black text-white truncate">{m.item.name}</p>
                    <p className="text-[11px] text-slate-400 truncate">{m.project.name} • {m.item.type}</p>
                  </div>
                  <span className="px-2 py-0.5 rounded-lg bg-orange-500/20 text-orange-300 text-[11px] font-bold shrink-0">
                    Open
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Main Header */}
      <header
        data-ip-header="true"
        data-home={isHome ? "true" : undefined}
        style={!isHome ? { backgroundColor: appTheme.statusBarColor || themeColor } : undefined}
        className={`shrink-0 z-50 transition-all duration-300 pt-[env(safe-area-inset-top)] ${isHome ? 'bg-slate-950/0 absolute top-0 left-0 right-0' : 'text-white border-b border-white/10 shadow-lg'}`}
      >
        <div className="w-full max-w-3xl mx-auto flex items-center justify-between gap-1.5 sm:gap-2 px-2.5 sm:px-6 py-2">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <button
              onClick={() => setIsMenuOpen(true)}
              aria-label="Open navigation menu"
              className={`w-11 h-11 shrink-0 rounded-xl flex items-center justify-center active:scale-90 transition-all border ${isHome ? 'bg-white/10 border-white/15 text-white backdrop-blur-md' : 'bg-white/10 border-white/10 text-slate-100'}`}
            >
              <Menu className="w-5 h-5" />
            </button>
            {!isHome && (
              <button
                type="button"
                onClick={() => handleNav(Tab.HOME)}
                aria-label="Return to Home"
                title="Tap to return to Home"
                className="min-w-0 flex-1 text-left rounded-lg px-1 py-0.5 hover:bg-white/5 active:scale-[0.98] transition-all"
              >
                <h1 className="text-sm sm:text-base font-black tracking-tight leading-tight truncate text-white">{title}</h1>
                <p className="hidden sm:block text-[11px] text-orange-400 font-semibold mt-0.5 truncate">Heat &amp; Frost Trade Utility</p>
              </button>
            )}
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {onJumpToItem && (
              <button
                type="button"
                onClick={() => { setQrQuery(''); setQrScanError(null); setIsQrLookupOpen(true); }}
                title="Scan QR Sticker or Jump by Tag"
                aria-label="Scan QR Sticker or Jump by Tag"
                className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-slate-100 flex items-center justify-center active:scale-95 transition-all"
              >
                <QrCode className="w-4 h-4 text-orange-400" />
              </button>
            )}
            {onToggleUiTheme && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('tap', hapticEnabled);
                  onToggleUiTheme();
                  const nextId = getPairedOppositeThemeId(appTheme.id);
                  const next = APP_THEMES.find((t) => t.id === nextId) || APP_THEMES[0];
                  setThemeToast(`${next.name} • ${next.mode === 'daylight' ? 'Daylight' : 'Dark'}`);
                  if (themeToastTimerRef.current) window.clearTimeout(themeToastTimerRef.current);
                  themeToastTimerRef.current = window.setTimeout(() => setThemeToast(null), 1600);
                }}
                title={`Theme: ${appTheme.name} (tap to toggle Daylight / Dark)`}
                aria-label="Toggle Daylight or Dark theme"
                className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-slate-100 flex items-center justify-center active:scale-95 transition-all"
              >
                {uiTheme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-cyan-300" />}
              </button>
            )}
            {!isHome && (
              <button
                type="button"
                onClick={() => setIsProjectPickerOpen(true)}
                title="Switch Active Job"
                className="max-w-[130px] sm:max-w-[220px] min-h-[40px] sm:min-h-[44px] flex items-center gap-1.5 px-2 sm:px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 active:scale-95 transition-all shrink-0"
              >
                <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
                <span className="text-xs font-bold text-white truncate">
                  {activeProject ? activeProject.name : 'No Job'}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-300 shrink-0" />
              </button>
            )}
          </div>
        </div>
      </header>

      {themeToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-16 left-1/2 -translate-x-1/2 z-[240] px-3.5 py-2 rounded-full bg-slate-900/95 border border-white/15 shadow-2xl flex items-center gap-2 pointer-events-none animate-in fade-in"
        >
          <span
            className="w-2.5 h-2.5 rounded-full shrink-0"
            style={{ backgroundColor: appTheme.swatches[1] }}
          />
          <span className="text-xs font-black tracking-wide text-white whitespace-nowrap">{themeToast}</span>
        </div>
      )}
      <main className="flex-1 overflow-y-auto bg-slate-950 no-scrollbar relative">
        <div className="w-full max-w-3xl mx-auto min-h-full h-full">
          {children}
        </div>
      </main>

      {/* One-Handed Persistent Tradesman Bottom Navigation Bar */}
      {!isHome && (
        <nav
          aria-label="Tradesman quick navigation"
          className="shrink-0 z-50 bg-slate-950/95 backdrop-blur-md border-t border-white/10 pb-[env(safe-area-inset-bottom)]"
        >
          <div
            style={{ gridTemplateColumns: `repeat(${bottomTradesTabs.length}, minmax(0, 1fr))` }}
            className="w-full max-w-3xl mx-auto grid px-1.5 py-1 gap-1"
          >
            {bottomTradesTabs.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  className={`min-h-[52px] rounded-xl flex flex-col items-center justify-center gap-1 px-1 py-1.5 transition-all active:scale-95 ${
                    isActive
                      ? 'ip-accent-pill border'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  <span className={isActive ? '' : 'text-slate-400'}>{item.icon}</span>
                  <span className="text-[11px] font-bold leading-none truncate">{item.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
};

export default LayoutWrapper;