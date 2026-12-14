import { useState } from 'react'
import { ArrowLeft, ArrowRight, BookOpen } from 'lucide-react'

const guides = [
  ['repair','Right to Repair','A faulty laptop may need only a new battery. Ask a repair shop for a quote and check part availability before replacing it. New York’s repair law covers certain digital electronics.','https://ag.ny.gov/press-release/2024/attorney-general-james-reminds-consumers-its-easier-ever-get-electronics','Check coverage'],
  ['donate','Before donating','Some secondhand shops buy furniture or clothes. Others only sell them. Confirm that the organization wants your item in its current condition. Ask about quantity limits, appointments and pickup fees.','?map=give','Find recipients'],
  ['recycle','Before recycling','Check the item guide for the specific collection route. Some items require a drop-off instead of curbside collection.','?map=recycle','Find recycling sites'],
  ['collection','Scheduling a pickup','Check your collection day and whether a separate appointment is required.','?learn=pickup','Check your schedule'],
  ['take-back','Returns and drop-offs','Check accepted items and opening hours before traveling. Use the return program listed for your exact item.','?map=take-back','Find take-back sites'],
  ['compost','Compost locations','Your neighborhood may have a community garden that takes food scraps. Check its drop-off hours and accepted materials before you go.','?map=compost','Find compost sites'],
]

export default function ShortGuides({question, index}) {
  const [step, setStep] = useState(0)
  // Don't reveal the current item's routes until the player has answered.
  const related = ([id]) => question?.item.methods.includes(id) || (id === 'donate' && question?.item.methods.includes('reuse'))
  const tips = question ? [...guides.filter(related), ...guides.filter(g => !related(g))] : guides
  const position = ((question ? 0 : index) + step + tips.length) % tips.length
  const [,title,body,url,label] = tips[position]
  const move = n => setStep(s => (s + n + tips.length) % tips.length)
  return <aside className="vcard quiz-tips" aria-label="Short guides">
    <div className="tip-nav"><span><BookOpen size={17}/> Short guides</span>
      <span>{position+1} / {tips.length}</span></div>
    <h2>Tips for you</h2>
    <div aria-live="polite" aria-atomic="true" className="tip-content">
      <h3>{title}</h3>
      <p>{body}</p>
      <a href={url}>{label}</a>
    </div>
    <div className="tip-nav">
      <button className="btn" onClick={()=>move(-1)}><ArrowLeft size={16}/> Previous tip</button>
      <button className="btn" onClick={()=>move(1)}>Next tip <ArrowRight size={16}/></button>
    </div>
  </aside>
}
