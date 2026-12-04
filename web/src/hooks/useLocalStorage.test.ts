import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { useLocalStorage } from '@/hooks/useLocalStorage';

describe('useLocalStorage', () => {
  beforeEach(() => localStorage.clear());

  it('无存储时返回初始值', () => {
    const { result } = renderHook(() => useLocalStorage('k1', 'init'));
    expect(result.current[0]).toBe('init');
  });

  it('写入后持久化为 JSON,重挂载时读回', () => {
    const { result, unmount } = renderHook(() => useLocalStorage('k2', 0));
    act(() => result.current[1](42));
    expect(result.current[0]).toBe(42);
    expect(localStorage.getItem('k2')).toBe('42');
    unmount();

    const { result: result2 } = renderHook(() => useLocalStorage('k2', 0));
    expect(result2.current[0]).toBe(42);
  });

  it('支持函数式更新', () => {
    const { result } = renderHook(() => useLocalStorage('k3', 1));
    act(() => result.current[1]((prev) => prev + 9));
    expect(result.current[0]).toBe(10);
  });

  it('存储值损坏时回退初始值', () => {
    localStorage.setItem('k4', '{broken');
    const { result } = renderHook(() => useLocalStorage('k4', 'fallback'));
    expect(result.current[0]).toBe('fallback');
  });

  it('同 key 的另一个 hook 实例同步更新(自定义事件)', () => {
    const a = renderHook(() => useLocalStorage('k5', 'a'));
    const b = renderHook(() => useLocalStorage('k5', 'a'));
    act(() => a.result.current[1]('b'));
    expect(b.result.current[0]).toBe('b');
  });
});
