#!/bin/bash
# Playwright 浏览器安装脚本
# 国内网络下载较慢 (~33 KB/s, 179 MiB 约需 90 分钟), 请耐心等待
# 运行: bash scripts/install-playwright.sh

set -e
cd "$(dirname "$0")/.."

echo "=== Playwright 浏览器安装 ==="
echo "预计下载时间: 90 分钟 (179 MiB)"
echo "开始时间: $(date '+%Y-%m-%d %H:%M:%S')"

rm -rf "$LOCALAPPDATA/ms-playwright/__dirlock" 2>/dev/null || true

npx playwright install chromium

echo ""
echo "安装完成: $(date '+%Y-%m-%d %H:%M:%S')"
echo "运行 E2E 测试: npx playwright test"
