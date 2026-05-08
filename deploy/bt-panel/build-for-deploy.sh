#!/usr/bin/env bash
# ============================================================
# 数脉交管 - 宝塔部署构建脚本
# 用法: bash deploy/bt-panel/build-for-deploy.sh [--native]
#
# 默认使用 Docker 构建 (生成 Linux 兼容的 sharp 二进制)
# --native: 在本地构建 (仅当你在 Linux 上运行时使用)
# ============================================================
set -euo pipefail

PROJECT_ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
DEPLOY_PKG="shumai-deploy-$(date +%Y%m%d-%H%M%S).tar.gz"
BUILD_DIR="$PROJECT_ROOT/deploy/bt-panel/build-tmp"
DOCKER_MODE=true

if [ "${1:-}" = "--native" ]; then
  DOCKER_MODE=false
  echo "=== 使用本地构建模式 (Linux only) ==="
else
  echo "=== 使用 Docker 构建模式 (推荐，确保 Linux 兼容) ==="
fi

echo "=== [1/6] 清理旧构建 ==="
rm -rf "$BUILD_DIR"
mkdir -p "$BUILD_DIR"

if $DOCKER_MODE; then
  echo "=== [2/6] Docker: 构建 Next.js standalone (Linux) ==="
  cd "$PROJECT_ROOT"
  docker build \
    --target runner \
    --output "$BUILD_DIR" \
    -f Dockerfile \
    .

  # Dockerfile runner stage 输出的是 /app 内容
  # 需要把 .env.production 复制进去
  cp "$PROJECT_ROOT/.env.production" "$BUILD_DIR/.env.production"

  echo "=== [3/6] 确认 sharp 是 Linux 版本 ==="
  if [ -d "$BUILD_DIR/node_modules/@img/sharp-libvips-linux-x64" ] || \
     [ -d "$BUILD_DIR/node_modules/@img/sharp-libvips-linuxmusl-x64" ]; then
    echo "  ✓ sharp Linux binary detected"
  else
    echo "  ⚠ sharp Linux binary not found, server-setup.sh will fix it"
  fi
else
  echo "=== [2/6] 复制 .env.production ==="
  cp "$PROJECT_ROOT/.env.production" "$BUILD_DIR/.env.production"

  echo "=== [3/6] 执行 Next.js 构建 ==="
  cd "$PROJECT_ROOT"
  npm run build

  echo "=== [4/6] 复制 standalone 产物 ==="
  cp -r "$PROJECT_ROOT/.next/standalone/"* "$BUILD_DIR/"
  mkdir -p "$BUILD_DIR/.next/static"
  cp -r "$PROJECT_ROOT/.next/static/"* "$BUILD_DIR/.next/static/"
  cp -r "$PROJECT_ROOT/public" "$BUILD_DIR/public"
fi

echo "=== [5/6] 复制部署脚本 ==="
mkdir -p "$BUILD_DIR/deploy/bt-panel"
cp "$PROJECT_ROOT/deploy/bt-panel/ecosystem.standalone.config.js" "$BUILD_DIR/deploy/bt-panel/"
cp "$PROJECT_ROOT/deploy/bt-panel/server-setup.sh" "$BUILD_DIR/deploy/bt-panel/"

echo "=== [6/6] 打包: $DEPLOY_PKG ==="
cd "$BUILD_DIR"
tar czf "$PROJECT_ROOT/$DEPLOY_PKG" .
cd "$PROJECT_ROOT"

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo " ✓ 构建完成!"
echo "   部署包: $PROJECT_ROOT/$DEPLOY_PKG"
echo ""
echo " 上传到宝塔服务器后:"
echo "   1. cd /www/wwwroot/shumai"
echo "   2. tar xzf $DEPLOY_PKG"
echo "   3. bash deploy/bt-panel/server-setup.sh"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
