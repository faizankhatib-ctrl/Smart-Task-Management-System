import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Pause,
  Play,
  RotateCcw,
  Square,
  Timer,
  X,
} from 'lucide-react';
import { Badge, Button } from '../common';
import { updateTask } from '../../services/taskService';
import {
  fetchActiveTimer,
  startTimeEntry,
  stopTimeEntry,
} from '../../services/timeService';
import { useToast } from '../../context/ToastContext';

const PRESETS = [
  { label: '25m Focus', seconds: 25 * 60 },
  { label: '15m Sprint', seconds: 15 * 60 },
  { label: '5m Break', seconds: 5 * 60 },
];

const formatTimer = (totalSeconds) => {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(
      2,
      '0'
    )}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

const playCompletionChime = () => {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const notes = [
      { freq: 523.25, delay: 0 },
      { freq: 659.25, delay: 0.16 },
    ];

    for (const { freq, delay } of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + delay);

      gain.gain.setValueAtTime(0.001, ctx.currentTime + delay);
      gain.gain.exponentialRampToValueAtTime(
        0.12,
        ctx.currentTime + delay + 0.03
      );
      gain.gain.exponentialRampToValueAtTime(
        0.0001,
        ctx.currentTime + delay + 0.55
      );

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + delay);
      osc.stop(ctx.currentTime + delay + 0.6);
    }

    setTimeout(() => {
      ctx.close?.().catch(() => {});
    }, 1000);
  } catch {
    // Ignore audio context restrictions cleanly
  }
};

