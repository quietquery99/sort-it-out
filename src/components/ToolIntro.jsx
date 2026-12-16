import './intro.css'

// Explanation and district choice shown before a report is generated.
export default function ToolIntro({ title, lede, cards, note, onSubmit, children, className = '' }) {
  return <section className={'tool-intro ' + className}>
    <h1>{title}</h1>
    <p className="tool-intro-lede">{lede}</p>
    <div className="tool-intro-pages">{cards.map(([heading, text]) =>
      <div key={heading}><b>{heading}</b><p>{text}</p></div>)}</div>
    {note && <p className="tool-intro-note">{note}</p>}
    <form className="tool-intro-pick" onSubmit={e => { e.preventDefault(); onSubmit() }}>{children}</form>
  </section>
}
