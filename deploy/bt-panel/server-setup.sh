#!/usr/bin/env bash
# ============================================================
# 数脉交管 - 宝塔服务器端初始化脚本
# 用法: 上传解压后，在 /www/wwwroot/shumai/ 下执行
#       bash deploy/bt-panel/server-setup.sh
# ============================================================
set -euo pipefail

APP_ROOT="/www/wwwroot/shumai"

echo "=== [1/8] 检查 Node.js 版本 ==="
if ! command -v node &>/dev/null; then
    echo "错误: 未安装 Node.js，请在宝塔 → 软件商店安装 Node.js 版本管理器"
    exit 1
fi
echo "Node.js $(node -v)"

echo "=== [2/8] 检查 PM2 是否安装 ==="
if ! command -v pm2 &>/dev/null; then
    echo "安装 PM2..."
    npm install -g pm2
fi
echo "PM2 $(pm2 -v)"

echo "=== [3/8] 创建目录结构 ==="
mkdir -p "$APP_ROOT/logs"
mkdir -p "$APP_ROOT/data"

echo "=== [4/8] 设置环境变量 ==="
if [ -f "$APP_ROOT/.env.production" ]; then
    set -a
    source "$APP_ROOT/.env.production"
    set +a
    echo "已加载 .env.production"
else
    echo "警告: .env.production 不存在，请先上传"
fi

echo "=== [5/8] 修复 sharp Linux 二进制 ==="
cd "$APP_ROOT"
if [ ! -d "node_modules/@img/sharp-libvips-linux-x64" ] && \
   [ ! -d "node_modules/@img/sharp-libvips-linuxmusl-x64" ]; then
    echo "检测到 sharp 缺少 Linux 二进制 (可能是在 Windows 上构建的)"
    echo "正在重新安装 sharp Linux 版本..."
    npm install --omit=dev --no-package-lock sharp 2>/dev/null || \
    npm rebuild sharp 2>/dev/null || \
    echo "警告: sharp 修复失败，next/image 可能不可用，但应用仍可运行"
    if [ -d "node_modules/@img/sharp-libvips-linux-x64" ]; then
        echo "✓ sharp Linux 二进制安装成功"
    fi
else
    echo "✓ sharp Linux 二进制已就绪"
fi

echo "=== [6/8] 验证关键文件 ==="
if [ -f "server.js" ]; then
    echo "✓ server.js (standalone entry)"
else
    echo "✗ server.js 缺失！请确认部署包是否完整"
    exit 1
fi

echo "=== [7/8] 防火墙检查 ==="
if command -v ufw &>/dev/null && ufw status | grep -q "3002"; then
    echo "✓ ufw 已放行 3002"
elif command -v firewall-cmd &>/dev/null && firewall-cmd --list-ports 2>/dev/null | grep -q "3002"; then
    echo "✓ firewalld 已放行 3002"
else
    echo "⚠ 请确认已在宝塔安全面板和云防火墙放行 TCP 3002 端口"
fi

echo "=== [8/8] 启动/重启 PM2 进程 ==="
if pm2 list 2>/dev/null | grep -q "shumai"; then
    echo "重启现有 shumai 进程..."
    pm2 restart shumai
else
    echo "首次启动 shumai..."
    pm2 start deploy/bt-panel/ecosystem.standalone.config.js
fi

pm2 save
pm2 startup systemd -u root --hp /root 2>/dev/null || pm2 startup systemd 2>/dev/null || true

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo " ✓ 部署完成!"
echo ""
echo "   查看状态:  pm2 status"
echo "   查看日志:  pm2 logs shumai"
echo "   健康检查:  curl http://127.0.0.1:3002/api/health"
echo ""
echo "   确保宝塔 Nginx 已配置反向代理到 127.0.0.1:3002"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
pm2 status
