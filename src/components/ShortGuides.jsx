const guides = [
  ['repair','Right to Repair','Ask for a quote and check part availability before replacing a device. New York’s repair law covers certain digital electronics.','https://ag.ny.gov/press-release/2024/attorney-general-james-reminds-consumers-its-easier-ever-get-electronics','Check coverage'],
  ['donate','Before donating','Confirm that the organization wants this item in its current condition. Ask about quantity limits, appointments and pickup fees.','?map=give','Find recipients'],
  ['recycle','Before recycling','Check the item guide for the specific collection route. Some items require a drop-off instead of curbside collection.','?map=recycle','Find recycling sites'],
  ['collection','Scheduling a pickup','Check your collection day and whether a separate appointment is required.','?learn=pickup','Check your schedule'],
  ['take-back','Returns and drop-offs','Check accepted items and opening hours before traveling. Use the return program listed for your exact item.','?map=take-back','Find take-back sites'],
  ['compost','Compost locations','Check the accepted materials for the location you choose.','?map=compost','Find compost sites'],
]
export default function ShortGuides({item}) {
  return <div className="guides">
    {guides.filter(([id])=>!item || id==='repair' || item.methods.includes(id)).map(([id,title,body,url,label])=>
      <details key={id}><summary>{title}</summary><p>{body}</p><a href={url}>{label}</a></details>)}
    {!item && <a className="btn primary" href="?learn=quiz">Practice with the quiz</a>}
  </div>
}
