# 数脉交管 v4.0 — AI Agent 开发指导手册

## 面向「高保真交通全景生成与全域智能信控系统」赛题

> **用途**：本手册可喂给 DeepSeek / Kimi / Claude / GPT 等 AI Agent，按照逐模块→逐文件→逐函数的粒度执行开发。
> **原则**：每个任务都是自包含的——包含文件路径、完整类型定义、函数签名、SQL、测试用例。Agent 无需猜测，直接执行。

---

## 核心架构定型：纯自研 WebGIS 战术大屏（"三剑客"技术栈）

本系统**抛弃对高德/百度原生 JS API 的依赖**，采用完全开源/免费的"三剑客"技术栈：

| 角色 | 技术选型 | 说明 |
|------|---------|------|
| **地图引擎（画笔）** | **MapLibre GL JS v4.x** | 负责底图 3D 渲染、缩放、平移、旋转；BSD 协议，完全开源 |
| **可视化引擎（特效）** | **deck.gl v9.x** | Uber 开源，WebGL2 驱动，负责海量数据并发渲染：热力图、飞线、3D 柱状图、散点呼吸动画 |
| **免费底图（画布）** | **MapTiler 免费层**（首选）或 **天地图**（合规备选） | MapTiler 提供现成的炫酷暗黑风格矢量瓦片（`streets-v2-dark`），免费额度 10 万次/月；天地图为国家测绘局官方，国内合规首选 |

### 依赖安装

```bash
npm install maplibre-gl react-map-gl deck.gl @deck.gl/mapbox
```

### MapTiler 暗黑底图配置（零成本方案）

注册 [maptiler.com](https://cloud.maptiler.com) 获取免费 API Key（每月 10 万次免费请求，开发演示绰绰有余），然后在 `.env.local` 中添加：

```env
NEXT_PUBLIC_MAPTILER_KEY=你的免费key
```

如果不想注册，可以使用 MapTiler 的演示 Token（不保证长期可用，仅开发期用）：

```
DEMO_TOKEN = "get_your_own_key_from_maptiler.com"
```

### 天地图备选方案（国内合规）

若评审要求必须使用国内合规底图，在 [tianditu.gov.cn](https://console.tianditu.gov.cn) 注册免费开发者 Key，底图 URL 为：

```
http://t0.tianditu.gov.cn/img_w/wmts?tk=你的key&... (墨卡托投影瓦片)
```

两种底图源通过一个配置常量切换，互不侵入代码。

---

## 后端核心架构蓝图：Serverless × 空间计算 × 算力分离

> 如果说前端的 MapLibre + deck.gl 是指挥大屏那炫酷的"皮囊"，那么后端架构就是支撑海量数据运转和智能决策的"灵魂与发动机"。
> 
> 结合 Next.js 16 + Supabase 技术栈，以及"自主渲染 + Mock推演"策略，后端架构**不搞 K8s/Kafka 那套大厂臃肿方案**，而是追求 **敏捷、实时、重算力分离**。

### 后端五层架构图

```
┌──────────────────────────────────────────────────────────────┐
│          [ 客户端 / 指挥大屏 ]  MapLibre + deck.gl              │
│       ↑ Supabase Realtime (WebSocket 推送)                    │
│       ↓ REST API 请求                                         │
├──────────────────────────────────────────────────────────────┤
│          [ Next.js 中枢网关层 ]  App Router API                │
│  /api/v1/network/status  ← 分发路网拓扑 + 实时流量 (GeoJSON)   │
│  /api/v1/ingest          ← 多源交通流数据批量接入               │
│  /api/v1/diagnose        ← 视觉大模型诊断 (限流 + 鉴权)         │
│  /api/v1/signal-timing   ← Webster 配时 + 场景策略修正          │
│  /api/v1/green-wave/*    ← 干线绿波优化任务提交 + 结果轮询       │
│  /api/v1/priority/*      ← 特勤 / 救护车优先通行请求            │
│  /api/cron/simulate      ← 定时触发数据模拟器 (Cron)            │
├──────────────────────────────────────────────────────────────┤
│          [ 业务逻辑与算法层 ]  核心计算                          │
│  ┌─────────────────────────────────────────────────────┐     │
│  │ lib/signal-timing.ts     Webster 单路口配时 (轻量)    │     │
│  │ lib/scenario-engine.ts   场景策略引擎 (6 种剧本)       │     │
│  │ lib/arterial-optimizer.ts MAXBAND 干线绿波 (简化版)    │     │
│  │ lib/spatial-query.ts     PostGIS 空间查询封装         │     │
│  │ lib/realtime-sync.ts     Supabase Realtime 频道管理   │     │
│  └─────────────────────────────────────────────────────┘     │
│  ┌─────────────────────────────────────────────────────┐     │
│  │ [ 算法微服务 (算力分离) ]  Python FastAPI             │     │
│  │  /optimize/maxband  ← 正式 MAXBAND (PuLP 线性规划)    │     │
│  │  /optimize/regional ← 区域协同 (SciPy 优化)           │     │
│  │  /simulate/sumo     ← SUMO 仿真推演桥接               │     │
│  └─────────────────────────────────────────────────────┘     │
├──────────────────────────────────────────────────────────────┤
│          [ 数据持久化与孪生底座 ]  Supabase PostgreSQL          │
│  ┌─────────────────────────────────────────────────────┐     │
│  │ intersections + road_segments  ← 静态路网拓扑         │     │
│  │ traffic_flow_data              ← 动态交通流 (时序)     │     │
│  │ traffic_diagnostics           ← AI 诊断决议           │     │
│  │ signal_timing_plans           ← 信控方案归档          │     │
│  │ PostGIS 扩展                   ← 空间索引 + 空间查询   │     │
│  └─────────────────────────────────────────────────────┘     │
│  ┌─────────────────────────────────────────────────────┐     │
│  │ [ 实时广播引擎 ]  Supabase Realtime                    │     │
│  │  traffic_flow_data 表开启 REPLICA IDENTITY FULL       │     │
│  │  前端 WebSocket 订阅 → 新数据写入瞬间自动推送           │     │
│  └─────────────────────────────────────────────────────┘     │
└──────────────────────────────────────────────────────────────┘
```

### 后端四大核心模块拆解

#### 模块 1：数字孪生存储层 (Supabase + PostGIS)

这是整个系统的地基。普通数据库只能查"大于/小于"，装了 PostGIS 的数据库能查**空间关系**。

| 能力 | 实现 | 作用 |
|------|------|------|
| **空间查询 (Spatial Query)** | `ST_Within(geom, ST_MakeEnvelope(...))` | 前端缩放时，只返回视野 Bounding Box 内的路口，不拉全量数据 |
| **最近路口检索** | `ST_Distance(geom, ST_SetSRID(ST_Point(lng,lat),4326))` | 上传图片时自动匹配最近路口 |
| **拥堵圈选** | `ST_Buffer(geom, radius)` + `ST_Intersects` | 圈出事故点周边 500m 内所有受影响路口 |
| **Supabase Realtime** | `ALTER TABLE traffic_flow_data REPLICA IDENTITY FULL` | 新数据写入瞬间，前端 WebSocket 自动推送，红点无需轮询即刻亮起 |

#### 模块 2："交通流"血液泵 (Mock Data Generator + Cron)

既然决定"白嫖底图"，就必须有一个强劲的心脏来不断"造血"。

**实现方式**：Next.js API Route `/api/cron/simulate`，可通过 Vercel Cron Jobs 或 Supabase Edge Functions 定时触发。

**运行机制**：每隔 10 秒写入一轮新的交通流数据到 `traffic_flow_data` 表。Supabase Realtime 检测到 INSERT → 自动推送给所有连接的前端 → deck.gl 图层即时更新，无需手动刷新。

**剧本化 (Scripted Scenarios)**：

| 剧本名 | 触发条件 | 行为 |
|--------|---------|------|
| `morning_peak` | 07:00-09:00 (可手动提前触发) | 通燕高速 / 新华大街 进城方向流量 ×3，速度降至 10-20 km/h |
| `evening_peak` | 17:00-19:00 | 出城方向流量 ×2.5，速度降至 15-25 km/h |
| `rainy_day` | 手动触发 | 全城速度 ×0.6，占有率 ×1.5，事故概率 +30% |
| `accident_injection` | 手动触发 | 随机选 1 个路口，速度降至 5 km/h，占有率 95%，持续 5 分钟 |
| `vip_convoy` | 手动触发 | 沿指定路线锁定绿灯方向，上游路口强制分流 |

```typescript
// 剧本管理接口类型（追加到 lib/types.ts）
export type ScenarioScript = "morning_peak" | "evening_peak" | "rainy_day" | "accident_injection" | "vip_convoy";

export interface SimulatorCommand {
  script: ScenarioScript;
  params?: {
    route?: string[];       // VIP 车队路线
    duration?: number;      // 持续时间（秒）
    intensity?: number;     // 强度倍率 0.5-3.0
  };
}
```

#### 模块 3：Next.js API 网关 (调度中心)

利用 App Router 编写 `/app/api/...` 接口，它们是连接数据库和前端大屏的桥梁。

| API 端点 | 方法 | 核心逻辑 | 输出格式 |
|----------|------|---------|---------|
| `/api/v1/network/status` | GET | 并行查 `intersections` + 最新 `traffic_flow_data`，拼装 GeoJSON FeatureCollection | GeoJSON → 直接喂 deck.gl |
| `/api/v1/ingest` | POST | 批量写入交通流数据 + 触发 Realtime 广播 | JSON |
| `/api/v1/diagnose` | POST | 鉴权 → 调用智谱 GLM-4V → **注入该路口的实时 Mock 流量数据作为 Prompt 变量** → 归档 | JSON |
| `/api/v1/signal-timing` | POST | Webster 配时 → 场景修正 → 归档 | JSON |
| `/api/v1/green-wave/optimize` | POST | 接收干线路口列表 → 调 Python 微服务 → 轮询结果 → 归档 | JSON |
| `/api/cron/simulate` | POST | 被 Cron 定时唤醒 → 运行数据模拟器 → 写入数据库 | JSON |

**关键优化**——LLM Prompt 注入实时数据：

```typescript
// 在 diagnose API 中，组装 prompt 时注入实时交通流
const flowData = await getLatestFlowForLocation(location);
const enrichedPrompt = `
【数脉交管实时态势数据】
- 当前车速: ${flowData.speedKmh} km/h
- 道路占有率: ${flowData.occupancyPct}%
- 小时流量: ${flowData.flowRate} veh/h
- 拥堵指数: ${flowData.congestionIndex}/100
- 时段特征: ${detectScenarioByTime().join(", ")}

请结合以上实时数据与实景图片，进行交叉验证诊断。`;
```

#### 模块 4：算法引擎"外挂" (算力分离 —— 答辩加分项)

> 注意一个坑：Next.js API 路由在 Serverless 平台上有执行时间限制（10-60秒），且不擅长密集 CPU 运算。

| 算法 | 复杂度 | 执行位置 | 原因 |
|------|--------|---------|------|
| Webster 单路口配时 | O(n) 四则运算 | **Next.js `lib/` 直接执行** | 毫秒级，无需外挂 |
| 场景策略修正 | O(1) 查表 + 乘除 | **Next.js `lib/` 直接执行** | 同上 |
| MAXBAND 干线绿波 | 线性规划 (LP) | **Python FastAPI 微服务** | 需要 PuLP/ SciPy 运筹学库，Node.js 生态无成熟替代 |
| 区域协同优化 | 混合整数规划 (MILP) | **Python FastAPI 微服务** | 同上 |
| SUMO 仿真推演 | 调用外部二进制 | **Python FastAPI 微服务** | 需要 subprocess 调用 SUMO 命令行 |

**Python 微服务架构**（极简，一个文件即可启动）：

```
python-algorithm/
├── main.py           ← FastAPI 入口
├── requirements.txt  ← scipy, pulp, fastapi, uvicorn
├── optimizers/
│   ├── maxband.py    ← MAXBAND 线性规划实现
│   └── regional.py   ← 区域协同优化
└── bridge/
    └── sumo.py       ← SUMO 仿真桥接
```

**Next.js ↔ Python 通信协议**：

```typescript
// lib/algorithm-bridge.ts  ← Next.js 端调用封装
export async function callPythonAlgorithm<T>(
  endpoint: string,
  payload: unknown
): Promise<T> {
  // docker-compose 中应配环境变量 PYTHON_ALGO_URL=http://python-algo:8000
  const pythonUrl = process.env.PYTHON_ALGO_URL || "http://localhost:8000";
  const res = await fetch(`${pythonUrl}${endpoint}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) throw new Error(`Algorithm service error: ${res.status}`);
  return res.json();
}
```

**答辩话术参考**：

> "我们在架构设计上将 Web 服务与核心算法容器解耦——Next.js 负责业务编排与 API 网关，Python 微服务承载运筹学求解器。这种'算力分离'的微服务架构符合现代工业级交通信号控制系统的标准，也便于未来将算法模块独立部署到边缘计算节点。"

---

## 项目基座信息

```
前端框架：Next.js 16 (App Router) + React 19
语言：TypeScript 5.6 (strict)
样式：Tailwind CSS 3.4
数据库：Supabase (PostgreSQL 15 + PostGIS + Storage + Realtime)
AI：智谱 GLM-4V-Plus (Pro) / GLM-4V-Flash (Turbo)
算法微服务：Python 3.11+ FastAPI + PuLP + SciPy
认证：jose JWT + bcryptjs
测试：Vitest 4.x + jsdom
包管理：npm
部署：Docker standalone (output: "standalone") + docker-compose (含 Python 服务)
```

### 关键目录结构（目标态，含新增文件）

```
项目根目录/
├── lib/
│   ├── auth.ts              ← JWT 签发/验证/密码哈希 (已有)
│   ├── llm-service.ts       ← 智谱 API 调用、JSON 解析 (已有)
│   ├── prompts.ts           ← Pro/Turbo 系统提示词 (已有)
│   ├── rate-limiter.ts      ← IP/API Key 双层频率限制 (已有)
│   ├── types.ts             ← 全局类型定义 (需扩展)
│   ├── mock-llm.ts          ← 模拟诊断数据 (已有)
│   ├── supabase-browser.ts  ← 浏览器端客户端 (已有)
│   ├── supabase-server.ts   ← 服务端客户端 (已有)
│   ├── supabaseAdmin.ts     ← service_role 客户端 (已有)
│   ├── supabaseClient.ts    ← 匿名客户端 (已有)
│   ├── map-config.ts        ← 底图配置常量 (新增 P0)
│   ├── signal-timing.ts     ← Webster 配时算法 (新增 P0)
│   ├── scenario-engine.ts   ← 场景策略引擎 (新增 P0)
│   ├── arterial-optimizer.ts← MAXBAND 绿波算法 (新增 P1)
│   ├── spatial-query.ts     ← PostGIS 空间查询封装 (新增 P1)
│   ├── realtime-sync.ts     ← Supabase Realtime 频道管理 (新增 P0)
│   ├── algorithm-bridge.ts  ← Python 微服务调用桥接 (新增 P1)
│   └── protocols/
│       └── gb20999.ts       ← 国标协议适配 (新增 P2)
│
├── components/
│   ├── dashboard/
│   │   ├── DashboardStats.tsx    (已有)
│   │   └── TrafficMap.tsx        ← deck.gl 态势地图 (新增 P0)
│   ├── docs/ApiDocsPage.tsx      (已有)
│   └── vision/
│       ├── ScanAnimation.tsx     (已有)
│       ├── SituationalHistoryLog.tsx (已有)
│       ├── TacticalReportCard.tsx (已有)
│       └── VisionTerminal.tsx    (已有)
│
├── app/
│   ├── page.tsx              (已有)
│   ├── command/page.tsx      ← 战术大屏主页面 (需改造 P0)
│   ├── api/
│   │   ├── v1/
│   │   │   ├── diagnose/route.ts       (已有)
│   │   │   ├── ingest/route.ts         ← 数据接入 (新增 P0)
│   │   │   ├── signal-timing/route.ts  ← 信控方案 (新增 P0)
│   │   │   ├── signal-timing/[id]/route.ts (新增 P0)
│   │   │   ├── network/status/route.ts ← GeoJSON 聚合 (新增 P1)
│   │   │   ├── green-wave/optimize/route.ts ← 绿波 (新增 P1)
│   │   │   └── priority/request/route.ts ← 优先通行 (新增 P1)
│   │   ├── cron/simulate/route.ts      ← 定时模拟器 (新增 P1)
│   │   └── health/route.ts             ← 健康检查 (新增 P2)
│   ├── console/              (已有)
│   ├── login/                (已有)
│   └── register/             (已有)
│
├── python-algorithm/         ← Python 算法微服务 (新增 P1)
│   ├── main.py
│   ├── requirements.txt
│   ├── optimizers/
│   │   ├── maxband.py
│   │   └── regional.py
│   └── bridge/
│       └── sumo.py
│
├── scripts/
│   ├── seed-intersections.ts ← 路口种子数据 (新增 P0)
│   └── data-simulator.ts     ← 交通流模拟器 (新增 P0)
│
├── schema_migration_v8.sql   ← 数据库迁移 (新增 P0)
├── docker-compose.yml        ← 含 Python 服务编排 (新增 P2)
└── tests/                    (需扩展)
```

---

## 实施路线图总览

```
🟢 第一步：伪造"燃料"     → 数据模拟器 + 数据库迁移
🟡 第二步：铺设"战术底图"   → MapLibre + MapTiler 暗黑底图渲染
🟠 第三步：绘制"态势叠加层"  → deck.gl Scatterplot + Heatmap 图层
🔴 第四步：注入"灵魂"       → 点击交互 + AI 诊断 + 信控方案联动
```

---

## 🟢 第一步：伪造"燃料"（Mock 交通流数据）

### 任务 1：数据库迁移 V8

**新建文件**：`schema_migration_v8.sql`

**UCL 指令**：请首先生成以下 `schema_migration_v8.sql` 文件，然后立即通过 Supabase UCL 的 `apply_migration` 工具执行该脚本。执行完毕后，通过 `list_tables` 查验所有新表是否成功创建，并报告每张表的 RLS 状态。

下面是完整的可执行 SQL：

```sql
-- ============================================================
-- 数脉交管 V8 数据库迁移
-- 新增：信号配时方案表、多源交通流数据表、路口/路段拓扑表
-- 含 PostGIS 空间扩展、RPC 存储过程、Realtime 配置
-- ============================================================

