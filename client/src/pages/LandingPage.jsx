import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  CalendarDays,
  Columns3,
  Command,
  Github,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  Sun,
  Moon,
  Timer,
  Zap,
} from 'lucide-react';
import { Badge, Button } from '../components/common';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

const ABOUT_CARDS = [
  {
    tag: 'The Problem',
    tagClass: 'about-tag-coral',
    title: 'Fragmented tools slow execution',
    description:
      'Scattered to-do lists, missed deadlines, and constant context-switching kill daily productivity.',
  },
  {
    tag: 'The Solution',
    tagClass: 'about-tag-mint',
    title: 'One unified productivity flow',
    description:
      'TaskFlow unifies visual Kanban task tracking, calendar deadlines, Pomodoro focus sessions, and real-time analytics in one fast workspace.',
  },
  {
    tag: 'Who It Is For',
    tagClass: 'about-tag-cyan',
    title: 'Built for focused builders',
    description:
      'Built for developers, students, and modern teams who want a distraction-free, keyboard-first productivity system.',
  },
];

const INITIAL_WINDOW_TASKS = [
  {
    id: 'w-1',
    title: 'Configure MongoDB Atlas Indexes',
    priority: 'High',
    status: 'Pending',
  },
  {
    id: 'w-2',
    title: 'Build Drag-and-Drop Kanban Board',
    priority: 'High',
    status: 'In Progress',
  },
  {
    id: 'w-3',
    title: 'Wire Forgot Password OTP Flow',
    priority: 'Medium',
    status: 'In Progress',
  },
  {
    id: 'w-4',
    title: 'Ship Obsidian Bento Design System',
    priority: 'Low',
    status: 'Completed',
  },
];

const KANBAN_COLUMNS = [
  { status: 'Pending', dotClass: 'kanban-dot-pending' },
  { status: 'In Progress', dotClass: 'kanban-dot-progress' },
  { status: 'Completed', dotClass: 'kanban-dot-completed' },
];

const NEXT_STATUS = {
  Pending: 'In Progress',
  'In Progress': 'Completed',
  Completed: 'Pending',
};

const CORE_FEATURES = [
  {
    icon: Columns3,
    badge: 'Kanban + List',
    accentBg: 'rgba(0, 229, 163, 0.14)',
    accentBorder: 'rgba(0, 229, 163, 0.32)',
    accentColor: '#00E5A3',
    title: 'Drag-and-Drop Kanban Board',
    description:
      'Move tasks smoothly across Pending, In Progress, and Completed columns with instant updates and overdue highlights.',
  },
  {
    icon: Timer,
    badge: '25:00',
    badgeMono: true,
    accentBg: 'rgba(56, 189, 248, 0.14)',
    accentBorder: 'rgba(56, 189, 248, 0.32)',
    accentColor: '#38BDF8',
    title: 'Built-in Pomodoro Focus Timer',
    description:
      'Stay locked in without leaving your tasks—launch focus presets directly from any card and mark it done in one click.',
  },
  {
    icon: CalendarDays,
    badge: 'Monthly Grid',
    accentBg: 'rgba(245, 158, 11, 0.14)',
    accentBorder: 'rgba(245, 158, 11, 0.32)',
    accentColor: '#F59E0B',
    title: 'Calendar & Deadline Tracking',
    description:
      'Never miss a due date with an interactive monthly calendar, priority-coded pills, and a day-level agenda drawer.',
  },
  {
    icon: BarChart3,
    badge: 'CSV Export',
    accentBg: 'rgba(0, 229, 163, 0.14)',
    accentBorder: 'rgba(0, 229, 163, 0.32)',
    accentColor: '#00E5A3',
    title: 'Real-Time Analytics & CSV Export',
    description:
      'Track completion rates, priority breakdowns, and 7-day trends with SVG charts, plus export reports in 1 click.',
  },
  {
    icon: Command,
    accentBg: 'rgba(56, 189, 248, 0.14)',
    accentBorder: 'rgba(56, 189, 248, 0.32)',
    accentColor: '#38BDF8',
    title: 'Keyboard-First Speed',
    description:
      'Jump anywhere via the Command Palette, create tasks instantly, or view shortcuts without touching your mouse.',
    keycaps: ['Ctrl+K', 'N', '?'],
  },
  {
    icon: ShieldCheck,
    badge: 'bcrypt + JWT',
    accentBg: 'rgba(251, 113, 133, 0.14)',
    accentBorder: 'rgba(251, 113, 133, 0.32)',
    accentColor: '#FB7185',
    title: 'Enterprise-Grade Security',
    description:
      'JWT Auth, bcrypt password hashing, Forgot Password OTP reset, and strict per-user MongoDB task isolation.',
  },
];

