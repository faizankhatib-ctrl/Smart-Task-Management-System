import { Keyboard } from 'lucide-react';
import Modal from './Modal';

const SHORTCUTS = [
  { keys: ['Ctrl', 'K'], description: 'Open global Command Palette' },
  { keys: ['N'], description: 'Create a new task (/add-task)' },
  { keys: ['?'], description: 'Open Keyboard Shortcuts help' },
  { keys: ['Esc'], description: 'Close active modal or palette' },
];

function ShortcutsModal({ isOpen, onClose }) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Keyboard Shortcuts">
      <div className="shortcuts-intro">
        <Keyboard size={16} color="var(--accent-mint)" />
        <span>Navigate TaskFlow faster from anywhere in the workspace.</span>
      </div>

      <div className="shortcuts-list">
        {SHORTCUTS.map(({ keys, description }) => (
          <div key={description} className="shortcut-row">
            <span className="shortcut-desc">{description}</span>
            <span className="shortcut-keys">
              {keys.map((key) => (
                <kbd key={key} className="kbd-badge">
                  {key}
                </kbd>
              ))}
            </span>
          </div>
        ))}
      </div>
    </Modal>
  );
}

export default ShortcutsModal;