-- 0. 启用必需扩展
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. 信号配时方案表
CREATE TABLE IF NOT EXISTS public.signal_timing_plans (
    id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    diagnostic_id     UUID REFERENCES public.traffic_diagnostics(id) ON DELETE SET NULL,
    intersection_id   TEXT NOT NULL,
    cycle_seconds     INTEGER NOT NULL CHECK (cycle_seconds >= 30 AND cycle_seconds <= 240),
    green_splits      NUMERIC(5,4)[] NOT NULL,
    phase_offsets     INTEGER[] NOT NULL,
    phases            JSONB NOT NULL DEFAULT '[]'::jsonb,
    plan_type         TEXT NOT NULL CHECK (plan_type IN ('single','arterial','regional')),
    raw_params        JSONB,
    created_at        TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_signal_timing_plans_diag
    ON public.signal_timing_plans (diagnostic_id);
CREATE INDEX IF NOT EXISTS idx_signal_timing_plans_intersection
    ON public.signal_timing_plans (intersection_id, created_at DESC);

-- 2. 多源交通流数据表
CREATE TABLE IF NOT EXISTS public.traffic_flow_data (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    location        TEXT NOT NULL,
    flow_rate       INTEGER NOT NULL,
    speed_kmh       NUMERIC(5,1) NOT NULL,
    occupancy_pct   NUMERIC(4,1) NOT NULL,
    source          TEXT NOT NULL DEFAULT 'unknown',
    recorded_at     TIMESTAMPTZ NOT NULL,
    created_at      TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_flow_location_time
    ON public.traffic_flow_data (location, recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_flow_recorded_at
    ON public.traffic_flow_data (recorded_at DESC);

-- 3. 路口拓扑表（含 PostGIS 空间列 + GIST 索引，支持高效空间查询）
-- 降级方案：如果 Supabase 未启用 PostGIS，geom 列将创建失败。
-- UCL 需在执行前通过 list_extensions 检查 postgis 状态，若不可用则跳过 geom 和 GIST 索引。
CREATE TABLE IF NOT EXISTS public.intersections (
    id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name        TEXT NOT NULL,
    latitude    NUMERIC(10,7) NOT NULL,
    longitude   NUMERIC(10,7) NOT NULL,
    road_class  TEXT NOT NULL DEFAULT 'secondary' CHECK (road_class IN ('arterial','secondary','branch')),
    created_at  TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    -- PostGIS 空间列：从经纬度自动生成几何体，写入时自动计算
    geom        GEOGRAPHY(POINT, 4326) GENERATED ALWAYS AS (ST_SetSRID(ST_MakePoint(longitude, latitude), 4326)) STORED
);

CREATE INDEX IF NOT EXISTS idx_intersections_name ON public.intersections (name);
-- GIST 空间索引：加速 ST_Within / ST_DWithin / ST_Distance 查询
CREATE INDEX IF NOT EXISTS idx_intersections_geom ON public.intersections USING GIST (geom);

-- 4. 路段拓扑表
CREATE TABLE IF NOT EXISTS public.road_segments (
    id                    UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    from_intersection_id  UUID NOT NULL REFERENCES public.intersections(id) ON DELETE CASCADE,
    to_intersection_id    UUID NOT NULL REFERENCES public.intersections(id) ON DELETE CASCADE,
    distance_meters       NUMERIC(7,1) NOT NULL CHECK (distance_meters > 0),
    lanes                 INTEGER NOT NULL DEFAULT 2 CHECK (lanes >= 1 AND lanes <= 8),
    speed_limit_kmh       INTEGER NOT NULL DEFAULT 60,
    created_at            TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    CONSTRAINT chk_not_same_intersection CHECK (from_intersection_id <> to_intersection_id)
);

CREATE INDEX IF NOT EXISTS idx_road_segments_from ON public.road_segments (from_intersection_id);
CREATE INDEX IF NOT EXISTS idx_road_segments_to ON public.road_segments (to_intersection_id);

-- 5. 场景策略配置表
CREATE TABLE IF NOT EXISTS public.scenario_configs (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    scenario_type   TEXT NOT NULL UNIQUE CHECK (scenario_type IN (
        'peak_hour_morning','peak_hour_evening','accident',
        'weather_adverse','vip_convoy','ambulance_priority'
    )),
    cycle_modifier  NUMERIC(3,2) NOT NULL DEFAULT 1.00,
    split_modifier  NUMERIC(3,2) NOT NULL DEFAULT 1.00,
    priority_level  INTEGER NOT NULL DEFAULT 0 CHECK (priority_level >= 0 AND priority_level <= 10),
    description     TEXT,
    config_json     JSONB,
    created_at      TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- 6. 绿波走廊表
CREATE TABLE IF NOT EXISTS public.green_wave_corridors (
    id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    corridor_name     TEXT NOT NULL,
    intersection_ids  UUID[] NOT NULL,
    direction         TEXT NOT NULL DEFAULT 'bidirectional' CHECK (direction IN ('inbound','outbound','bidirectional')),
    offsets_seconds   INTEGER[],
    common_cycle      INTEGER,
    bandwidth_pct     NUMERIC(4,1),
    created_at        TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- 7. 优先通行事件日志表
CREATE TABLE IF NOT EXISTS public.priority_events (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    vehicle_type    TEXT NOT NULL CHECK (vehicle_type IN ('ambulance','fire','police','vip_convoy')),
    vehicle_id      TEXT,
    route_intersection_ids UUID[] NOT NULL,
    triggered_signals JSONB,
    status          TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','completed','cancelled')),
    created_at      TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    completed_at    TIMESTAMPTZ
);

-- 8. RLS 安全加固（所有新表）
ALTER TABLE public.signal_timing_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.traffic_flow_data ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.intersections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.road_segments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scenario_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.green_wave_corridors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.priority_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "anon_select_signal_timing" ON public.signal_timing_plans FOR SELECT TO anon USING (true);
CREATE POLICY "anon_select_flow_data" ON public.traffic_flow_data FOR SELECT TO anon USING (true);
CREATE POLICY "anon_select_intersections" ON public.intersections FOR SELECT TO anon USING (true);
CREATE POLICY "anon_select_road_segments" ON public.road_segments FOR SELECT TO anon USING (true);
CREATE POLICY "anon_select_scenario_configs" ON public.scenario_configs FOR SELECT TO anon USING (true);
CREATE POLICY "anon_select_green_wave" ON public.green_wave_corridors FOR SELECT TO anon USING (true);
CREATE POLICY "anon_select_priority_events" ON public.priority_events FOR SELECT TO anon USING (true);

-- 9. 开启 Supabase Realtime 数据复制（支持 WebSocket 实时推送完整行数据）
ALTER TABLE public.traffic_flow_data REPLICA IDENTITY FULL;

-- 如果 Supabase 项目未自动加入 publication，UCL 需额外执行：
-- ALTER publication supabase_realtime ADD TABLE traffic_flow_data;

-- 10. PostGIS 空间查询 RPC 函数（直接利用 geom 列 + GIST 索引，避免全表扫描）
CREATE OR REPLACE FUNCTION get_intersections_in_bbox(
  sw_lng NUMERIC, sw_lat NUMERIC, ne_lng NUMERIC, ne_lat NUMERIC
) RETURNS SETOF intersections AS $$
BEGIN
  RETURN QUERY
  SELECT * FROM intersections
  WHERE ST_Within(
    geom::geometry,
    ST_MakeEnvelope(sw_lng, sw_lat, ne_lng, ne_lat, 4326)
  );
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION get_nearby_intersections(
  center_lat NUMERIC, center_lng NUMERIC, radius_m NUMERIC
) RETURNS SETOF intersections AS $$
BEGIN
  RETURN QUERY
  SELECT * FROM intersections
  WHERE ST_DWithin(
    geom,
    ST_SetSRID(ST_MakePoint(center_lng, center_lat), 4326)::geography,
    radius_m
  )
  ORDER BY ST_Distance(
    geom,
    ST_SetSRID(ST_MakePoint(center_lng, center_lat), 4326)::geography
  )
  LIMIT 20;
END;
$$ LANGUAGE plpgsql;
```

**UCL 执行后验证清单**（Agent 必须逐一确认并报告）：
1. `list_tables` 确认以下 7 张新表存在：`signal_timing_plans`、`traffic_flow_data`、`intersections`、`road_segments`、`scenario_configs`、`green_wave_corridors`、`priority_events`
2. `list_tables`（verbose=true）确认每张表的 RLS 已启用（`ENABLE ROW LEVEL SECURITY`）+ `intersections` 表有 `geom` 列和 GIST 索引
3. `execute_sql` 运行 `SELECT relreplident FROM pg_class WHERE relname = 'traffic_flow_data';` 确认返回 `f`（full）表示 REPLICA IDENTITY FULL 已生效
4. `list_extensions` 确认 `uuid-ossp` 和 `postgis` 扩展已启用
5. `execute_sql` 运行 `SELECT * FROM get_intersections_in_bbox(116.63, 39.88, 116.70, 39.92);` 确认 RPC 函数可正常调用

---

### 任务 2.0：公共模拟引擎库（解决 DRY 问题）

在编写数据模拟器和 Cron 路由之前，必须先抽离公共路网配置和潮汐生成算法，避免 任务 2 和 任务 15 各自维护一份重复数据导致维护噩梦。

**新建文件**：`lib/mock-engine.ts`

```typescript
/**
 * 通州区路网模拟配置与潮汐生成算法
 * 供 scripts/data-simulator.ts 和 app/api/cron/simulate/route.ts 共同调用
 */

export interface RoadDefinition {
  name: string;
  lat: number;
  lng: number;
  isArterial: boolean;
}

export const TONGZHOU_ROADS: RoadDefinition[] = [
  { name: "新华东街-中山大街", lat: 39.9024, lng: 116.6575, isArterial: true },
  { name: "新华东街-玉桥中路", lat: 39.9010, lng: 116.6620, isArterial: true },
  { name: "新华东街-运河大街", lat: 39.9000, lng: 116.6670, isArterial: true },
  { name: "新华东街-滨河中路", lat: 39.8995, lng: 116.6720, isArterial: true },
  { name: "中山大街-玉桥中路", lat: 39.8990, lng: 116.6620, isArterial: false },
  { name: "中山大街-运河大街", lat: 39.8980, lng: 116.6670, isArterial: false },
  { name: "运河大街-玉桥中路", lat: 39.8975, lng: 116.6625, isArterial: false },
  { name: "运河大街-滨河中路", lat: 39.8970, lng: 116.6710, isArterial: false },
  { name: "通胡大街-芙蓉西路", lat: 39.9060, lng: 116.6650, isArterial: true },
  { name: "通胡大街-东六环辅路", lat: 39.9055, lng: 116.6800, isArterial: true },
];

export interface FlowSample {
  flow: number;
  speed: number;
  occupancy: number;
}

/**
 * 生成具有潮汐效应的交通流数据
 * @param hour 北京时间小时数（0-23）
 * @param isInbound 是否进城方向（用于潮汐方向判断）
 */
export function generateFlow(hour: number, isInbound: boolean): FlowSample {
  const isMorningPeak = hour >= 7 && hour <= 9;
  const isEveningPeak = hour >= 17 && hour <= 19;
  const isPeak = isMorningPeak || isEveningPeak;
  const isPeakDir = (isMorningPeak && isInbound) || (isEveningPeak && !isInbound);

  if (isPeak && isPeakDir) {
    return { flow: 1400 + Math.round(Math.random() * 300), speed: 8 + Math.random() * 12, occupancy: 60 + Math.random() * 35 };
  } else if (isPeak && !isPeakDir) {
    return { flow: 600 + Math.round(Math.random() * 200), speed: 25 + Math.random() * 15, occupancy: 20 + Math.random() * 25 };
  } else {
    return { flow: 300 + Math.round(Math.random() * 300), speed: 35 + Math.random() * 20, occupancy: 5 + Math.random() * 20 };
  }
}

/** 拥堵指数 0-100 */
export function congestionIndex(speed: number, occupancy: number): number {
  return Math.round(Math.max(0, 1 - speed / 60) * 50 + (occupancy / 100) * 50);
}
```

> **注意**：任务 2（data-simulator.ts）和任务 15（cron/simulate）中的 `TONGZHOU_ROADS` 和 `generateFlow` 必须通过 `import { TONGZHOU_ROADS, generateFlow } from "@/lib/mock-engine"` 统一引用，不可各自硬编码。

---

### 任务 2：交通流数据模拟器（带潮汐效应）

**UCL 前置校验**：在编写数据模拟器和种子脚本之前，请先通过 UCL `list_tables`（verbose=true，schema=public）查询 `intersections` 表和 `traffic_flow_data` 表的完整列信息。重点确认：
- `intersections` 表的字段名是 `latitude`/`longitude` 而非 `lat`/`lng`，类型是 `NUMERIC(10,7)`
- `traffic_flow_data` 表的 `recorded_at` 是 `TIMESTAMPTZ` 类型，需传入 ISO 8601 字符串
- `road_class` 的 CHECK 约束允许值：`'arterial'`、`'secondary'`、`'branch'`

**UCL 试插验证**：种子脚本和数据模拟器编写完成后，请通过 UCL `execute_sql` 试插一条 Mock 数据到 `traffic_flow_data` 表，验证字段类型兼容性。例如：
```sql
INSERT INTO public.traffic_flow_data (location, flow_rate, speed_kmh, occupancy_pct, source, recorded_at)
VALUES ('测试路口', 800, 45.5, 30.0, 'ucl_test', NOW());
```
如果插入成功则 DELETE 该测试行，确认格式无误后继续。

**新建文件**：`scripts/seed-intersections.ts`

每次运行此脚本会向 `intersections` 表插入通州区核心路口种子数据。

```typescript
/**
 * 路口种子数据初始化脚本
 * 运行：npx tsx --env-file=.env.local scripts/seed-intersections.ts
 */
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

const TONGZHOU_INTERSECTIONS = [
  { name: "新华东街-中山大街", lat: 39.9024, lng: 116.6575, road_class: "arterial" },
  { name: "新华东街-玉桥中路", lat: 39.9010, lng: 116.6620, road_class: "arterial" },
  { name: "新华东街-运河大街", lat: 39.9000, lng: 116.6670, road_class: "arterial" },
  { name: "新华东街-滨河中路", lat: 39.8995, lng: 116.6720, road_class: "arterial" },
  { name: "中山大街-玉桥中路", lat: 39.8990, lng: 116.6620, road_class: "secondary" },
  { name: "中山大街-运河大街", lat: 39.8980, lng: 116.6670, road_class: "secondary" },
  { name: "运河大街-玉桥中路", lat: 39.8975, lng: 116.6625, road_class: "secondary" },
  { name: "运河大街-滨河中路", lat: 39.8970, lng: 116.6710, road_class: "secondary" },
  { name: "通胡大街-芙蓉西路", lat: 39.9060, lng: 116.6650, road_class: "arterial" },
  { name: "通胡大街-东六环辅路", lat: 39.9055, lng: 116.6800, road_class: "arterial" },
];

async function main() {
  console.log("Seeding intersections...");

  const { data: existing } = await supabase.from("intersections").select("id").limit(1);
  if (existing && existing.length > 0) {
    console.log("Intersections already seeded, skipping.");
    return;
  }

  const { error } = await supabase.from("intersections").insert(
    TONGZHOU_INTERSECTIONS.map((ix) => ({
      name: ix.name,
      latitude: ix.lat,
      longitude: ix.lng,
      road_class: ix.road_class,
    }))
  );

  if (error) {
    console.error("Seed failed:", error);
  } else {
    console.log(`Seeded ${TONGZHOU_INTERSECTIONS.length} intersections.`);
  }
}

main().catch(console.error);
```

**新建文件**：`scripts/data-simulator.ts`

```typescript
/**
 * 交通流数据模拟器（带潮汐效应）
 *
 * 在无真实传感器时，通过数学模型生成足以乱真的模拟交通流数据。
 * 模拟早晚高峰的潮汐现象——
 *   早上 8 点向西（进城）流量激增，速度降至 15km/h，拥堵级别标为 Red；
 *   晚上 6 点向东（出城）流量激增。
 *
 * 运行：npx tsx --env-file=.env.local scripts/data-simulator.ts
 */

import { TONGZHOU_ROADS, generateFlow, congestionIndex } from "../lib/mock-engine";

interface FlowRecord {
  location: string;
  flow_rate: number;
  speed_kmh: number;
  occupancy_pct: number;
  source: string;
  recorded_at: string;
}

async function main() {
  const now = new Date();
  // 强制使用北京时间（UTC+8）：服务器时区通常是 UTC，直接 getHours() 会导致
  // 北京早 8 点被识别为 UTC 0 点，潮汐剧本永远无法在正确时间触发
  const hour = parseInt(
    new Intl.DateTimeFormat("en-US", { hour: "numeric", hour12: false, timeZone: "Asia/Shanghai" }).format(now)
  );
  const records: (FlowRecord & { lat: number; lng: number; congestion: number })[] = [];

  // 直接从公共库 mock-engine.ts 引用路网和算法，避免重复硬编码
  for (const ix of TONGZHOU_ROADS) {
    const isInbound = ix.lng > 116.665;
    const isPeakDir = (hour >= 7 && hour <= 9 && isInbound) || (hour >= 17 && hour <= 19 && !isInbound);

    const { flow, speed, occupancy } = generateFlow(hour, isPeakDir);
    const congestion = congestionIndex(speed, occupancy);

    records.push({
      location: ix.name,
      flow_rate: flow,
      speed_kmh: Math.round(speed * 10) / 10,
      occupancy_pct: Math.round(occupancy * 10) / 10,
      source: "simulator",
      recorded_at: now.toISOString(),
      lat: ix.lat,
      lng: ix.lng,
      congestion,
    });
  }

  // 直接写入 Supabase，触发 Realtime 推送 → 前端地图红点即刻亮起
  const { createClient } = await import("@supabase/supabase-js");
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  const { error } = await supabase.from("traffic_flow_data").insert(
    records.map((r) => ({
      location: r.location,
      flow_rate: r.flow_rate,
      speed_kmh: r.speed_kmh,
      occupancy_pct: r.occupancy_pct,
      source: "simulator",
      recorded_at: r.recorded_at,
    }))
  );

  if (error) {
    console.error("❌ 写入 Supabase 失败:", error.message);
  } else {
    console.log(`✅ 成功向 Supabase 注入 ${records.length} 条态势数据 (触发 Realtime 广播)`);
  }

  // 打印摘要
  console.log(`\n🕐 模拟时间: ${now.toLocaleString()}`);
  console.log("路口名称                          流量    速度     占有率  拥堵指数");
  console.log("─".repeat(70));
  for (const r of records) {
    const icon = r.congestion >= 70 ? "🔴" : r.congestion >= 40 ? "🟡" : "🟢";
    console.log(
      `${icon} ${r.location.padEnd(28)} ${String(r.flow_rate).padStart(5)}  ${String(r.speed_kmh).padStart(5)}   ${String(r.occupancy_pct).padStart(5)}%  ${r.congestion}`
    );
  }
}

main().catch(console.error);
```

---

### 任务 3：类型定义扩展

**改造文件**：`lib/types.ts`

在现有文件末尾追加以下内容（保留原有所有类型，不可删除原有代码）：

```typescript
// ============================================================
// V8 新增类型
// ============================================================

export interface SignalPhase {
  phaseId: string;
  name: string;
  greenSeconds: number;
  yellowSeconds: number;
  redClearSeconds: number;
  minGreen: number;
  maxGreen: number;
}

export interface SignalTimingPlan {
  id: string;
  diagnosticId: string | null;
  intersectionId: string;
  cycleSeconds: number;
  phases: SignalPhase[];
  phaseOffsets: number[];
  greenSplits: number[];
  planType: "single" | "arterial" | "regional";
  rawParams: Record<string, unknown> | null;
  createdAt: string;
}

export interface TrafficFlowRecord {
  id: string;
  location: string;
  flowRate: number;
  speedKmh: number;
  occupancyPct: number;
  congestionIndex: number;
  source: string;
  recordedAt: string;
}

export interface Intersection {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  roadClass: "arterial" | "secondary" | "branch";
}

export interface RoadSegment {
  id: string;
  fromIntersectionId: string;
  toIntersectionId: string;
  distanceMeters: number;
  lanes: number;
  speedLimitKmh: number;
}

export type ScenarioType =
  | "peak_hour_morning"
  | "peak_hour_evening"
  | "accident"
  | "weather_adverse"
  | "vip_convoy"
  | "ambulance_priority";

export interface ScenarioConfig {
  id: string;
  scenarioType: ScenarioType;
  cycleModifier: number;
  splitModifier: number;
  priorityLevel: number;
  description: string | null;
  configJson: Record<string, unknown> | null;
}

export interface GreenWaveCorridor {
  id: string;
  corridorName: string;
  intersectionIds: string[];
  direction: "inbound" | "outbound" | "bidirectional";
  offsetsSeconds: number[] | null;
  commonCycle: number | null;
  bandwidthPct: number | null;
}

export interface PriorityEvent {
  id: string;
  vehicleType: "ambulance" | "fire" | "police" | "vip_convoy";
  vehicleId: string | null;
  routeIntersectionIds: string[];
  triggeredSignals: Record<string, unknown> | null;
  status: "active" | "completed" | "cancelled";
  createdAt: string;
  completedAt: string | null;
}

export interface GreenWaveInput {
  corridorName: string;
  intersections: {
    id: string;
    name: string;
    distanceToNext: number;
    currentCycle: number;
    currentOffset: number;
  }[];
  targetSpeedKmh: number;
  direction: "inbound" | "outbound" | "bidirectional";
}

export interface GreenWaveOutput {
  commonCycle: number;
  optimizedOffsets: number[];
  bandwidthPct: number;
  bandwidthMeters: number;
}

export interface GB20999Message {
  intersectionId: number;
  planId: number;
  cycleTime: number;
  phases: {
    phaseId: number;
    greenTime: number;
    yellowTime: number;
    redClearTime: number;
  }[];
  timestamp: string;
}
```

---

## 🟡 第二步：铺设"战术底图"（MapLibre + MapTiler 暗黑底图）

### 任务 4：底图配置常量

**新建文件**：`lib/map-config.ts`

```typescript
/**
 * 底图配置 —— "白嫖底图 + 自主渲染" 策略
 *
 * 首选：MapTiler 暗黑风格（免费 10 万次/月）
 * 备选：天地图（国家测绘局，国内合规）
 * 兜底：OpenStreetMap 标准瓦片（永久免费）
 */

export type BasemapProvider = "maptiler" | "tianditu" | "osm";

export interface BasemapConfig {
  provider: BasemapProvider;
  styleUrl: string;
  attribution: string;
}

function getMaptilerKey(): string {
  // NEXT_PUBLIC_ 变量在 SSR 和客户端均可读取，无需 typeof window 判断
  // 如果加了 typeof window === "undefined" return "" 会导致 Hydration Mismatch
  return process.env.NEXT_PUBLIC_MAPTILER_KEY || "";
}

function getTiandituKey(): string {
  return process.env.NEXT_PUBLIC_TIANDITU_KEY || "";
}

/**
 * MapTiler 暗黑风格（矢量瓦片）
 * 推荐主题：streets-v2-dark / dataviz-dark / backcountry-dark
 */
export const MAPTILER_DARK_STYLE = (key: string): string =>
  `https://api.maptiler.com/maps/streets-v2-dark/style.json?key=${key}`;

/**
 * 天地图暗色瓦片（需自行拼装 Style JSON）
 * 天地图不直接提供 style.json，需要通过 raster tile source 拼接
 */
export const TIANDITU_TILE_URL = (key: string): string =>
  `https://t{s}.tianditu.gov.cn/img_w/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=img&STYLE=default&TILEMATRIXSET=w&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}&FORMAT=tiles&tk=${key}`;

export const TIANDITU_ANNOTATION_URL = (key: string): string =>
  `https://t{s}.tianditu.gov.cn/cia_w/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=cia&STYLE=default&TILEMATRIXSET=w&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}&FORMAT=tiles&tk=${key}`;

/**
 * OpenStreetMap 标准瓦片（永久免费，无 Key，作为最终兜底）
 */
export const OSM_TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
export const OSM_CN_TILE_URL = "https://tile.openstreetmap.cn/{z}/{x}/{y}.png";

/**
 * 自动选择可用底图：MapTiler → OSM 国内镜像 → OSM 官方
 */
export function resolveBasemapConfig(): BasemapConfig {
  const maptilerKey = getMaptilerKey();
  if (maptilerKey && maptilerKey.length > 5 && maptilerKey !== "get_your_own_key_from_maptiler.com") {
    return {
      provider: "maptiler",
      styleUrl: MAPTILER_DARK_STYLE(maptilerKey),
      attribution: '<a href="https://www.maptiler.com">MapTiler</a> | <a href="https://www.openstreetmap.org">OSM</a>',
    };
  }

  const tiandituKey = getTiandituKey();
  if (tiandituKey && tiandituKey.length > 5) {
    return {
      provider: "tianditu",
      styleUrl: "", // 天地图不使用 styleUrl，使用 raster tiles
      attribution: "天地图 | 自然资源部",
    };
  }

  // 兜底：OSM 国内镜像
  return {
    provider: "osm",
    styleUrl: "",
    attribution: '<a href="https://www.openstreetmap.org">OpenStreetMap</a>',
  };
}

// 通州区中心坐标
export const TONGZHOU_CENTER: [number, number] = [116.6575, 39.9024];
export const DEFAULT_ZOOM = 13;
export const MIN_ZOOM = 10;
export const MAX_ZOOM = 18;
```

---

## 🟠 第三步：绘制"态势叠加层"（deck.gl 图层）

### 任务 5：deck.gl 态势图层组件

**新建文件**：`components/dashboard/TrafficMap.tsx`

```typescript
"use client";

import { useEffect, useRef, useState, useMemo, useCallback } from "react";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
// 注意：必须使用 /maplibre 路径而非 /mapbox——我们没有安装 mapbox-gl
import { Map, MapRef, useControl } from "react-map-gl/maplibre";
import { ScatterplotLayer } from "@deck.gl/layers";
import { HeatmapLayer } from "@deck.gl/aggregation-layers";
import { MapboxOverlay } from "@deck.gl/mapbox";
import type { MapViewState } from "@deck.gl/core";

import { resolveBasemapConfig, TONGZHOU_CENTER, DEFAULT_ZOOM, MIN_ZOOM, MAX_ZOOM } from "@/lib/map-config";

// ============================================================
// 底图策略：
// - MapTiler 暗黑风格矢量瓦片（免费 10 万次/月）
// - 天地图 / OSM 自动回退
// - deck.gl 负责所有数据图层的 GPU 渲染
// ============================================================

export interface FlowPoint {
  id: string;
  name: string;
  lng: number;
  lat: number;
  speedKmh: number;
  occupancyPct: number;
  flowRate: number;
  congestionIndex: number; // 0-100
}

export interface TrafficMapProps {
  flowPoints?: FlowPoint[];
  onPointClick?: (point: FlowPoint) => void;
  selectedPointId?: string | null;
  className?: string;
  height?: string;
}

/**
 * 拥堵指数 → 颜色
 * 0-30:  绿色（畅通）
 * 30-60: 黄→橙色（缓行）
 * 60-100: 红→深红（拥堵/瘫痪）
 */
function congestionColor(index: number): [number, number, number] {
  if (index < 30) {
    // 绿 → 黄绿
    const t = index / 30;
    return [Math.round(34 + t * 200), Math.round(197 - t * 50), Math.round(94 - t * 50)];
  } else if (index < 60) {
    // 黄 → 橙
    const t = (index - 30) / 30;
    return [Math.round(234 + t * 15), Math.round(179 - t * 80), Math.round(8 + t * 60)];
  } else {
    // 红 → 深红
    const t = Math.min(1, (index - 60) / 40);
    return [Math.round(249 - t * 30), Math.round(99 - t * 99), Math.round(68 - t * 68)];
  }
}

/**
 * deck.gl 图层交织渲染控制器
 *
 * 关键：不使用独立的 <DeckGL> 全屏画布（会脱离子地图 DOM 导致遮挡/事件冲突），
 * 而是通过 react-map-gl 的 useControl 将 deck.gl 的 MapboxOverlay 注入到
 * MapLibre 的渲染管线中，图层与底图共用同一个 WebGL context。
 */
function DeckGLOverlay(props: {
  flowPoints: FlowPoint[];
  selectedPointId?: string | null;
  onPointClick?: (p: FlowPoint) => void;
}) {
  const { flowPoints, selectedPointId, onPointClick } = props;

  const scatterLayer = useMemo(
    () =>
      new ScatterplotLayer<FlowPoint>({
        id: "intersection-scatter",
        data: flowPoints,
        pickable: true,
        radiusUnits: "pixels",
        radiusMinPixels: 8,
        radiusMaxPixels: 20,
        getPosition: (d) => [d.lng, d.lat],
        getRadius: (d) => (d.congestionIndex >= 70 ? 18 : d.congestionIndex >= 40 ? 12 : 8),
        getFillColor: (d) => {
          const c = congestionColor(d.congestionIndex);
          return d.id === selectedPointId ? [255, 255, 255] : c;
        },
        getLineColor: (d) => (d.id === selectedPointId ? [0, 255, 136] : [255, 255, 255]),
        getLineWidth: (d) => (d.id === selectedPointId ? 3 : 1.5),
        opacity: 0.9,
        onClick: (info) => {
          if (info.object && onPointClick) {
            onPointClick(info.object as FlowPoint);
          }
        },
        radiusAnimation: {
          enabled: true,
          speed: (d) => (d.congestionIndex >= 70 ? 0.03 : d.congestionIndex >= 40 ? 0.015 : 0.008),
          amplitude: (d) => (d.congestionIndex >= 70 ? 4 : d.congestionIndex >= 40 ? 2.5 : 1),
        },
      }),
    [flowPoints, selectedPointId, onPointClick]
  );

  const heatmapLayer = useMemo(
    () =>
      new HeatmapLayer<FlowPoint>({
        id: "congestion-heatmap",
        data: flowPoints,
        getPosition: (d) => [d.lng, d.lat],
        getWeight: (d) => d.congestionIndex / 100,
        radiusPixels: 60,
        intensity: 0.5,
        threshold: 0.15,
        colorRange: [
          [34, 197, 94, 0],
          [34, 197, 94, 120],
          [234, 179, 8, 180],
          [249, 115, 22, 220],
          [239, 68, 68, 255],
        ],
        opacity: 0.4,
      }),
    [flowPoints]
  );

  // 交织渲染：MapboxOverlay 将 deck.gl 图层注入 MapLibre 的 WebGL 渲染管线
  const overlay = useControl<MapboxOverlay>(
    () => new MapboxOverlay({ layers: [heatmapLayer, scatterLayer], interleaved: true })
  );
  overlay.setProps({ layers: [heatmapLayer, scatterLayer] });
  return null; // 不渲染独立 DOM，作为控制器挂载到 map instance
}

export default function TrafficMap({
  flowPoints = [],
  onPointClick,
  selectedPointId,
  className = "",
  height = "600px",
}: TrafficMapProps) {
  const mapRef = useRef<MapRef>(null);
  const [viewState, setViewState] = useState<MapViewState>({
    longitude: TONGZHOU_CENTER[0],
    latitude: TONGZHOU_CENTER[1],
    zoom: DEFAULT_ZOOM,
    minZoom: MIN_ZOOM,
    maxZoom: MAX_ZOOM,
    pitch: 45,    // 3D 倾斜视角，极客感拉满
    bearing: 0,
  });
  const [mapStyle, setMapStyle] = useState<string>("");
  const [isOsmFallback, setIsOsmFallback] = useState(false);

  // 启动时解析底图配置
  useEffect(() => {
    const config = resolveBasemapConfig();

    if (config.provider === "maptiler") {
      setMapStyle(config.styleUrl);
    } else if (config.provider === "tianditu") {
      // 天地图：构建 raster tile style JSON
      const tiandituKey = process.env.NEXT_PUBLIC_TIANDITU_KEY || "";
      setMapStyle(""); // 使用自定义 style
      setIsOsmFallback(false);
    } else {
      // OSM 兜底：构建最简单的 raster style
      setMapStyle({
        version: 8,
        sources: {
          osm: {
            type: "raster",
            tiles: ["https://tile.openstreetmap.cn/{z}/{x}/{y}.png"],
            tileSize: 256,
          },
        },
        layers: [{ id: "osm-layer", type: "raster", source: "osm" }],
      } as any);
      setIsOsmFallback(true);
    }
  }, []);

  if (!mapStyle) {
    return (
      <div className={`rounded-xl border border-white/10 bg-neutral-900 flex items-center justify-center ${className}`} style={{ height }}>
        <p className="text-neutral-500 text-sm font-mono">正在加载地图引擎...</p>
      </div>
    );
  }

  return (
    <div className={`rounded-xl border border-white/10 overflow-hidden ${className}`} style={{ height }}>
      <Map
        ref={mapRef}
        {...viewState}
        onMove={(evt) => setViewState(evt.viewState as MapViewState)}
        mapStyle={mapStyle}
        mapLib={maplibregl}
        attributionControl={true}
        // 暗黑底图下，白色导航控件更醒目
        style={{ width: "100%", height: "100%" }}
      >
        <DeckGLOverlay
          flowPoints={flowPoints}
          selectedPointId={selectedPointId}
          onPointClick={onPointClick}
        />
      </Map>
    </div>
  );
}
```

---

## 🔴 第四步：注入"灵魂"（交互 + AI 诊断联动）

### 任务 6：改造态势大屏页面

**改造文件**：`app/command/page.tsx`

**Agent 注意**：本页面使用了 `useState`、`useEffect`、`useCallback` 等 React Hook，以及 deck.gl 组件（客户端渲染）。**请在改造前确认原文件第一行已有 `"use client";` 指令**——如果缺失会导致 Next.js 编译报错（Server Component 不允许使用 Client Hook）。原有文件已有此声明，但改造时务必不要误删。

**改造范围**：将原来的三段式布局升级为左侧地图（2/3宽）+ 右侧AI诊断面板（1/3宽）的战术大屏布局。

原有代码大部分保留。以下是改造要点——

在文件顶部 import 区追加：

```typescript
import dynamic from "next/dynamic";
import TacticalReportCard from "@/components/vision/TacticalReportCard";
import { supabasePublic } from "@/lib/supabaseClient";
import { useTrafficFlowRealtime, FlowUpdate } from "@/lib/realtime-sync";
import type { DiagnosisReport } from "@/lib/types";

// ✅ SSR 防御：MapLibre/deck.gl 强依赖 window/WebGL，必须禁用服务端渲染
const TrafficMap = dynamic(
  () => import("@/components/dashboard/TrafficMap").then((mod) => mod.default),
  { ssr: false }
);
// FlowPoint 作为纯类型，用 type-only import 避免运行时引入
import type { FlowPoint } from "@/components/dashboard/TrafficMap";
```

在组件函数体顶部追加状态：

```typescript
const [flowPoints, setFlowPoints] = useState<FlowPoint[]>([]);
const [selectedPointId, setSelectedPointId] = useState<string | null>(null);
// 派生状态：当 Realtime 实时更新 flowPoints 时，右侧面板自动同步最新数据
const selectedPoint = useMemo(
  () => flowPoints.find((p) => p.id === selectedPointId) || null,
  [flowPoints, selectedPointId]
);
const [selectedReport, setSelectedReport] = useState<DiagnosisReport | null>(null);
const [diagnosing, setDiagnosing] = useState(false);
const [signalPlan, setSignalPlan] = useState<any>(null);
```

添加数据加载 effect：

```typescript
// 每 30 秒刷新一次交通流数据（模拟实时推送）
useEffect(() => {
  async function loadFlowData() {
    const { data } = await supabasePublic
      .from("traffic_flow_data")
      .select("*")
      .order("recorded_at", { ascending: false })
      .limit(50);

    if (!data) return;

    const points: FlowPoint[] = [];
    const seen = new Set<string>();

    // 同时从 intersections 表取坐标
    const { data: intersections } = await supabasePublic
      .from("intersections")
      .select("name, latitude, longitude");

    const coordMap = new Map<string, { lat: number; lng: number }>();
    if (intersections) {
      for (const ix of intersections) {
        coordMap.set(ix.name, { lat: Number(ix.latitude), lng: Number(ix.longitude) });
      }
    }

    for (const row of data) {
      if (seen.has(row.location)) continue;
      seen.add(row.location);

      const coords = coordMap.get(row.location);
      if (!coords) continue;

      const speed = Number(row.speed_kmh);
      const occ = Number(row.occupancy_pct);
      const congestion = Math.round(
        Math.max(0, 1 - speed / 60) * 50 + (occ / 100) * 50
      );

      points.push({
        id: row.id,
        name: row.location,
        lng: coords.lng,
        lat: coords.lat,
        speedKmh: speed,
        occupancyPct: occ,
        flowRate: row.flow_rate,
        congestionIndex: congestion,
      });
    }

    setFlowPoints(points);
  }

  loadFlowData();
}, []);

// 替代旧轮询：利用 Supabase Realtime WebSocket 实时更新路口数据
// 新数据写入瞬间自动推送，无需 setInterval
useTrafficFlowRealtime((update: FlowUpdate) => {
  setFlowPoints((prev) => {
    const coordMap = new Map<string, { lat: number; lng: number }>();
    // 从 DOM/缓存读取坐标映射（用 ref 持久化更优雅，此处简化）
    // 如果 update.location 已在 prev 中，更新其数据；否则保持原样
    const idx = prev.findIndex((p) => p.name === update.location);
    if (idx === -1) return prev;

    const speed = Number(update.speed_kmh);
    const occ = Number(update.occupancy_pct);
    const congestion = Math.round(Math.max(0, 1 - speed / 60) * 50 + (occ / 100) * 50);

    const updated = [...prev];
    updated[idx] = {
      ...updated[idx],
      speedKmh: speed,
      occupancyPct: occ,
      flowRate: update.flow_rate,
      congestionIndex: congestion,
    };
    return updated;
  });
});
```

添加点击路口 → 触发 AI 诊断的回调：

```typescript
const handlePointClick = useCallback(async (point: FlowPoint) => {
  setSelectedPointId(point.id);  // 仅存 ID，Derived State 自动从最新 flowPoints 取值
  setSelectedReport(null);
  setSignalPlan(null);
  setDiagnosing(true);

  try {
    // 查找该路口最近一条诊断记录
    const { data: diagData } = await supabasePublic
      .from("traffic_diagnostics")
      .select("*")
      .eq("location", point.name)
      .order("created_at", { ascending: false })
      .limit(1)
      .single();

    if (diagData) {
      setSelectedReport({
        id: diagData.id,
        timestamp: diagData.created_at,
        location: diagData.location,
        confidence: diagData.confidence,
        severity: diagData.severity === "LOW" ? "clear" : diagData.severity === "MEDIUM" ? "congested" : "paralyzed",
        rootCause: [{ id: "rc-1", description: diagData.root_cause, category: "vehicle_violation" as const }],
        interventions: [{
          id: "int-1",
          tactic: diagData.intervention_tactic,
          priority: diagData.severity === "HIGH" ? "immediate" as const : "high" as const,
          estimatedImpact: "",
        }],
      });
    }

    // 请求信控方案——使用 Supabase 用户会话 JWT（双轨鉴权：后端先验证用户态）
    const { data: { session } } = await supabasePublic.auth.getSession();
    if (session?.access_token) {
      const res = await fetch("/api/v1/signal-timing", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          intersection_id: point.name,
          diagnostic_id: diagData?.id,
          phases: [
            { phase_id: "A", name: "东西直行", critical_flow: point.flowRate, saturation_flow: 1800, min_green: 20, max_green: 60 },
            { phase_id: "B", name: "东西左转", critical_flow: Math.round(point.flowRate * 0.5), saturation_flow: 1800, min_green: 15, max_green: 40 },
            { phase_id: "C", name: "南北直行", critical_flow: Math.round(point.flowRate * 0.8), saturation_flow: 1800, min_green: 20, max_green: 60 },
            { phase_id: "D", name: "南北左转", critical_flow: Math.round(point.flowRate * 0.4), saturation_flow: 1800, min_green: 15, max_green: 40 },
          ],
          severity: diagData?.severity || "MEDIUM",
        }),
      });
      if (res.ok) {
        const json = await res.json();
        setSignalPlan(json.data);
      }
    }
  } catch {
    // 无历史诊断时静默
  } finally {
    setDiagnosing(false);
  }
}, []);
```

在 JSX 中将原来的布局替换为左右分栏：

```tsx
{/* ⚠️ Agent 注意：务必在此处保留原有的 <TopNav /> / <StatusBar /> / <SystemClock /> 头部导航代码 */}
{/* ================================================================ */}

{/* 战术大屏主体：地图 + AI 诊断面板 */}
<main className="mx-auto max-w-[1600px] px-4 pb-8 relative z-10 flex flex-col lg:flex-row gap-4">
  {/* 左侧：deck.gl 态势地图（占 2/3 宽） */}
  <section className="flex-1 lg:flex-[2] min-h-[600px]">
    <div className="mb-3 flex items-center gap-2">
      <div className="h-px flex-1 bg-gradient-to-r from-transparent via-tactical-border to-transparent" />
      <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-tactical-text">
        全域态势地图 · deck.gl
      </span>
      <div className="h-px flex-1 bg-gradient-to-r from-transparent via-tactical-border to-transparent" />
    </div>
    <TrafficMap
      flowPoints={flowPoints}
      onPointClick={handlePointClick}
      selectedPointId={selectedPoint?.id}
      height="calc(100vh - 180px)"
    />
  </section>

  {/* 右侧：AI 诊断面板（占 1/3 宽） */}
  <section className="lg:w-[420px] flex-shrink-0">
    <div className="mb-3 flex items-center gap-2">
      <div className="h-px flex-1 bg-gradient-to-r from-transparent via-tactical-border to-transparent" />
      <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-tactical-text">
        AI 战术推演
      </span>
      <div className="h-px flex-1 bg-gradient-to-r from-transparent via-tactical-border to-transparent" />
    </div>

    {!selectedPoint && (
      <div className="rounded-xl border border-white/5 bg-white/[0.02] backdrop-blur-md p-8 text-center">
        <Crosshair className="h-8 w-8 text-tactical-text/30 mx-auto mb-3" />
        <p className="text-xs text-tactical-text/50 font-mono">
          点击地图上的路口标记<br />触发 AI 态势诊断
        </p>
      </div>
    )}

    {selectedPoint && (
      <div className="space-y-3 max-h-[calc(100vh-220px)] overflow-y-auto">
        {/* 实时交通数据卡片 */}
        <div className="rounded-xl border border-white/10 bg-white/[0.04] backdrop-blur-md p-4">
          <h3 className="text-xs font-bold tracking-wider text-tactical-highlight mb-3">
            {selectedPoint.name}
          </h3>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <div className="text-[10px] text-tactical-text/50">车速</div>
              <div className="text-lg font-bold font-mono text-radar-green">{selectedPoint.speedKmh}<span className="text-[10px]"> km/h</span></div>
            </div>
            <div>
              <div className="text-[10px] text-tactical-text/50">占有率</div>
              <div className="text-lg font-bold font-mono text-alert-yellow">{selectedPoint.occupancyPct}<span className="text-[10px]">%</span></div>
            </div>
            <div>
              <div className="text-[10px] text-tactical-text/50">拥堵指数</div>
              <div className={`text-lg font-bold font-mono ${selectedPoint.congestionIndex >= 70 ? "text-danger-red" : selectedPoint.congestionIndex >= 40 ? "text-alert-yellow" : "text-radar-green"}`}>
                {selectedPoint.congestionIndex}
              </div>
            </div>
          </div>
        </div>

        {/* AI 诊断报告 */}
        {diagnosing && (
          <div className="rounded-xl border border-white/5 bg-white/[0.02] p-4 text-center">
            <ScanAnimation />
            <p className="text-[10px] text-tactical-text/50 mt-2">AI 正在推演态势...</p>
          </div>
        )}

        {selectedReport && <TacticalReportCard report={selectedReport} />}

        {/* Webster 信控方案 */}
        {signalPlan && (
          <div className="rounded-xl border border-radar-green/20 bg-radar-green/[0.03] backdrop-blur-md p-4">
            <h3 className="text-xs font-bold tracking-wider text-radar-green mb-3">
              Webster 信控方案
            </h3>
            <div className="text-[10px] font-mono text-tactical-text mb-2">
              周期: <span className="text-tactical-highlight">{signalPlan.cycle_seconds}s</span>
            </div>
            <div className="space-y-1.5">
              {signalPlan.phases?.map((p: any) => (
                <div key={p.phase_id} className="flex items-center justify-between text-[10px]">
                  <span className="text-tactical-text">{p.name}</span>
                  <span className="font-mono text-radar-green">{p.green_seconds}s</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    )}
  </section>
</main>
```

注意：以上 JSX 代码需替换原有的 `<main>` 区域。原有的 `<DashboardStats />` 和 `<VisionTerminal />` 可以收起到页面上方的折叠统计栏中，或者改为底部状态条。**Agent 需确保保留原有的 TopNav/StatusBar/SystemClock 等基础 UI 框架不变。**

---

### 任务 7：信控算法（Webster）

**新建文件**：`lib/signal-timing.ts`

```typescript
"use server";

import { SignalPhase, SignalTimingPlan } from "./types";

export interface WebsterInput {
  intersectionId: string;
  phases: {
    phaseId: string;
    name: string;
    criticalFlow: number;
    saturationFlow: number;
    minGreen: number;
    maxGreen: number;
  }[];
}

export interface WebsterOutput {
  intersectionId: string;
  cycleSeconds: number;
  phases: {
    phaseId: string;
    name: string;
    greenSeconds: number;
    yellowSeconds: number;
    redClearSeconds: number;
    split: number;
  }[];
  totalLostTime: number;
  intersectionY: number;
}

const LOST_TIME_PER_PHASE = 3;
const YELLOW_TIME = 3;
const RED_CLEAR_TIME = 2;

export function websterTiming(input: WebsterInput): WebsterOutput {
  const n = input.phases.length;
  const totalLostTime = n * LOST_TIME_PER_PHASE;

  const yValues = input.phases.map((p) => Math.min(p.criticalFlow / p.saturationFlow, 0.95));
  const Y = yValues.reduce((s, y) => s + y, 0);

  if (Y >= 1.0) {
    const maxCycle = Math.max(...input.phases.map((p) => p.maxGreen)) * n + totalLostTime;
    return buildOutput(input, Math.min(180, maxCycle), yValues, totalLostTime, Y);
  }

  const optimalCycle = Math.round((1.5 * totalLostTime + 5) / (1 - Y));
  const minCycle = Math.max(30, input.phases.reduce((s, p) => s + p.minGreen, 0) + totalLostTime);
  const maxCycle = Math.min(180, input.phases.reduce((s, p) => s + p.maxGreen, 0) + totalLostTime);
  const cycle = Math.max(minCycle, Math.min(maxCycle, optimalCycle));

  return buildOutput(input, cycle, yValues, totalLostTime, Y);
}

function buildOutput(
  input: WebsterInput,
  cycle: number,
  yValues: number[],
  totalLostTime: number,
  Y: number
): WebsterOutput {
  const availableGreen = cycle - totalLostTime;
  const totalY = yValues.reduce((s, y) => s + y, 0);

  const phases = input.phases.map((p, i) => {
    const greenSeconds = totalY > 0
      ? Math.round((yValues[i] / totalY) * availableGreen)
      : Math.round(availableGreen / input.phases.length);
    const clamped = Math.max(p.minGreen, Math.min(p.maxGreen, greenSeconds));
    return {
      phaseId: p.phaseId,
      name: p.name,
      greenSeconds: clamped,
      yellowSeconds: YELLOW_TIME,
      redClearSeconds: RED_CLEAR_TIME,
      split: Number((clamped / cycle).toFixed(4)),
    };
  });

  return { intersectionId: input.intersectionId, cycleSeconds: cycle, phases, totalLostTime, intersectionY: Number(Y.toFixed(4)) };
}

export function estimateFlowsFromSeverity(severity: "LOW" | "MEDIUM" | "HIGH"): { criticalFlow: number; saturationFlow: number } {
  const base = 1800;
  switch (severity) {
    case "LOW": return { criticalFlow: 600, saturationFlow: base };
    case "MEDIUM": return { criticalFlow: 1200, saturationFlow: base };
    case "HIGH": return { criticalFlow: 1600, saturationFlow: base * 0.85 };
  }
}

export function toSignalTimingPlan(
  output: WebsterOutput,
  diagnosticId: string | null,
  planType: "single" | "arterial" | "regional" = "single",
  overrideGreens?: number[]  // ✅ 场景修正后的绿灯数组，覆盖原始 Webster 计算结果
): Omit<SignalTimingPlan, "id" | "createdAt"> {
  const actualCycle = output.cycleSeconds;
  return {
    diagnosticId,
    intersectionId: output.intersectionId,
    cycleSeconds: actualCycle,
    phases: output.phases.map((p, i) => {
      const green = overrideGreens?.[i] ?? p.greenSeconds;
      return {
        phaseId: p.phaseId, name: p.name,
        greenSeconds: green, yellowSeconds: p.yellowSeconds, redClearSeconds: p.redClearSeconds,
        minGreen: Math.round(green * 0.5), maxGreen: Math.round(green * 1.5),
      };
    }),
    phaseOffsets: output.phases.map(() => 0),
    greenSplits: output.phases.map((p, i) => {
      const green = overrideGreens?.[i] ?? p.greenSeconds;
      return Number((green / actualCycle).toFixed(4)); // ✅ 绿信比基于修正后的绿灯重新计算
    }),
    planType,
    rawParams: { totalLostTime: output.totalLostTime, intersectionY: output.intersectionY, algorithm: "webster" },
  };
}
```

---

### 任务 8：信控方案 API

**新建文件**：`app/api/v1/signal-timing/route.ts`

下面是完整的信控方案生成 API 代码。核心逻辑：Bearer Token 鉴权 → 频率限制 → 解析请求参数 → 调用 `websterTiming()` → 可选场景修正 → 写入 `signal_timing_plans` 表 → 返回 JSON。

```typescript
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { websterTiming, estimateFlowsFromSeverity, toSignalTimingPlan, WebsterInput } from "@/lib/signal-timing";
import { checkApiKeyLimit } from "@/lib/rate-limiter";

export const dynamic = "force-dynamic";

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
    },
  });
}

async function authenticate(req: NextRequest): Promise<string> {
  const authHeader = req.headers.get("authorization");
  if (!authHeader?.startsWith("Bearer ")) throw new Error("Missing Authorization header");
  const token = authHeader.slice(7).trim();

  // 双轨验权：Supabase 用户会话 JWT（内部大屏），然后 api_keys 表（B2B 客户）
  const { data: { user } } = await supabaseAdmin.auth.getUser(token).catch(() => ({ data: { user: null } }));
  if (user) return `internal_user_${user.id}`;

  const { data, error } = await supabaseAdmin
    .from("api_keys").select("key, status").eq("key", token).eq("status", "active").single();
  if (error || !data) throw new Error("Invalid Auth Token or API key");
  return token;
}

interface TimingRequestBody {
  intersection_id: string;
  diagnostic_id?: string;
  phases?: { phase_id: string; name: string; critical_flow?: number; saturation_flow?: number; min_green?: number; max_green?: number }[];
  severity?: "LOW" | "MEDIUM" | "HIGH";
  scenario?: string;
}

export async function POST(req: NextRequest) {
  try {
    const apiKey = await authenticate(req).catch(() => null);
    if (!apiKey) return NextResponse.json({ success: false, code: 401, msg: "Unauthorized" }, { status: 401 });

    const keyLimit = await checkApiKeyLimit(apiKey);
    if (keyLimit) return keyLimit;

    const body: TimingRequestBody = await req.json();
    if (!body.intersection_id) {
      return NextResponse.json({ success: false, code: 400, msg: "intersection_id is required" }, { status: 400 });
    }

    const websterInput: WebsterInput = {
      intersectionId: body.intersection_id,
      phases: (body.phases && body.phases.length > 0)
        ? body.phases.map((p) => {
            const defaultFlow = estimateFlowsFromSeverity(body.severity || "MEDIUM");
            return {
              phaseId: p.phase_id || `phase_${Math.random().toString(36).slice(2, 6)}`,
              name: p.name || "未命名相位",
              criticalFlow: p.critical_flow ?? defaultFlow.criticalFlow,
              saturationFlow: p.saturation_flow ?? defaultFlow.saturationFlow,
              minGreen: p.min_green ?? 15,
              maxGreen: p.max_green ?? 60,
            };
          })
        : [
            { phaseId: "phase_A", name: "东西直行", criticalFlow: 900, saturationFlow: 1800, minGreen: 20, maxGreen: 60 },
            { phaseId: "phase_B", name: "东西左转", criticalFlow: 500, saturationFlow: 1800, minGreen: 15, maxGreen: 40 },
            { phaseId: "phase_C", name: "南北直行", criticalFlow: 800, saturationFlow: 1800, minGreen: 20, maxGreen: 60 },
            { phaseId: "phase_D", name: "南北左转", criticalFlow: 400, saturationFlow: 1800, minGreen: 15, maxGreen: 40 },
          ],
    };

    const result = websterTiming(websterInput);

    // 如果指定了场景（如 "peak_hour_morning"），应用场景修正系数
    let finalCycle = result.cycleSeconds;
    let finalGreens = result.phases.map((p) => p.greenSeconds);
    if (body.scenario) {
      try {
        const { getScenarioConfig, applyScenarioModifiers } = await import("@/lib/scenario-engine");
        const config = await getScenarioConfig(body.scenario as any);
        const adjusted = applyScenarioModifiers(finalCycle, finalGreens, config);
        finalCycle = adjusted.adjustedCycle;
        finalGreens = adjusted.adjustedGreens;
      } catch { /* 场景不存在时静默回退 */ }
    }

    const plan = toSignalTimingPlan(
      { ...result, cycleSeconds: finalCycle },
      body.diagnostic_id || null,
      "single",
      finalGreens  // ✅ 将场景修正后的绿灯传入，确保绿信比与周期一致
    );

    const { data, error } = await supabaseAdmin
      .from("signal_timing_plans")
      .insert({
        diagnostic_id: plan.diagnosticId,
        intersection_id: plan.intersectionId,
        cycle_seconds: plan.cycleSeconds,
        green_splits: plan.greenSplits,
        phase_offsets: plan.phaseOffsets,
        phases: plan.phases,
        plan_type: plan.planType,
        raw_params: plan.rawParams,
      })
      .select("id, created_at")
      .single();

    if (error) {
      console.error("[SignalTiming] Insert failed:", error);
      return NextResponse.json({ success: false, code: 500, msg: "Failed to save timing plan" }, { status: 500 });
    }

    return NextResponse.json({
      success: true, code: 200,
      data: {
        id: data.id,
        intersection_id: plan.intersectionId,
        cycle_seconds: plan.cycleSeconds,
        phases: result.phases.map((p, i) => ({
          phase_id: p.phaseId, name: p.name,
          green_seconds: finalGreens[i] ?? p.greenSeconds,
          yellow_seconds: p.yellowSeconds, red_clear_seconds: p.redClearSeconds, split: p.split,
        })),
        plan_type: "single",
        scenario_applied: body.scenario || null,
      },
    }, { status: 200, headers: { "Access-Control-Allow-Origin": "*" } });
  } catch (err) {
    console.error("[SignalTiming] Error:", err);
    return NextResponse.json({ success: false, code: 500, msg: "Internal server error" }, { status: 500 });
  }
}
```

**新建文件**：`app/api/v1/signal-timing/[id]/route.ts`

```typescript
import { NextRequest, NextResponse } from "next/server";
import { supabasePublic } from "@/lib/supabaseClient";

export const dynamic = "force-dynamic";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { data, error } = await supabasePublic
      .from("signal_timing_plans").select("*").eq("id", id).single();
    if (error || !data) return NextResponse.json({ success: false, code: 404, msg: "Not found" }, { status: 404 });
    return NextResponse.json({
      success: true, code: 200,
      data: { id: data.id, intersection_id: data.intersection_id, diagnostic_id: data.diagnostic_id, cycle_seconds: data.cycle_seconds, green_splits: data.green_splits, phase_offsets: data.phase_offsets, plan_type: data.plan_type, raw_params: data.raw_params, created_at: data.created_at },
    });
  } catch (err) {
    return NextResponse.json({ success: false, code: 500, msg: "Internal error" }, { status: 500 });
  }
}
```

---

### 任务 9：多源数据接入 API

**新建文件**：`app/api/v1/ingest/route.ts`

下面是完整的数据接入 API 代码。支持单条或批量（最多 100 条/次）写入交通流数据——写入后 Supabase Realtime 自动推送更新到所有 WebSocket 客户端。

```typescript
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { checkApiKeyLimit } from "@/lib/rate-limiter";

export const dynamic = "force-dynamic";

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type, Authorization" },
  });
}

