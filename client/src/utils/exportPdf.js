const esc = (val) =>
  String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

/**
 * Opens a clean print-ready PDF report window for TaskFlow analytics & timesheets.
 */
export const exportAnalyticsPDF = ({
  range = '7d',
  overview = {},
  projectPerformance = [],
  teamProductivity = [],
  hoursComparison = [],
}) => {
  const win = window.open('', '_blank', 'width=980,height=780');
  if (!win) {
    return false;
  }

  const rangeLabel =
    range === '90d'
      ? 'Last 90 Days (Quarterly)'
      : range === '30d'
      ? 'Last 30 Days (Monthly)'
      : 'Last 7 Days (Weekly)';

  const projectRows = projectPerformance
    .map(
      (p) => `
      <tr>
        <td>${esc(p.name)}</td>
        <td>${esc(p.status)}</td>
        <td>${p.completedTasks}/${p.totalTasks} (${p.completionRate}%)</td>
        <td>${p.estimatedHours}h</td>
        <td>${p.actualHours}h</td>
        <td>${p.trackedHours}h</td>
      </tr>`
    )
    .join('');

  const teamRows = teamProductivity
    .map(
      (m) => `
      <tr>
        <td>${esc(m.user?.name || 'Member')}</td>
        <td>${esc(m.role)}</td>
        <td>${m.completedTasks}/${m.totalTasks} (${m.completionRate}%)</td>
        <td>${m.onTimeRate}%</td>
        <td>${m.actualHours}h / ${m.estimatedHours}h</td>
        <td>${m.trackedHours}h</td>
      </tr>`
    )
    .join('');

  const hoursRows = hoursComparison
    .map(
      (h) => `
      <tr>
        <td>${esc(h.label)}</td>
        <td>${h.estimatedHours}h</td>
        <td>${h.actualHours}h</td>
      </tr>`
    )
    .join('');

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>TaskFlow Productivity Report (${esc(rangeLabel)})</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #0f172a; margin: 32px; line-height: 1.5; }
    h1 { margin: 0 0 4px; font-size: 22px; }
    .sub { color: #475569; font-size: 13px; margin-bottom: 24px; }
    .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 24px; }
    .kpi { border: 1px solid #cbd5e1; border-radius: 10px; padding: 12px; background: #f8fafc; }
    .kpi-label { font-size: 11px; text-transform: uppercase; color: #64748b; font-weight: 600; }
    .kpi-val { font-size: 20px; font-weight: 700; margin-top: 4px; color: #059669; }
    h2 { font-size: 16px; margin: 22px 0 8px; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 18px; font-size: 13px; }
    th, td { text-align: left; padding: 8px 10px; border-bottom: 1px solid #e2e8f0; }
    th { background: #f1f5f9; font-weight: 600; color: #334155; }
    @media print { body { margin: 16px; } }
  </style>
</head>
<body>
  <h1>TaskFlow 2.0 &mdash; Productivity &amp; Time Report</h1>
  <div class="sub">Period: ${esc(rangeLabel)} &bull; Generated ${esc(
    new Date().toLocaleString()
  )}</div>

  <div class="kpis">
    <div class="kpi"><div class="kpi-label">Completion Rate</div><div class="kpi-val">${
      overview.completionRate ?? 0
    }%</div></div>
    <div class="kpi"><div class="kpi-label">Total / Done Tasks</div><div class="kpi-val">${
      overview.completed ?? 0
    } / ${overview.total ?? 0}</div></div>
    <div class="kpi"><div class="kpi-label">Actual vs Est. Hours</div><div class="kpi-val">${
      overview.totalActualHours ?? 0
    }h / ${overview.totalEstimatedHours ?? 0}h</div></div>
    <div class="kpi"><div class="kpi-label">Tracked Timesheets</div><div class="kpi-val">${
      overview.totalTrackedHours ?? 0
    }h</div></div>
  </div>

  <h2>Project Performance</h2>
  <table>
    <thead><tr><th>Project</th><th>Status</th><th>Tasks Done</th><th>Estimated</th><th>Actual</th><th>Tracked</th></tr></thead>
    <tbody>${
      projectRows || '<tr><td colspan="6">No project data in range.</td></tr>'
    }</tbody>
  </table>

  <h2>Team &amp; Individual Productivity</h2>
  <table>
    <thead><tr><th>Member</th><th>Role</th><th>Completed</th><th>On-Time Rate</th><th>Actual / Est.</th><th>Tracked</th></tr></thead>
    <tbody>${
      teamRows || '<tr><td colspan="6">No team data available.</td></tr>'
    }</tbody>
  </table>

  <h2>Estimated vs. Actual Hours (Top Tasks)</h2>
  <table>
    <thead><tr><th>Task</th><th>Estimated</th><th>Actual</th></tr></thead>
    <tbody>${
      hoursRows || '<tr><td colspan="3">No hours logged yet.</td></tr>'
    }</tbody>
  </table>
</body>
</html>`;

  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
  setTimeout(() => {
    win.print();
  }, 250);

  return true;
};
