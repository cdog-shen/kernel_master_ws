#!/bin/sh

set -e

DIRS="crates/cloud-api crates/cmdb-diesel-orm crates/cmdb-sqlx-dyn crates/file-agent crates/jc-commander crates/jc-worker crates/share-lib crates/watchman crates/yell"

for dir in $DIRS; do
    if [ ! -d "$dir" ]; then
        echo "Directory $dir does not exist."
        echo "Usage ./build/clippy_all_ws.sh"
        exit 1
    fi
done

cargo clippy --workspace --all-targets

exit 0
