# 数脉交管 — 人工操作手册

> 本手册列出需要人工执行或验证的操作步骤，供部署、测试与演示前核对。

---

## 一、环境变量确认（必须）

`.env.local` 已配置以下密钥，请登录对应平台确认额度充足：

| 变量 | 用途 | 检查项 |
|------|------|--------|
| `NEXT_PUBLIC_MAPTILER_KEY` | MapTiler 暗色矢量底图 | 免费额度 10 万次/月 |
| `NEXT_PUBLIC_TIANDITU_KEY` | 天地图备选底图（国内合规） | 确保 Token 未过期 |
| `ZHIPU_API_KEY` | 智谱 GLM-4V 视觉诊断 | 确保余额充足 |
| `SUPABASE_SERVICE_ROLE_KEY` | 服务端数据库操作 | 勿泄露到前端 |

**人工操作**：若密钥失效，请重新申请并替换 `.env.local` 中的值，然后**重启** `npm run dev`。

---

## 二、浏览器验证清单（必须在浏览器中手动完成）

启动 dev 服务器后，按顺序访问以下页面并人工确认：

### 2.1 首页 `/`
- [ ] 战术暗色主题正常显示（深灰底色 + 霓虹绿/黄/红文字）
- [ ] 扫描线动画（`.scan-grid`）和十字准星覆盖层（`.crosshair-overlay`）可见
- [ ] 无 CSS 类名裸露或样式错乱

### 2.2 指挥大屏 `/command`
- [ ] MapTiler 暗色矢量底图加载成功（非 CartoDB 灰底 fallback）
- [ ] 地图上有绿色/黄色/红色散点标记（deck.gl ScatterplotLayer）
- [ ] 点击任一标记 → 右侧面板显示路口车速/占有率/拥堵指数
- [ ] 右侧面板底部展开「干线绿波优化」→ 点击「启动优化」→ 出现公共周期与偏移结果
- [ ] 右侧面板底部展开「特勤优先通行」→ 点击「创建优先事件」→ 出现事件 ID
- [ ] 热力图图层（HeatmapLayer）在缩放时隐约可见红色/橙色晕染
- [ ] 控制台无红色 JavaScript 报错

### 2.3 开发者控制台 `/console`
- [ ] 统计卡片（今日诊断/活跃密钥/Token 消耗）有数值或显示 0
- [ ] 引擎卡片（Vision-Turbo / Vision-Pro）渲染正常

### 2.4 认证页 `/login` 与 `/register`
- [ ] 表单输入框无样式丢失
- [ ] 登录后可跳转回 `/command`

---

## 三、Python 算法微服务启动（必须）

绿波优化、区域协同、SUMO 仿真均依赖 Python FastAPI 微服务。**Next.js dev 服务器不会自动启动它。**

### 方式 A：本地 Python 启动（推荐开发期）

```bash
cd python-algorithm
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 8000
```

验证：`curl http://localhost:8000/health` 应返回 `{"status":"healthy"}`。

### 方式 B：Docker Compose 启动（推荐演示/部署）

```bash
docker-compose up --build
```

> 注：`docker-compose.yml` 中已编排 `app`（Next.js）与 `python-algo`（FastAPI）两服务。

---

## 四、数据库与 Supabase 手动配置

### 4.1 检查 PostGIS 扩展（影响空间查询）

登录 Supabase Dashboard → Database → Extensions，确认 **PostGIS** 已启用。

若未启用：
- 免费/Pro 计划：在 Extensions 页面点击启用。
- 若计划不支持 PostGIS：系统会自动降级为普通经纬度列 + 应用层计算，不影响核心功能。

### 4.2 开启 Realtime 推送（影响地图红点实时刷新）

在 Supabase SQL Editor 中执行：

```sql
ALTER publication supabase_realtime ADD TABLE traffic_flow_data;
```

若不执行，前端地图不会自动刷新，需手动刷新页面才能看到新数据。

### 4.3 种子数据状态

当前数据库已预置 10 个通州路口 + 10 条实时流量记录。若数据被清空，可重新运行：

```bash
npx tsx scripts/seed-intersections.ts
```

---

## 五、数据模拟器（演示前建议启动）

