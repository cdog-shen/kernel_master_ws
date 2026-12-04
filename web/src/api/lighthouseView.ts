import type { LighthouseInstance, LighthouseView } from './types';

function object(value: unknown): Record<string, unknown> {
  if (typeof value === 'string') {
    try {
      value = JSON.parse(value);
    } catch {
      return {};
    }
  }
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function text(...values: unknown[]): string | null {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) return value;
    if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  }
  return null;
}

function scalar(...values: unknown[]): string | number | null {
  for (const value of values) {
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    if (typeof value === 'string' && value.trim()) return value;
  }
  return null;
}

function boolean(...values: unknown[]): boolean | null {
  for (const value of values) {
    if (typeof value === 'boolean') return value;
    if (value === 0 || value === '0' || value === 'false') return false;
    if (value === 1 || value === '1' || value === 'true') return true;
  }
  return null;
}

function addresses(...values: unknown[]): string | null {
  for (let value of values) {
    if (typeof value === 'string') {
      try {
        const parsed: unknown = JSON.parse(value);
        if (Array.isArray(parsed) || parsed === null || typeof parsed === 'string') value = parsed;
      } catch {
        /* 兼容已是逗号分隔的地址文本。 */
      }
    }
    if (Array.isArray(value)) {
      const ips = value.filter((item): item is string => typeof item === 'string' && !!item.trim());
      if (ips.length) return ips.join(', ');
    }
    if (typeof value === 'string' && value.trim()) return value;
  }
  return null;
}

export function normalizeLighthouse(row: LighthouseInstance): LighthouseView {
  const full = object(row.full_info);
  const attach = object(row.attach_info);
  const internet = object(full.InternetAccessible);
  return {
    id: row.id,
    cloud_name: text(row.provider, attach.cloud_name, full.cloud_name) ?? '未提供',
    cloud_account: text(attach.cloud_account, full.cloud_account),
    region: text(attach.region, full.Region, full.region),
    zone: text(row.zone, full.Zone, attach.zone) ?? '未提供',
    instance_id: text(row.instance_id, full.InstanceId) ?? '未提供',
    instance_name: text(row.instance_name, full.InstanceName) ?? '未提供',
    status: text(row.status, full.InstanceState) ?? '未提供',
    nip: addresses(row.private_ip, full.PrivateAddresses, attach.nip, full.nip),
    wip: addresses(full.PublicAddresses, attach.wip, full.wip),
    os_type: text(row.platform, full.PlatformType, attach.os_type, full.os_type),
    os_name: text(full.OsName, attach.os_name, full.os_name),
    bandwidth: scalar(internet.InternetMaxBandwidthOut, attach.bandwidth, full.bandwidth),
    create_at: text(full.CreatedTime, attach.create_at, full.create_at),
    image_id: text(full.BlueprintId, attach.image_id, full.image_id),
    instance_type: text(attach.instance_type, full.instance_type, full.InstanceType),
    internet_charge_type: text(
      internet.InternetChargeType,
      attach.internet_charge_type,
      full.internet_charge_type,
    ),
    is_link_server: boolean(attach.is_link_server, full.is_link_server),
    project: text(attach.project, full.project),
    subnet_id: text(full.SubnetId, attach.subnet_id, full.subnet_id),
    vpc_id: text(full.VpcId, attach.vpc_id, full.vpc_id),
    update_at: row.update_at,
    tag: row.tag,
    full_info: row.full_info,
    attach_info: row.attach_info,
  };
}
