import { createContext, useState } from 'react'

export const AreaContext = createContext(null)
export function PickupProvider({ theme, children }) {
  const [areaId, setAreaId] = useState('')
  return <AreaContext.Provider value={{ areaId, setAreaId, theme }}>{children}</AreaContext.Provider>
}
