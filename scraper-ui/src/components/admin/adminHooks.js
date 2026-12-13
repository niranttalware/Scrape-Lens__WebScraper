import { useEffect, useRef, useState } from 'react';

/** Loads data with a loading/error state. `reloadKey` (any string) re-runs the loader. */
export function useResource(loader, reloadKey) {
  const loaderRef = useRef(loader);
  loaderRef.current = loader;
  const [state, setState] = useState({ data: null, loading: true, error: '' });
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setState(s => ({ ...s, loading: true, error: '' }));
    loaderRef.current()
      .then(data => { if (!cancelled) setState({ data, loading: false, error: '' }); })
      .catch(err => { if (!cancelled) setState({ data: null, loading: false, error: err.message || 'Could not load this data.' }); });
    return () => { cancelled = true; };
  }, [reloadKey, tick]);

  return { ...state, reload: () => setTick(t => t + 1) };
}

export function useDebounced(value, delay = 350) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);
  return debounced;
}
