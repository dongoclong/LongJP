import { createContext, useContext } from 'react';
import type { Tone } from './tone';

/** The open tab's flavor, for parts that need its name and not just its colors (Wagara). */
export const TabToneContext = createContext<Tone>('matcha');
export const useTabTone = () => useContext(TabToneContext);
