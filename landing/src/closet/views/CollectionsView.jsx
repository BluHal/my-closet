import { ArrowUpRight, Plus } from 'lucide-react';
import { Empty } from '../components/Common.jsx';
import { PiecePhoto } from '../components/Wardrobe.jsx';

export default function CollectionsView({ data, startSelection, openCollection }) {
  if (!data.collections.length) return <Empty title="A place for the pieces that belong together." action={() => startSelection('collection')} label="Make a collection">Work, winter, a weekend away. Collections share your existing pieces.</Empty>;
  return <div><div className="ca-view-tools"><p className="ca-muted">One piece can belong in several collections.</p><button className="ca-primary-button" onClick={() => startSelection('collection')}><Plus size={18}/>New collection</button></div><div className="ca-collection-list">{data.collections.map(collection => <button className="ca-collection-card" key={collection.id} onClick={() => openCollection(collection.id)}><div className="ca-collection-photos">{collection.itemIds.slice(0, 3).map(id => { const item = data.pieces.find(item => item.id === id); return item ? <PiecePhoto key={id} item={item}/> : null; })}</div><span><strong>{collection.name}</strong><small>{collection.itemIds.length} pieces</small></span><ArrowUpRight size={18}/></button>)}</div></div>;
}
