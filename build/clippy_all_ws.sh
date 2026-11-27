#!/bin/sh

DIRS="cloud-api cmdb-diesel-orm cmdb-sqlx-dyn file-agent jc-commander jc-worker share-lib watchman-backend yell"

for dir in $DIRS; do
    if [ ! -d "$dir" ]; then
        echo "Directory $dir does not exist."
        echo "Usage ./build/clippy_all_ws.sh"
        exit 1
    fi
done

cargo clippy --workspace --all-targets

exit 0
