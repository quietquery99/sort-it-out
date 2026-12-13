import { Apple, Archive, Armchair, Sprout, BatteryCharging, Bike, BookOpen, CalendarDays, Car, HeartPulse, House, Monitor, Refrigerator, Shirt, ShoppingBag, Store, Gift, Leaf, Recycle, Repeat2, Trash2, Truck, Undo2, Wrench } from 'lucide-react'

export const categoryStyles = {
  Electronics: ['#7B3FE4', Monitor],
  'Special waste': ['#B26A00', BatteryCharging],
  Appliances: ['#4B6584', Refrigerator],
  'Household goods': ['#C42675', Armchair],
  Recyclables: ['#23904F', Recycle],
  'Food and yard': ['#7A4A27', Leaf],
  'Other waste': ['#5F6B76', Trash2],
}

export const methodIcons = {
  give: Gift, donate: Gift, recycle: Recycle, 'take-back': Undo2, disposal: Trash2,
  compost: Leaf, collection: Truck, repair: Wrench, reuse: Repeat2, goods: ShoppingBag, programs: CalendarDays,
}

export const categoryIcons = {
  'Community drop-offs': Sprout, 'Smart composting bins': Archive, 'Plastic bags & film': ShoppingBag,
  'Clothing & textiles': Shirt, 'Electronics & appliances': Monitor, Furniture: Armchair,
  'Household goods': House, 'Books & hobbies': BookOpen, 'Food & beverages': Apple,
  'Health & care': HeartPulse, 'Bikes & auto': Bike, Automotive: Car, 'Special waste': BatteryCharging, 'Secondhand shops': Store,
}
