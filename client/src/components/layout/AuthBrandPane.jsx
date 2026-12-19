import { Link } from 'react-router-dom';
import { Zap, ShieldCheck, Command, BarChart3 } from 'lucide-react';

const HIGHLIGHTS = [
  {
    icon: Command,
    title: 'Instant Command Palette',
    desc: 'Navigate and act anywhere in your workspace with Ctrl + K.',
  },
  {
    icon: ShieldCheck,
    title: 'Private JWT Isolation',
    desc: 'Your tasks are hashed, scoped, and visible strictly to your account.',
  },
  {
    icon: BarChart3,
    title: 'Live Deadline Analytics',
    desc: 'Track completion rates, priorities, and upcoming milestones cleanly.',
  },
];

function AuthBrandPane({ headline, subtitle }) {
  return (
    <section className="auth-brand-pane" aria-label="TaskFlow overview">
      <div>
        <Link to="/" className="brand-logo" style={{ marginBottom: '3rem' }}>
          <span className="brand-icon">
            <Zap size={17} />
          </span>
          <span className="brand-text">TaskFlow</span>
        </Link>

        <h1 className="auth-brand-headline">{headline}</h1>
        <p className="auth-brand-sub">{subtitle}</p>

        <div className="auth-highlights">
          {HIGHLIGHTS.map(({ icon: Icon, title, desc }) => (
            <div key={title} className="auth-highlight-card">
              <div className="auth-highlight-icon">
                <Icon size={18} />
              </div>
              <div>
                <div style={{ fontWeight: 600, fontSize: '0.94rem' }}>{title}</div>
                <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                  {desc}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="font-mono" style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
        TaskFlow &bull; Obsidian Productivity System
      </div>
    </section>
  );
}

export default AuthBrandPane;
