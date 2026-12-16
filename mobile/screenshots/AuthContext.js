import { createContext, useContext } from 'react';
import { Settings } from 'react-native';
import { FEED_WOODLAND_SCENES } from '../src/assets/feed-woodland-scenes';
import { user } from './fixtures';
const Context = createContext(null);
const value = { user, isLoading: false, isAuthenticated: true, isGracePeriodActive: false, refreshUser: async () => user, logout: async () => {} };
if (Settings.get('BorrowhoodCaptureScreen') === 'home') {
  value.feedWoodlandScene = FEED_WOODLAND_SCENES.findIndex(scene => scene.id === 'misty-creek');
}
export function AuthProvider({ children }) { return <Context.Provider value={value}>{children}</Context.Provider>; }
export function useAuth() { return useContext(Context); }
