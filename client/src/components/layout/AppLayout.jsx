import { useEffect, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import Sidebar from './Sidebar';
import Topbar from './Topbar';
import { CommandPalette, ShortcutsModal } from '../common';
import FocusTimer from '../tasks/FocusTimer';

const PAGE_TITLES = {
  '/dashboard': 'Dashboard',
  '/projects': 'Projects',
  '/team': 'Team & Roles',
  '/verify-email': 'Verify Email',
  '/tasks': 'My Tasks',
  '/add-task': 'Add Task',
  '/tasks/new': 'Add Task',
  '/calendar': 'Calendar & Timeline',
  '/timesheets': 'Time Tracking & Timesheets',
  '/analytics': 'Analytics & Reports',
  '/ai-assistant': 'AI Productivity Assistant',
  '/profile': 'Profile & Settings',
};

function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [focusTask, setFocusTask] = useState(null);

  const { pathname } = useLocation();
  const navigate = useNavigate();
  const title = pathname.startsWith('/projects/')
    ? 'Project Workspace'
    : PAGE_TITLES[pathname] || 'Workspace';

  useEffect(() => {
    setSidebarOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!sidebarOpen) return undefined;
    const handleEsc = (event) => {
      if (event.key === 'Escape') setSidebarOpen(false);
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [sidebarOpen]);

  useEffect(() => {
    const handleShortcut = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setShortcutsOpen(false);
        setCommandOpen((prev) => !prev);
        return;
      }

      const target = event.target;
      const tag = target?.tagName;
      const isEditable =
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        Boolean(target?.isContentEditable);

      if (isEditable || event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }

      if (event.key.toLowerCase() === 'n') {
        event.preventDefault();
        setCommandOpen(false);
        setShortcutsOpen(false);
        navigate('/add-task');
      } else if (event.key === '?') {
        event.preventDefault();
        setCommandOpen(false);
        setShortcutsOpen((prev) => !prev);
      }
    };

    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, [navigate]);

  const handleToggleFocus = () => {
    setFocusTask((prev) =>
      prev
        ? null
        : {
            title: 'Deep Work Focus Session',
            priority: 'Medium',
          }
    );
  };

  return (
    <div className="app-shell">
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onOpenShortcuts={() => setShortcutsOpen(true)}
      />
      <div className="app-main">
        <Topbar
          title={title}
          onOpenMenu={() => setSidebarOpen(true)}
          onOpenCommand={() => setCommandOpen(true)}
          onToggleFocus={handleToggleFocus}
          focusActive={Boolean(focusTask)}
        />
        <main className="page-content">
          <Outlet context={{ startFocus: setFocusTask }} />
        </main>
      </div>

      <CommandPalette
        isOpen={commandOpen}
        onClose={() => setCommandOpen(false)}
      />

      <ShortcutsModal
        isOpen={shortcutsOpen}
        onClose={() => setShortcutsOpen(false)}
      />

      <FocusTimer task={focusTask} onClose={() => setFocusTask(null)} />
    </div>
  );
}

export default AppLayout;
