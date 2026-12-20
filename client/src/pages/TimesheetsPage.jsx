import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Clock,
  Download,
  Play,
  Plus,
  Square,
  Timer,
  Trash2,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  Spinner,
} from '../components/common';
import { useToast } from '../context/ToastContext';
import { fetchTasks } from '../services/taskService';
import { fetchProjects } from '../services/projectService';
import {
  deleteTimeEntry,
  fetchActiveTimer,
  fetchTimeEntries,
  logManualTime,
  startTimeEntry,
  stopTimeEntry,
} from '../services/timeService';

const formatDurationClock = (totalSeconds) => {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(
    2,
    '0'
  )}:${String(secs).padStart(2, '0')}`;
};

const formatMinutesLabel = (mins) => {
  const m = Math.round(Number(mins) || 0);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return rem > 0 ? `${h}h ${rem}m` : `${h}h`;
};

function TimesheetsPage() {
  const toast = useToast();

  const [entries, setEntries] = useState([]);
  const [summary, setSummary] = useState({
    totalMinutes: 0,
    totalHours: 0,
    billableHours: 0,
  });
  const [activeEntry, setActiveEntry] = useState(null);
  const [elapsedSec, setElapsedSec] = useState(0);

  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Quick Starter Form
  const [timerTaskId, setTimerTaskId] = useState('');
  const [timerProjectId, setTimerProjectId] = useState('');
  const [timerDesc, setTimerDesc] = useState('');
  const [timerBillable, setTimerBillable] = useState(false);
  const [timerBusy, setTimerBusy] = useState(false);

  // Filters
  const [projectFilter, setProjectFilter] = useState('');
  const [taskFilter, setTaskFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [scope, setScope] = useState('mine'); // 'mine' | 'workspace'

  // Manual Entry Modal
  const [manualOpen, setManualOpen] = useState(false);
  const [manualForm, setManualForm] = useState({
    taskId: '',
    projectId: '',
    description: '',
    durationMinutes: '30',
    billable: false,
  });
  const [savingManual, setSavingManual] = useState(false);

  const loadTimesheets = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [entriesRes, activeRes, tasksRes, projRes] = await Promise.all([
        fetchTimeEntries({
          projectId: projectFilter,
          taskId: taskFilter,
          startDate,
          endDate,
          scope: scope === 'workspace' ? 'workspace' : '',
        }),
        fetchActiveTimer(),
        fetchTasks({ limit: 150 }),
        fetchProjects(),
      ]);

      setEntries(entriesRes.entries || []);
      setSummary({
        totalMinutes: entriesRes.totalMinutes || 0,
        totalHours: entriesRes.totalHours || 0,
        billableHours: entriesRes.billableHours || 0,
      });
      setActiveEntry(activeRes.entry || null);
      if (activeRes.entry?.startTime) {
        setElapsedSec(
          Math.max(
            0,
            Math.floor(
              (Date.now() - new Date(activeRes.entry.startTime).getTime()) /
                1000
            )
          )
        );
      } else {
        setElapsedSec(0);
      }
      setTasks(tasksRes.tasks || []);
      setProjects(projRes.projects || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load timesheets.');
    } finally {
      setLoading(false);
    }
  }, [projectFilter, taskFilter, startDate, endDate, scope]);

  useEffect(() => {
    loadTimesheets();
  }, [loadTimesheets]);

  useEffect(() => {
    if (!activeEntry) return undefined;
    const interval = setInterval(() => {
      setElapsedSec(
        Math.max(
          0,
          Math.floor(
            (Date.now() - new Date(activeEntry.startTime).getTime()) / 1000
          )
        )
      );
    }, 1000);
    return () => clearInterval(interval);
  }, [activeEntry]);

  const handleStartTimer = async (e) => {
    e.preventDefault();
    setTimerBusy(true);
    try {
      const res = await startTimeEntry({
        taskId: timerTaskId || undefined,
        projectId: timerProjectId || undefined,
        description: timerDesc.trim(),
        billable: timerBillable,
      });
      setActiveEntry(res.entry);
      setElapsedSec(0);
      setTimerDesc('');
      toast.success('Timer started');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to start timer');
    } finally {
      setTimerBusy(false);
    }
  };

  const handleStopTimer = async () => {
    setTimerBusy(true);
    try {
      const res = await stopTimeEntry();
      setActiveEntry(null);
      setElapsedSec(0);
      toast.success(
        `Saved ${res.entry?.durationMinutes || 0} min to timesheet`
      );
      loadTimesheets();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to stop timer');
    } finally {
      setTimerBusy(false);
    }
  };

  const handleManualSubmit = async (e) => {
    e.preventDefault();
    const mins = Number(manualForm.durationMinutes);
    if (Number.isNaN(mins) || mins <= 0 || mins > 1440) {
      toast.error('Duration must be between 1 and 1440 minutes');
      return;
    }

    setSavingManual(true);
    try {
      await logManualTime({
        taskId: manualForm.taskId || undefined,
        projectId: manualForm.projectId || undefined,
        description: manualForm.description.trim(),
        durationMinutes: mins,
        billable: manualForm.billable,
      });
      toast.success('Time entry logged');
      setManualOpen(false);
      setManualForm({
        taskId: '',
        projectId: '',
        description: '',
        durationMinutes: '30',
        billable: false,
      });
      loadTimesheets();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to log time');
    } finally {
      setSavingManual(false);
    }
  };

  const handleDeleteEntry = async (id) => {
    try {
      await deleteTimeEntry(id);
      toast.success('Time entry deleted');
      loadTimesheets();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete entry');
    }
  };

  const handleExportCsv = () => {
    if (entries.length === 0) return;
    const escapeCell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const headers = [
      'Date',
      'User',
      'Task',
      'Project',
      'Description',
      'Minutes',
      'Hours',
      'Billable',
    ];
    const rows = entries.map((item) => [
      escapeCell(new Date(item.startTime).toISOString().slice(0, 10)),
      escapeCell(item.user?.name || ''),
      escapeCell(item.task?.title || ''),
      escapeCell(item.project?.name || ''),
      escapeCell(item.description || ''),
      escapeCell(item.durationMinutes || 0),
      escapeCell(Math.round(((item.durationMinutes || 0) / 60) * 100) / 100),
      escapeCell(item.billable ? 'Yes' : 'No'),
    ]);
    const csv = [headers.map(escapeCell).join(','), ...rows.map((r) => r.join(','))].join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.setAttribute('download', 'taskflow-timesheets.csv');
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success(`Exported ${entries.length} time entry row(s)`);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <div className="tasks-header" style={{ marginBottom: 0 }}>
        <div>
          <h2 className="tasks-heading">Time Tracking &amp; Timesheets</h2>
          <p className="tasks-subheading">
            Track live task hours, log manual sessions, and inspect project timesheets.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap' }}>
          <Button
            variant="secondary"
            size="sm"
            onClick={handleExportCsv}
            disabled={entries.length === 0}
          >
            <Download size={15} />
            <span>Export CSV</span>
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => setManualOpen(true)}
          >
            <Plus size={15} />
            <span>Log Manual Time</span>
          </Button>
        </div>
      </div>

      {/* Active Live Timer Banner */}
      <Card
        title={activeEntry ? 'Active Timer Running' : 'Start Live Timer'}
        subtitle={
          activeEntry
            ? 'Automatically syncs duration to task actual hours when stopped'
            : 'Pick a task or project to track live time directly to MongoDB'
        }
        action={<Timer size={18} color="var(--accent-mint)" />}
      >
        {activeEntry ? (
          <div className="active-timer-bar">
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontWeight: 700, fontSize: '1.02rem' }}>
                {activeEntry.description || activeEntry.task?.title || 'Active Session'}
              </div>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.35rem' }}>
                {activeEntry.task?.title && (
                  <span className="kbd-badge">{activeEntry.task.title}</span>
                )}
                {activeEntry.project?.name && (
                  <span className="category-chip">{activeEntry.project.name}</span>
                )}
                {activeEntry.billable && <Badge label="Billable" />}
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <span
                className="font-mono"
                style={{
                  fontSize: '1.65rem',
                  fontWeight: 700,
                  color: 'var(--accent-mint)',
                }}
              >
                {formatDurationClock(elapsedSec)}
              </span>
              <Button
                variant="danger"
                loading={timerBusy}
                onClick={handleStopTimer}
              >
                <Square size={15} />
                <span>Stop &amp; Save</span>
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleStartTimer} className="timer-starter-grid">
            <input
              type="text"
              className="form-control"
              placeholder="What are you working on?"
              value={timerDesc}
              onChange={(e) => setTimerDesc(e.target.value)}
            />

            <select
              className="form-control"
              value={timerTaskId}
              onChange={(e) => {
                const tid = e.target.value;
                setTimerTaskId(tid);
                const found = tasks.find((t) => t._id === tid);
                if (found?.project?._id) {
                  setTimerProjectId(found.project._id);
                }
              }}
              aria-label="Select task"
            >
              <option value="">Link Task (Optional)</option>
              {tasks.map((t) => (
                <option key={t._id} value={t._id}>
                  {t.title}
                </option>
              ))}
            </select>

            <select
              className="form-control"
              value={timerProjectId}
              onChange={(e) => setTimerProjectId(e.target.value)}
              aria-label="Select project"
            >
              <option value="">Link Project (Optional)</option>
              {projects.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.name}
                </option>
              ))}
            </select>

            <label
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                fontSize: '0.84rem',
                color: 'var(--text-secondary)',
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={timerBillable}
                onChange={(e) => setTimerBillable(e.target.checked)}
                style={{ accentColor: 'var(--accent-mint)' }}
              />
              <span>Billable</span>
            </label>

            <Button type="submit" variant="primary" loading={timerBusy}>
              <Play size={15} />
              <span>Start Timer</span>
            </Button>
          </form>
        )}
      </Card>

      {/* Summary KPIs */}
      <section className="kpi-grid" style={{ marginBottom: 0 }}>
        <Card className="kpi-card">
          <div className="kpi-top">
            <span>Total Logged Hours</span>
            <Clock size={17} color="var(--accent-mint)" />
          </div>
          <div className="kpi-value" style={{ color: 'var(--accent-mint)' }}>
            {summary.totalHours}h
          </div>
          <div className="kpi-meta font-mono">
            {Math.round(summary.totalMinutes)} total minutes
          </div>
        </Card>

        <Card className="kpi-card">
          <div className="kpi-top">
            <span>Billable Hours</span>
            <Clock size={17} color="var(--accent-cyan)" />
          </div>
          <div className="kpi-value" style={{ color: 'var(--accent-cyan)' }}>
            {summary.billableHours}h
          </div>
          <div className="kpi-meta font-mono">Marked billable</div>
        </Card>

        <Card className="kpi-card">
          <div className="kpi-top">
            <span>Logged Sessions</span>
            <Timer size={17} color="var(--accent-amber)" />
          </div>
          <div className="kpi-value">{entries.length}</div>
          <div className="kpi-meta font-mono">Matching current filters</div>
        </Card>
      </section>

      {/* Filters */}
      <div className="filter-bar" style={{ marginBottom: 0 }}>
        <div className="filter-controls">
          <select
            className="form-control filter-select"
            value={scope}
            onChange={(e) => setScope(e.target.value)}
            aria-label="Timesheet scope"
          >
            <option value="mine">My Time Entries</option>
            <option value="workspace">Team Timesheets</option>
          </select>

          <select
            className="form-control filter-select"
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            aria-label="Filter by project"
          >
            <option value="">All Projects</option>
            {projects.map((p) => (
              <option key={p._id} value={p._id}>
                {p.name}
              </option>
            ))}
          </select>

          <select
            className="form-control filter-select"
            value={taskFilter}
            onChange={(e) => setTaskFilter(e.target.value)}
            aria-label="Filter by task"
          >
            <option value="">All Tasks</option>
            {tasks.map((t) => (
              <option key={t._id} value={t._id}>
                {t.title}
              </option>
            ))}
          </select>

          <input
            type="date"
            className="form-control filter-select"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            aria-label="Start date"
          />

          <input
            type="date"
            className="form-control filter-select"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            aria-label="End date"
          />
        </div>
      </div>

      {/* Timesheet Entries Table */}
      {loading ? (
        <Spinner label="Loading timesheet entries..." />
      ) : error ? (
        <div className="alert-banner alert-error" role="alert">
          <AlertCircle size={18} />
          <span style={{ flex: 1 }}>{error}</span>
          <Button variant="secondary" size="sm" onClick={loadTimesheets}>
            Retry
          </Button>
        </div>
      ) : entries.length === 0 ? (
        <EmptyState
          icon={Clock}
          title="No time entries recorded"
          description="Start the live timer above or log a manual session to populate your timesheets."
          action={
            <Button variant="primary" onClick={() => setManualOpen(true)}>
              <Plus size={16} />
              <span>Log Manual Time</span>
            </Button>
          }
        />
      ) : (
        <div className="table-wrap">
          <table className="tasks-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Description / Task</th>
                <th>Project</th>
                {scope === 'workspace' && <th>Member</th>}
                <th>Duration</th>
                <th>Type</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry) => (
                <tr key={entry._id}>
                  <td className="font-mono" style={{ fontSize: '0.8rem' }}>
                    {new Date(entry.startTime).toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    })}
                  </td>
                  <td>
                    <div className="table-task-title">
                      {entry.description || entry.task?.title || 'Work session'}
                    </div>
                    {entry.task?.title && (
                      <div className="table-task-desc">{entry.task.title}</div>
                    )}
                  </td>
                  <td>
                    {entry.project?.name ? (
                      <span className="category-chip">
                        {entry.project.name}
                      </span>
                    ) : (
                      <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                        —
                      </span>
                    )}
                  </td>
                  {scope === 'workspace' && (
                    <td style={{ fontSize: '0.86rem' }}>
                      {entry.user?.name || 'Member'}
                    </td>
                  )}
                  <td className="font-mono" style={{ fontWeight: 600, color: 'var(--accent-mint)' }}>
                    {formatMinutesLabel(entry.durationMinutes)}
                  </td>
                  <td>
                    <Badge label={entry.billable ? 'Completed' : 'Pending'} />
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <button
                      type="button"
                      className="icon-btn icon-btn-danger"
                      onClick={() => handleDeleteEntry(entry._id)}
                      aria-label="Delete time entry"
                    >
                      <Trash2 size={15} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Manual Time Log Modal */}
      <Modal
        isOpen={manualOpen}
        onClose={() => !savingManual && setManualOpen(false)}
        title="Log Manual Time"
      >
        <form onSubmit={handleManualSubmit} noValidate>
          <Input
            label="Work Description"
            name="description"
            placeholder="e.g., Implemented API caching and tests"
            value={manualForm.description}
            onChange={(e) =>
              setManualForm((p) => ({ ...p, description: e.target.value }))
            }
          />

          <div className="form-grid-2">
            <div className="form-group">
              <label className="form-label" htmlFor="manual-task">
                Task (Optional)
              </label>
              <select
                id="manual-task"
                className="form-control"
                value={manualForm.taskId}
                onChange={(e) => {
                  const tid = e.target.value;
                  const found = tasks.find((t) => t._id === tid);
                  setManualForm((p) => ({
                    ...p,
                    taskId: tid,
                    projectId: found?.project?._id || p.projectId,
                  }));
                }}
              >
                <option value="">No Task</option>
                {tasks.map((t) => (
                  <option key={t._id} value={t._id}>
                    {t.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="manual-project">
                Project (Optional)
              </label>
              <select
                id="manual-project"
                className="form-control"
                value={manualForm.projectId}
                onChange={(e) =>
                  setManualForm((p) => ({ ...p, projectId: e.target.value }))
                }
              >
                <option value="">No Project</option>
                {projects.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <Input
            label="Duration (Minutes)"
            name="durationMinutes"
            type="number"
            min="1"
            max="1440"
            value={manualForm.durationMinutes}
            onChange={(e) =>
              setManualForm((p) => ({ ...p, durationMinutes: e.target.value }))
            }
            required
          />

          <label className="settings-toggle-row" style={{ marginBottom: '1rem' }}>
            <span style={{ fontWeight: 600, fontSize: '0.88rem' }}>
              Billable Time Entry
            </span>
            <input
              type="checkbox"
              checked={manualForm.billable}
              onChange={(e) =>
                setManualForm((p) => ({ ...p, billable: e.target.checked }))
              }
            />
          </label>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
            <Button
              variant="secondary"
              onClick={() => setManualOpen(false)}
              disabled={savingManual}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={savingManual}>
              {savingManual ? 'Saving...' : 'Save Time Entry'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default TimesheetsPage;
