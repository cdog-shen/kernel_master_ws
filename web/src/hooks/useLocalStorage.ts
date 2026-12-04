import { useCallback, useEffect, useState } from 'react';

const CHANGE_EVENT = 'reant-local-storage';

function readValue<T>(key: string, initialValue: T): T {
  const raw = localStorage.getItem(key);
  if (raw === null) return initialValue;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return initialValue;
  }
}

/**
 * 持久化到 localStorage 的 state。
 * 同页多个 hook 实例 / 其他标签页修改时自动同步。
 */
export function useLocalStorage<T>(
  key: string,
  initialValue: T,
): [T, (value: T | ((prev: T) => T)) => void] {
  const [stored, setStored] = useState<T>(() => readValue(key, initialValue));

  const setValue = useCallback(
    (value: T | ((prev: T) => T)) => {
      setStored((prev) => {
        const next = value instanceof Function ? value(prev) : value;
        localStorage.setItem(key, JSON.stringify(next));
        window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: { key } }));
        return next;
      });
    },
    [key],
  );

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === key) setStored(readValue(key, initialValue));
    };
    const onCustom = (e: Event) => {
      if ((e as CustomEvent<{ key?: string }>).detail?.key === key) {
        setStored(readValue(key, initialValue));
      }
    };
    window.addEventListener('storage', onStorage);
    window.addEventListener(CHANGE_EVENT, onCustom);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener(CHANGE_EVENT, onCustom);
    };
  }, [key, initialValue]);

  return [stored, setValue];
}
