import { Apple, Archive, Armchair, Sprout, BatteryCharging, Bike, BookOpen, Car, HeartPulse, House, Monitor, Shirt, ShoppingBag, Store, Gift, Leaf, Recycle, Repeat2, Trash2, Truck, Undo2, Wrench } from 'lucide-react'

export const methodIcons = {
  give: Gift, donate: Gift, recycle: Recycle, 'take-back': Undo2, disposal: Trash2,
  compost: Leaf, collection: Truck, repair: Wrench, reuse: Repeat2, goods: ShoppingBag,
}

export const categoryIcons = {
  'Community drop-offs': Sprout, 'Smart composting bins': Archive, 'Plastic bags & film': ShoppingBag,
  'Clothing & textiles': Shirt, 'Electronics & appliances': Monitor, Furniture: Armchair,
  'Household goods': House, 'Books & hobbies': BookOpen, 'Food & beverages': Apple,
  'Health & care': HeartPulse, 'Bikes & auto': Bike, Automotive: Car, 'Special waste': BatteryCharging, 'Secondhand shops': Store,
}
