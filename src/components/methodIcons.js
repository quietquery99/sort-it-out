import { Armchair, BatteryCharging, Bike, BookOpen, HeartPulse, House, Monitor, Shirt, ShoppingBag, Store, Gift, Leaf, Recycle, Repeat2, Trash2, Truck, Undo2, Wrench } from 'lucide-react'

export const methodIcons = {
  donate: Gift, recycle: Recycle, 'take-back': Undo2, disposal: Trash2,
  compost: Leaf, collection: Truck, repair: Wrench, reuse: Repeat2, goods: ShoppingBag,
}

export const categoryIcons = {
  'Clothing & textiles': Shirt, 'Electronics & appliances': Monitor, Furniture: Armchair,
  'Household goods': House, 'Books & hobbies': BookOpen, 'Food & compost': Leaf,
  'Health & care': HeartPulse, 'Bikes & auto': Bike, 'Special waste': BatteryCharging, 'Secondhand shops': Store,
}
