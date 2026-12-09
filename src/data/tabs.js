import { House, Trash2, Gift, MapPin, CalendarCheck, BookOpen, Landmark } from 'lucide-react'

// The tabs. The first five show on the phone bottom bar; the rest go under "More".
// The Report page has no tab: it opens from the "Report an issue" link at the bottom of Home.
// A tab with `sub` opens a drop-down menu of pages instead of going straight to the tab.
export const TABS = [
  { id: 'home',   label: 'Home',     Icon: House },
  { id: 'sort',   label: 'Disposal', Icon: Trash2 },
  { id: 'donate', label: 'Donate',   Icon: Gift },   // the donation directory
  { id: 'map',    label: 'Map',      Icon: MapPin },
  { id: 'events', label: 'Events',   Icon: CalendarCheck },
  { id: 'boards', label: 'Officials', Icon: Landmark },
  { id: 'learn',  label: 'Learn',    Icon: BookOpen, sub: [
    { id: 'district', label: 'Your district in numbers' },
    { id: 'pickup',   label: 'Pick up times' },
    { id: 'quiz',     label: 'How well do you know your trash?' },
    { id: 'guides',   label: 'Short Guides' },
  ] },
]