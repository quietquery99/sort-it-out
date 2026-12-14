// All published times are local to NYC. Convert using the offset on the event date.
const nyHour = new Intl.DateTimeFormat('en-US', { timeZone:'America/New_York', hour:'2-digit', hourCycle:'h23' })
function instant(day, time) {
  const offset = 12 - Number(nyHour.format(new Date(day+'T12:00Z')))
  return Date.parse(day+'T'+time+'Z') + offset * 3600000
}
const stamp = time => new Date(time).toISOString().replace(/[-:]/g,'').slice(0,15)+'Z'
const escapeText = s => s.replace(/([\\;,])/g,'\\$1').replace(/\r\n?|\n/g,'\\n')
const encode = new TextEncoder()
function fold(line) {
  if (encode.encode(line).length<=75) return line
  let n=0, out=''
  for(const c of line) {
    const size=encode.encode(c).length
    if(n+size>75) { out+='\r\n '; n=1 }
    out+=c
    n+=size
  }
  return out
}

export function eventReminder(e, day, now=Date.now()) {
  const start = e.start && instant(day,e.start)
  const end = e.end && instant(day,e.end)
  const location = e.online ? 'Online' : e.address || e.nta || e.borough || ''
  const notes = [e.hours,e.accepts,e.website].filter(Boolean).join('\n')
  const trigger = !start ? '-PT6H' : start-now>3600000 ? '-PT1H' :
    start>now ? 'PT0S' : end-now>900000 ? 'RELATED=END:-PT15M' : 'RELATED=END:PT0S'
  return [
    'BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Sort It//NYC Events//EN','BEGIN:VEVENT',
    'UID:'+escapeText(e.id)+'-'+day+'@sortitout','DTSTAMP:'+stamp(now),
    ...(start ? ['DTSTART:'+stamp(start)] : ['DTSTART;VALUE=DATE:'+day.replaceAll('-','')]),
    ...(end && end>start ? ['DTEND:'+stamp(end)] : []),
    'SUMMARY:'+escapeText(e.name),'LOCATION:'+escapeText(location),'DESCRIPTION:'+escapeText(notes),
    'BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+escapeText(e.name),
    'TRIGGER'+(trigger.startsWith('RELATED') ? ';' : ':')+trigger,
    'END:VALARM','END:VEVENT','END:VCALENDAR','',
  ].map(fold).join('\r\n')
}

export function saveCalendar(contents, filename) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([contents], { type:'text/calendar;charset=utf-8' }))
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href),1000)
}
