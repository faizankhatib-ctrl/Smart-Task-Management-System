import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  Download,
  Flame,
  Plus,
  TrendingUp,
} from 'lucide-react';
import { Button, Card, EmptyState, Spinner } from '../components/common';
import { useToast } from '../context/ToastContext';
import { fetchAnalyticsOverview } from '../services/analyticsService';
import { fetchTasks } from '../services/taskService';
import { exportTasksToCSV } from '../utils/exportCsv';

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

function AnalyticsPage() {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchAnalyticsOverview();
      setData(res);
    } catch (err) {
      setError(
        err.response?.data?.message || 'Unable to load productivity analytics.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      const res = await fetchTasks({ limit: 200 });
      const list = res.tasks || [];
      if (list.length === 0) {
        toast.error('No tasks available to export');
        return;
      }
      exportTasksToCSV(list, 'taskflow-analytics-tasks.csv');
      toast.success(`Exported ${list.length} task(s) to CSV`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to export tasks');
    } finally {
      setExporting(false);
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
  };
  const byStatus = data?.byStatus || [];
  const byPriority = data?.byPriority || [];
  const weeklyTrend = data?.weeklyTrend || [];

  if (overview.total === 0) {
    return (
      <div>
        <div className="tasks-header">
          <div>
            <h2 className="tasks-heading">Productivity Analytics</h2>
            <p className="tasks-subheading">
              Real-time completion rates, priority breakdowns, and weekly velocity.
            </p>
          </div>
        </div>
        <EmptyState
          icon={BarChart3}
          title="No analytics data yet"
          description="Create and complete tasks to unlock status distribution, priority breakdowns, and 7-day trend charts."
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

  return (
    <div>
      <div className="tasks-header">
        <div>
          <h2 className="tasks-heading">Productivity Analytics</h2>
          <p className="tasks-subheading">
            Visualizing completion efficiency, priority balance, and 7-day velocity.
          </p>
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
      </div>

      {/* Summary KPIs */}
      <section className="kpi-grid">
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
            <span>In Progress</span>
            <span
              className="kpi-icon"
              style={{
                background: 'rgba(255,255,255,0.06)',
                color: 'var(--text-primary)',
              }}
            >
              <TrendingUp size={17} />
            </span>
          </div>
          <div className="kpi-value">{overview.inProgress}</div>
          <div className="kpi-meta font-mono">Currently active</div>
        </Card>
      </section>

      {/* Donut & Priority Breakdown */}
      <div className="analytics-grid">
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
                stroke="rgba(255,255,255,0.06)"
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
                fill="#F4F4F6"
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
                fill="#9CA3AF"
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

      {/* 7-Day Activity Trend SVG Bar Chart */}
      <Card
        title="7-Day Activity Trend"
        subtitle="Tasks created vs completed over the past week"
        action={
          <div style={{ display: 'flex', gap: '1rem', fontSize: '0.8rem' }}>
            <span className="legend-left">
              <span className="legend-dot" style={{ background: '#F59E0B' }} />
              Created
            </span>
            <span className="legend-left">
              <span className="legend-dot" style={{ background: '#00E5A3' }} />
              Completed
            </span>
          </div>
        }
      >
        <div style={{ overflowX: 'auto' }}>
          <svg
            viewBox="0 0 640 210"
            style={{ width: '100%', minWidth: '460px', height: '210px' }}
            aria-label="7-day task creation and completion trend"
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
                  stroke="rgba(255,255,255,0.07)"
                  strokeDasharray="4 4"
                />
              );
            })}

            {weeklyTrend.map((day, idx) => {
              const groupX = 45 + idx * 84;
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
                    fill="#F59E0B"
                  />
                  <rect
                    x={groupX + 24}
                    y={165 - completedH}
                    width="18"
                    height={Math.max(completedH, day.completed > 0 ? 4 : 0)}
                    rx="4"
                    fill="#00E5A3"
                  />
                  <text
                    x={groupX + 21}
                    y="188"
                    textAnchor="middle"
                    fill="#9CA3AF"
                    fontSize="11"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {day.label}
                  </text>
                  <text
                    x={groupX + 21}
                    y="203"
                    textAnchor="middle"
                    fill="#6B7280"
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
    </div>
  );
}

export default AnalyticsPage;
