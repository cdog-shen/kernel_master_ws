import { describe, expect, it } from 'vitest';
import { keyValuePairsToObject, objectToKeyValuePairs } from '@/components/schema/keyValue';

describe('keyValueList 双向转换', () => {
  it('对象 → 键值对数组(非字符串值 JSON 化)', () => {
    expect(objectToKeyValuePairs({ a: '1', b: true, c: { x: 1 } })).toEqual([
      { key: 'a', value: '1' },
      { key: 'b', value: 'true' },
      { key: 'c', value: '{"x":1}' },
    ]);
    expect(objectToKeyValuePairs(undefined)).toEqual([]);
  });

  it('键值对数组 → 对象(自动数字/布尔解析)', () => {
    expect(
      keyValuePairsToObject([
        { key: 'n', value: '123' },
        { key: 'f', value: '1.5' },
        { key: 't', value: 'true' },
        { key: 'b', value: 'FALSE' },
        { key: 's', value: 'abc' },
        { key: 'e', value: '' },
        { key: '', value: 'skip' },
      ]),
    ).toEqual({ n: 123, f: 1.5, t: true, b: false, s: 'abc', e: '' });
  });

  it('往返转换保持语义', () => {
    const obj = { port: 8080, debug: true, name: 'svc' };
    expect(keyValuePairsToObject(objectToKeyValuePairs(obj))).toEqual(obj);
  });
});