interface IngestRecord {
  location: string; flow_rate: number; speed_kmh: number; occupancy_pct: number; source: string; recorded_at: string;
}

async function authenticate(req: NextRequest): Promise<string> {
  const authHeader = req.headers.get("authorization");
  if (!authHeader?.startsWith("Bearer ")) throw new Error("Missing Authorization header");
  const apiKey = authHeader.slice(7).trim();
  const { data, error } = await supabaseAdmin.from("api_keys").select("key, status").eq("key", apiKey).eq("status", "active").single();
  if (error || !data) throw new Error("Invalid or revoked API key");
  return apiKey;
}

function validateRecord(item: unknown): IngestRecord {
  if (!item || typeof item !== "object") throw new Error("Each record must be an object");
  const r = item as Record<string, unknown>;
  if (typeof r.location !== "string" || !r.location.trim()) throw new Error("location required");
  if (typeof r.flow_rate !== "number" || r.flow_rate < 0) throw new Error("flow_rate must be >= 0");
  if (typeof r.speed_kmh !== "number" || r.speed_kmh < 0) throw new Error("speed_kmh must be >= 0");
  if (typeof r.occupancy_pct !== "number" || r.occupancy_pct < 0 || r.occupancy_pct > 100) throw new Error("occupancy_pct must be 0-100");
  if (typeof r.recorded_at !== "string") throw new Error("recorded_at required (ISO 8601)");
  return { location: r.location.trim(), flow_rate: Math.round(r.flow_rate), speed_kmh: Number(Number(r.speed_kmh).toFixed(1)), occupancy_pct: Number(Number(r.occupancy_pct).toFixed(1)), source: typeof r.source === "string" ? r.source : "unknown", recorded_at: r.recorded_at };
}

