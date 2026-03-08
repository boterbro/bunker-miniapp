#!/bin/bash
# Подтягивает код с GitHub и перезапускает бункер. Вызывается вебхуком или вручную.
cd /root/bunker-miniapp || exit 1
git pull
systemctl restart bunker
echo "Deploy done: $(date)"
