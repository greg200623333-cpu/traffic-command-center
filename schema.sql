-- ============================================================
-- 数脉交管 - Supabase 数据库 Schema (V7 安全加固版)
-- 表名: traffic_diagnostics
-- 用途: 存储视觉大模型对拥堵路口的诊断决议（含 EXIF、BBOX、多粒度战术字段）
-- ============================================================

-- 启用 UUID 扩展（如未启用）
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 诊断决议主表
CREATE TABLE IF NOT EXISTS public.traffic_diagnostics (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    image_url       TEXT NOT NULL,
    location        TEXT NOT NULL DEFAULT '未标注路口',
    root_cause      TEXT NOT NULL,
    intervention_tactic TEXT NOT NULL,
    confidence      NUMERIC(5,2) NOT NULL CHECK (confidence >= 0 AND confidence <= 100),
    severity        TEXT NOT NULL CHECK (severity IN ('LOW', 'MEDIUM', 'HIGH')),

    -- V2 新增：多粒度战术字段
    estimated_clearance_time TEXT,
    secondary_risk  TEXT,
    resource_allocation TEXT[],
    bbox            NUMERIC(4,4)[],

    -- V2 新增：EXIF 时空元数据
    exif_datetime   TIMESTAMPTZ,
    exif_latitude   NUMERIC(10, 7),
    exif_longitude  NUMERIC(10, 7),

    raw_llm_response JSONB,

    -- V3 新增：Token 用量追踪（用于 SaaS 用量分析）
    prompt_tokens   INTEGER DEFAULT 0,
    completion_tokens INTEGER DEFAULT 0,
    total_tokens    INTEGER DEFAULT 0,

    created_at      TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- 为常用查询字段添加索引
CREATE INDEX IF NOT EXISTS idx_traffic_diagnostics_created_at
    ON public.traffic_diagnostics (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_traffic_diagnostics_severity
    ON public.traffic_diagnostics (severity);

CREATE INDEX IF NOT EXISTS idx_traffic_diagnostics_location
    ON public.traffic_diagnostics (location);

-- ============================================================
-- V7 安全加固：行级安全策略（RLS）
-- 匿名用户只允许 SELECT（前端态势展示）
-- 所有写入操作由服务端 API 通过 service_role 密钥执行，绕过 RLS
-- ============================================================
ALTER TABLE public.traffic_diagnostics ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow anonymous inserts" ON public.traffic_diagnostics;
DROP POLICY IF EXISTS "Allow anonymous selects" ON public.traffic_diagnostics;
CREATE POLICY "Allow anonymous selects" ON public.traffic_diagnostics
    FOR SELECT TO anon USING (true);

-- ============================================================
-- V7 新增：控制台用户表（账号密码认证，无邮箱验证）
-- ============================================================
CREATE TABLE IF NOT EXISTS public.users (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    username        TEXT NOT NULL UNIQUE,
    password_hash   TEXT NOT NULL,
    operator_name   TEXT NOT NULL DEFAULT '未命名操作员',
    role            TEXT NOT NULL DEFAULT 'admin' CHECK (role IN ('admin', 'operator')),
    created_at      TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at      TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_users_username
    ON public.users (username);

-- RLS：users 表不允许匿名访问，仅由服务端 API 通过 service_role 操作
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- Storage Bucket: traffic-images
-- 用途: 存储上传的拥堵路口实景图
-- 注意: 需在 Supabase Dashboard -> Storage 中创建 public bucket
-- ============================================================

-- ============================================================
-- Open API 鉴权防御矩阵（V3 商业级接口扩展）
-- ============================================================

-- API 密钥表：管理第三方机构接入权限
CREATE TABLE IF NOT EXISTS public.api_keys (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    key             TEXT NOT NULL UNIQUE,
    agency_name     TEXT NOT NULL,
    engine_scope    TEXT NOT NULL DEFAULT 'pro' CHECK (engine_scope IN ('turbo', 'pro')),
    status          TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'revoked')),
    last_used_at    TIMESTAMPTZ,
    created_at      TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- 为 api_keys 添加索引
CREATE INDEX IF NOT EXISTS idx_api_keys_key
    ON public.api_keys (key);

-- 诊断决议表新增字段：追溯外部调用来源
ALTER TABLE public.traffic_diagnostics
    ADD COLUMN IF NOT EXISTS source_api_key TEXT;

-- V5 新增：操作人员标识（用于个人账户案卷关联）
ALTER TABLE public.traffic_diagnostics
    ADD COLUMN IF NOT EXISTS operator_name TEXT;

-- V9 新增：LLM 引擎类型追踪
ALTER TABLE public.traffic_diagnostics
    ADD COLUMN IF NOT EXISTS engine_type TEXT CHECK (engine_type IN ('turbo', 'pro'));

-- V6 新增：ESG 与社会经济效益量化字段（OpenAPI 后置计算落库）
ALTER TABLE public.traffic_diagnostics
    ADD COLUMN IF NOT EXISTS est_carbon_emission NUMERIC(10,2) DEFAULT 0;

ALTER TABLE public.traffic_diagnostics
    ADD COLUMN IF NOT EXISTS est_economic_loss NUMERIC(12,2) DEFAULT 0;

-- RLS：api_keys 不允许匿名访问，仅由服务端 API 通过 service_role 操作
ALTER TABLE public.api_keys ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow anonymous selects on api_keys" ON public.api_keys;

-- ============================================================
-- Storage Bucket: traffic-images
-- 用途: 存储上传的拥堵路口实景图
-- 注意: 需在 Supabase Dashboard 或通过 Storage API 执行：
-- 1. 创建 public bucket: traffic-images
-- 2. 设置 allowed mime types: image/jpeg, image/png, image/webp
-- 3. 设置 file size limit: 10MB
-- ============================================================

-- ============================================================
-- 数据清理：重置演示环境（谨慎使用）
-- 警告：以下命令会永久删除所有现有诊断记录与 API 密钥！
-- ============================================================

-- 如需重置演示数据，取消注释以下两行：
-- TRUNCATE TABLE public.traffic_diagnostics CASCADE;
-- TRUNCATE TABLE public.api_keys CASCADE;

-- ============================================================
-- 智能工单流转表 (V4 闭环处置扩展)
-- 用途: 从态势感知到派单处置的完整闭环追踪
-- ============================================================

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'dispatch_status') THEN
        CREATE TYPE dispatch_status AS ENUM ('PENDING', 'DISPATCHED', 'EN_ROUTE', 'RESOLVED');
    END IF;
END
$$;

CREATE TABLE IF NOT EXISTS public.dispatch_orders (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    diagnostic_id   UUID NOT NULL REFERENCES public.traffic_diagnostics(id) ON DELETE CASCADE,
    tactic_selected TEXT NOT NULL,
    status          dispatch_status NOT NULL DEFAULT 'PENDING',
    created_at      TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at      TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- 索引加速查询
CREATE INDEX IF NOT EXISTS idx_dispatch_orders_diagnostic_id
    ON public.dispatch_orders (diagnostic_id);

CREATE INDEX IF NOT EXISTS idx_dispatch_orders_status
    ON public.dispatch_orders (status);

-- V7 安全加固：匿名用户只允许 SELECT，写入由服务端 API 执行
ALTER TABLE public.dispatch_orders ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow anonymous all on dispatch_orders" ON public.dispatch_orders;
CREATE POLICY "Allow anonymous selects on dispatch_orders" ON public.dispatch_orders
    FOR SELECT TO anon USING (true);

-- 自动更新 updated_at 触发器
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

DROP TRIGGER IF EXISTS update_dispatch_orders_updated_at ON public.dispatch_orders;
CREATE TRIGGER update_dispatch_orders_updated_at
    BEFORE UPDATE ON public.dispatch_orders
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_users_updated_at ON public.users;
CREATE TRIGGER update_users_updated_at
    BEFORE UPDATE ON public.users
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- ============================================================
-- V8 新增：信控方案表 (P0)
-- 用途: 存储 Webster / 绿波 / 区域协同生成的信号配时方案
-- ============================================================
CREATE TABLE IF NOT EXISTS public.signal_timing_plans (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    diagnostic_id   UUID REFERENCES public.traffic_diagnostics(id) ON DELETE SET NULL,
    intersection_id TEXT NOT NULL,
    cycle_seconds   INTEGER NOT NULL CHECK (cycle_seconds >= 20 AND cycle_seconds <= 300),
    green_splits    NUMERIC(5,4)[] NOT NULL,
    phase_offsets   INTEGER[] NOT NULL DEFAULT '{}',
    phases          JSONB NOT NULL DEFAULT '[]',
    plan_type       TEXT NOT NULL CHECK (plan_type IN ('single','arterial','regional')),
    raw_params      JSONB,
    created_at      TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_signal_timing_plans_intersection_id
    ON public.signal_timing_plans (intersection_id);
CREATE INDEX IF NOT EXISTS idx_signal_timing_plans_diagnostic_id
    ON public.signal_timing_plans (diagnostic_id);
CREATE INDEX IF NOT EXISTS idx_signal_timing_plans_created_at
    ON public.signal_timing_plans (created_at DESC);

ALTER TABLE public.signal_timing_plans ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow anonymous selects on signal_timing_plans" ON public.signal_timing_plans
    FOR SELECT TO anon USING (true);

-- ============================================================
-- V8 新增：多源交通流数据表 (P0)
-- 用途: 接入雷达/地磁/导航/视频流等多源交通流数据
-- ============================================================
CREATE TABLE IF NOT EXISTS public.traffic_flow_data (
    id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    location      TEXT NOT NULL,
    flow_rate     INTEGER NOT NULL CHECK (flow_rate >= 0),
    speed_kmh     NUMERIC(5,1) NOT NULL CHECK (speed_kmh >= 0),
    occupancy_pct NUMERIC(4,1) NOT NULL CHECK (occupancy_pct >= 0 AND occupancy_pct <= 100),
    congestion_index NUMERIC(5,2) GENERATED ALWAYS AS (
        GREATEST(0, LEAST(100, ROUND((1 - speed_kmh / 60) * 50 + (occupancy_pct / 100) * 50, 2)))
    ) STORED,
    source        TEXT NOT NULL DEFAULT 'unknown',
    recorded_at   TIMESTAMPTZ NOT NULL,
    created_at    TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_flow_location_time
    ON public.traffic_flow_data (location, recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_flow_data_source
    ON public.traffic_flow_data (source);

ALTER TABLE public.traffic_flow_data ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow anonymous selects on traffic_flow_data" ON public.traffic_flow_data
    FOR SELECT TO anon USING (true);

-- ============================================================
-- V8 新增：路口拓扑表 (P0)
-- 用途: 路网空间拓扑基础，支持 GIS 可视化与绿波计算
-- 降级方案：使用普通经纬度列，不强制依赖 PostGIS
-- ============================================================
CREATE TABLE IF NOT EXISTS public.intersections (
    id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name        TEXT NOT NULL UNIQUE,
    latitude    NUMERIC(10, 7) NOT NULL,
    longitude   NUMERIC(10, 7) NOT NULL,
    road_class  TEXT NOT NULL CHECK (road_class IN ('arterial','secondary','branch')) DEFAULT 'secondary',
    created_at  TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_intersections_name
    ON public.intersections (name);
CREATE INDEX IF NOT EXISTS idx_intersections_coords
    ON public.intersections (latitude, longitude);

ALTER TABLE public.intersections ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow anonymous selects on intersections" ON public.intersections
    FOR SELECT TO anon USING (true);

-- ============================================================
-- V8 新增：路段拓扑表 (P0)
-- 用途: 连接路口的路段信息，支持路网级协同控制
-- ============================================================
CREATE TABLE IF NOT EXISTS public.road_segments (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    from_intersection_id UUID NOT NULL REFERENCES public.intersections(id) ON DELETE CASCADE,
    to_intersection_id   UUID NOT NULL REFERENCES public.intersections(id) ON DELETE CASCADE,
    distance_meters      NUMERIC(7,1) NOT NULL CHECK (distance_meters > 0),
    lanes                INTEGER NOT NULL DEFAULT 2 CHECK (lanes > 0),
    speed_limit_kmh      INTEGER NOT NULL DEFAULT 60 CHECK (speed_limit_kmh > 0),
    created_at           TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_road_segments_from
    ON public.road_segments (from_intersection_id);
CREATE INDEX IF NOT EXISTS idx_road_segments_to
    ON public.road_segments (to_intersection_id);

ALTER TABLE public.road_segments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow anonymous selects on road_segments" ON public.road_segments
    FOR SELECT TO anon USING (true);

-- ============================================================
-- V8 新增：场景策略配置表 (P1)
-- 用途: 存储高峰/事故/天气/特勤等场景的信号策略模板
-- ============================================================
CREATE TABLE IF NOT EXISTS public.scenario_configs (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    scenario_type   TEXT NOT NULL UNIQUE CHECK (scenario_type IN (
        'peak_hour_morning','peak_hour_evening','accident',
        'weather_adverse','vip_convoy','ambulance_priority'
    )),
    cycle_modifier  NUMERIC(4,2) NOT NULL DEFAULT 1.00,
    split_modifier  NUMERIC(4,2) NOT NULL DEFAULT 1.00,
    priority_level  INTEGER NOT NULL DEFAULT 5 CHECK (priority_level >= 1 AND priority_level <= 10),
    description     TEXT,
    config_json     JSONB,
    created_at      TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at      TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

ALTER TABLE public.scenario_configs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow anonymous selects on scenario_configs" ON public.scenario_configs
    FOR SELECT TO anon USING (true);

DROP TRIGGER IF EXISTS update_scenario_configs_updated_at ON public.scenario_configs;
CREATE TRIGGER update_scenario_configs_updated_at
    BEFORE UPDATE ON public.scenario_configs
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- 初始化默认场景策略
INSERT INTO public.scenario_configs (scenario_type, cycle_modifier, split_modifier, priority_level, description, config_json)
VALUES
    ('peak_hour_morning', 1.25, 1.15, 7, '早高峰（07:00-09:00）：延长周期、增大进城方向绿信比', '{"maxCycle": 180, "autoTrigger": true}'),
    ('peak_hour_evening', 1.20, 1.10, 7, '晚高峰（17:00-19:00）：延长周期、增大出城方向绿信比', '{"maxCycle": 160, "autoTrigger": true}'),
    ('accident', 0.85, 1.50, 10, '事故模式：上游分流、下游清空、事故方向相位锁定', '{"upstreamCycleReduction": 0.7, "downstreamGreenExtension": 1.5}'),
    ('weather_adverse', 1.10, 1.00, 6, '恶劣天气：增大全红清空时间、降低车速', '{"redClearExtension": 1.5, "speedReductionPct": 20}'),
    ('vip_convoy', 1.00, 1.80, 10, '特勤保障：沿路线锁定绿灯、上游分流', '{"convoyPhaseLock": true, "upstreamDiversion": true}'),
    ('ambulance_priority', 1.00, 1.40, 9, '救护车优先：绿灯延长/红灯早断', '{"greenExtensionMax": 20, "redTruncationMax": 15}')
ON CONFLICT (scenario_type) DO NOTHING;

-- ============================================================
-- V8 新增：绿波走廊表 (P1)
-- 用途: 存储干线绿波优化结果
-- ============================================================
CREATE TABLE IF NOT EXISTS public.green_wave_corridors (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    corridor_name       TEXT NOT NULL,
    intersection_ids    TEXT[] NOT NULL,
    direction           TEXT NOT NULL CHECK (direction IN ('inbound','outbound','bidirectional')),
    offsets_seconds     INTEGER[],
    common_cycle        INTEGER,
    bandwidth_pct       NUMERIC(5,2),
    bandwidth_meters    NUMERIC(8,1),
    created_at          TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_green_wave_corridors_name
    ON public.green_wave_corridors (corridor_name);

ALTER TABLE public.green_wave_corridors ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow anonymous selects on green_wave_corridors" ON public.green_wave_corridors
    FOR SELECT TO anon USING (true);

-- ============================================================
-- V8 新增：优先通行事件表 (P1)
-- 用途: 记录救护车/消防车/特勤等优先通行请求与执行日志
-- ============================================================
CREATE TABLE IF NOT EXISTS public.priority_events (
    id                      UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    vehicle_type            TEXT NOT NULL CHECK (vehicle_type IN ('ambulance','fire','police','vip_convoy')),
    vehicle_id              TEXT,
    route_intersection_ids  TEXT[] NOT NULL DEFAULT '{}',
    triggered_signals       JSONB,
    status                  TEXT NOT NULL CHECK (status IN ('active','completed','cancelled')) DEFAULT 'active',
    created_at              TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    completed_at            TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_priority_events_status
    ON public.priority_events (status);
CREATE INDEX IF NOT EXISTS idx_priority_events_vehicle_type
    ON public.priority_events (vehicle_type);

ALTER TABLE public.priority_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow anonymous selects on priority_events" ON public.priority_events
    FOR SELECT TO anon USING (true);

-- ============================================================
-- Storage Bucket 配置说明
-- 以下命令需在 Supabase Dashboard 或通过 Storage API 执行：
-- 1. 创建 public bucket: traffic-images
-- 2. 设置 allowed mime types: image/jpeg, image/png, image/webp
-- 3. 设置 file size limit: 10MB
-- ============================================================

-- ============================================================
-- V9 增量迁移：为已有数据库补充缺失列
-- ============================================================
ALTER TABLE public.api_keys ADD COLUMN IF NOT EXISTS engine_scope TEXT NOT NULL DEFAULT 'pro' CHECK (engine_scope IN ('turbo', 'pro'));
ALTER TABLE public.api_keys ADD COLUMN IF NOT EXISTS last_used_at TIMESTAMPTZ;
ALTER TABLE public.traffic_diagnostics ADD COLUMN IF NOT EXISTS engine_type TEXT CHECK (engine_type IN ('turbo', 'pro'));

CREATE INDEX IF NOT EXISTS idx_api_keys_status
    ON public.api_keys (status);

-- ============================================================
-- V10: 缺失表补充 (代码中引用但 schema 未定义)
-- ============================================================

-- 特勤优先事件表
CREATE TABLE IF NOT EXISTS public.priority_events (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    vehicle_type    TEXT NOT NULL CHECK (vehicle_type IN ('ambulance','fire','police','motorcade')),
    urgency         TEXT NOT NULL CHECK (urgency IN ('critical','high','routine')),
    start_intersection TEXT NOT NULL,
    end_intersection   TEXT NOT NULL,
    eta_seconds     INTEGER NOT NULL DEFAULT 0,
    status          TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','COMPLETED','CANCELLED')),
    created_by      TEXT,
    created_at      TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    completed_at    TIMESTAMPTZ
);
ALTER TABLE public.priority_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow anon select on priority_events" ON public.priority_events FOR SELECT TO anon USING (true);

-- 绿波走廊表
CREATE TABLE IF NOT EXISTS public.green_wave_corridors (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    corridor_name   TEXT NOT NULL,
    intersections   TEXT[] NOT NULL,
    common_cycle    INTEGER NOT NULL,
    optimized_offsets INTEGER[] NOT NULL,
    bandwidth_pct   NUMERIC(5,1) NOT NULL,
    solver_status   TEXT NOT NULL DEFAULT 'pending',
    created_at      TIMESTAMPTZ DEFAULT NOW() NOT NULL
);
ALTER TABLE public.green_wave_corridors ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow anon select on green_wave_corridors" ON public.green_wave_corridors FOR SELECT TO anon USING (true);

-- 调度工单表
CREATE TABLE IF NOT EXISTS public.dispatch_orders (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    diagnostic_id   UUID REFERENCES public.traffic_diagnostics(id) ON DELETE SET NULL,
    tactic_selected TEXT NOT NULL,
    status          TEXT NOT NULL DEFAULT 'DISPATCHED' CHECK (status IN ('PENDING','DISPATCHED','EN_ROUTE','RESOLVED')),
    created_at      TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at      TIMESTAMPTZ DEFAULT NOW() NOT NULL
);
ALTER TABLE public.dispatch_orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow anon select on dispatch_orders" ON public.dispatch_orders FOR SELECT TO anon USING (true);

-- ============================================================
-- V11: 数据保留策略 (时间序列数据自动过期)
-- 建议在 Supabase Dashboard 或 pg_cron 中设置定时任务:
--   DELETE FROM traffic_flow_data WHERE recorded_at < NOW() - INTERVAL '90 days';
-- ============================================================
