// Is a month (1-12) inside a season like April-October? Also works for seasons over New Year (Nov-Mar).
const inSeason = (month, s) => !s.from || (s.from <= s.to ? month >= s.from && month <= s.to : month >= s.from || month <= s.to)

// Does a repeating schedule happen on this date?
export function happensOn(s, date) {
  if (!s.days.includes(date.getDay())) return false
  if (!inSeason(date.getMonth() + 1, s)) return false
  if (s.nth && Math.ceil(date.getDate() / 7) !== s.nth) return false   // e.g. only the 3rd Saturday
  return true
}

// A recurring date can be earlier than the next one-off event.
export function nextOccurrence(today, selected, dated, recurring, key) {
  const day = new Date(today)
  if (selected >= key(today)) {
    const start = new Date(selected + 'T12:00:00')
    day.setFullYear(start.getFullYear(),start.getMonth(),start.getDate()+1)
  }
  const once = dated.find(e=>e.date>=key(day))
  for (let i=0;recurring.length && i<366;i++,day.setDate(day.getDate()+1)) {
    if (once && once.date<=key(day)) return once
    if (recurring.some(s=>happensOn(s.schedule,day))) return {date:key(day)}
  }
  return once
}