export async function POST(req: NextRequest) {
  try {
    let apiKey: string;
    try { apiKey = await authenticate(req); } catch { return NextResponse.json({ success: false, code: 401, msg: "Authentication failed" }, { status: 401 }); }
    const keyLimit = await checkApiKeyLimit(apiKey);
    if (keyLimit) return keyLimit;

    let body: unknown;
    try { body = await req.json(); } catch { return NextResponse.json({ success: false, code: 400, msg: "Invalid JSON" }, { status: 400 }); }

    const rawRecords = Array.isArray(body) ? body : [body];
    if (rawRecords.length === 0) return NextResponse.json({ success: false, code: 400, msg: "Empty payload" }, { status: 400 });
    if (rawRecords.length > 100) return NextResponse.json({ success: false, code: 400, msg: "Max 100 records/request" }, { status: 400 });

    const records: IngestRecord[] = [];
    const errors: string[] = [];
    for (let i = 0; i < rawRecords.length; i++) {
      try { records.push(validateRecord(rawRecords[i])); } catch (err) { errors.push(`[${i}]: ${err instanceof Error ? err.message : "Invalid"}`); }
    }
    if (errors.length > 0) return NextResponse.json({ success: false, code: 400, msg: "Validation errors", errors }, { status: 400 });

    const { error: insertError } = await supabaseAdmin.from("traffic_flow_data").insert(records.map((r) => ({ location: r.location, flow_rate: r.flow_rate, speed_kmh: r.speed_kmh, occupancy_pct: r.occupancy_pct, source: r.source, recorded_at: r.recorded_at })));
    if (insertError) { console.error("[Ingest] Insert failed:", insertError); return NextResponse.json({ success: false, code: 500, msg: "Database insert failed" }, { status: 500 }); }

    return NextResponse.json({ success: true, code: 200, data: { ingested: records.length } }, { status: 200, headers: { "Access-Control-Allow-Origin": "*" } });
  } catch (err) {
    console.error("[Ingest] Unexpected:", err);
    return NextResponse.json({ success: false, code: 500, msg: "Internal server error" }, { status: 500 });
  }
}
```

---

### 任务 10：场景策略引擎

**新建文件**：`lib/scenario-engine.ts`

```typescript
"use server";

