import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  Clock,
  Download,
  FileDown,
  Flame,
  FolderKanban,
  Plus,
  TrendingUp,
  Users,
} from 'lucide-react';
import { Badge, Button, Card, EmptyState, Spinner } from '../components/common';
import { useToast } from '../context/ToastContext';
import { fetchAnalyticsOverview } from '../services/analyticsService';
import { fetchTasks } from '../services/taskService';
import { exportTasksToCSV } from '../utils/exportCsv';
import { exportAnalyticsPDF } from '../utils/exportPdf';

const STATUS_COLORS = {
  Pending: '#9CA3AF',
  'In Progress': '#F59E0B',
  Completed: '#00E5A3',
};

const PRIORITY_COLORS = {
  High: '#FB7185',
  Medium: '#F59E0B',
  Low: '#00E5A3',
};

const RANGE_OPTIONS = [
  { id: '7d', label: 'Weekly (7d)' },
  { id: '30d', label: 'Monthly (30d)' },
  { id: '90d', label: 'Quarterly (90d)' },
];

function AnalyticsPage() {
  const toast = useToast();
  const [range, setRange] = useState('7d');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchAnalyticsOverview(range);
      setData(res);
    } catch (err) {
      setError(
        err.response?.data?.message || 'Unable to load productivity analytics.'
      );
    } finally {
      setLoading(false);
    }
  }, [range]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      // Paginate through all user tasks so there is no artificial 200-task cap
      let allTasks = [];
      let page = 1;
      let totalPages = 1;
      do {
        const res = await fetchTasks({ page, limit: 200 });
        allTasks = allTasks.concat(res.tasks || []);
        totalPages = res.pages || 1;
        page += 1;
      } while (page <= totalPages);

      if (allTasks.length === 0) {
        toast.error('No tasks available to export');
        return;
      }
      exportTasksToCSV(allTasks, `taskflow-analytics-${range}.csv`);
      toast.success(`Exported ${allTasks.length} task(s) to CSV`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to export tasks');
    } finally {
      setExporting(false);
    }
  };

  const handleExportPdf = () => {
    const opened = exportAnalyticsPDF({
      range,
      overview: data?.overview || {},
      projectPerformance: data?.projectPerformance || [],
      teamProductivity: data?.teamProductivity || [],
      hoursComparison: data?.hoursComparison || [],
    });
    if (!opened) {
      toast.error('Pop-up blocked — allow pop-ups to print or save as PDF.');
    } else {
      toast.success('Opened print-ready PDF report');
    }
  };

  if (loading) {
    return <Spinner label="Calculating productivity analytics..." />;
  }

  if (error) {
    return (
      <div className="alert-banner alert-error" role="alert">
        <AlertCircle size={18} style={{ flexShrink: 0 }} />
        <span style={{ flex: 1 }}>{error}</span>
        <Button variant="secondary" size="sm" onClick={loadAnalytics}>
          Retry
        </Button>
      </div>
    );
  }

  const overview = data?.overview || {
    total: 0,
    pending: 0,
    inProgress: 0,
    completed: 0,
    overdue: 0,
    highPriorityOpen: 0,
    completionRate: 0,
    totalEstimatedHours: 0,
    totalActualHours: 0,
    totalTrackedHours: 0,
    billableHours: 0,
  };
  const byStatus = data?.byStatus || [];
  const byPriority = data?.byPriority || [];
  const weeklyTrend = data?.weeklyTrend || [];
  const projectPerformance = data?.projectPerformance || [];
  const teamProductivity = data?.teamProductivity || [];
  const hoursComparison = data?.hoursComparison || [];

  if (overview.total === 0) {
    return (
      <div>
        <div className="tasks-header">
          <div>
            <h2 className="tasks-heading">Analytics &amp; Reports</h2>
            <p className="tasks-subheading">
              Completion reports, project performance, team productivity, and hours analysis.
            </p>
          </div>
        </div>
        <EmptyState
          icon={BarChart3}
          title="No analytics data yet"
          description="Create and complete tasks to unlock status distribution, project performance, and time reports."
          action={
            <Link to="/add-task">
              <Button variant="primary">
                <Plus size={16} />
                <span>Create First Task</span>
              </Button>
            </Link>
          }
        />
      </div>
    );
  }

  // Donut Chart geometry
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  let runningOffset = 0;

  const maxWeeklyVal = Math.max(
    1,
    ...weeklyTrend.map((d) => Math.max(d.created, d.completed))
  );

  const maxHourVal = Math.max(
    1,
    ...hoursComparison.map((h) => Math.max(h.estimatedHours, h.actualHours))
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div className="tasks-header" style={{ marginBottom: 0 }}>
        <div>
          <h2 className="tasks-heading">Analytics &amp; Reports</h2>
          <p className="tasks-subheading">
            Weekly &amp; monthly velocity, project health, team productivity, and time accuracy.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
          <div className="view-switcher" role="tablist" aria-label="Report time range">
            {RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={range === opt.id}
                className={`view-switch-btn ${range === opt.id ? 'active' : ''}`}
                onClick={() => setRange(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <Button
            variant="secondary"
            size="sm"
            loading={exporting}
            onClick={handleExportCsv}
          >
            {!exporting && <Download size={15} />}
            <span>{exporting ? 'Exporting...' : 'Export CSV'}</span>
          </Button>

          <Button variant="primary" size="sm" onClick={handleExportPdf}>
            <FileDown size={15} />
            <span>Export PDF</span>
          </Button>
        </div>
      </div>

      {/* Summary KPIs */}
      <section className="kpi-grid" style={{ marginBottom: 0 }}>
        <Card className="kpi-card">
          <div className="kpi-top">
            <span>Completion Rate</span>
            <span
              className="kpi-icon"
              style={{
                background: 'var(--accent-mint-soft)',
                color: 'var(--accent-mint)',
              }}
            >
              <CheckCircle2 size={17} />
            </span>
          </div>
          <div className="kpi-value" style={{ color: 'var(--accent-mint)' }}>
            {overview.completionRate}%
          </div>
          <div className="kpi-meta font-mono">
            {overview.completed} completed of {overview.total}
          </div>
        </Card>

        <Card className="kpi-card">
          <div className="kpi-top">
            <span>Overdue Tasks</span>
            <span
              className="kpi-icon"
              style={{
                background: 'var(--accent-coral-soft)',
                color: 'var(--accent-coral)',
              }}
            >
              <AlertCircle size={17} />
            </span>
          </div>
          <div
            className="kpi-value"
            style={
              overview.overdue > 0 ? { color: 'var(--accent-coral)' } : undefined
            }
          >
            {overview.overdue}
          </div>
          <div className="kpi-meta font-mono">Past due &amp; open</div>
        </Card>

        <Card className="kpi-card">
          <div className="kpi-top">
            <span>High Priority Open</span>
            <span
              className="kpi-icon"
              style={{
                background: 'var(--accent-amber-soft)',
                color: 'var(--accent-amber)',
              }}
            >
              <Flame size={17} />
            </span>
          </div>
          <div className="kpi-value">{overview.highPriorityOpen}</div>
          <div className="kpi-meta font-mono">Needs immediate focus</div>
        </Card>

        <Card className="kpi-card">
          <div className="kpi-top">
            <span>Actual vs Estimated</span>
            <span
              className="kpi-icon"
              style={{
                background: 'var(--accent-cyan-soft)',
                color: 'var(--accent-cyan)',
              }}
            >
              <Clock size={17} />
            </span>
          </div>
          <div className="kpi-value" style={{ fontSize: '1.55rem' }}>
            {overview.totalActualHours}h / {overview.totalEstimatedHours}h
          </div>
          <div className="kpi-meta font-mono">
            {overview.totalTrackedHours}h tracked in range ({range})
          </div>
        </Card>
      </section>

      {/* Donut & Priority Breakdown */}
      <div className="analytics-grid" style={{ marginBottom: 0 }}>
        <Card
          title="Status Distribution"
          subtitle="Share of tasks across workflow stages"
        >
          <div className="donut-wrap">
            <svg width="150" height="150" viewBox="0 0 150 150" aria-label="Status distribution chart">
              <circle
                cx="75"
                cy="75"
                r={radius}
                fill="none"
                stroke="var(--svg-track)"
                strokeWidth="16"
              />
              {byStatus.map((item) => {
                const segLength =
                  overview.total > 0
                    ? (item.count / overview.total) * circumference
                    : 0;
                const dashOffset = -runningOffset;
                runningOffset += segLength;
                if (segLength === 0) return null;

                return (
                  <circle
                    key={item.label}
                    cx="75"
                    cy="75"
                    r={radius}
                    fill="none"
                    stroke={STATUS_COLORS[item.label] || '#9CA3AF'}
                    strokeWidth="16"
                    strokeDasharray={`${segLength} ${circumference}`}
                    strokeDashoffset={dashOffset}
                    transform="rotate(-90 75 75)"
                  />
                );
              })}
              <text
                x="75"
                y="72"
                textAnchor="middle"
                fill="var(--text-primary)"
                fontSize="20"
                fontWeight="700"
                fontFamily="JetBrains Mono, monospace"
              >
                {overview.total}
              </text>
              <text
                x="75"
                y="90"
                textAnchor="middle"
                fill="var(--text-secondary)"
                fontSize="11"
              >
                Total
              </text>
            </svg>

            <div className="legend-list">
              {byStatus.map((item) => {
                const pct =
                  overview.total > 0
                    ? Math.round((item.count / overview.total) * 100)
                    : 0;
                return (
                  <div key={item.label} className="legend-row">
                    <span className="legend-left">
                      <span
                        className="legend-dot"
                        style={{
                          background: STATUS_COLORS[item.label] || '#9CA3AF',
                        }}
                      />
                      <span>{item.label}</span>
                    </span>
                    <span className="font-mono" style={{ fontWeight: 600 }}>
                      {item.count} ({pct}%)
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </Card>

        <Card
          title="Priority Breakdown"
          subtitle="Task volume by urgency level"
        >
          <div className="bar-chart-list">
            {byPriority.map((item) => {
              const pct =
                overview.total > 0
                  ? Math.round((item.count / overview.total) * 100)
                  : 0;
              return (
                <div key={item.label}>
                  <div className="bar-row-head">
                    <span style={{ fontWeight: 600 }}>{item.label} Priority</span>
                    <span
                      className="font-mono"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {item.count} tasks ({pct}%)
                    </span>
                  </div>
                  <div className="bar-track">
                    <div
                      className="bar-fill"
                      style={{
                        width: `${pct}%`,
                        background: PRIORITY_COLORS[item.label] || '#00E5A3',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      {/* Range Activity Trend SVG Bar Chart */}
      <Card
        title={
          range === '90d'
            ? '90-Day Activity Trend'
            : range === '30d'
            ? '30-Day Monthly Activity Trend'
            : '7-Day Weekly Activity Trend'
        }
        subtitle="Tasks created vs completed across selected reporting window"
        action={
          <div style={{ display: 'flex', gap: '1rem', fontSize: '0.8rem' }}>
            <span className="legend-left">
              <span className="legend-dot" style={{ background: 'var(--accent-amber)' }} />
              Created
            </span>
            <span className="legend-left">
              <span className="legend-dot" style={{ background: 'var(--accent-mint)' }} />
              Completed
            </span>
          </div>
        }
      >
        <div style={{ overflowX: 'auto' }}>
          <svg
            viewBox="0 0 640 210"
            style={{ width: '100%', minWidth: '460px', height: '210px' }}
            aria-label="Activity trend chart"
          >
            {[0, 0.5, 1].map((step) => {
              const y = 165 - step * 130;
              return (
                <line
                  key={step}
                  x1="20"
                  y1={y}
                  x2="620"
                  y2={y}
                  stroke="var(--svg-track)"
                  strokeDasharray="4 4"
                />
              );
            })}

            {weeklyTrend.map((day, idx) => {
              const slotWidth = Math.floor(580 / Math.max(weeklyTrend.length, 1));
              const groupX = 35 + idx * slotWidth;
              const createdH = Math.round((day.created / maxWeeklyVal) * 125);
              const completedH = Math.round(
                (day.completed / maxWeeklyVal) * 125
              );

              return (
                <g key={day.date}>
                  <rect
                    x={groupX}
                    y={165 - createdH}
                    width="18"
                    height={Math.max(createdH, day.created > 0 ? 4 : 0)}
                    rx="4"
                    fill="var(--accent-amber)"
                  />
                  <rect
                    x={groupX + 24}
                    y={165 - completedH}
                    width="18"
                    height={Math.max(completedH, day.completed > 0 ? 4 : 0)}
                    rx="4"
                    fill="var(--accent-mint)"
                  />
                  <text
                    x={groupX + 21}
                    y="188"
                    textAnchor="middle"
                    fill="var(--text-secondary)"
                    fontSize="11"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {day.label}
                  </text>
                  <text
                    x={groupX + 21}
                    y="203"
                    textAnchor="middle"
                    fill="var(--text-muted)"
                    fontSize="10"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {day.created}/{day.completed}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </Card>

      {/* Project Performance + Estimated vs Actual Hours */}
      <div className="analytics-grid" style={{ marginBottom: 0 }}>
        <Card
          title="Project Performance"
          subtitle="Completion rates and hours logged per project"
          action={<FolderKanban size={18} color="var(--accent-mint)" />}
        >
          {projectPerformance.length === 0 ? (
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
              Create projects to compare delivery velocity across initiatives.
            </p>
          ) : (
            <div className="bar-chart-list">
              {projectPerformance.map((proj) => (
                <div key={proj._id}>
                  <div className="bar-row-head">
                    <Link
                      to={`/projects/${proj._id}`}
                      style={{ fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
                    >
                      <span
                        className="project-color-dot"
                        style={{ background: proj.color }}
                      />
                      <span>{proj.name}</span>
                    </Link>
                    <span className="font-mono" style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                      {proj.completedTasks}/{proj.totalTasks} ({proj.completionRate}%) &bull; {proj.actualHours}h/{proj.estimatedHours}h
                    </span>
                  </div>
                  <div className="bar-track" style={{ height: '10px' }}>
                    <div
                      className="bar-fill"
                      style={{
                        width: `${proj.completionRate}%`,
                        background: proj.color,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card
          title="Estimated vs. Actual Hours"
          subtitle="Time estimation accuracy across top logged tasks"
          action={<TrendingUp size={18} color="var(--accent-cyan)" />}
        >
          {hoursComparison.length === 0 ? (
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
              Set estimated hours on tasks or track time to compare planned vs. actual effort.
            </p>
          ) : (
            <div className="bar-chart-list">
              {hoursComparison.map((item) => {
                const estPct = Math.round((item.estimatedHours / maxHourVal) * 100);
                const actPct = Math.round((item.actualHours / maxHourVal) * 100);
                return (
                  <div key={item._id}>
                    <div className="bar-row-head">
                      <span style={{ fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '60%' }}>
                        {item.label}
                      </span>
                      <span className="font-mono" style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                        Est {item.estimatedHours}h &bull; Act {item.actualHours}h
                      </span>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <div className="bar-track" style={{ height: '6px' }}>
                        <div
                          className="bar-fill"
                          style={{ width: `${estPct}%`, background: 'var(--accent-cyan)' }}
                        />
                      </div>
                      <div className="bar-track" style={{ height: '6px' }}>
                        <div
                          className="bar-fill"
                          style={{ width: `${actPct}%`, background: 'var(--accent-mint)' }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>

      {/* Team vs Individual Productivity */}
      <Card
        title="Team &amp; Individual Productivity"
        subtitle="Completion ratio, on-time delivery rate, and tracked hours by member"
        action={<Users size={18} color="var(--accent-mint)" />}
      >
        <div className="table-wrap" style={{ boxShadow: 'none' }}>
          <table className="tasks-table">
            <thead>
              <tr>
                <th>Member</th>
                <th>Role</th>
                <th>Tasks Done</th>
                <th>On-Time Rate</th>
                <th>Actual / Est. Hours</th>
                <th>Tracked ({range})</th>
              </tr>
            </thead>
            <tbody>
              {teamProductivity.map((m) => (
                <tr key={m.user?._id}>
                  <td style={{ fontWeight: 600 }}>{m.user?.name || 'Member'}</td>
                  <td>
                    <Badge label={m.role} />
                  </td>
                  <td className="font-mono">
                    {m.completedTasks}/{m.totalTasks} ({m.completionRate}%)
                  </td>
                  <td className="font-mono" style={{ color: 'var(--accent-mint)' }}>
                    {m.onTimeRate}%
                  </td>
                  <td className="font-mono">
                    {m.actualHours}h / {m.estimatedHours}h
                  </td>
                  <td className="font-mono" style={{ color: 'var(--accent-cyan)' }}>
                    {m.trackedHours}h
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

export default AnalyticsPage;
