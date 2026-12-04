import type { components as Watchman } from './generated/watchman';
import type { components as CloudApi } from './generated/cloud-api';
import type { components as Cmdb } from './generated/cmdb';
import type { components as JobCenter } from './generated/jc-commander';

export type User = Watchman['schemas']['User'];
export type Group = Watchman['schemas']['Group'];
export type Service = Watchman['schemas']['Service'];
export type Access = Watchman['schemas']['Access'];
export type Subsystem = Watchman['schemas']['Subsystem'];
export type CurrentUser = Watchman['schemas']['CurrentUser'];
export type CloudAccount = CloudApi['schemas']['CloudAccount'];
export type LighthouseInstance = Cmdb['schemas']['LighthouseInstance'];
export type CronJob = JobCenter['schemas']['CronJob'];
export type JobLog = JobCenter['schemas']['JobLog'];

export interface LighthouseView {
  id: number;
  cloud_name: string | null;
  cloud_account: string | null;
  region: string | null;
  zone: string | null;
  instance_id: string | null;
  instance_name: string | null;
  status: string | null;
  nip: string | null;
  wip: string | null;
  os_type: string | null;
  os_name: string | null;
  bandwidth: string | number | null;
  create_at: string | null;
  image_id: string | null;
  instance_type: string | null;
  internet_charge_type: string | null;
  is_link_server: boolean | null;
  project: string | null;
  subnet_id: string | null;
  vpc_id: string | null;
  update_at: string;
  tag: unknown;
  full_info: unknown;
  attach_info: unknown;
}