为了让大屏"动"起来，需要持续写入新的交通流数据：

```bash
npx tsx scripts/data-simulator.ts
```

该脚本会每 10 秒生成一批 Mock 数据并写入 `traffic_flow_data` 表，通过 Supabase Realtime 自动推送到前端。

---

## 六、外部依赖与已知限制

| 功能 | 依赖 | 说明 |
|------|------|------|
| SUMO 仿真推演 | 本地安装 SUMO | `python-algorithm/bridge/sumo.py` 当前返回 Mock 数据。如需真实仿真，需安装 [SUMO](https://eclipse.dev/sumo/) 并配置路径。 |
| Sentry 错误追踪 | Sentry DSN | 当前为动态导入降级模式。如需启用，安装 `@sentry/nextjs` 并在环境变量中配置 `SENTRY_DSN`。 |
| 国标协议对接 | 真实信号机 | `lib/protocols/gb20999.ts`、`ntcip.ts` 当前为报文格式转换层，需对接真实硬件后才可下发。 |
| GB/T 28181 视频流 | 视频平台 | 当前为 SDP/INVITE 报文构建层，需接入支持 28181 协议的视频平台（如海康、大华）才可自动拉流。 |

---

## 七、快速故障排查

### 地图显示灰底/无标记
1. 检查浏览器 Network 面板是否有 `api.maptiler.com` 请求。
2. 若请求 403，说明 MapTiler Key 无效或额度耗尽 → 更换 Key 后重启 dev 服务器。
3. 若无 MapTiler 请求，检查控制台是否报错 → 确认 `NEXT_PUBLIC_MAPTILER_KEY` 存在于 `.env.local`。

### 绿波优化返回"网络异常"
1. 确认 Python 微服务已启动：`curl http://localhost:8000/health`
2. 若未启动，先按「第三章」启动微服务。
3. 若使用 Docker，确认 `PYTHON_ALGO_URL` 环境变量指向正确地址。

### 右侧 AI 面板无数据
1. 确认已点击地图上的标记。
2. 检查 `traffic_diagnostics` 表是否有该路口的历史诊断记录。
3. 若无记录，先访问 `/console` 上传图片进行诊断，或调用 `/api/v1/diagnose` 生成记录。

---

## 八、文件变更速查（本次升级新增/修改）

**新增后端**：
- `app/api/v1/ingest/route.ts`
- `app/api/v1/signal-timing/route.ts`
- `app/api/v1/green-wave/optimize/route.ts`
- `app/api/v1/regional/optimize/route.ts`
- `app/api/v1/priority/request/route.ts`
- `app/api/v1/scenario/trigger/route.ts`
- `app/api/v1/simulate/route.ts`
- `app/api/cron/simulate/route.ts`
- `app/api/health/route.ts`
- `app/api/metrics/route.ts`

**新增算法/协议/监控**：
- `lib/signal-timing.ts`
- `lib/arterial-optimizer.ts`
- `lib/scenario-engine.ts`
- `lib/priority-vehicle.ts`
- `lib/algorithm-bridge.ts`
- `lib/spatial-query.ts`
- `lib/protocols/gb20999.ts`
- `lib/protocols/ntcip.ts`
- `lib/protocols/gb28181.ts`
- `lib/monitoring/metrics.ts`
- `lib/monitoring/sentry.ts`
- `lib/circuit-breaker.ts`
- `lib/simulation/sumo-bridge.ts`

**新增 Python 微服务**：
- `python-algorithm/main.py`
- `python-algorithm/optimizers/maxband.py`
- `python-algorithm/optimizers/regional.py`
- `python-algorithm/bridge/sumo.py`

**新增组件/脚本**：
- `components/dashboard/TrafficMap.tsx`
- `scripts/seed-intersections.ts`
- `scripts/data-simulator.ts`

**关键修复**：
- `tailwind.config.ts` — 修复 content glob 路径，恢复全部 Tailwind 样式
- `app/page.tsx` — 修复 3 处缺失空格导致的畸形 className
- `app/command/page.tsx` — 集成地图 + 高级战术操作面板
- `lib/map-config.ts` — 添加 MapTiler / 天地图配置

---

> 手册版本：v1.0 | 对应代码版本：v4.0 完整升级后
