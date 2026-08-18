import React, { createContext, useContext, useCallback, useRef } from 'react';

const CACHE_KEY = 'syp-vendor-follow-cache-v1';

function loadCache(): Map<string, boolean> {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    const obj = raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
    return new Map(Object.entries(obj));
  } catch {
    return new Map();
  }
}

function saveCache(cache: Map<string, boolean>) {
  try {
    const obj: Record<string, boolean> = {};
    cache.forEach((v, k) => { obj[k] = v; });
    localStorage.setItem(CACHE_KEY, JSON.stringify(obj));
  } catch { /**/ }
}

interface VendorFollowContextValue {
  getCachedFollow: (vendorId: string) => boolean | undefined;
  setCachedFollow: (vendorId: string, following: boolean) => void;
  clearCachedFollow: (vendorId: string) => void;
}

const VendorFollowContext = createContext<VendorFollowContextValue>({
  getCachedFollow: () => undefined,
  setCachedFollow: () => {},
  clearCachedFollow: () => {},
});

export function VendorFollowProvider({ children }: { children: React.ReactNode }) {
  const cacheRef = useRef<Map<string, boolean>>(loadCache());

  const getCachedFollow = useCallback((vendorId: string) => {
    return cacheRef.current.get(vendorId);
  }, []);

  const setCachedFollow = useCallback((vendorId: string, following: boolean) => {
    cacheRef.current.set(vendorId, following);
    saveCache(cacheRef.current);
  }, []);

  const clearCachedFollow = useCallback((vendorId: string) => {
    cacheRef.current.delete(vendorId);
    saveCache(cacheRef.current);
  }, []);

  return (
    <VendorFollowContext.Provider value={{ getCachedFollow, setCachedFollow, clearCachedFollow }}>
      {children}
    </VendorFollowContext.Provider>
  );
}

export function useVendorFollowCache() {
  return useContext(VendorFollowContext);
}
