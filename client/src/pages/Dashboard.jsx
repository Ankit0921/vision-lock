import { useState } from 'react';
import { VisionPanel } from '../components/VisionPanel.jsx';
import { FacePanel } from '../components/FacePanel.jsx';
import { HistoryPanel } from '../components/HistoryPanel.jsx';
import { SettingsPanel } from '../components/SettingsPanel.jsx';
import { useAuth } from '../services/auth.jsx';

const TABS = [
  { id: 'objects', label: 'Object detection' },
  { id: 'face', label: 'Face recognition' },
  { id: 'history', label: 'History' },
  { id: 'settings', label: 'Settings' },
];

export function Dashboard() {
  const [tab, setTab] = useState('objects');
  const { user } = useAuth();

  return (
    <main className="page">
      <header className="page-head">
        <div>
          <h1>Welcome back, {user?.name}</h1>
          <p className="sub">Application unlocked. Both vision pipelines run in this tab.</p>
        </div>
      </header>

      <div className="tabs" role="tablist">
        {TABS.map((entry) => (
          <button
            key={entry.id}
            type="button"
            role="tab"
            aria-selected={tab === entry.id}
            className={tab === entry.id ? 'tab active' : 'tab'}
            onClick={() => setTab(entry.id)}
          >
            {entry.label}
          </button>
        ))}
      </div>

      {tab === 'objects' && <VisionPanel />}
      {tab === 'face' && <FacePanel />}
      {tab === 'history' && <HistoryPanel />}
      {tab === 'settings' && <SettingsPanel />}
    </main>
  );
}
