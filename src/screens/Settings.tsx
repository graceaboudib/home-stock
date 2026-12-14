import { useRef, useState } from 'react';
import type { Settings } from '../logic/types';
import { saveSettings, exportJson, importJson, resetAll } from '../db';
import { DAYS } from './shared';

function ListEditor({ title, values, onChange }: { title: string; values: string[]; onChange: (v: string[]) => void }) {
  const [v, setV] = useState('');
  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const s = v.trim();
    if (s && !values.includes(s)) onChange([...values, s]);
    setV('');
  };
  return (
    <section>
      <h3 className="group-title">{title}</h3>
      <div className="card">
        <div className="chips-edit">
          {values.map(s => (
            <span className="pill" key={s}>{s}
              <button aria-label={`Remove ${s}`} onClick={() => onChange(values.filter(x => x !== s))}>✕</button>
            </span>
          ))}
        </div>
        <form className="add-extra" style={{ padding: '0 12px 12px' }} onSubmit={add}>
          <input value={v} onChange={e => setV(e.target.value)} placeholder={`Add ${title.toLowerCase().replace(/s$/, '')}`} />
          <button className="btn secondary" disabled={!v.trim()}>Add</button>
        </form>
      </div>
    </section>
  );
}

export default function SettingsScreen({ settings }: { settings: Settings }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const save = (p: Partial<Settings>) => saveSettings({ ...settings, ...p });

  const doExport = async () => {
    const name = `home-stock-${new Date().toISOString().slice(0, 10)}.json`;
    const file = new File([await exportJson()], name, { type: 'application/json' });
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: name }).catch(() => {});
      return;
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  const doImport = async (f: File | undefined) => {
    if (!f) return;
    if (!confirm('Replace ALL current data with this backup?')) return;
    try { await importJson(await f.text()); alert('Backup restored.'); }
    catch (e) { alert(`Import failed: ${(e as Error).message}`); }
    finally { if (fileRef.current) fileRef.current.value = ''; }
  };

  return (
    <div className="screen form">
      <div className="header"><h1>Settings</h1></div>

      <label>Shopping day
        <select value={settings.shoppingDay} onChange={e => save({ shoppingDay: Number(e.target.value) })}>
          {DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}
        </select></label>
      <p className="hint">Weekly staples are added to the list on this day.</p>

      <ListEditor title="Stores" values={settings.stores} onChange={stores => save({ stores })} />
      <ListEditor title="Categories" values={settings.categories} onChange={categories => save({ categories })} />

      <button className="btn secondary block" onClick={() => save({ setupDone: false })}>Add common items…</button>

      <h3 className="group-title">Backup</h3>
      <button className="btn block" onClick={doExport}>Export backup</button>
      <button className="btn secondary block" onClick={() => fileRef.current?.click()}>Import backup…</button>
      <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={e => doImport(e.target.files?.[0])} />
      <p className="hint">Your data lives only on this phone. Export now and then and keep the file in iCloud Drive.</p>

      <h3 className="group-title">Danger zone</h3>
      <button className="btn danger block" onClick={async () => {
        if (confirm('Delete all items, the list and settings? Export a backup first if unsure.')) await resetAll();
      }}>Reset all data</button>
    </div>
  );
}