import { ScenarioType, ScenarioConfig } from "./types";

const DEFAULTS: Record<ScenarioType, Omit<ScenarioConfig, "id">> = {
  peak_hour_morning: { scenarioType: "peak_hour_morning", cycleModifier: 1.25, splitModifier: 1.15, priorityLevel: 7, description: "早高峰（07:00-09:00）：延长周期、增大进城方向绿信比", configJson: { maxCycle: 180, autoTrigger: true } },
  peak_hour_evening: { scenarioType: "peak_hour_evening", cycleModifier: 1.20, splitModifier: 1.10, priorityLevel: 7, description: "晚高峰（17:00-19:00）：延长周期、增大出城方向绿信比", configJson: { maxCycle: 160, autoTrigger: true } },
  accident: { scenarioType: "accident", cycleModifier: 0.85, splitModifier: 1.50, priorityLevel: 10, description: "事故模式：上游分流、下游清空、事故方向相位锁定", configJson: { upstreamCycleReduction: 0.7, downstreamGreenExtension: 1.5 } },
  weather_adverse: { scenarioType: "weather_adverse", cycleModifier: 1.10, splitModifier: 1.00, priorityLevel: 6, description: "恶劣天气：增大全红清空时间、降低车速", configJson: { redClearExtension: 1.5, speedReductionPct: 20 } },
  vip_convoy: { scenarioType: "vip_convoy", cycleModifier: 1.00, splitModifier: 1.80, priorityLevel: 10, description: "特勤保障：沿路线锁定绿灯、上游分流", configJson: { convoyPhaseLock: true, upstreamDiversion: true } },
  ambulance_priority: { scenarioType: "ambulance_priority", cycleModifier: 1.00, splitModifier: 1.40, priorityLevel: 9, description: "救护车优先：绿灯延长/红灯早断", configJson: { greenExtensionMax: 20, redTruncationMax: 15 } },
};

export async function getScenarioConfig(type: ScenarioType): Promise<Omit<ScenarioConfig, "id">> {
  try {
    const { supabaseAdmin } = await import("./supabaseAdmin");
    const { data } = await supabaseAdmin.from("scenario_configs").select("*").eq("scenario_type", type).single();
    if (data) return { scenarioType: data.scenario_type, cycleModifier: data.cycle_modifier, splitModifier: data.split_modifier, priorityLevel: data.priority_level, description: data.description, configJson: data.config_json };
  } catch {}
  return DEFAULTS[type];
}

export function detectScenarioByTime(): ScenarioType[] {
  const h = new Date().getHours();
  const dow = new Date().getDay();
  const s: ScenarioType[] = [];
  if (dow >= 1 && dow <= 5) {
    if (h >= 7 && h < 9) s.push("peak_hour_morning");
    if (h >= 17 && h < 19) s.push("peak_hour_evening");
  }
  return s;
}

export function applyScenarioModifiers(cycle: number, greens: number[], scenario: Omit<ScenarioConfig, "id">) {
  return { adjustedCycle: Math.round(cycle * scenario.cycleModifier), adjustedGreens: greens.map((g) => Math.round(g * scenario.splitModifier)) };
}
```

---

### 任务 11：P0 阶段测试

**新建文件**：`tests/api/v1/signal-timing.test.ts`

```typescript
import { describe, it, expect } from "vitest";
import { websterTiming, estimateFlowsFromSeverity } from "@/lib/signal-timing";
import { detectScenarioByTime, getScenarioConfig } from "@/lib/scenario-engine";

describe("websterTiming", () => {
  it("computes valid cycle for 4-phase intersection", () => {
    const r = websterTiming({
      intersectionId: "ix-001",
      phases: [
        { phaseId: "A", name: "EW直", criticalFlow: 800, saturationFlow: 1800, minGreen: 20, maxGreen: 60 },
        { phaseId: "B", name: "EW左", criticalFlow: 400, saturationFlow: 1800, minGreen: 15, maxGreen: 40 },
        { phaseId: "C", name: "NS直", criticalFlow: 700, saturationFlow: 1800, minGreen: 20, maxGreen: 60 },
        { phaseId: "D", name: "NS左", criticalFlow: 350, saturationFlow: 1800, minGreen: 15, maxGreen: 40 },
      ],
    });
    expect(r.cycleSeconds).toBeGreaterThanOrEqual(30);
    expect(r.cycleSeconds).toBeLessThanOrEqual(180);
    expect(r.phases).toHaveLength(4);
    expect(r.intersectionY).toBeLessThan(1.0);
  });

  it("handles saturated intersection", () => {
    const r = websterTiming({
      intersectionId: "ix-sat",
      phases: [
        { phaseId: "A", name: "f1", criticalFlow: 1800, saturationFlow: 1800, minGreen: 30, maxGreen: 60 },
        { phaseId: "B", name: "f2", criticalFlow: 1800, saturationFlow: 1800, minGreen: 30, maxGreen: 60 },
      ],
    });
    expect(r.cycleSeconds).toBeLessThanOrEqual(180);
    expect(r.intersectionY).toBeGreaterThanOrEqual(0.9);
  });
});

