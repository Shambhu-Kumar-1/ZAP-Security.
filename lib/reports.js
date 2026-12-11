import { generatePdfReport } from './pdf';
export { generatePdfReport };
export function generateCsvReport(scan) {
    const headers = ['"Alert Name"', '"Risk Level"', '"Confidence"', '"Target URL"', '"Description"', '"Solution"'];
    const escapeCsv = (str) => {
        if (!str)
            return '""';
        const cleaned = str.replace(/"/g, '""').replace(/\r?\n/g, ' ');
        return `"${cleaned}"`;
    };
    const rows = [headers.join(',')];
    if (scan.alerts && Array.isArray(scan.alerts)) {
        scan.alerts.forEach((alert) => {
            const row = [
                escapeCsv(alert.name || alert.alert),
                escapeCsv(alert.risk || 'Unknown'),
                escapeCsv(alert.confidence || 'Unknown'),
                escapeCsv(alert.url || scan.url),
                escapeCsv(alert.description),
                escapeCsv(alert.solution),
            ];
            rows.push(row.join(','));
        });
    }
    return rows.join('\n');
}
export function generateJsonReport(scan) {
    return JSON.stringify({
        scanUuid: scan.uuid,
        targetUrl: scan.url,
        status: scan.status,
        startedAt: scan.startedAt,
        completedAt: scan.completedAt || scan.startedAt,
        summary: scan.summary || { high: 0, medium: 0, low: 0, info: 0 },
        alertsCount: scan.alerts ? scan.alerts.length : 0,
        alerts: scan.alerts || [],
    }, null, 2);
}
export function generateHtmlReport(scan) {
    const summary = scan.summary || { high: 0, medium: 0, low: 0, info: 0 };
    const alerts = scan.alerts || [];
    const getRiskBadge = (risk) => {
        const r = (risk || '').toLowerCase();
        if (r.includes('high'))
            return '<span class="badge badge-high">High</span>';
        if (r.includes('medium'))
            return '<span class="badge badge-medium">Medium</span>';
        if (r.includes('low'))
            return '<span class="badge badge-low">Low</span>';
        return '<span class="badge badge-info">Info</span>';
    };
    const alertRows = alerts
        .map((a, idx) => `
      <div class="alert-card">
        <div class="alert-header">
          <span class="alert-title">${idx + 1}. ${escapeHtml(a.name || a.alert)}</span>
          ${getRiskBadge(a.risk)}
        </div>
        <div class="alert-meta">
          <strong>URL:</strong> <code>${escapeHtml(a.url || scan.url)}</code> | 
          <strong>Confidence:</strong> ${escapeHtml(a.confidence || 'Unknown')}
        </div>
        ${a.description ? `<p class="alert-desc"><strong>Description:</strong> ${escapeHtml(a.description)}</p>` : ''}
        ${a.solution ? `<p class="alert-sol"><strong>Solution:</strong> ${escapeHtml(a.solution)}</p>` : ''}
      </div>
    `)
        .join('');
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>OWASP ZAP Security Audit Report - ${escapeHtml(scan.url)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; background: #0f172a; color: #f8fafc; margin: 0; padding: 40px 20px; }
    .container { max-width: 900px; margin: 0 auto; background: #1e293b; padding: 32px; border-radius: 12px; border: 1px solid #334155; }
    h1 { font-size: 24px; color: #f8fafc; margin-bottom: 8px; }
    .subtitle { color: #94a3b8; font-size: 14px; margin-bottom: 24px; }
    .summary-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin-bottom: 32px; }
    .summary-card { padding: 16px; border-radius: 8px; text-align: center; }
    .card-high { background: rgba(239, 68, 68, 0.15); border: 1px solid #ef4444; color: #fca5a5; }
    .card-med { background: rgba(249, 115, 22, 0.15); border: 1px solid #f97316; color: #fdba74; }
    .card-low { background: rgba(234, 179, 8, 0.15); border: 1px solid #eab308; color: #fef08a; }
    .card-info { background: rgba(59, 130, 246, 0.15); border: 1px solid #3b82f6; color: #93c5fd; }
    .count { font-size: 28px; font-weight: bold; margin-top: 4px; }
    .alert-card { background: #0f172a; border: 1px solid #334155; border-radius: 8px; padding: 20px; margin-bottom: 16px; }
    .alert-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
    .alert-title { font-size: 16px; font-weight: 600; color: #f1f5f9; }
    .badge { padding: 4px 10px; border-radius: 9999px; font-size: 12px; font-weight: 600; text-transform: uppercase; }
    .badge-high { background: #ef4444; color: #fff; }
    .badge-medium { background: #f97316; color: #fff; }
    .badge-low { background: #eab308; color: #000; }
    .badge-info { background: #3b82f6; color: #fff; }
    .alert-meta { font-size: 13px; color: #94a3b8; margin-bottom: 12px; }
    code { background: #1e293b; padding: 2px 6px; border-radius: 4px; color: #38bdf8; font-family: monospace; }
    .alert-desc, .alert-sol { font-size: 13px; line-height: 1.5; margin: 8px 0; color: #cbd5e1; }
    .alert-sol { color: #4ade80; }
  </style>
</head>
<body>
  <div class="container">
    <h1>🛡️ OWASP ZAP Security Audit Report</h1>
    <div class="subtitle">Target URL: <strong>${escapeHtml(scan.url)}</strong> | Date: ${new Date(scan.startedAt).toLocaleString()}</div>
    
    <div class="summary-grid">
      <div class="summary-card card-high"><div>High Risk</div><div class="count">${summary.high}</div></div>
      <div class="summary-card card-med"><div>Medium Risk</div><div class="count">${summary.medium}</div></div>
      <div class="summary-card card-low"><div>Low Risk</div><div class="count">${summary.low}</div></div>
      <div class="summary-card card-info"><div>Informational</div><div class="count">${summary.info}</div></div>
    </div>

    <h2>Detailed Findings (${alerts.length})</h2>
    ${alerts.length === 0 ? '<p style="color:#4ade80">No vulnerabilities identified in this scan!</p>' : alertRows}
  </div>
</body>
</html>`;
}
function escapeHtml(str) {
    if (!str)
        return '';
    return str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}
