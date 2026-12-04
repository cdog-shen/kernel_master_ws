import { PlusOutlined } from '@ant-design/icons';
import { App, Button, Select, Tag } from 'antd';
import { useState } from 'react';
import { appConfig } from '@/app.config';
import type { BackendProfile } from '@/api/environment';
import { useBackend } from '@/hooks/useBackend';
import { ServerUrlModal } from './ServerUrlModal';

export function BackendSelect() {
  const backend = useBackend();
  const { message } = App.useApp();
  const [adding, setAdding] = useState<BackendProfile | undefined>();
  const fail = (error: unknown) =>
    message.error(error instanceof Error ? error.message : '切换失败');
  return (
    <>
      <Select
        aria-label="后端环境"
        className="min-w-48"
        value={backend.selectedName}
        onChange={(id) => {
          void backend.select(id).catch(fail);
        }}
        options={backend.items.map((item) => ({
          value: item.id,
          disabled: item.healthy === false,
          label: (
            <span>
              {item.name}
              {item.temp && (
                <Tag className="ml-2" color="orange">
                  临时
                </Tag>
              )}
              {item.healthy === false && '（不可用）'}
            </span>
          ),
        }))}
        popupRender={(menu) => (
          <>
            {menu}
            {appConfig.backend.allowTempEndpoint && (
              <div className="p-2">
                <Button
                  type="text"
                  block
                  icon={<PlusOutlined />}
                  onClick={() =>
                    setAdding({
                      id: `temporary-${Date.now()}`,
                      name: '',
                      services: { watchman: '', cmdb: '', cloudApi: '', jobCenter: '' },
                    })
                  }
                >
                  添加临时环境
                </Button>
                {backend.items
                  .filter((item) => item.temp)
                  .map((item) => (
                    <Tag
                      key={item.id}
                      closable
                      onClose={(event) => {
                        event.preventDefault();
                        void backend.removeTempEndpoint(item.id).catch(fail);
                      }}
                    >
                      {item.name}
                    </Tag>
                  ))}
              </div>
            )}
          </>
        )}
      />
      <ServerUrlModal
        open={!!adding}
        profile={adding}
        onCancel={() => setAdding(undefined)}
        onSaved={backend.addTempEndpoint}
      />
    </>
  );
}
