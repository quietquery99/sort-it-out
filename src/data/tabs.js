import { House, Trash2, MapPin, CalendarCheck, BookOpen, Landmark } from 'lucide-react'
import { learnTitles } from './terms.js'

// The tabs. The first five show on the phone bottom bar; the rest go under "More".
// The Report page has no tab: it opens from the "Report an issue" link at the bottom of Home.
// A tab with `sub` opens a drop-down menu of pages instead of going straight to the tab.
export const TABS = [
  { id: 'home',   label: 'Home',     Icon: House },
  { id: 'sort',   label: 'Disposal', Icon: Trash2 },
  { id: 'map',    label: 'Map',      Icon: MapPin },
  { id: 'events', label: 'Events',   Icon: CalendarCheck },
  { id: 'boards', label: 'Officials', Icon: Landmark },
  { id: 'learn',  label: 'Learn',    Icon: BookOpen, sub: Object.entries(learnTitles).map(([id,label])=>({ id,label })) },
]
