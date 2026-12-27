import { createContext, useContext } from 'react'

export const AppContext = createContext(null)

export function useTheme() {
  return useContext(AppContext)
}
