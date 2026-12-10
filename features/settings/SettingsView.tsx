import React, { useState } from 'react';
import { AppSettings } from '../../types';
import {
  hasProxyAuth,
  setProxyAuth,
  clearProxyAuth,
  testProxyConnection
} from '../../services/geminiService';
import { ShieldCheck, KeyRound, CheckCircle2, AlertTriangle, Trash2, Wifi } from 'lucide-react';

interface SettingsViewProps {
  settings: AppSettings;
  setSettings: (settings: AppSettings) => void;
}

const SettingsView: React.FC<SettingsViewProps> = ({ settings, setSettings }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [savedAuth, setSavedAuth] = useState<boolean>(() => hasProxyAuth());
  const [testing, setTesting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const handleSaveAuth = () => {
    if (!username.trim() || !password) return;
    setProxyAuth(username, password);
    setSavedAuth(true);
    setPassword('');
    setStatusMsg({ ok: true, text: 'Credentials saved locally in browser storage.' });
  };

  const handleClearAuth = () => {
    clearProxyAuth();
    setSavedAuth(false);
    setUsername('');
    setPassword('');
    setStatusMsg({ ok: false, text: 'Stored proxy credentials cleared.' });
  };

  const handleTest = async () => {
    setTesting(true);
    setStatusMsg(null);
    const res = await testProxyConnection();
    setStatusMsg({ ok: res.ok, text: res.message });
    setTesting(false);
  };

  return (
    <div className="p-4 space-y-6 pb-24">
      <section className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-xs font-black text-slate-400 uppercase tracking-widest">Cloud Run AI Proxy Auth</h2>
          <span className={`px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-widest ${savedAuth ? 'bg-emerald-500/15 text-emerald-400' : 'bg-amber-500/15 text-amber-400'}`}>
            {savedAuth ? 'Configured' : 'Not Set'}
          </span>
        </div>
        <div className="bg-slate-900 rounded-3xl border border-white/10 p-5 space-y-4 shadow-xl">
          <div className="flex items-center gap-3 text-slate-300">
            <KeyRound className="w-4 h-4 text-orange-400 shrink-0" />
            <p className="text-[11px] font-semibold leading-snug text-slate-400">
              AI tools authenticate to your shared Cloud Run proxy via Basic Auth stored only on this device.
            </p>
          </div>
          <div className="space-y-3">
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Cloud Run Username"
              autoComplete="username"
              className="w-full bg-slate-800 border border-white/10 rounded-xl px-4 py-3 text-sm font-bold text-white placeholder:text-slate-500 outline-none focus:border-orange-500"
            />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Cloud Run Password"
              autoComplete="current-password"
              className="w-full bg-slate-800 border border-white/10 rounded-xl px-4 py-3 text-sm font-bold text-white placeholder:text-slate-500 outline-none focus:border-orange-500"
            />
          </div>
          <div className="flex gap-2">
            <button
              onClick={handleSaveAuth}
              disabled={!username.trim() || !password}
              className="flex-1 py-3 bg-orange-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest disabled:opacity-40 active:scale-95 transition-all"
            >
              Save Credentials
            </button>
            <button
              onClick={handleTest}
              disabled={testing}
              className="px-4 py-3 bg-slate-800 border border-white/10 text-slate-200 rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center gap-1.5 active:scale-95 transition-all disabled:opacity-50"
            >
              <Wifi className="w-3.5 h-3.5" /> {testing ? 'Testing...' : 'Test'}
            </button>
            {savedAuth && (
              <button
                onClick={handleClearAuth}
                aria-label="Clear saved credentials"
                className="px-3 py-3 bg-rose-500/15 border border-rose-500/30 text-rose-400 rounded-xl active:scale-95 transition-all"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
          {statusMsg && (
            <div className={`p-3 rounded-xl border text-[11px] font-bold flex items-start gap-2 ${statusMsg.ok ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300' : 'bg-amber-500/10 border-amber-500/30 text-amber-300'}`}>
              {statusMsg.ok ? <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" /> : <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />}
              <span>{statusMsg.text}</span>
            </div>
          )}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-xs font-black text-slate-400 uppercase tracking-widest px-1">Unit Preferences</h2>
        <div className="bg-slate-900 rounded-3xl border border-white/10 divide-y divide-white/5 overflow-hidden shadow-xl">
          <div className="p-4 flex justify-between items-center">
            <span className="font-bold text-sm text-slate-200">Unit System</span>
            <div className="flex bg-slate-800 p-1 rounded-xl">
              <button
                onClick={() => setSettings({ ...settings, unitSystem: 'imperial' })}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${settings.unitSystem === 'imperial' ? 'bg-orange-600 text-white shadow-sm' : 'text-slate-400'}`}
              >
                Imperial
              </button>
              <button
                onClick={() => setSettings({ ...settings, unitSystem: 'metric' })}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${settings.unitSystem === 'metric' ? 'bg-orange-600 text-white shadow-sm' : 'text-slate-400'}`}
              >
                Metric
              </button>
            </div>
          </div>
          <div className="p-4 flex justify-between items-center">
            <span className="font-bold text-sm text-slate-200">Display Precision</span>
            <select
              value={settings.precision}
              onChange={(e) => setSettings({ ...settings, precision: parseInt(e.target.value, 10) })}
              className="bg-slate-800 border border-white/10 text-white rounded-xl px-3 py-1.5 text-sm font-bold outline-none"
            >
              <option value={2}>0.00</option>
              <option value={3}>0.000</option>
              <option value={4}>0.0000</option>
            </select>
          </div>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-xs font-black text-slate-400 uppercase tracking-widest px-1">Interface Customization</h2>
        <div className="bg-slate-900 rounded-3xl border border-white/10 divide-y divide-white/5 overflow-hidden shadow-xl">
          <div className="p-4 flex justify-between items-center">
            <span className="font-bold text-sm text-slate-200">Show Drafting Grid</span>
            <button
              onClick={() => setSettings({ ...settings, showGrid: !settings.showGrid })}
              className={`w-12 h-6 rounded-full transition-colors relative ${settings.showGrid ? 'bg-orange-600' : 'bg-slate-700'}`}
            >
              <div className={`absolute top-1 left-1 w-4 h-4 bg-white rounded-full transition-transform ${settings.showGrid ? 'translate-x-6' : 'translate-x-0'}`} />
            </button>
          </div>
          <div className="p-4 flex justify-between items-center">
            <span className="font-bold text-sm text-slate-200">Haptic Feedback</span>
            <button
              onClick={() => setSettings({ ...settings, hapticFeedback: !settings.hapticFeedback })}
              className={`w-12 h-6 rounded-full transition-colors relative ${settings.hapticFeedback ? 'bg-orange-600' : 'bg-slate-700'}`}
            >
              <div className={`absolute top-1 left-1 w-4 h-4 bg-white rounded-full transition-transform ${settings.hapticFeedback ? 'translate-x-6' : 'translate-x-0'}`} />
            </button>
          </div>
          <div className="p-4 flex justify-between items-center">
            <span className="font-bold text-sm text-slate-200">Header Accent</span>
            <div className="flex gap-2">
              {['#0f172a', '#4338ca', '#b91c1c', '#065f46'].map(color => (
                <button
                  key={color}
                  onClick={() => setSettings({ ...settings, themeColor: color })}
                  className={`w-6 h-6 rounded-full border-2 transition-transform ${settings.themeColor === color ? 'border-orange-400 scale-125' : 'border-white/20'}`}
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>
          </div>
        </div>
      </section>

      <div className="pt-4 text-center space-y-1.5">
        <div className="inline-flex items-center gap-1.5 text-emerald-400">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span className="text-[10px] font-black uppercase tracking-widest">Insulation Pro v2.6.0</span>
        </div>
        <p className="text-[10px] text-slate-500 uppercase tracking-widest">SMACNA / MICA / ASTM C585 Field Utility</p>
      </div>
    </div>
  );
};

export default SettingsView;
