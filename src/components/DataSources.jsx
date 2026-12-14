import { useId, useRef } from 'react'
import { Database, ExternalLink, X } from 'lucide-react'
import inventory from '../../DATASETS.md?raw'
import { pageSources, sourceIndex, repo } from '../data/pageSources'

const { links, snapshot } = sourceIndex(inventory)
export default function DataSources({ page, compact = false }) {
  const dialog = useRef(null)
  const titleId = useId()
  const [name, note, labels] = pageSources[page]
  return <>
    <button type="button" aria-label="Data sources" title="Data sources" className={compact ? 'xbtn source-icon' : 'nav-action'}
      aria-haspopup="dialog" onClick={() => { dialog.current.showModal(); dialog.current.scrollTop = 0 }}>
      <Database size={17} aria-hidden="true" />{!compact && <span>Data sources</span>}
    </button>
    <dialog className="source-dialog" ref={dialog} aria-labelledby={titleId} lang="en"
      onClick={e => { e.stopPropagation(); if (e.target === dialog.current) dialog.current.close() }}
      onKeyDown={e => e.stopPropagation()}>
      <div>
        <form method="dialog"><h2 id={titleId}>Data sources</h2><button className="xbtn" aria-label="Close data sources"><X size={18}/></button></form>
        <h3>{name}</h3>
        <p>{note}</p>
        {snapshot && <p className="small muted">Sort It inventory · {snapshot}</p>}
        <ul>{labels.map(label => {
          const url = links.get(label)
          return url && <li key={label}><a href={url} target="_blank" rel="noreferrer">
            {label[0].toUpperCase() + label.slice(1)} {url.startsWith(repo) && <small> · Sort It</small>}<ExternalLink size={14} aria-hidden="true"/>
          </a></li>
        })}</ul>
        <a href={repo+'DATASETS.md'} target="_blank" rel="noreferrer">All datasets and methods ↗</a>
      </div>
    </dialog>
  </>
}