const METRICS_STRIP = [
  { value: '< 50ms', label: 'UI Updates' },
  { value: '100%', label: 'JWT Isolated' },
  { value: '6+', label: 'Productivity Views' },
  { value: '1-Click', label: 'CSV Export' },
];

const PRIORITY_BORDER_CLASS = {
  High: 'window-task-priority-high',
  Medium: 'window-task-priority-medium',
  Low: 'window-task-priority-low',
};

const TECH_STACK = [
  'MongoDB Atlas',
  'Express.js',
  'React 18',
  'Node.js',
  'JWT Auth',
  'REST API',
];

const formatClock = (totalSeconds) => {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

function LandingPage() {
  const { isAuthenticated } = useAuth();
  const { isDark, toggleTheme } = useTheme();

  const [windowTasks, setWindowTasks] = useState(INITIAL_WINDOW_TASKS);
  const [timerSeconds, setTimerSeconds] = useState(25 * 60);
  const [timerRunning, setTimerRunning] = useState(false);

  useEffect(() => {
    if (!timerRunning) return undefined;
    const interval = setInterval(() => {
      setTimerSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [timerRunning]);

  const advanceTask = (taskId) => {
    setWindowTasks((prev) =>
      prev.map((t) =>
        t.id === taskId ? { ...t, status: NEXT_STATUS[t.status] || 'Pending' } : t
      )
    );
  };

  const completedCount = windowTasks.filter(
    (t) => t.status === 'Completed'
  ).length;
  const completionPct = Math.round((completedCount / windowTasks.length) * 100);

  return (
    <div className="landing-page">
      <div className="landing-aurora" aria-hidden="true" />
      {/* 1. Sticky Glassmorphic Navbar */}
      <header className="landing-nav">
        <div className="landing-nav-inner">
          <Link to="/" className="brand-logo">
            <span className="brand-icon">
              <Zap size={17} />
            </span>
            <span className="brand-text">TaskFlow</span>
          </Link>

          <nav className="landing-nav-links" aria-label="Primary navigation">
            <a href="#about" className="landing-nav-link">
              About
            </a>
            <a href="#live-preview" className="landing-nav-link">
              Live Preview
            </a>
            <a href="#features" className="landing-nav-link">
              Features
            </a>
            <a href="#tech-stack" className="landing-nav-link">
              Tech Stack
            </a>
          </nav>

          <div className="landing-nav-actions">
            <button
              type="button"
              className="ws-icon-btn"
              onClick={toggleTheme}
              title={`Switch to ${isDark ? 'light' : 'dark'} theme`}
              aria-label={`Switch to ${isDark ? 'light' : 'dark'} theme`}
            >
              {isDark ? <Sun size={16} /> : <Moon size={16} />}
            </button>
            {isAuthenticated ? (
              <Link to="/dashboard">
                <Button variant="primary" size="sm">
                  <span>Open Dashboard</span>
                  <ArrowRight size={15} />
                </Button>
              </Link>
            ) : (
              <>
                <Link to="/login">
                  <Button variant="ghost" size="sm">
                    Sign In
                  </Button>
                </Link>
                <Link to="/register">
                  <Button variant="primary" size="sm">
                    <span>
                      Get Started<span className="landing-cta-extra"> Free</span>
                    </span>
                    <ArrowRight size={15} />
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="landing-container">
        {/* 2. Centered Flagship Hero Section */}
        <section className="hero-centered">
          <span className="hero-badge-pill">
            <span className="hero-pulse-dot" aria-hidden="true" />
            <span>Smart Task Management System &bull; MERN Stack</span>
          </span>

          <h1 className="hero-flagship-title">
            Organize Smarter. Ship Faster.{' '}
            <span className="hero-gradient-mint-cyan">Stay in Deep Flow.</span>
          </h1>

          <p className="hero-flagship-sub">
            TaskFlow brings your daily tasks, deadline calendar, Pomodoro focus
            timer, and completion analytics together in one fast, private
            workspace.
          </p>

          <div className="hero-flagship-ctas">
            <Link to={isAuthenticated ? '/dashboard' : '/register'}>
              <Button variant="primary" size="lg" className="btn-hero-glow">
                <span>
                  {isAuthenticated ? 'Open Dashboard' : 'Start Free Workspace'}
                </span>
                <ArrowRight size={17} />
              </Button>
            </Link>
            <a href="#live-preview" className="btn-dark-glass">
              Explore Live Preview
            </a>
          </div>
        </section>

        {/* Key Metrics / Social Proof Strip */}
        <section className="metrics-strip-section" aria-label="Platform highlights">
          <div className="metrics-strip-grid">
            {METRICS_STRIP.map(({ value, label }) => (
              <div key={label} className="metric-strip-item">
                <div className="metric-strip-val font-mono">{value}</div>
                <div className="metric-strip-label">{label}</div>
              </div>
            ))}
          </div>
        </section>

        {/* 3. What is TaskFlow? — Project Purpose & Overview */}
        <section id="about" className="about-section">
          <div className="section-header-center">
            <h2 className="section-title">What is TaskFlow?</h2>
            <p className="section-desc">
              Designed to replace fragmented notes and heavy project tools with
              a single, fast productivity system.
            </p>
          </div>

          <div className="about-grid-3">
            {ABOUT_CARDS.map(({ tag, tagClass, title, description }) => (
              <article key={tag} className="about-card">
                <span className={`about-tag ${tagClass}`}>{tag}</span>
                <h3 className="bento-title">{title}</h3>
                <p className="bento-desc">{description}</p>
              </article>
            ))}
          </div>
        </section>

        {/* 4. Interactive macOS-Style Workspace Preview */}
        <section
          id="live-preview"
          className="app-window-section"
          aria-label="Interactive TaskFlow workspace preview"
        >
          <div className="section-header-center" style={{ marginBottom: '2rem' }}>
            <h2 className="section-title">Try the interactive workspace</h2>
            <p className="section-desc">
              Click any task card below to advance its status, or start the
              built-in Focus Timer.
            </p>
          </div>

          <div className="app-window-frame">
            <div className="app-window-underglow" aria-hidden="true" />
            <div className="app-window">
            <div className="app-window-topbar">
              <div className="app-window-left">
                <div className="macos-dots" aria-hidden="true">
                  <span className="macos-dot macos-dot-red" />
                  <span className="macos-dot macos-dot-amber" />
                  <span className="macos-dot macos-dot-green" />
                </div>
                <span className="app-window-url">taskflow.app/workspace</span>
              </div>

              <div className="app-window-controls">
                <div className="window-timer-pill">
                  <span className="window-timer-clock">
                    {formatClock(timerSeconds)}
                  </span>
                  <button
                    type="button"
                    className="window-timer-btn"
                    onClick={() => setTimerRunning((prev) => !prev)}
                  >
                    {timerRunning ? <Pause size={12} /> : <Play size={12} />}
                    <span>{timerRunning ? 'Pause' : 'Start'}</span>
                  </button>
                  <button
                    type="button"
                    className="window-timer-reset"
                    onClick={() => {
                      setTimerRunning(false);
                      setTimerSeconds(25 * 60);
                    }}
                    aria-label="Reset focus timer"
                  >
                    <RotateCcw size={12} />
                  </button>
                </div>
              </div>
            </div>

            <div className="app-window-body">
              <div className="window-progress-bar-row">
                <span
                  className="font-mono"
                  style={{ fontSize: '0.78rem', color: '#94a3b8' }}
                >
                  Completion Progress ({completedCount}/{windowTasks.length})
                </span>
                <div className="window-progress-track">
                  <div
                    className="window-progress-fill"
                    style={{ width: `${completionPct}%` }}
                  />
                </div>
                <span
                  className="font-mono"
                  style={{
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    color: '#00e5a3',
                  }}
                >
                  {completionPct}%
                </span>
              </div>

              <div className="window-kanban-grid">
                {KANBAN_COLUMNS.map(({ status, dotClass }) => {
                  const colTasks = windowTasks.filter(
                    (t) => t.status === status
                  );
                  return (
                    <div key={status} className="window-kanban-col">
                      <div className="window-col-head">
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.45rem',
                          }}
                        >
                          <span className={`kanban-dot ${dotClass}`} />
                          <span>{status}</span>
                        </span>
                        <span className="kbd-badge">{colTasks.length}</span>
                      </div>

                      {colTasks.length === 0 ? (
                        <div
                          style={{
                            padding: '1.25rem 0.5rem',
                            textAlign: 'center',
                            fontSize: '0.78rem',
                            color: '#6b7280',
                          }}
                        >
                          Click any card to move here
                        </div>
                      ) : (
                        colTasks.map((task) => (
                          <button
                            key={task.id}
                            type="button"
                            className={`window-task-card ${
                              PRIORITY_BORDER_CLASS[task.priority] || ''
                            }`}
                            onClick={() => advanceTask(task.id)}
                          >
                            <div className="window-task-title">{task.title}</div>
                            <div className="window-task-foot">
                              <Badge label={task.priority} />
                              <span className="window-task-hint">
                                Click to advance &rarr;
                              </span>
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
          </div>
        </section>

        {/* 5. Core Features Bento Grid */}
        <section id="features" className="bento-section">
          <div className="section-header-center">
            <h2 className="section-title">
              Everything required for focused execution
            </h2>
            <p className="section-desc">
              Six core capabilities engineered to keep your priorities moving
              from backlog to done.
            </p>
          </div>

          <div className="bento-grid-6">
            {CORE_FEATURES.map(
              ({
                icon: Icon,
                badge,
                badgeMono,
                accentBg,
                accentBorder,
                accentColor,
                title,
                description,
                keycaps,
              }) => (
                <article key={title} className="bento-feature-card">
                  <div>
                    <div className="bento-card-head">
                      <div
                        className="bento-icon"
                        style={{
                          background: accentBg,
                          borderColor: accentBorder,
                          color: accentColor,
                        }}
                      >
                        <Icon size={20} />
                      </div>
                      {badge && (
                        <span
                          className={`kbd-badge ${
                            badgeMono ? 'font-mono' : ''
                          }`}
                          style={
                            badgeMono ? { color: '#00e5a3' } : undefined
                          }
                        >
                          {badge}
                        </span>
                      )}
                    </div>
                    <h3 className="bento-title">{title}</h3>
                    <p className="bento-desc">{description}</p>
                  </div>

                  {keycaps && (
                    <div className="bento-keycaps">
                      {keycaps.map((k) => (
                        <kbd key={k} className="keycap-dark">
                          {k}
                        </kbd>
                      ))}
                    </div>
                  )}
                </article>
              )
            )}
          </div>
        </section>

        {/* 6. Tech Stack Strip + Final CTA */}
        <section id="tech-stack" className="tech-stack-section">
          <div className="section-header-center" style={{ marginBottom: '1.75rem' }}>
            <h2 className="section-title" style={{ fontSize: '1.6rem' }}>
              Powered by a modern MERN architecture
            </h2>
          </div>
          <div className="tech-pills-wrap">
            {TECH_STACK.map((tech) => (
              <span key={tech} className="tech-pill">
                <span className="tech-pill-dot" aria-hidden="true" />
                <span>{tech}</span>
              </span>
            ))}
          </div>
        </section>

        <section className="landing-cta-band">
          <h2 className="section-title">Ready to take control of your tasks?</h2>
          <p className="section-desc" style={{ marginBottom: '1.75rem' }}>
            Create your private TaskFlow account in seconds and organize every
            deadline with confidence.
          </p>
          <div className="hero-flagship-ctas">
            <Link to={isAuthenticated ? '/dashboard' : '/register'}>
              <Button variant="primary" size="lg">
                <span>
                  {isAuthenticated
                    ? 'Open Dashboard'
                    : 'Create Free Account'}
                </span>
                <ArrowRight size={17} />
              </Button>
            </Link>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="landing-container landing-footer-inner">
          <a
            href="https://github.com/faizankhatib-ctrl/Smart-Task-Management-System"
            target="_blank"
            rel="noopener noreferrer"
            className="landing-footer-link"
          >
            <Github size={15} />
            <span>github.com/faizankhatib-ctrl/Smart-Task-Management-System</span>
          </a>
          <span className="font-mono">MERN Stack &bull; Obsidian Bento</span>
        </div>
      </footer>
    </div>
  );
}

export default LandingPage;
