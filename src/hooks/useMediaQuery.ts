import { useCallback, useMemo, useSyncExternalStore } from "react";

export function useMediaQuery(query: string) {
  const media = useMemo(() => window.matchMedia(query), [query]);
  const subscribe = useCallback((onChange: () => void) => {
    if (!media.addEventListener) {
      media.addListener(onChange);
      return () => media.removeListener(onChange);
    }
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [media]);

  return useSyncExternalStore(
    subscribe,
    () => media.matches,
    () => false,
  );
}

export function usePhoneLayout() {
  return useMediaQuery("(max-width: 767px), (max-width: 991px) and (max-height: 500px) and (pointer: coarse)");
}

export function useDesktopLayout() {
  return useMediaQuery("(min-width: 992px)");
}
