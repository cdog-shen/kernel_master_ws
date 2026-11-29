#!/bin/sh

set -e

DIRS="crates/cloud-api crates/cmdb-diesel-orm crates/cmdb-sqlx-dyn crates/file-agent crates/jc-commander crates/jc-worker crates/share-lib crates/watchman crates/yell"
BINS="cloud-api cmdb-diesel-orm cmdb-sqlx-dyn file-agent jc-commander jc-worker watchman yell"

for dir in $DIRS; do
    if [ ! -d "$dir" ]; then
        echo "Directory $dir does not exist."
        echo "Usage ./build/build_all_ws_static.sh"
        exit 1
    fi
done

cargo build --release --workspace --target=x86_64-unknown-linux-musl

mkdir -p ./dist

for bin in $BINS; do
    cp -f target/x86_64-unknown-linux-musl/release/$bin ./dist/
done

exit 0
