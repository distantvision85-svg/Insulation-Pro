
import React from 'react';
import { AppSettings } from '../../types';

interface SettingsViewProps {
  settings: AppSettings;
  setSettings: (settings: AppSettings) => void;
}

const SettingsView: React.FC<SettingsViewProps> = ({ settings, setSettings }) => {
  return (
    <div className="p-4 space-y-6">
      <section className="space-y-4">
        <h2 className="text-sm font-bold text-slate-400 uppercase tracking-widest px-1">Unit Preferences</h2>
        <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100 overflow-hidden shadow-sm">
          <div className="p-4 flex justify-between items-center">
            <span className="font-medium text-slate-700">Unit System</span>
            <div className="flex bg-slate-100 p-1 rounded-lg">
              <button 
                onClick={() => setSettings({...settings, unitSystem: 'imperial'})}
                className={`px-3 py-1.5 text-xs font-bold rounded-md transition-all ${settings.unitSystem === 'imperial' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-400'}`}
              >
                Imperial
              </button>
              <button 
                onClick={() => setSettings({...settings, unitSystem: 'metric'})}
                className={`px-3 py-1.5 text-xs font-bold rounded-md transition-all ${settings.unitSystem === 'metric' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-400'}`}
              >
                Metric
              </button>
            </div>
          </div>
          <div className="p-4 flex justify-between items-center">
            <span className="font-medium text-slate-700">Display Precision</span>
            <select 
              value={settings.precision}
              onChange={(e) => setSettings({...settings, precision: parseInt(e.target.value)})}
              className="bg-slate-50 border border-slate-200 rounded px-2 py-1 text-sm outline-none"
            >
              <option value={2}>0.00</option>
              <option value={3}>0.000</option>
              <option value={4}>0.0000</option>
            </select>
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-sm font-bold text-slate-400 uppercase tracking-widest px-1">Interface Customization</h2>
        <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100 overflow-hidden shadow-sm">
          <div className="p-4 flex justify-between items-center">
            <span className="font-medium text-slate-700">Show Grid Lines</span>
            <button 
              onClick={() => setSettings({...settings, showGrid: !settings.showGrid})}
              className={`w-12 h-6 rounded-full transition-colors relative ${settings.showGrid ? 'bg-indigo-600' : 'bg-slate-300'}`}
            >
              <div className={`absolute top-1 left-1 w-4 h-4 bg-white rounded-full transition-transform ${settings.showGrid ? 'translate-x-6' : 'translate-x-0'}`} />
            </button>
          </div>
          <div className="p-4 flex justify-between items-center">
            <span className="font-medium text-slate-700">Theme Base Color</span>
            <div className="flex gap-2">
              {['#0f172a', '#4338ca', '#b91c1c', '#065f46'].map(color => (
                <button 
                  key={color}
                  onClick={() => setSettings({...settings, themeColor: color})}
                  className={`w-6 h-6 rounded-full border-2 transition-transform ${settings.themeColor === color ? 'border-indigo-400 scale-125' : 'border-transparent'}`}
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>
          </div>
        </div>
      </section>

      <div className="mt-12 text-center space-y-2">
        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">InsulMaster Pro v1.2.4</p>
        <p className="text-[10px] text-slate-400 uppercase tracking-widest">© 2024 Industrial Systems Group</p>
      </div>
    </div>
  );
};

export default SettingsView;