function FocusTimer({ task, onClose, onTaskCompleted }) {
  const toast = useToast();
  const [mode, setMode] = useState('pomodoro'); // 'pomodoro' | 'track'
  const [selectedPreset, setSelectedPreset] = useState(PRESETS[0].seconds);
  const [secondsLeft, setSecondsLeft] = useState(PRESETS[0].seconds);
  const [running, setRunning] = useState(true);
  const [completing, setCompleting] = useState(false);

  // Live MongoDB TimeEntry tracking
  const [activeDbEntry, setActiveDbEntry] = useState(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [trackingBusy, setTrackingBusy] = useState(false);

  // Check if a DB timer is already running when opened
  useEffect(() => {
    if (!task) return;
    fetchActiveTimer()
      .then((res) => {
        if (res.entry) {
          setActiveDbEntry(res.entry);
          const diffSec = Math.max(
            0,
            Math.floor(
              (Date.now() - new Date(res.entry.startTime).getTime()) / 1000
            )
          );
          setElapsedSeconds(diffSec);
        } else {
          setActiveDbEntry(null);
          setElapsedSeconds(0);
        }
      })
      .catch(() => {});
  }, [task]);

  // Reset Pomodoro countdown when switching tasks
  useEffect(() => {
    if (!task) return;
    setSelectedPreset(PRESETS[0].seconds);
    setSecondsLeft(PRESETS[0].seconds);
    setRunning(true);
  }, [task?._id]);

  // Pomodoro tick
  useEffect(() => {
    if (!task || mode !== 'pomodoro' || !running) return undefined;

    const interval = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          playCompletionChime();
          toast.success(`Focus timer finished for "${task.title}"`);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [task, mode, running, toast]);

  // Live DB Stopwatch tick
  useEffect(() => {
    if (!task || !activeDbEntry) return undefined;
    const interval = setInterval(() => {
      const diffSec = Math.max(
        0,
        Math.floor(
          (Date.now() - new Date(activeDbEntry.startTime).getTime()) / 1000
        )
      );
      setElapsedSeconds(diffSec);
    }, 1000);
    return () => clearInterval(interval);
  }, [task, activeDbEntry]);

  if (!task) return null;

  const handlePreset = (seconds) => {
    setSelectedPreset(seconds);
    setSecondsLeft(seconds);
    setRunning(false);
  };

  const handleReset = () => {
    setRunning(false);
    setSecondsLeft(selectedPreset);
  };

  const handleStartLiveTrack = async () => {
    setTrackingBusy(true);
    try {
      const projectId =
        typeof task.project === 'string'
          ? task.project
          : task.project?._id || undefined;
      const res = await startTimeEntry({
        taskId: task._id || undefined,
        projectId,
        description: task.title,
      });
      setActiveDbEntry(res.entry);
      setElapsedSeconds(0);
      setMode('track');
      toast.success('Live timesheet tracking started');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to start live timer');
    } finally {
      setTrackingBusy(false);
    }
  };

  const handleStopAndSaveTrack = async () => {
    setTrackingBusy(true);
    try {
      const res = await stopTimeEntry();
      setActiveDbEntry(null);
      setElapsedSeconds(0);
      toast.success(
        `Saved ${res.entry?.durationMinutes || 0} min to Timesheets`
      );
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to stop timer');
    } finally {
      setTrackingBusy(false);
    }
  };

  const handleMarkCompleted = async () => {
    setCompleting(true);
    try {
      if (activeDbEntry) {
        await stopTimeEntry().catch(() => {});
        setActiveDbEntry(null);
      }
      const data = await updateTask(task._id, { status: 'Completed' });
      toast.success(`Marked "${task.title}" as Completed`);
      setRunning(false);
      onTaskCompleted?.(data.task);
      window.dispatchEvent(
        new CustomEvent('taskflow:task-updated', { detail: data.task })
      );
      onClose();
    } catch (error) {
      toast.error(
        error.response?.data?.message || 'Failed to mark task completed'
      );
    } finally {
      setCompleting(false);
    }
  };

  return (
    <aside
      className="focus-timer-widget"
      aria-label="Focus Mode Pomodoro Timer"
    >
      <div className="focus-timer-header">
        <div className="focus-timer-label">
          <Timer size={15} color="var(--accent-mint)" />
          <span>{activeDbEntry ? 'Live Tracking' : 'Focus Mode'}</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
          <button
            type="button"
            className={`kbd-badge ${mode === 'pomodoro' ? 'active' : ''}`}
            style={
              mode === 'pomodoro'
                ? { borderColor: 'var(--accent-mint)', color: 'var(--accent-mint)' }
                : undefined
            }
            onClick={() => setMode('pomodoro')}
          >
            Pomodoro
          </button>
          <button
            type="button"
            className={`kbd-badge ${mode === 'track' ? 'active' : ''}`}
            style={
              mode === 'track'
                ? { borderColor: 'var(--accent-mint)', color: 'var(--accent-mint)' }
                : undefined
            }
            onClick={() => setMode('track')}
          >
            Log Time
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close focus timer"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      <div className="focus-timer-task">
        <span className="focus-timer-title">
          {activeDbEntry?.task?.title || task.title}
        </span>
        <Badge label={task.priority || 'Medium'} />
      </div>

      {mode === 'pomodoro' ? (
        <>
          <div className="focus-timer-clock font-mono">
            {formatTimer(secondsLeft)}
          </div>

          <div className="focus-timer-presets">
            {PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                className={`focus-preset-btn ${
                  selectedPreset === preset.seconds ? 'active' : ''
                }`}
                onClick={() => handlePreset(preset.seconds)}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div className="focus-timer-actions">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setRunning((prev) => !prev)}
            >
              {running ? <Pause size={14} /> : <Play size={14} />}
              <span>{running ? 'Pause' : 'Start'}</span>
            </Button>

            <Button
              variant="ghost"
              size="sm"
              onClick={handleReset}
              aria-label="Reset timer"
            >
              <RotateCcw size={14} />
              <span>Reset</span>
            </Button>

            {task?._id && (
              <Button
                variant="primary"
                size="sm"
                loading={completing}
                onClick={handleMarkCompleted}
                style={{ marginLeft: 'auto' }}
              >
                {!completing && <CheckCircle2 size={14} />}
                <span>Complete</span>
              </Button>
            )}
          </div>
        </>
      ) : (
        <>
          <div className="focus-timer-clock font-mono">
            {formatTimer(elapsedSeconds)}
          </div>

          <div className="focus-timer-actions">
            {activeDbEntry ? (
              <Button
                variant="danger"
                size="sm"
                fullWidth
                loading={trackingBusy}
                onClick={handleStopAndSaveTrack}
              >
                <Square size={14} />
                <span>Stop &amp; Save to Timesheet</span>
              </Button>
            ) : (
              <Button
                variant="primary"
                size="sm"
                fullWidth
                loading={trackingBusy}
                onClick={handleStartLiveTrack}
              >
                <Play size={14} />
                <span>Start MongoDB Time Tracker</span>
              </Button>
            )}
          </div>
        </>
      )}
    </aside>
  );
}

export default FocusTimer;
