import { useMemo, useState } from 'react';
import { Plus, Shirt } from 'lucide-react';
import { DateField, ErrorMessage, PieceList, useAction } from '../components/Common.jsx';
import { localDay, money, wearStats } from '../domain.js';

export default function TodayView({ data, onOpen, startSelection, removeWears }) {
  const [date, setDate] = useState(localDay()), [period, setPeriod] = useState('month');
  const { run, error } = useAction();
  const entries = data.wears.filter(wear => wear.date === date);
  const items = entries.map(wear => data.pieces.find(item => item.id === wear.pieceId)).filter(Boolean);
  const rotation = useMemo(() => data.pieces.filter(item => !item.draft && (!data.preferences.hideSamples || !item.sample)).map(item => ({ item, stats: wearStats(item.id, data.wears, period) })).sort((a, b) => b.stats.count - a.stats.count), [data, period]);
  const total = rotation.reduce((sum, entry) => sum + entry.stats.count, 0);
  const logged = rotation.filter(entry => entry.stats.count > 0).length;
  const addPieces = () => startSelection('wear', [], { date, returnTo: 'today' });
  return <div className="ca-journal">
    <section className="ca-daily-entry" aria-label="Daily wear log">
      <div className="ca-view-tools"><DateField value={date} onChange={value => { if (value) setDate(value); }}/><button className="ca-primary-button" onClick={addPieces}><Plus size={18}/>Add pieces</button></div>
      <div className="ca-journal-page">
        <div className="ca-journal-heading"><h2>{date === localDay() ? 'What you wore today.' : 'What you wore.'}</h2><span>{items.length} {items.length === 1 ? 'piece' : 'pieces'}</span></div>
        {items.length ? <PieceList items={items} onOpen={onOpen} onRemove={id => run(() => removeWears(entries.filter(entry => entry.pieceId === id)))}/> : <div className="ca-journal-empty"><Shirt size={36} aria-hidden="true"/><p>A little space for today’s look.</p><p className="ca-muted">Choose one piece or a whole outfit.<br/>You can always come back and add more.</p><button className="ca-text-button" onClick={addPieces}>Choose pieces<Plus size={16}/></button></div>}
      </div>
      <ErrorMessage>{error}</ErrorMessage>
    </section>
    <section className="ca-rotation" aria-labelledby="rotation-title">
      <div className="ca-rotation-heading"><h2 id="rotation-title">Your rotation.</h2><label><span className="ca-sr-only">Statistics period</span><select aria-label="Statistics period" value={period} onChange={event => setPeriod(event.target.value)}><option value="month">Last 30 days</option><option value="year">Last year</option><option value="all">All logged days</option></select></label></div>
      <div className="ca-rotation-stats"><p><strong>{total}</strong><span>logged {total === 1 ? 'wear' : 'wears'}</span></p><p><strong>{logged}</strong><span>{logged === 1 ? 'piece' : 'pieces'} in rotation</span></p></div>
      <p className="ca-rotation-note ca-muted">Based on the days you’ve logged.</p>
      <div className="ca-rotation-list">{rotation.filter(entry => entry.stats.count).slice(0, 8).map(({ item, stats }) => <button key={item.id} onClick={() => onOpen(item.id)}><span>{item.name}</span><span>{stats.count} {stats.count === 1 ? 'day' : 'days'}{item.price != null ? ` · ${money(item.price / wearStats(item.id, data.wears).count, data.preferences.currency)} / logged wear` : ''}</span></button>)}</div>
      <details className="ca-quiet-details"><summary>Not logged in this period · {rotation.filter(entry => !entry.stats.count && !entry.item.archived).length}</summary><PieceList items={rotation.filter(entry => !entry.stats.count && !entry.item.archived).map(entry => entry.item)} onOpen={onOpen} empty="Everything currently in your wardrobe has a log in this period."/></details>
    </section>
  </div>;
}
