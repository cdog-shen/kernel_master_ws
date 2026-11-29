#!/bin/sh

set -e

DIRS="crates/cloud-api crates/cmdb-diesel-orm crates/cmdb-sqlx-dyn crates/file-agent crates/jc-commander crates/jc-worker crates/watchman crates/yell"

mkdir -p ./dist/log

for dir in $DIRS; do
    if [ ! -d "$dir" ]; then
        echo "Directory $dir does not exist."
        echo "Usage ./build/start_all_by_docker_compose.sh"
        exit 1
    fi
done

cp -f ./crates/cloud-api/cloud_api.template.toml ./dist/cloud_api.toml
cp -f ./crates/cmdb-diesel-orm/cmdb.template.toml ./dist/cmdb.toml
cp -f ./crates/cmdb-sqlx-dyn/cmdb_sqlx_dyn.template.toml ./dist/cmdb_sqlx_dyn.toml
cp -f ./crates/file-agent/file_agent.template.toml ./dist/file_agent.toml
cp -f ./crates/jc-commander/job_center_commander.template.toml ./dist/job_center_commander.toml
cp -f ./crates/jc-worker/job_center_worker.template.toml ./dist/job_center_worker.toml
cp -f ./crates/watchman/watchman.template.toml ./dist/watchman.toml
cp -f ./crates/yell/yell_backend.template.toml ./dist/yell_backend.toml

if ! command -v docker >/dev/null 2>&1 || ! docker compose version >/dev/null 2>&1; then
    echo "Docker with the Compose plugin is required."
    exit 1
fi

docker compose -f build/compose.yaml --profile run up -d
