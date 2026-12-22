import { AppSettings } from '../types';
import {
  FlowingTempDropResult,
  FreezeTimeResult,
  MultiLayerThermalResult,
  SpecMatrixRow,
  ThermalEconomicsResult,
  ThermalInput,
  ThermalResult,
} from './thermalCalc';
import { BTU_FT_TO_W_M, formatNominalDisplay, formatThicknessDisplay, fToC } from './units';

function esc(v: unknown): string {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export interface ThermalReportPayload {
  projectName?: string;
  pipeNominal: string;
  input: ThermalInput;
  result: ThermalResult;
  multiLayer?: MultiLayerThermalResult | null;
  outerLayerDesc?: string;
  freeze?: FreezeTimeResult | null;
  flowing?: FlowingTempDropResult | null;
  flowRateGpm?: number;
  pipeLengthFt?: number;
  economics?: ThermalEconomicsResult | null;
  settings: AppSettings;
}

export function buildThermalReportHtml(p: ThermalReportPayload): string {
  const isImp = p.settings.unitSystem === 'imperial';
  const fmtT = (f: number) => (isImp ? `${f.toFixed(1)} °F` : `${fToC(f).toFixed(1)} °C`);
  const fmtQ = (q: number) =>
    isImp ? `${Math.abs(q).toFixed(1)} BTU/h·ft` : `${(Math.abs(q) * BTU_FT_TO_W_M).toFixed(1)} W/m`;
  const fmtWind = (mph: number) => (isImp ? `${mph} mph` : `${Math.round(mph * 1.60934)} km/h`);
  const pass = p.result.isHotService ? p.result.personnelProtectionOk : p.result.condensationControlOk;

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>ASTM C680 Thermal Calculation Report — ${esc(p.pipeNominal)}"</title>
<style>
  @page { size: letter portrait; margin: 0.55in; }
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0f172a; margin: 0; font-size: 12px; line-height: 1.45; }
  .hdr { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 3px solid #0f172a; padding-bottom: 10px; margin-bottom: 14px; }
  .hdr h1 { margin: 0; font-size: 18px; letter-spacing: -0.02em; text-transform: uppercase; }
  .hdr .sub { font-size: 11px; color: #475569; font-weight: 700; text-transform: uppercase; margin-top: 2px; }
  .badge { padding: 5px 10px; border-radius: 6px; font-weight: 800; font-size: 11px; text-transform: uppercase; }
  .pass { background: #dcfce7; color: #166534; border: 1px solid #86efac; }
  .fail { background: #fee2e2; color: #991b1b; border: 1px solid #fca5a5; }
  .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; margin-bottom: 14px; }
  .card { border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px 12px; background: #f8fafc; }
  .card h2 { margin: 0 0 6px; font-size: 11px; text-transform: uppercase; color: #475569; letter-spacing: 0.06em; }
  table { width: 100%; border-collapse: collapse; margin-top: 4px; }
  td, th { padding: 5px 6px; border-bottom: 1px solid #e2e8f0; text-align: left; font-size: 11.5px; }
  th { font-size: 10px; text-transform: uppercase; color: #475569; background: #f1f5f9; }
  .val { text-align: right; font-weight: 700; font-variant-numeric: tabular-nums; }
  .kpi { font-size: 20px; font-weight: 900; color: #0f172a; }
  .foot { margin-top: 16px; border-top: 1px solid #cbd5e1; padding-top: 8px; font-size: 10px; color: #64748b; display: flex; justify-content: space-between; }
  @media print { .noprint { display: none; } }
</style>
</head>
<body>
  <div class="noprint" style="background:#0f172a;color:#fff;padding:8px 14px;display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
    <strong>Insulation Pro — ASTM C680 Submittal Sheet</strong>
    <button onclick="window.print()" style="background:#ea580c;color:#fff;border:none;padding:6px 14px;border-radius:6px;font-weight:800;cursor:pointer;">Print / Save PDF</button>
  </div>

  <div class="hdr">
    <div>
      <h1>ASTM C680 Thermal Calculation Sheet</h1>
      <div class="sub">${esc(p.projectName || 'Field Engineering Submittal')} • ${esc(formatNominalDisplay(p.pipeNominal, p.settings.unitSystem))} Pipe • ${esc(p.input.insulationType)}</div>
    </div>
    <div class="badge ${pass ? 'pass' : 'fail'}">
      ${p.result.isHotService ? (pass ? '140°F Burn Protection: PASS' : 'Burn Risk: Exceeds 140°F') : (pass ? 'Condensation Control: PASS' : 'Condensation Risk')}
    </div>
  </div>

  <div class="grid">
    <div class="card">
      <h2>Design Basis & Inputs</h2>
      <table>
        <tr><td>Pipe Size / OD</td><td class="val">${esc(formatNominalDisplay(p.pipeNominal, p.settings.unitSystem))} (${p.input.pipeOD.toFixed(3)}")</td></tr>
        <tr><td>Insulation Material</td><td class="val">${esc(p.input.insulationType)}</td></tr>
        <tr><td>Insulation Thickness</td><td class="val">${esc(formatThicknessDisplay(p.input.thickness, p.settings.unitSystem, p.settings.imperialDisplay))}</td></tr>
        <tr><td>Operating Temperature</td><td class="val">${esc(fmtT(p.input.processTempF))}</td></tr>
        <tr><td>Ambient / RH / Wind</td><td class="val">${esc(fmtT(p.input.ambientTempF))} • ${p.input.relativeHumidity}% • ${esc(fmtWind(p.input.windSpeedMph))}</td></tr>
      </table>
    </div>
    <div class="card">
      <h2>Thermal Performance Results</h2>
      <table>
        <tr><td>Jacket Surface Temp</td><td class="val">${esc(fmtT(p.result.surfaceTempF))}</td></tr>
        <tr><td>${p.result.isHotService ? 'Linear Heat Loss' : 'Linear Heat Gain'}</td><td class="val">${esc(fmtQ(p.result.heatFluxBtuHrFt))}</td></tr>
        <tr><td>Mean Thermal k-Value</td><td class="val">${p.result.kValue.toFixed(3)} BTU·in/h·ft²·°F</td></tr>
        <tr><td>Ambient Dew Point</td><td class="val">${esc(fmtT(p.result.dewPointF))}</td></tr>
        <tr><td>Min Passing Thickness</td><td class="val">${p.result.exceedsMaxSweep ? '> 6.0"' : esc(formatThicknessDisplay(p.result.recommendedMinThickness, p.settings.unitSystem, p.settings.imperialDisplay))}</td></tr>
      </table>
    </div>
  </div>

  ${p.multiLayer ? `
  <div class="card" style="margin-bottom:12px;">
    <h2>Dual-Layer Interface Verification (${esc(p.outerLayerDesc || 'Outer Layer')})</h2>
    <table>
      <tr><td>Layer Interface Temperature</td><td class="val">${esc(fmtT(p.multiLayer.interfaceTempF))}</td></tr>
      <tr><td>Outer Layer Max Service Temp</td><td class="val">${esc(fmtT(p.multiLayer.outerMaxServiceTempF))}</td></tr>
      <tr><td>Dual-Layer Surface Temp</td><td class="val">${esc(fmtT(p.multiLayer.surfaceTempF))}</td></tr>
      <tr><td>Interface Status</td><td class="val">${p.multiLayer.interfaceTempOk ? 'PASS (Within Limit)' : 'FAIL (Exceeds Outer Limit)'}</td></tr>
    </table>
  </div>` : ''}

  ${p.freeze?.applicable || p.flowing ? `
  <div class="grid">
    ${p.freeze?.applicable ? `
    <div class="card">
      <h2>Stationary Water Freeze Protection</h2>
      <table>
        <tr><td>Time to Reach 32°F (0°C)</td><td class="val">${p.freeze.hoursTo32F.toFixed(1)} hrs</td></tr>
        <tr><td>Est. 50% Ice Plug Time</td><td class="val">${p.freeze.hoursToSolidFreeze.toFixed(1)} hrs</td></tr>
        <tr><td>Freeze Risk Rating</td><td class="val">${esc(p.freeze.freezeRisk.toUpperCase())}</td></tr>
      </table>
    </div>` : ''}
    ${p.flowing ? `
    <div class="card">
      <h2>Flowing Media Temperature Drop (${p.flowRateGpm ?? 0} GPM • ${p.pipeLengthFt ?? 0} ft)</h2>
      <table>
        <tr><td>Temperature Drop (ΔT)</td><td class="val">${isImp ? `${p.flowing.tempDropF.toFixed(2)} °F` : `${(p.flowing.tempDropF * 5 / 9).toFixed(2)} °C`}</td></tr>
        <tr><td>Estimated Outlet Temp</td><td class="val">${esc(fmtT(p.flowing.outletTempF))}</td></tr>
        <tr><td>Total Run Heat Loss</td><td class="val">${Math.abs(p.flowing.totalHeatLossBtuHr).toFixed(0)} BTU/h</td></tr>
      </table>
    </div>` : ''}
  </div>` : ''}

  ${p.economics ? `
  <div class="card">
    <h2>Economic Payback & Avoided Emissions (${p.pipeLengthFt ?? 100} ft Run • 8,760 hrs/yr)</h2>
    <table>
      <tr><td>Bare Pipe vs. Insulated Loss</td><td class="val">${esc(fmtQ(p.economics.bareHeatFluxBtuHrFt))} → ${esc(fmtQ(p.economics.insulatedHeatFluxBtuHrFt))}</td></tr>
      <tr><td>Annual Energy Savings</td><td class="val">${p.economics.annualEnergySavedMMBtu.toFixed(1)} MMBtu/yr</td></tr>
      <tr><td>Estimated Annual Cost Savings</td><td class="val">$${Math.round(p.economics.annualSavingsUsd).toLocaleString()}/yr</td></tr>
      <tr><td>Simple Payback Period</td><td class="val">${p.economics.simplePaybackMonths > 120 ? '> 10 yrs' : `${p.economics.simplePaybackMonths.toFixed(1)} months`}</td></tr>
      <tr><td>Avoided CO₂ Emissions</td><td class="val">${p.economics.co2AvoidedTonsYr.toFixed(1)} short tons/yr</td></tr>
    </table>
  </div>` : ''}

  <div class="foot">
    <span>Generated by Insulation Pro (Offline ASTM C680 Engine)</span>
    <span>Date: ${new Date().toLocaleDateString()}</span>
  </div>
</body>
</html>`;
}

export function printThermalReport(payload: ThermalReportPayload): void {
  const html = buildThermalReportHtml(payload);
  const w = window.open('', '_blank');
  if (w) {
    w.document.open();
    w.document.write(html);
    w.document.close();
  }
}

export function buildSpecMatrixCsv(rows: SpecMatrixRow[], tempsF: number[], settings: AppSettings): string {
  const isImp = settings.unitSystem === 'imperial';
  const header = [
    'Pipe Size',
    ...tempsF.map((tf) => (isImp ? `${tf}°F` : `${Math.round(fToC(tf))}°C`)),
  ];
  const lines = [header.join(',')];
  for (const r of rows) {
    const cells = [
      `"${formatNominalDisplay(r.nominal, settings.unitSystem)}"`,
      ...tempsF.map((tf) => {
        const cell = r.thicknessByTemp[tf];
        return cell?.exceedsMax
          ? `">${formatThicknessDisplay(6, settings.unitSystem, settings.imperialDisplay)}"`
          : `"${formatThicknessDisplay(cell?.minThickness ?? 1.5, settings.unitSystem, settings.imperialDisplay)}"`;
      }),
    ];
    lines.push(cells.join(','));
  }
  return lines.join('\n');
}