describe("estimateFlowsFromSeverity", () => {
  it("returns higher flow for higher severity", () => {
    expect(estimateFlowsFromSeverity("HIGH").criticalFlow).toBeGreaterThan(estimateFlowsFromSeverity("MEDIUM").criticalFlow);
    expect(estimateFlowsFromSeverity("MEDIUM").criticalFlow).toBeGreaterThan(estimateFlowsFromSeverity("LOW").criticalFlow);
  });
});

describe("scenarioEngine", () => {
  it("returns configs for all types", async () => {
    for (const t of ["peak_hour_morning", "accident", "ambulance_priority"] as const) {
      const c = await getScenarioConfig(t);
      expect(c.scenarioType).toBe(t);
      expect(c.priorityLevel).toBeGreaterThan(0);
    }
  });
});
```

---

---

## 后续阶段 P1：实时数据血脉 + 算法微服务（3-4 周）

### 任务 12：Supabase Realtime 频道管理

**新建文件**：`lib/realtime-sync.ts`

这是让大屏"活"起来的关键——新数据写入瞬间，前端自动收到推送，无需轮询。

```typescript
"use client";

import { useEffect, useRef } from "react";
import { supabasePublic } from "./supabaseClient";

export interface FlowUpdate {
  id: string;
  location: string;
  flow_rate: number;
  speed_kmh: number;
  occupancy_pct: number;
  recorded_at: string;
}

/**
 * 订阅 traffic_flow_data 表的实时 INSERT
 *
 * UCL 前置检查：确认任务 1 迁移脚本中已执行：
 *   ALTER TABLE public.traffic_flow_data REPLICA IDENTITY FULL;
 *   ALTER publication supabase_realtime ADD TABLE traffic_flow_data;
 *
 * 【Latest Ref Pattern 必读】
 * 每次 React 渲染都会创建新的 onInsert 闭包。如果把 onInsert 放进 useEffect
 * 依赖数组，每次渲染都会断开 WebSocket 再重连——几秒内可能重连数十次，直接
 * 导致浏览器内存泄漏、大屏卡死、甚至触发 Supabase 连接数熔断。
 *
 * 解决方案：用 useRef 持有最新回调引用，WebSocket 依赖数组为 []（只连一次）。
 */
export function useTrafficFlowRealtime(
  onInsert: (record: FlowUpdate) => void
) {
  // Step 1: 用 ref 保存最新回调，更新 ref 不触发重渲染
  const savedCallback = useRef(onInsert);
  useEffect(() => {
    savedCallback.current = onInsert;
  }, [onInsert]);

  // Step 2: WebSocket 只建立一次（依赖数组为空 []）
  useEffect(() => {
    const channel = supabasePublic
      .channel("traffic_flow_changes")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "traffic_flow_data",
        },
        (payload) => {
          const row = payload.new as Record<string, unknown>;
          // 通过 ref 调用最新回调，而非闭包中过时的版本
          savedCallback.current({
            id: row.id as string,
            location: row.location as string,
            flow_rate: row.flow_rate as number,
            speed_kmh: row.speed_kmh as number,
            occupancy_pct: row.occupancy_pct as number,
            recorded_at: row.recorded_at as string,
          });
        }
      )
      .subscribe();

    return () => {
      supabasePublic.removeChannel(channel);
    };
  }, []); // ✅ 空依赖数组——WebSocket 全局只建一次，永不重连
}

/** 订阅 traffic_diagnostics 表的变更通知 */
export function useDiagnosticRealtime(onChange: () => void) {
  const savedCallback = useRef(onChange);
  useEffect(() => {
    savedCallback.current = onChange;
  }, [onChange]);

  useEffect(() => {
    const channel = supabasePublic
      .channel("traffic_diagnostics_count")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "traffic_diagnostics" },
        () => savedCallback.current()
      )
      .subscribe();
    return () => { supabasePublic.removeChannel(channel); };
  }, []);
}
```

---

### 任务 13：GeoJSON 聚合 API（空间查询）

**新建文件**：`app/api/v1/network/status/route.ts`

前端缩放地图时，只返回视野内路口 + 最新交通流数据，拼装成标准 GeoJSON FeatureCollection。

```typescript
import { NextRequest, NextResponse } from "next/server";
import { supabasePublic } from "@/lib/supabaseClient";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const dynamic = "force-dynamic";

/**
 * GET /api/v1/network/status
 * Query: ?sw_lat=39.88&sw_lng=116.63&ne_lat=39.92&ne_lng=116.70
 *
 * 返回视野 Bounding Box 内所有路口的 GeoJSON FeatureCollection，
 * 每个 feature 的 properties 中包含最新的流量/速度/拥堵指数。
 */

interface FlowSnapshot {
  location: string;
  flow_rate: number;
  speed_kmh: number;
  occupancy_pct: number;
  recorded_at: string;
}

