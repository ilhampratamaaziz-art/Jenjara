import { createContext, useContext } from 'react';

export const InitialLoadContext = createContext<boolean>(false);

export function useInitialLoad(): boolean {
  return useContext(InitialLoadContext);
}
