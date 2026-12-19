import { useEffect, useState } from 'react';
import { CheckCircle2, Pause, Play, RotateCcw, Timer, X } from 'lucide-react';
import { Badge, Button } from '../common';
import { updateTask } from '../../services/taskService';
import { useToast } from '../../context/ToastContext';

const PRESETS = [
  { label: '25m Focus', seconds: 25 * 60 },
  { label: '15m Sprint', seconds: 15 * 60 },
  { label: '5m Break', seconds: 5 * 60 },
];

const formatTimer = (totalSeconds) => {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

/**
 * Plays a gentle two-note completion chime using the Web Audio API.
 */
const playCompletionChime = () => {
  try {
    const AudioCtx =
      window.AudioContext || window.webkitAudioContext;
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
  const [selectedPreset, setSelectedPreset] = useState(PRESETS[0].seconds);
  const [secondsLeft, setSecondsLeft] = useState(PRESETS[0].seconds);
  const [running, setRunning] = useState(true);
  const [completing, setCompleting] = useState(false);

  // Reset countdown whenever a new task is focused
  useEffect(() => {
    if (!task) return;
    setSelectedPreset(PRESETS[0].seconds);
    setSecondsLeft(PRESETS[0].seconds);
    setRunning(true);
  }, [task?._id]);

  useEffect(() => {
    if (!task || !running) return undefined;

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
  }, [task, running, toast]);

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

  const handleMarkCompleted = async () => {
    setCompleting(true);
    try {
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
          <span>Focus Mode</span>
        </div>
        <button
          type="button"
          className="icon-btn"
          onClick={onClose}
          aria-label="Close focus timer"
        >
          <X size={16} />
        </button>
      </div>

      <div className="focus-timer-task">
        <span className="focus-timer-title">{task.title}</span>
        <Badge label={task.priority} />
      </div>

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
            <span>Mark Completed</span>
          </Button>
        )}
      </div>
    </aside>
  );
}

export default FocusTimer;
