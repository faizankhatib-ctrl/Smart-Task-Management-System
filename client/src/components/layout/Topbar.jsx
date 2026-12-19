import { Link } from 'react-router-dom';
import { Menu, Plus, Search, Timer } from 'lucide-react';
import { Button } from '../common';

function Topbar({
  title,
  onOpenMenu,
  onOpenCommand,
  onToggleFocus,
  focusActive,
}) {
  return (
    <header className="topbar">
      <div className="topbar-left">
        <button
          type="button"
          className="btn btn-ghost btn-sm topbar-menu-btn"
          onClick={onOpenMenu}
          aria-label="Open navigation menu"
        >
          <Menu size={20} />
        </button>
        <div className="topbar-breadcrumb">
          <span className="topbar-crumb-root">TaskFlow</span>
          <span className="topbar-crumb-sep">/</span>
          <h1 className="topbar-title">{title}</h1>
        </div>
      </div>

      <div className="topbar-actions">
        <button
          type="button"
          className="cmd-trigger-pill"
          onClick={onOpenCommand}
          aria-label="Open command palette"
        >
          <span className="cmd-trigger-left">
            <Search size={14} />
            <span>Search or run command...</span>
          </span>
          <span className="kbd-badge">Ctrl K</span>
        </button>

        <button
          type="button"
          className={`ws-icon-btn ${focusActive ? 'active' : ''}`}
          onClick={onToggleFocus}
          title="Toggle Focus Timer"
          aria-label="Toggle Focus Timer"
        >
          <Timer size={17} />
        </button>

        <Link to="/add-task">
          <Button variant="primary" size="sm">
            <Plus size={16} />
            <span>New Task</span>
          </Button>
        </Link>
      </div>
    </header>
  );
}

export default Topbar;
