/**
 * keyValueList 字段类型: 键值对数组 ↔ 对象的双向转换。
 * 转换时自动解析数字/布尔("123" → 123, "true" → true),来自 jcasc FromEditDialogue 的已验证逻辑。
 */

export interface KeyValuePair {
  key: string;
  value: string;
}

export function objectToKeyValuePairs(obj: Record<string, unknown> | undefined): KeyValuePair[] {
  if (!obj || typeof obj !== 'object') return [];
  return Object.entries(obj).map(([key, value]) => ({
    key,
    value: typeof value === 'string' ? value : JSON.stringify(value),
  }));
}

export function keyValuePairsToObject(
  pairs: Array<KeyValuePair> | undefined,
): Record<string, unknown> {
  return (pairs ?? []).reduce<Record<string, unknown>>((acc, { key, value }) => {
    if (key) {
      let parsed: unknown = value;
      if (value !== '' && !isNaN(Number(value))) {
        parsed = Number(value);
      } else if (value.toLowerCase() === 'true') {
        parsed = true;
      } else if (value.toLowerCase() === 'false') {
        parsed = false;
      }
      acc[key] = parsed;
    }
    return acc;
  }, {});
}
