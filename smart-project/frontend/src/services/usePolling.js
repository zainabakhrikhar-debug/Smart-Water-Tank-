import { useCallback, useEffect, useRef, useState } from 'react';

// recharge des donnees toutes les "seconds" secondes (0 : une seule fois)
export function usePolling(load, seconds, deps = []) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const latest = useRef(0);

  const reload = useCallback(async () => {
    const n = ++latest.current;
    try {
      const result = await load();
      if (n === latest.current) { setData(result); setError(''); }
    } catch (e) {
      if (n === latest.current) setError(e.message);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    reload();
    const timer = seconds > 0 ? setInterval(reload, seconds * 1000) : null;
    return () => { latest.current++; clearInterval(timer); };
  }, [reload, seconds]);

  return { data, error, reload };
}