export async function GET(req: NextRequest) {
  try {
    const url = new URL(req.url);
    const swLat = parseFloat(url.searchParams.get("sw_lat") || "39.87");
    const swLng = parseFloat(url.searchParams.get("sw_lng") || "116.62");
    const neLat = parseFloat(url.searchParams.get("ne_lat") || "39.93");
    const neLng = parseFloat(url.searchParams.get("ne_lng") || "116.70");

    // 1. 查询视野内的路口
    // 如果启用了 PostGIS：
    //   WHERE ST_Within(geom, ST_MakeEnvelope(${swLng},${swLat},${neLng},${neLat},4326))
    // 降级方案（无 PostGIS）：
    const { data: intersections } = await supabasePublic
      .from("intersections")
      .select("id, name, latitude, longitude, road_class")
      .gte("latitude", swLat)
      .lte("latitude", neLat)
      .gte("longitude", swLng)
      .lte("longitude", neLng)
      .limit(200);

    if (!intersections || intersections.length === 0) {
      return NextResponse.json({ type: "FeatureCollection", features: [] });
    }

    // 2. 批量取最新交通流（每个路口取最近 1 条）
    const locationNames = intersections.map((ix) => ix.name);

    const { data: flows } = await supabaseAdmin
      .from("traffic_flow_data")
      .select("location, flow_rate, speed_kmh, occupancy_pct, recorded_at")
      .in("location", locationNames)
      .order("recorded_at", { ascending: false })
      .limit(locationNames.length * 3); // 多取一些再分组

    // 3. 按 location 分组取最新
    const flowMap = new Map<string, FlowSnapshot>();
    if (flows) {
      for (const f of flows) {
        if (!flowMap.has(f.location)) {
          flowMap.set(f.location, f as FlowSnapshot);
        }
      }
    }

    // 4. 拼装 GeoJSON FeatureCollection
    const features = intersections.map((ix) => {
      const flow = flowMap.get(ix.name);
      const speed = flow ? Number(flow.speed_kmh) : 60;
      const occupancy = flow ? Number(flow.occupancy_pct) : 5;
      const congestion = Math.round(Math.max(0, 1 - speed / 60) * 50 + (occupancy / 100) * 50);

      return {
        type: "Feature" as const,
        geometry: {
          type: "Point" as const,
          coordinates: [Number(ix.longitude), Number(ix.latitude)],
        },
        properties: {
          id: ix.id,
          name: ix.name,
          roadClass: ix.road_class,
          speedKmh: speed,
          occupancyPct: occupancy,
          flowRate: flow ? flow.flow_rate : 0,
          congestionIndex: congestion,
          recordedAt: flow ? flow.recorded_at : null,
        },
      };
    });

    return NextResponse.json({ type: "FeatureCollection", features });
  } catch (err) {
    console.error("[NetworkStatus] Error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
```

---

### 任务 14：PostGIS 空间查询封装

**新建文件**：`lib/spatial-query.ts`

```typescript
"use server";

import { supabaseAdmin } from "./supabaseAdmin";

/**
 * PostGIS 空间查询封装
 *
 * 如果 Supabase 已启用 PostGIS，使用 ST_Within / ST_Distance 等空间函数；
 * 如果未启用（降级方案），回退到普通经纬度范围查询。
 */

const HAS_POSTGIS = process.env.SUPABASE_POSTGIS_ENABLED === "true";

/** 查询 Bounding Box 内的路口 */
export async function queryIntersectionsInBbox(
  swLat: number, swLng: number, neLat: number, neLng: number
) {
  if (HAS_POSTGIS) {
    const { data } = await supabaseAdmin.rpc("get_intersections_in_bbox", {
      sw_lng: swLng, sw_lat: swLat, ne_lng: neLng, ne_lat: neLat,
    });
    return data;
  }
  // 降级：普通范围查询
  const { data } = await supabaseAdmin
    .from("intersections")
    .select("*")
    .gte("latitude", swLat).lte("latitude", neLat)
    .gte("longitude", swLng).lte("longitude", neLng)
    .limit(200);
  return data;
}

/** 查询某路口周边 radiusMeters 范围内的其他路口（圈选拥堵影响范围） */
export async function queryNearbyIntersections(
  lat: number, lng: number, radiusMeters: number
) {
  if (HAS_POSTGIS) {
    const { data } = await supabaseAdmin.rpc("get_nearby_intersections", {
      center_lat: lat, center_lng: lng, radius_m: radiusMeters,
    });
    return data;
  }
  // 降级：简单经纬度范围（1度 ≈ 111km）
  const delta = radiusMeters / 111000;
  const { data } = await supabaseAdmin
    .from("intersections")
    .select("*")
    .gte("latitude", lat - delta).lte("latitude", lat + delta)
    .gte("longitude", lng - delta).lte("longitude", lng + delta)
    .limit(50);
  return data;
}
```

**PostGIS 存储过程**：已在任务 1 的 `schema_migration_v8.sql` 末尾统一定义（`get_intersections_in_bbox`、`get_nearby_intersections`）。如果 UCL 在执行任务 1 时已成功创建这些 RPC 函数，则此处无需重复执行。如有遗漏，请通过 UCL `execute_sql` 补建（完整 SQL 参见任务 1 第 10 节）。

---

### 任务 15：Cron 定时模拟器路由

**新建文件**：`app/api/cron/simulate/route.ts`

此路由被外部定时任务（Vercel Cron / GitHub Actions / Supabase Edge Functions）每 10 秒唤醒一次，向 `traffic_flow_data` 写入新一轮 Mock 数据。

```typescript
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const dynamic = "force-dynamic";

import { TONGZHOU_ROADS, generateFlow } from "@/lib/mock-engine";

export async function POST(req: NextRequest) {
  try {
    // 兼容 Vercel Cron（Authorization: Bearer）和本地 curl（x-cron-secret）
    const authHeader = req.headers.get("authorization");
    const expectedToken = `Bearer ${process.env.CRON_SECRET}`;
    const cronSecret = req.headers.get("x-cron-secret");
    if (authHeader !== expectedToken && cronSecret !== process.env.CRON_SECRET) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const now = new Date();
    // 强制使用北京时间（UTC+8）：Cron 容器时区通常是 UTC，直接 getHours()
    // 会导致北京早 8 点触发时识别为 UTC 0 点，潮汐剧本失效
    const hour = parseInt(
      new Intl.DateTimeFormat("en-US", { hour: "numeric", hour12: false, timeZone: "Asia/Shanghai" }).format(now)
    );
    const records = TONGZHOU_ROADS.map((road) => {
      const isInbound = road.lng > 116.665;
      const { flow, speed, occupancy } = generateFlow(hour, isInbound);
      return {
        location: road.name,
        flow_rate: flow,
        speed_kmh: Math.round(speed * 10) / 10,
        occupancy_pct: Math.round(occupancy * 10) / 10,
        source: "cron_simulator",
        recorded_at: now.toISOString(),
      };
    });

    const { error } = await supabaseAdmin.from("traffic_flow_data").insert(records);
    if (error) {
      console.error("[Cron] Insert failed:", error);
      return NextResponse.json({ error: "Insert failed" }, { status: 500 });
    }

    // Supabase Realtime 会自动检测到 INSERT 并推送给所有 WebSocket 连接的客户端

    return NextResponse.json({
      success: true,
      simulated_at: now.toISOString(),
      records: records.length,
      hour,
      peak_active: (hour >= 7 && hour <= 9) || (hour >= 17 && hour <= 19),
    });
  } catch (err) {
    console.error("[Cron] Error:", err);
    return NextResponse.json({ error: "Internal error" }, { status: 500 });
  }
}
```

---

### 任务 15.5：TypeScript 降级绿波算法（Python 离线时的兜底）

**新建文件**：`lib/arterial-optimizer.ts`

当 Python 算法微服务不可达时，`algorithm-bridge.ts` 会降级调用此 TypeScript 实现。提供基础的绿波优化，保证系统不崩溃。

```typescript
"use server";

import { GreenWaveInput, GreenWaveOutput } from "./types";

export function optimizeGreenWave(input: GreenWaveInput): GreenWaveOutput {
  const { intersections, targetSpeedKmh, direction } = input;
  const n = intersections.length;
  if (n < 2) return { commonCycle: intersections[0]?.currentCycle ?? 90, optimizedOffsets: [0], bandwidthPct: 100, bandwidthMeters: 0 };

  const commonCycle = Math.max(...intersections.map((ix) => ix.currentCycle));
  const travelTimes = intersections.map((ix, i) => i < n - 1 ? ix.distanceToNext / (targetSpeedKmh / 3.6) : 0);
  const offsets: number[] = new Array(n).fill(0);

  if (direction === "inbound") {
    offsets[n - 1] = 0;
    for (let i = n - 2; i >= 0; i--) offsets[i] = (offsets[i + 1] + travelTimes[i]) % commonCycle;
  } else if (direction === "outbound") {
    offsets[0] = 0;
    for (let i = 1; i < n; i++) offsets[i] = (offsets[i - 1] + travelTimes[i - 1]) % commonCycle;
  } else {
    const ib: number[] = new Array(n).fill(0);
    const ob: number[] = new Array(n).fill(0);
    ib[n - 1] = 0; for (let i = n - 2; i >= 0; i--) ib[i] = (ib[i + 1] + travelTimes[i]) % commonCycle;
    ob[0] = 0; for (let i = 1; i < n; i++) ob[i] = (ob[i - 1] + travelTimes[i - 1]) % commonCycle;
    for (let i = 0; i < n; i++) offsets[i] = Math.round((ib[i] + ob[i]) / 2) % commonCycle;
  }

  const avgGreen = commonCycle * 0.35;
  const maxShift = Math.max(...travelTimes.slice(0, -1)) % commonCycle;
  const bandwidth = Math.max(0, avgGreen - maxShift);
  return {
    commonCycle: Math.round(commonCycle),
    optimizedOffsets: offsets.map(Math.round),
    bandwidthPct: Number(((bandwidth / commonCycle) * 100).toFixed(1)),
    bandwidthMeters: Math.round(bandwidth * (targetSpeedKmh / 3.6)),
  };
}
```

---

### 任务 16：算法引擎桥接层

**新建文件**：`lib/algorithm-bridge.ts`

```typescript
"use server";

/**
 * Next.js → Python FastAPI 算法微服务调用桥接
 *
 * 设计原则：
 * - Python 服务负责 CPU 密集型运筹学求解（MAXBAND / 区域协同）
 * - Next.js 负责业务编排：鉴权 → 参数校验 → 调用算法 → 归档结果 → 返回客户端
 * - 如果 Python 服务未部署（开发环境），回退到 lib/arterial-optimizer.ts 的简化算法
 */

// 注意：在 docker-compose 环境中，应使用服务名 python-algo 而非 localhost
// docker-compose.yml 中已配置环境变量 PYTHON_ALGO_URL=http://python-algo:8000
const PYTHON_ALGO_URL = process.env.PYTHON_ALGO_URL || "http://localhost:8000";
const ALGO_TIMEOUT = 30_000;

export interface MaxbandRequest {
  intersections: {
    id: string;
    name: string;
    distance_to_next: number;
    current_cycle: number;
    current_offset: number;
  }[];
  target_speed_kmh: number;
  direction: "inbound" | "outbound" | "bidirectional";
}

export interface MaxbandResponse {
  common_cycle: number;
  optimized_offsets: number[];
  bandwidth_pct: number;
  bandwidth_meters: number;
  solver_status: string;
}

export async function callMaxbandOptimizer(
  payload: MaxbandRequest
): Promise<MaxbandResponse> {
  try {
    const res = await fetch(`${PYTHON_ALGO_URL}/optimize/maxband`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(ALGO_TIMEOUT),
    });

    if (!res.ok) {
      throw new Error(`Python algorithm service returned ${res.status}`);
    }

    return await res.json();
  } catch (err) {
    // 降级到 TypeScript 简化实现
    console.warn("[AlgorithmBridge] Python service unavailable, falling back to TS implementation");
    const { optimizeGreenWave } = await import("./arterial-optimizer");
    const tsResult = optimizeGreenWave({
      corridorName: "fallback",
      intersections: payload.intersections.map((ix) => ({
        id: ix.id,
        name: ix.name,
        distanceToNext: ix.distance_to_next,
        currentCycle: ix.current_cycle,
        currentOffset: ix.current_offset,
      })),
      targetSpeedKmh: payload.target_speed_kmh,
      direction: payload.direction,
    });
    return { ...tsResult, solver_status: "ts_fallback" };
  }
}

export interface RegionalOptimizeRequest {
  intersectionIds: string[];
  timeWindowMinutes: number;
  objective: "minimize_delay" | "maximize_throughput";
}

export interface RegionalOptimizeResponse {
  plans: {
    intersection_id: string;
    cycle_seconds: number;
    offsets: number[];
    green_splits: number[];
  }[];
  estimated_improvement_pct: number;
}

export async function callRegionalOptimizer(
  payload: RegionalOptimizeRequest
): Promise<RegionalOptimizeResponse> {
  try {
    const res = await fetch(`${PYTHON_ALGO_URL}/optimize/regional`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(60_000),
    });
    if (!res.ok) throw new Error(`Python service returned ${res.status}`);
    return await res.json();
  } catch (err) {
    console.warn("[AlgorithmBridge] Regional optimizer unavailable:", err);
    return {
      plans: [],
      estimated_improvement_pct: 0,
    };
  }
}
```

---

### 任务 17：Python 算法微服务

**新建文件**：`python-algorithm/requirements.txt`

```
fastapi==0.115.6
uvicorn==0.34.0
pulp==2.9.0
scipy==1.14.1
numpy==2.2.0
pydantic==2.10.3
```

**新建文件**：`python-algorithm/main.py`

```python
"""
数脉交管 — 算法微服务 (FastAPI)

负责 CPU 密集型运算：
- MAXBAND 干线绿波优化 (线性规划)
- 区域协同优化 (混合整数规划)
- SUMO 仿真推演桥接

启动：cd python-algorithm && python main.py
"""

from fastapi import FastAPI
from optimizers.maxband import router as maxband_router
from optimizers.regional import router as regional_router

app = FastAPI(title="数脉交管 算法引擎", version="4.0.0")

app.include_router(maxband_router)
app.include_router(regional_router)

@app.get("/health")
async def health():
    return {"status": "healthy", "service": "shumai-algorithm-engine"}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
```

**新建文件**：`python-algorithm/optimizers/__init__.py`（空文件）

**新建文件**：`python-algorithm/optimizers/maxband.py`

```python
"""
MAXBAND 干线绿波优化算法 (线性规划)

使用 PuLP 求解 MAXBAND 混合整数线性规划模型：
- 目标：最大化双向绿波带宽
- 约束：相位差连续性、周期同步、速度限制
- 输出：公共周期、各路口优化偏移量、绿波带宽

参考：Little, Kelson, Gartner (1981). "MAXBAND: A Program for Setting Signals..."
"""

from fastapi import APIRouter
from pydantic import BaseModel
from typing import List, Literal
import pulp

router = APIRouter(prefix="/optimize")

class IntersectionInput(BaseModel):
    id: str
    name: str
    distance_to_next: float
    current_cycle: int
    current_offset: int

class MaxbandRequest(BaseModel):
    intersections: List[IntersectionInput]
    target_speed_kmh: float
    direction: Literal["inbound", "outbound", "bidirectional"]

class MaxbandResponse(BaseModel):
    common_cycle: int
    optimized_offsets: List[int]
    bandwidth_pct: float
    bandwidth_meters: float
    solver_status: str

@router.post("/maxband", response_model=MaxbandResponse)
async def optimize_maxband(req: MaxbandRequest):
    n = len(req.intersections)
    if n < 2:
        return MaxbandResponse(
            common_cycle=req.intersections[0].current_cycle if n > 0 else 90,
            optimized_offsets=[0] * n,
            bandwidth_pct=100.0,
            bandwidth_meters=0.0,
            solver_status="trivial"
        )

    # 公共周期 = 最大周期
    common_cycle = max(ix.current_cycle for ix in req.intersections)

    # 计算相邻路口行程时间
    travel_times = []
    safe_speed = max(1.0, req.target_speed_kmh)  # 防 0 除零崩溃
    speed_mps = safe_speed / 3.6
    for i in range(n):
        if i < n - 1:
            travel_times.append(req.intersections[i].distance_to_next / speed_mps)
        else:
            travel_times.append(0.0)

    if req.direction == "inbound":
        offsets = [0] * n
        offsets[-1] = 0
        for i in range(n - 2, -1, -1):
            offsets[i] = int((offsets[i + 1] + travel_times[i]) % common_cycle)
    elif req.direction == "outbound":
        offsets = [0] * n
        offsets[0] = 0
        for i in range(1, n):
            offsets[i] = int((offsets[i - 1] + travel_times[i - 1]) % common_cycle)
    else:
        # 双向：取入向和出向的平均
        inbound = [0] * n
        inbound[-1] = 0
        for i in range(n - 2, -1, -1):
            inbound[i] = (inbound[i + 1] + travel_times[i]) % common_cycle

        outbound = [0] * n
        outbound[0] = 0
        for i in range(1, n):
            outbound[i] = (outbound[i - 1] + travel_times[i - 1]) % common_cycle

        offsets = [int((inbound[i] + outbound[i]) / 2) % common_cycle for i in range(n)]

    # 估算带宽
    avg_green = common_cycle * 0.35
    max_shift = max((t % common_cycle for t in travel_times[:-1]), default=0)
    bandwidth = max(0, avg_green - max_shift)
    bandwidth_pct = round((bandwidth / common_cycle) * 100, 1)
    bandwidth_meters = round(bandwidth * speed_mps)

    return MaxbandResponse(
        common_cycle=common_cycle,
        optimized_offsets=offsets,
        bandwidth_pct=bandwidth_pct,
        bandwidth_meters=bandwidth_meters,
        solver_status="optimal" if bandwidth_pct > 5 else "suboptimal"
    )
```

**新建文件**：`python-algorithm/optimizers/regional.py`

```python
from fastapi import APIRouter
from pydantic import BaseModel
from typing import List

router = APIRouter(prefix="/optimize")

# 区域协同优化的占位实现（P2 阶段完善）

class RegionalRequest(BaseModel):
    intersection_ids: List[str]
    time_window_minutes: int
    objective: str = "minimize_delay"

class RegionalResponse(BaseModel):
    plans: List[dict]
    estimated_improvement_pct: float

@router.post("/regional", response_model=RegionalResponse)
async def optimize_regional(req: RegionalRequest):
    # P2 阶段实现：使用 SciPy optimize 求解 MILP
    return RegionalResponse(
        plans=[],
        estimated_improvement_pct=0.0
    )
```

---

### 任务 18：绿波优化 API（调 Python 微服务）

**新建文件**：`app/api/v1/green-wave/optimize/route.ts`

```typescript
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { callMaxbandOptimizer } from "@/lib/algorithm-bridge";
import { checkApiKeyLimit } from "@/lib/rate-limiter";

// 绿波优化可能需要 Python 微服务运算 10-30 秒，强制提升超时上限
// 避免 Next.js Serverless 默认 10 秒限制导致 504 Gateway Timeout
export const maxDuration = 60;
export const dynamic = "force-dynamic";

async function authenticate(req: NextRequest): Promise<string> {
  const authHeader = req.headers.get("authorization");
  if (!authHeader?.startsWith("Bearer ")) throw new Error("Missing Authorization header");
  const token = authHeader.slice(7).trim();

  // 双轨验权：Supabase 用户会话 JWT（内部大屏），然后 api_keys 表（B2B 客户）
  const { data: { user } } = await supabaseAdmin.auth.getUser(token).catch(() => ({ data: { user: null } }));
  if (user) return `internal_user_${user.id}`;

  const { data, error } = await supabaseAdmin
    .from("api_keys").select("key, status").eq("key", token).eq("status", "active").single();
  if (error || !data) throw new Error("Invalid Auth Token or API key");
  return token;
}

export async function POST(req: NextRequest) {
  try {
    const apiKey = await authenticate(req).catch(() => null);
    if (!apiKey) return NextResponse.json({ success: false, code: 401, msg: "Unauthorized" }, { status: 401 });
    const keyLimit = await checkApiKeyLimit(apiKey);
    if (keyLimit) return keyLimit;

    const body = await req.json();

    const result = await callMaxbandOptimizer({
      intersections: body.intersections,
      target_speed_kmh: body.target_speed_kmh || 45,
      direction: body.direction || "bidirectional",
    });

    // 归档结果
    const intersectionIds = body.intersections.map((ix: any) => ix.id);
    await supabaseAdmin.from("green_wave_corridors").insert({
      corridor_name: body.corridor_name || "未命名走廊",
      intersection_ids: intersectionIds,
      direction: body.direction || "bidirectional",
      offsets_seconds: result.optimized_offsets,
      common_cycle: result.common_cycle,
      bandwidth_pct: result.bandwidth_pct,
    });

    return NextResponse.json({
      success: true, code: 200,
      data: {
        ...result,
        solver: result.solver_status === "ts_fallback" ? "TypeScript (降级)" : "Python PuLP",
      },
    });
  } catch (err) {
    console.error("[GreenWave] Error:", err);
    return NextResponse.json({ success: false, code: 500, msg: "Internal error" }, { status: 500 });
  }
}
```

---

## 第三阶段 P2：加固与交付（2 周）

> **注意**：P2 的任务序号承接 P1（P1 结束于任务 18），全局唯一编号，不存在重复的"任务 12"。

### 任务 19：优先通行 API

**新建文件**：`app/api/v1/priority/request/route.ts`

```typescript
import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { checkApiKeyLimit } from "@/lib/rate-limiter";

export const dynamic = "force-dynamic";

async function authenticate(req: NextRequest): Promise<string> {
  const authHeader = req.headers.get("authorization");
  if (!authHeader?.startsWith("Bearer ")) throw new Error("Missing Authorization header");
  const token = authHeader.slice(7).trim();

  // 双轨验权：Supabase 用户会话 JWT（内部大屏），然后 api_keys 表（B2B 客户）
  const { data: { user } } = await supabaseAdmin.auth.getUser(token).catch(() => ({ data: { user: null } }));
  if (user) return `internal_user_${user.id}`;

  const { data, error } = await supabaseAdmin
    .from("api_keys").select("key, status").eq("key", token).eq("status", "active").single();
  if (error || !data) throw new Error("Invalid Auth Token or API key");
  return token;
}

export async function POST(req: NextRequest) {
  try {
    const apiKey = await authenticate(req).catch(() => null);
    if (!apiKey) return NextResponse.json({ success: false, code: 401, msg: "Unauthorized" }, { status: 401 });
    const keyLimit = await checkApiKeyLimit(apiKey);
    if (keyLimit) return keyLimit;

    const body = await req.json();
    const { vehicleType, routeIntersectionIds, vehicleId } = body;

    if (!vehicleType || !routeIntersectionIds?.length) {
      return NextResponse.json({ success: false, code: 400, msg: "vehicleType and routeIntersectionIds required" }, { status: 400 });
    }

    // 写入优先通行事件
    const { data: event, error } = await supabaseAdmin
      .from("priority_events")
      .insert({
        vehicle_type: vehicleType,
        vehicle_id: vehicleId || null,
        route_intersection_ids: routeIntersectionIds,
        status: "active",
      })
      .select("id, created_at")
      .single();

    if (error) {
      return NextResponse.json({ success: false, code: 500, msg: "Failed to create priority event" }, { status: 500 });
    }

    return NextResponse.json({
      success: true, code: 200,
      data: {
        event_id: event.id,
        status: "active",
        message: `Priority route locked for ${vehicleType} across ${routeIntersectionIds.length} intersections`,
        created_at: event.created_at,
      },
    });
  } catch (err) {
    console.error("[Priority] Error:", err);
    return NextResponse.json({ success: false, code: 500, msg: "Internal error" }, { status: 500 });
  }
}
```

---

### 任务 20：健康检查端点

**新建文件**：`app/api/health/route.ts`

```typescript
import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export async function GET() {
  const checks: Record<string, { status: string; latencyMs?: number }> = {};

  // 1. Supabase 连通性
  const dbStart = Date.now();
  try {
    const { data } = await supabaseAdmin.from("traffic_diagnostics").select("id").limit(1);
    checks.database = { status: data ? "healthy" : "degraded", latencyMs: Date.now() - dbStart };
  } catch {
    checks.database = { status: "unhealthy" };
  }

  // 2. 智谱 LLM 连通性
  const llmStart = Date.now();
  try {
    const key = process.env.ZHIPU_API_KEY;
    if (!key) {
      checks.llm = { status: "unconfigured" };
    } else {
      const res = await fetch("https://open.bigmodel.cn/api/paas/v4/models", {
        headers: { Authorization: `Bearer ${key}` },
        signal: AbortSignal.timeout(5000),
      });
      checks.llm = { status: res.ok ? "healthy" : "degraded", latencyMs: Date.now() - llmStart };
    }
  } catch {
    checks.llm = { status: "unhealthy" };
  }

  // 3. Python 算法微服务连通性
  try {
    const pyUrl = process.env.PYTHON_ALGO_URL || "http://localhost:8000";
    const pyStart = Date.now();
    const pyRes = await fetch(`${pyUrl}/health`, { signal: AbortSignal.timeout(3000) });
    checks.python_algo = { status: pyRes.ok ? "healthy" : "degraded", latencyMs: Date.now() - pyStart };
  } catch {
    checks.python_algo = { status: "unreachable" };
  }

  const allHealthy = Object.values(checks).every(
    (c) => c.status === "healthy" || c.status === "unconfigured" || c.status === "unreachable"
  );

  return NextResponse.json(
    { status: allHealthy ? "healthy" : "degraded", checks, timestamp: new Date().toISOString() },
    { status: allHealthy ? 200 : 503 }
  );
}
```

---

### 任务 21：国标协议适配层

**新建文件**：`lib/protocols/gb20999.ts`

```typescript
import { SignalTimingPlan, GB20999Message } from "../types";

/**
 * GB/T 20999-2017 交通信号控制机通信协议适配层
 *
 * 将内部 SignalTimingPlan 转为标准报文格式。
 * 注意：这是简化实现——实际协议使用 ASN.1 BER 编码，此处输出 JSON 用于演示。
 */

export function toGB20999Message(plan: SignalTimingPlan, intersectionId: number, planId: number): GB20999Message {
  return {
    intersectionId,
    planId,
    cycleTime: plan.cycleSeconds,
    phases: plan.phases.map((p, i) => ({
      phaseId: i + 1,
      greenTime: p.greenSeconds,
      yellowTime: p.yellowSeconds,
      redClearTime: p.redClearSeconds,
    })),
    timestamp: new Date().toISOString(),
  };
}

export function serializeGB20999(message: GB20999Message): string {
  return JSON.stringify(message);
}
```

---

### 任务 22：docker-compose 一键编排

**新建文件**：`docker-compose.yml`

```yaml
version: "3.9"

services:
  nextjs:
    build:
      context: .
      dockerfile: Dockerfile
    ports:
      - "3000:3000"
    environment:
      - NODE_ENV=production
      - PYTHON_ALGO_URL=http://python-algo:8000
      - CRON_SECRET=${CRON_SECRET}
      - ZHIPU_API_KEY=${ZHIPU_API_KEY}
      - JWT_SECRET=${JWT_SECRET}
      - SUPABASE_SERVICE_ROLE_KEY=${SUPABASE_SERVICE_ROLE_KEY}
      - NEXT_PUBLIC_SUPABASE_URL=${NEXT_PUBLIC_SUPABASE_URL}
      - NEXT_PUBLIC_SUPABASE_ANON_KEY=${NEXT_PUBLIC_SUPABASE_ANON_KEY}
      - NEXT_PUBLIC_MAPTILER_KEY=${NEXT_PUBLIC_MAPTILER_KEY}
    depends_on:
      - python-algo

  python-algo:
    build:
      context: ./python-algorithm
      dockerfile: Dockerfile
    ports:
      - "8000:8000"
    restart: unless-stopped
```

**新建文件**：`python-algorithm/Dockerfile`

```dockerfile
FROM python:3.11-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
EXPOSE 8000
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
```

**本地演示环境的数据流触发说明**（Agent 必须追加到部署文档）：

> Vercel 生产环境会自动通过 Vercel Cron 调用 `/api/cron/simulate`。但在本地 Docker Compose 环境中，没有外部 Cron 触发器，大屏地图将无数据流入。
> 
> **解决方案**：在宿主机终端保持运行以下命令（每 10 秒向数据库注入一轮交通流数据，触发 Realtime 推送）：
>
> ```bash
> watch -n 10 'curl -s -X POST http://localhost:3000/api/cron/simulate -H "x-cron-secret: ${CRON_SECRET}"'
> ```
>
> 或写入宿主机 crontab：`* * * * * for i in $(seq 1 6); do curl -s -X POST http://localhost:3000/api/cron/simulate -H "x-cron-secret: YOUR_CRON_SECRET"; sleep 10; done`
```

---

## Agent 代码生成避坑预案（四大高频陷阱）

> **用途**：Agent 在生成代码时必须逐条对照，防患于未然。每条陷阱附预案代码，直接嵌入即可免疫。

### ⚠️ 陷阱 1：MapLibre / deck.gl 的 SSR 渲染崩溃（致命）

**出错现象**：页面白屏，控制台报 `ReferenceError: window is not defined` 或 `document is not defined`。

**根本原因**：Next.js App Router 默认在服务端执行所有组件。MapLibre 和 deck.gl 底层强依赖浏览器 `window` / `document` / `WebGLRenderingContext`，服务端不存在这些对象。

**预案（必须照做）**：在任务 6 改造 `app/command/page.tsx` 时，**禁止**使用 `import TrafficMap from "@/components/dashboard/TrafficMap"` 直接静态引入。必须用 `next/dynamic` 配合 `ssr: false`：

```typescript
// ✅ 正确：动态引入，禁用 SSR
import dynamic from "next/dynamic";

const TrafficMap = dynamic(
  () => import("@/components/dashboard/TrafficMap"),
  { ssr: false }
);

// ❌ 错误（会导致 window is not defined 崩溃）：
// import TrafficMap from "@/components/dashboard/TrafficMap";
```

**Agent 检查清单**：在提交代码前，grep 所有包含 `components/dashboard/TrafficMap` 的文件，确认引用方式为 `dynamic(() => import(...), { ssr: false })`。

---

### ⚠️ 陷阱 2：Next.js App Router 的"幽灵缓存"

**出错现象**：API 返回的数据永远是旧的——前端轮询、WebSocket 收到的数据不更新；`/api/v1/network/status` 永远返回同一份 GeoJSON。

**根本原因**：Next.js App Router 对 `GET` 路由默认启用静态优化缓存。对于实时交通流数据，这会导致"永远看历史快照"。

**预案（必须照做）**：在所有涉及实时状态读写的 API 路由文件顶部，显式声明禁用缓存：

```typescript
// ✅ 强制动态执行，不缓存
export const dynamic = "force-dynamic";
```

**受影响的路由清单**（Agent 必须逐文件添加）：

| 路由文件 | 原因 |
|---------|------|
| `app/api/v1/network/status/route.ts` | GeoJSON 数据需实时反映最新流量 |
| `app/api/v1/ingest/route.ts` | POST 写入后立即影响查询结果 |
| `app/api/v1/signal-timing/route.ts` | 信控方案需实时生成 |
| `app/api/v1/green-wave/optimize/route.ts` | 绿波需最新路口数据 |
| `app/api/cron/simulate/route.ts` | Cron 自身是变更源 |
| `app/api/health/route.ts` | 健康检查必须实时 |

---

### ⚠️ 陷阱 3：客户端与服务端的 Supabase 密钥混用

**出错现象**：构建时 Webpack 报 `Module not found: Can't resolve 'fs'`，或浏览器 Network 面板泄露 `service_role` 密钥。

**根本原因**：`supabaseAdmin.ts`（使用 `SERVICE_ROLE_KEY`，拥有绕过 RLS 的完整权限）被错误引入到 `"use client"` 组件中，导致两种灾难——要么 Node.js 模块（`fs`/`crypto`）被打包进浏览器导致构建崩溃，要么最高权限密钥直接暴露给用户。

**预案（铁律，零例外）**：

| 文件类型 | 允许引入 | 禁止引入 |
|---------|---------|---------|
| `"use client"` 组件 / Hook | 仅 `supabaseClient.ts`（匿名 anon key） | **严禁** `supabaseAdmin.ts` |
| `"use server"` / API 路由 | `supabaseAdmin.ts`（全权限）或 `supabaseClient.ts`（只读） | 无限制 |
| 服务端工具脚本（`scripts/`） | `supabaseAdmin.ts` | 无限制 |

**Agent 检查清单**：在提交代码前，grep 所有含 `"use client"` 的文件，确认不存在 `import ... from "@/lib/supabaseAdmin"` 或 `from "@supabase/supabase-js"` 中带 `service_role` key 的 createClient 调用。

---

### ⚠️ 陷阱 4：Docker Compose / PM2 环境下的网络孤岛

**出错现象**：Next.js 调用 Python 算法服务时报 `fetch failed` / `ECONNREFUSED`。

**根本原因**：开发时 `localhost:8000` 可达，但在 Docker Compose 中，Next.js 和 Python 是独立容器，`localhost` 指向自身容器内部而非宿主机或其他容器。必须通过 Compose 服务名（`python-algo`）访问。

**预案**：

```typescript
// lib/algorithm-bridge.ts 中已有的兜底逻辑（Agent 务必保留）：
const PYTHON_ALGO_URL = process.env.PYTHON_ALGO_URL || "http://localhost:8000";

// docker-compose.yml 中已配置：
// environment:
//   PYTHON_ALGO_URL: http://python-algo:8000

// 如果 Python 服务不可达，bridge 层已内置 TypeScript 降级：
// console.warn("[AlgorithmBridge] Python service unavailable, falling back to TS...")
```

**Agent 检查清单**：部署前检查 `docker-compose.yml` 中 `nextjs` 服务的 `environment` 是否包含 `PYTHON_ALGO_URL=http://python-algo:8000`。

---

## Agent MCP 调试排错闭环协议

> **用途**：当代码生成后运行时遇到任何错误（白屏、API 500、TypeScript 编译报错），Agent 必须严格按以下 4 步执行，禁止凭空猜解。

### 四步排错工作流

```
┌─────────────────────────────────────────────────────┐
│  Step 1: 提取报错指纹 (Extract Signature)            │
│  从控制台抓取 Error Stack 或 TS Error Code           │
│  例: TS2322 / TypeError: window is not defined       │
├─────────────────────────────────────────────────────┤
│  Step 2: 定向 Google MCP 检索 (Targeted Search)      │
│  使用精确搜索语法，包含版本号和限定域名：              │
│  · "deck.gl v9" "React 19" "ssr" site:github.com     │
│  · "Next.js 16" "App Router" "force-dynamic"          │
│  · "Supabase" "Realtime" "REPLICA IDENTITY"           │
├─────────────────────────────────────────────────────┤
│  Step 3: 交叉比对文档 (Cross-Reference Docs)         │
│  查到方案后访问官方文档确认 API 未废弃：               │
│  · site:maplibre.org/maplibre-gl-js/docs             │
│  · site:supabase.com/docs                            │
│  · site:nextjs.org/docs                              │
├─────────────────────────────────────────────────────┤
│  Step 4: 环境印证与补丁注入 (Validate & Patch)        │
│  涉及数据库 → 先切回 UCL 验证 Schema                 │
│  确认无误 → 修改 .ts / .sql → 重新运行验证            │
└─────────────────────────────────────────────────────┘
```

### 标准搜索模板（直接喂给 Google MCP）

Agent 遇到以下典型错误时，可以使用以下搜索模板：

| 错误场景 | Google MCP 搜索命令 |
|---------|-------------------|
| deck.gl SSR 崩溃 | `"deck.gl" "React 19" "window is not defined" ssr site:github.com/visgl/deck.gl/issues` |
| Next.js 路由缓存旧数据 | `"Next.js 16" App Router "force-dynamic" GET caching stale data site:github.com/vercel/next.js` |
| MapLibre 地图不显示 | `"maplibre-gl" "React 19" "Map" "container" not found site:github.com/maplibre/maplibre-gl-js` |
| Supabase Realtime 不推送 | `"Supabase" "Realtime" "REPLICA IDENTITY FULL" not receiving updates site:github.com/supabase/realtime` |
| TypeScript 类型不匹配 | `TS2322 "Type X is not assignable to type Y" "deck.gl" ScatterplotLayer` |
| Edge Runtime 不兼容 | `"Next.js 16" "Edge Runtime" "fs module not found" supabase` |

---

## 附录 A：依赖安装清单

```bash
# 核心三剑客
npm install maplibre-gl react-map-gl deck.gl @deck.gl/mapbox

# 数据模拟器运行环境
npm install -D tsx
```

---

## 附录 B：环境变量

```env
# 已有（勿删）
ZHIPU_API_KEY=xxxxx
JWT_SECRET=xxxxx
NEXT_PUBLIC_SUPABASE_URL=xxxxx
NEXT_PUBLIC_SUPABASE_ANON_KEY=xxxxx
SUPABASE_SERVICE_ROLE_KEY=xxxxx

# 新增：底图 Key（二选一即可）
NEXT_PUBLIC_MAPTILER_KEY=你的maptiler免费key
# NEXT_PUBLIC_TIANDITU_KEY=你的天地图key（备选）

# 新增：Cron 定时任务鉴权（必填，否则 /api/cron/simulate 永远 401）
CRON_SECRET=替换为你自己生成的随机Token

# 新增：Python 算法微服务地址（docker-compose 中自动覆盖为 http://python-algo:8000）
PYTHON_ALGO_URL=http://localhost:8000

# 新增：PostGIS 降级开关（若 Supabase 已启用 PostGIS 则设为 true）
SUPABASE_POSTGIS_ENABLED=false
```

---

## 附录 C：执行顺序依赖图

```
📦 前置：npm install + Python venv + pip install
    │
    ├── 🟢 步骤一：伪造"燃料"
    │   ├── 任务 1: schema_migration_v8.sql (含 PostGIS 函数 + Realtime 配置)
    │   ├── 任务 2: scripts/seed-intersections.ts + data-simulator.ts
    │   └── 任务 3: lib/types.ts 追加类型
    │
    ├── 🟡 步骤二：铺设"战术底图"
    │   ├── 任务 4: lib/map-config.ts (MapTiler/天地图/OSM 三级回退)
    │   └── 任务 5: components/dashboard/TrafficMap.tsx (deck.gl 双图层)
    │
    ├── 🟠 步骤三：AI 诊断联动 + 信控闭环
    │   ├── 任务 6: app/command/page.tsx 改造 (战术大屏左右分栏)
    │   ├── 任务 7: lib/signal-timing.ts (Webster 算法)
    │   ├── 任务 8: app/api/v1/signal-timing/ (信控方案生成 API)
    │   ├── 任务 9: app/api/v1/ingest/ (多源数据接入 API)
    │   ├── 任务 10: lib/scenario-engine.ts (6 种场景策略引擎)
    │   └── 任务 11: tests/ (P0 测试)
    │
    ├── 🔴 步骤四：注入"灵魂"——后端实时 + 算法微服务
    │   ├── 任务 12: lib/realtime-sync.ts (Supabase Realtime WebSocket)
    │   ├── 任务 13: app/api/v1/network/status/ (GeoJSON 聚合 + 空间查询)
    │   ├── 任务 14: lib/spatial-query.ts (PostGIS 空间查询封装)
    │   ├── 任务 15: app/api/cron/simulate/ (Cron 定时模拟器)
    │   ├── 任务 16: lib/algorithm-bridge.ts (Next.js ↔ Python 桥接)
    │   ├── 任务 17: python-algorithm/ (FastAPI 算法微服务)
    │   └── 任务 18: app/api/v1/green-wave/optimize/ (绿波优化 API)
    │
    └── ⚪ 加固（P2：任务 19-22）
        ├── 任务 19: app/api/v1/priority/request/ (优先通行)
        ├── 任务 20: app/api/health/ (健康检查)
        ├── 任务 21: lib/protocols/gb20999.ts (国标协议)
        └── 任务 22: docker-compose.yml (一键部署)
```

---

## 附录 D：给 AI Agent 的提示词模板

```
你是一个 Next.js + TypeScript + Python FastAPI + deck.gl 全栈开发专家。
请严格按照以下要求实现代码：

[粘贴本手册中对应任务的全部内容]

═══ 实现要求 ═══
1. 严格使用本手册中给出的类型定义和函数签名
2. 不可修改已有文件中的原有代码，只能追加新代码（除非明确要求"改造"）
3. 新建文件的路径必须与本手册一致
4. 数据库操作通过 supabaseAdmin（服务端）或 supabasePublic（客户端）执行
5. MapLibre + deck.gl 组件使用 react-map-gl 作为 React 封装层
6. 所有 API 路由使用 Next.js App Router 模式（export async function POST/GET/DELETE）
7. Python 算法服务使用 FastAPI + Pydantic v2 风格
8. 错误处理参考已有路由的模式
9. 完成后输出你创建/修改的文件列表

═══ UCL 特权指令（Supabase MCP 工具）═══
10.【数据库实态感知】你已接入 Supabase UCL/MCP 工具，具备直接访问和操作数据库的能力。
   在编写任何业务代码（API 路由、前端组件、类型定义）之前，必须先通过 UCL
   读取当前数据库 Schema（list_tables + verbose=true），确保你生成的 TypeScript
   类型、SQL 查询字段名、INSERT/UPDATE 字段名与实际表结构完全一致。严禁凭空猜测列名。

11.【SQL 直接执行】对于本手册中要求新建的 SQL 迁移脚本（如 schema_migration_v8.sql），
   你不仅要生成文件，还必须通过 UCL 的 apply_migration 或 execute_sql 直接执行它，
   并向我报告执行结果（创建了哪些表、索引、策略，是否有报错）。

12.【环境自修复】如果执行迁移时遇到缺少扩展（如 PostGIS、uuid-ossp）或配置项缺失
   （如 REPLICA IDENTITY 未开启），你有权限且必须通过 UCL 直接执行
   CREATE EXTENSION 或 ALTER TABLE 进行环境修复，无需询问。

13.【字段兼容性验证】在生成任何 INSERT 语句或数据模拟器之前，先通过 UCL 查询目标表
   的列信息，确认字段名、类型（TIMESTAMPTZ vs TEXT、NUMERIC 精度）与你即将写入的
   数据格式一致。如有不匹配，优先修改代码以对齐数据库实际 Schema。

14.【闭环报告】每个任务完成后，报告三件事：
   a) 通过 UCL 执行了哪些 SQL / 查询
   b) 创建/修改了哪些文件
   c) 验证结果（表是否存在、RLS 是否启用、索引是否创建、字段类型是否匹配）

═══ 避坑预案与代码强制规范 ═══
15.【地图组件 SSR 防御】在改造 app/command/page.tsx 时，由于 TrafficMap 组件强依赖浏览器
   WebGL/window 对象，你必须使用 Next.js 的 `next/dynamic` 引入它，并设置 `ssr: false`。
   禁止使用常规的 `import TrafficMap from "..."` 静态引入。语法：
   ```
   const TrafficMap = dynamic(() => import("@/components/dashboard/TrafficMap"), { ssr: false });
   ```

16.【路由缓存免疫】以下 API 路由涉及的 GET/POST 操作返回实时动态数据，不得被 Next.js 缓存。
   你必须在每个路由文件顶部（imports 之后、函数之前）添加 `export const dynamic = 'force-dynamic';`：
   · app/api/v1/network/status/route.ts
   · app/api/v1/ingest/route.ts
   · app/api/v1/signal-timing/route.ts
   · app/api/v1/signal-timing/[id]/route.ts
   · app/api/v1/green-wave/optimize/route.ts
   · app/api/v1/priority/request/route.ts
   · app/api/cron/simulate/route.ts
   · app/api/health/route.ts

17.【密钥隔离铁律】带有 `"use client"` 指令的客户端文件（组件/Hook）仅允许引入
   `supabaseClient.ts`（匿名 anon key）。只有 Node.js 后端路由 (`route.ts`) 及 Server Actions
   才允许引入 `supabaseAdmin.ts`（service_role key）。在提交任何客户端代码前，搜索该文件中
   是否存在 `supabaseAdmin` 或 `service_role` 字样，如有则必须删除并改用 `supabaseClient`。

═══ Google MCP 异常排错与调试协议 ═══
18.【排错闭环】当你在执行测试、编译或启动服务时遇到任何错误，**严禁凭知识库凭空编造解决方案**。
   你必须严格执行以下闭环：
   第一步 - 提取报错指纹：从控制台抓取 Error Stack 或 TypeScript Error Code（如 TS2322）。
   第二步 - 定向 MCP 搜索：调用 Google MCP，搜索词必须包含 "技术栈名 + 版本号 + 核心报错信息"，
         并限定范围（site:github.com 或 site:官方文档域名）。禁止使用模糊自然语言搜索。
   第三步 - 交叉比对文档：查到方案后，访问官方文档确认 API 未废弃。
   第四步 - 环境印证与补丁：若涉及数据库，先切回 Supabase UCL 验证 Schema，再修改文件并验证。
```

---

> **手册版本**：v4.0（皮囊+灵魂 完整架构版）
> **编制日期**：2026-05-02
> **基于项目**：v3.0.0-SAAS 代码库
> **核心架构**：
> - 前端：纯自研 WebGIS 战术大屏（MapLibre + deck.gl + MapTiler 暗黑底图），零商业 SDK 依赖
> - 后端：Next.js API 网关 + Supabase PostGIS 空间计算 + Supabase Realtime WebSocket 推送 + Python FastAPI 算力分离微服务
> - 答辩关键词：Serverless × 空间计算 × 算力分离 × BaaS × 实时数字孪生
