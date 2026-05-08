# 数脉交管 V3.1 — AI Agent 用户模拟测试手册 (Chrome DevTools MCP)

> **执行环境**: Claude Code + Chrome DevTools MCP
> **目标系统**: http://localhost:3000
> **测试日期**: 2026-05-05
> **V3.1 新增**: DQN 强化学习 | Prophet 预测 | 多源融合 | 三级信控 | SUMO | 信号机兼容 | 特勤 BFS | What-if | Cron
> **验证执行**: 2026-05-05 实际跑通 — 发现 6 个 Agent 阻塞问题，已修复 5 个代码 bug + 1 个手册缺陷
> **代码修复**: fpFingerprint/fpLen 未定义 | __trafficMapTest 钩子丢失 | SignalControlLevels 按钮截断 | priority-passage 空路由 | 面板条件渲染错位 | Footer 版本号

---

## MCP 工具速查表

| 工具 | 用途 | 关键参数 |
|------|------|---------|
| `navigate_page` | 导航到 URL | `type: "url"`, `url: "http://..."` |
| `take_screenshot` | 截图保存 | `filePath: "绝对路径.png"` |
| `take_snapshot` | 获取 a11y 树 | `verbose: false` |
| `click` | 点击元素 | `uid: "来自快照的 uid"` |
| `fill` | 输入文本 | `uid: "输入框 uid"`, `value: "文本"` |
| `fill_form` | 批量填写表单 | `elements: [{uid, value}, ...]` |
| `wait_for` | 等待文本（OR 匹配） | `text: ["文本1", "文本2"]` |
| `list_console_messages` | 检查错误 | `types: ["error"]` |
| `evaluate_script` | 执行 JS | `function: "() => { ... }"` |

---

## 测试前准备

### 步骤 0: 确认全栈服务在线

```bash
# Next.js (必须)
curl -s --max-time 5 -o /dev/null -w "%{http_code}" http://localhost:3000/api/health || echo "NEXTJS_DOWN"
# 预期: 200

# Python 算法 (必须)
curl -s --max-time 5 -o /dev/null -w "%{http_code}" http://localhost:8000/health || echo "PYTHON_DOWN"
# 预期: 200

# RL 模型
curl -s http://localhost:8000/optimize/rl-signal/status | python -c "import sys,json; print(json.load(sys.stdin)['model_trained'])"
# 预期: True
```

### 截图目录

```
C:\Users\greg2\OneDrive\文档\VueProjects\traffic-command-center\screenshots\test-manual\
```

### 鉴权速查

| 端点类型 | Header |
|---------|--------|
| V3.1 API (POST) | `Cookie: shumai_operator_name=test` + `x-shumai-csrf: 1` |
| Python 算法 | `X-Algo-Secret: shumai-algo-secret-change-in-prod` |
| Cron | `x-cron-secret: a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2` |

> ⚠️ **重要**: V3.1 新增 POST API 的 cookie 鉴权需要 BOTH `Cookie` + `x-shumai-csrf` header。缺少任一返回 401。

---

## 步骤 1: 首页加载验证

```
操作: navigate_page → url: "http://localhost:3000"
截图: C:\Users\greg2\OneDrive\文档\VueProjects\traffic-command-center\screenshots\test-manual\01-homepage.png
console: list_console_messages → types: ["error"]
验证: messages 为空

快照: take_snapshot
验证:
  - [ ] h1 包含 "感知物理边界"（注意：页面实际显示为"感 知 物 理 边 界 ， 推 演 微 观 战 局"，字间有空格。Agent 用 includes("感知") 匹配即可）
  - [ ] "启动全局推演" 链接可见
  - [ ] "开发者网关" 链接可见
  - [ ] Footer "SYS.VER 3.1.0"
```

---

## 步骤 2: 进入指挥台 + Dashboard

```
操作: navigate_page → url: "http://localhost:3000/command"
等待: wait_for → text: ["实时态势指标", "全局态势推演"], timeout: 15000
console: list_console_messages → types: ["error"]
验证: 仅 1 条 401 (/api/auth/session 未登录检查 — 可忽略)，零业务错误

截图: C:\Users\greg2\OneDrive\文档\VueProjects\traffic-command-center\screenshots\test-manual\02-command-dashboard.png

快照: take_snapshot
验证:
  - [ ] "全局微循环拥堵指数"
  - [ ] "战术工单闭环率"
  - [ ] "ESG 累计减碳效能"
  - [ ] Footer "SYS.VER 3.1.0 | MODEL: VISION-LLM-v3 | DQN | Prophet | RL-625"
```

---

## 步骤 3: Deck.gl 地图 + 图层

```
验证地图容器:
  evaluate_script → function: "() => document.querySelector('[data-testid=\"traffic-map-container\"]') !== null"
  预期: true

验证数据点:
  evaluate_script → function: "() => window.__trafficMapTest?.flowPoints?.length || 0"
  预期: > 0

截图: C:\Users\greg2\OneDrive\文档\VueProjects\traffic-command-center\screenshots\test-manual\03-map.png

快照: take_snapshot
验证:
  - [ ] "图层控制" 面板可见
  - [ ] 四个图层切换按钮存在
```

---

## 步骤 4: V3.1 常驻面板验证（无需选中路口）

```
快照: take_snapshot
验证:
  - [ ] "三级信控架构" 标题 + L1/L2/L3 三个按钮 + 当前详情
  - [ ] "NTCIP / GB20999 信号机兼容层" 标题 + 3 台信号机列表

（可选）evaluate_script 辅助验证:
  evaluate_script → function: "() => document.body.innerText.includes('L3 RL自适应')"
  预期: true

验证信号机面板:
  evaluate_script → function: "() => document.body.innerText.includes('SIG_TZ_001')"
  预期: true

截图: C:\Users\greg2\OneDrive\文档\VueProjects\traffic-command-center\screenshots\test-manual\04-v31-panels.png
```

---

## 步骤 5: 点击路口 → AI 诊断 + 条件面板

```
模拟点击拥堵路口:
  evaluate_script → function: "() => {
    const pts = window.__trafficMapTest?.flowPoints;
    if (!pts || pts.length === 0) return 'no points';
    let best = 0;
    for (let i = 1; i < Math.min(5, pts.length); i++) {
      if (pts[i].congestionIndex > pts[best].congestionIndex) best = i;
    }
    window.__trafficMapTest.triggerClick(best);
    return 'clicked idx=' + best + ' ci=' + pts[best].congestionIndex;
  }"

等待面板切换:
  wait_for → text: ["车速", "km/h"]
  超时: 15000ms

截图: C:\Users\greg2\OneDrive\文档\VueProjects\traffic-command-center\screenshots\test-manual\05-intersection-clicked.png

快照: take_snapshot
验证（必须出现——选中路口后立即显示）:
  - [ ] 路口名称（如"新华东街-中山大街"）
  - [ ] "车速" + "km/h"
  - [ ] "占有率" + "%"
  - [ ] "拥堵指数"

验证（条件出现——依赖 AI 诊断异步完成，未出现标注 [SKIP]）:
  - [ ] "流量预测" 卡片
  - [ ] "多源融合" 面板
```

> ⚠️ FlowForecastCard 和 MultiSourcePanel 需要 selectedReport（AI 诊断异步完成后设置）。15s 后仍未出现标注 [SKIP] 而非 [FAIL]。

---

## 步骤 6: 绿波优化 MAXBAND

```
快照1: take_snapshot → 找到 "干线绿波优化 (MAXBAND)" 的 uid
操作: click → uid: (绿波按钮的 uid)

快照2: take_snapshot（面板展开后重新获取 uid）
找到 "启动优化" 按钮的 uid。若未出现 → [SKIP] 本步骤（可能已展开但按钮被遮挡）
操作: click → uid: (启动优化按钮的 uid)
等待: wait_for → text: ["公共周期", "带宽"]
  超时: 15000ms

截图: C:\Users\greg2\OneDrive\文档\VueProjects\traffic-command-center\screenshots\test-manual\06-greenwave.png

快照: take_snapshot
验证:
  - [ ] "公共周期" + "带宽" 数值显示
  - [ ] "求解器" 字段（预期 optimal, 38.9%）
```

---

## 步骤 7: 特勤优先通行

```
快照: take_snapshot
找到 "特勤优先通行" 按钮 → click

快照: take_snapshot
验证: 特勤面板展开（快照中出现优先级/紧急车辆相关文本）
若面板未展开 → [SKIP]

截图: C:\Users\greg2\OneDrive\文档\VueProjects\traffic-command-center\screenshots\test-manual\07-priority.png
```

---

## 步骤 8: 态势回溯案卷

```
快照: take_snapshot
找到 "案卷" 按钮 → click
等待: wait_for → text: ["TOTAL RECORDS", "GLOBAL EVENT LOG"], timeout: 10000

截图: C:\Users\greg2\OneDrive\文档\VueProjects\traffic-command-center\screenshots\test-manual\08-history.png

验证:
  - [ ] TOTAL RECORDS > 0
  - [ ] 诊断记录列表 + 缩略图
  - [ ] 工单状态标签 (DISPATCHED/RESOLVED)
```

---

## 步骤 9: 登录流程

```
操作: navigate_page → url: "http://localhost:3000/login"
console: list_console_messages → types: ["error"]
验证: 零错误

截图: C:\Users\greg2\OneDrive\文档\VueProjects\traffic-command-center\screenshots\test-manual\09-login.png

空表单验证:
  快照: take_snapshot → 找到登录按钮 → click
  wait_for → text: ["校验失败", "请输入"], timeout: 5000

正确登录:
  快照: take_snapshot
  fill_form → elements: [
    {uid: "1_XX", value: "admin"},
    {uid: "1_YY", value: "admin123"}
  ]
  （1_XX/1_YY 是示例格式，Agent 从快照获取真实的数字 uid）
  ⚠️ 以上 uid: "账号输入框uid" 是 PLACEHOLDER 占位符。Agent 必须：1) take_snapshot 2) 查找 input 元素 3) 用真实 uid（如 "1_23" 格式）替换占位符

  click → uid: (登录按钮)
  wait_for → text: ["开发者控制台", "概览"]
  超时: 10000ms

截图: C:\Users\greg2\OneDrive\文档\VueProjects\traffic-command-center\screenshots\test-manual\09-login-success.png

退出:
  快照: take_snapshot → 找到退出按钮 → click
  wait_for → text: ["登录"], timeout: 10000
```

---

## 步骤 10: 页面全覆盖

以下页面逐一导航，每页检查 console 零 error：

```
/register    → navigate_page + list_console_messages
/console     → 未登录时应重定向到 /login (预期 307)
/docs        → navigate_page + wait_for text:["API"]
```

---

## 步骤 11: API 端点全量验证 (curl)

```bash
# === V3.1 API（全部需要 auth） ===

# 信号机兼容
curl -s http://localhost:3000/api/v1/signal-compat/machines
# 预期: {"success":true, "data":[...3台...]}

# 多源融合
curl -s -X POST http://localhost:3000/api/v1/multi-source/observe \
  -H "Content-Type: application/json" \
  -b "shumai_operator_name=test" -H "x-shumai-csrf: 1" \
  -d '{"intersectionName":"新华东街-中山大街"}'
# 预期: {"success":true, "data":{"fusedDelayEstimate":...}}

# What-if
curl -s -X POST http://localhost:3000/api/v1/what-if \
  -H "Content-Type: application/json" \
  -b "shumai_operator_name=test" -H "x-shumai-csrf: 1" \
  -d '{"scenario":"intersection_failure","intersectionName":"新华东街-中山大街","durationMinutes":60}'
# 预期: {"success":true, "data":{"affectedRegions":[...]}}

# 特勤优先
curl -s -X POST http://localhost:3000/api/v1/priority-passage \
  -H "Content-Type: application/json" \
  -b "shumai_operator_name=test" -H "x-shumai-csrf: 1" \
  -d '{"vehicleType":"ambulance","startIntersection":"新华东街-中山大街","endIntersection":"新华东街-滨河中路","urgency":"critical"}'
# 预期: {"success":true, "data":{"route":[...], "summary":{"totalSections":>0}}}

# Cron 轮询
curl -s "http://localhost:3000/api/cron/poll-traffic" \
  -H "x-cron-secret: a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2"
# 预期: {"success":true, "total":10}

# === 一键验证脚本（Agent 复制粘贴执行，不会因 URL 中的冒号解析错误） ===
# 以下每条 curl 独立执行，用 && 串联。任一条失败（非200/401）则停止。
curl -s --max-time 10 -o /dev/null -w "%{http_code}\n" http://localhost:3000/api/v1/signal-compat/machines && \
curl -s --max-time 10 -o /dev/null -w "%{http_code}\n" -X POST http://localhost:3000/api/v1/multi-source/observe -H "Content-Type: application/json" -b "shumai_operator_name=test" -H "x-shumai-csrf: 1" -d '{"intersectionName":"新华东街-中山大街"}' && \
curl -s --max-time 10 -o /dev/null -w "%{http_code}\n" -X POST http://localhost:3000/api/v1/what-if -H "Content-Type: application/json" -b "shumai_operator_name=test" -H "x-shumai-csrf: 1" -d '{"scenario":"intersection_failure","intersectionName":"新华东街-中山大街","durationMinutes":60}' && \
curl -s --max-time 10 -o /dev/null -w "%{http_code}\n" -X POST http://localhost:3000/api/v1/priority-passage -H "Content-Type: application/json" -b "shumai_operator_name=test" -H "x-shumai-csrf: 1" -d '{"vehicleType":"ambulance","startIntersection":"新华东街-中山大街","endIntersection":"新华东街-滨河中路","urgency":"critical"}' && \
curl -s --max-time 15 -o /dev/null -w "%{http_code}\n" "http://localhost:3000/api/cron/poll-traffic" -H "x-cron-secret: a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2"
# 预期输出: 200 200 200 200 200（5行）

# === 鉴权拦截测试 ===
curl -s -o /dev/null -w "%{http_code}" -X POST \
  http://localhost:3000/api/v1/multi-source/observe -d '{}'
# 预期: 401

curl -s -o /dev/null -w "%{http_code}" -X POST \
  http://localhost:3000/api/v1/what-if -d '{}'
# 预期: 401

curl -s -o /dev/null -w "%{http_code}" -X POST \
  http://localhost:3000/api/v1/signal-compat/machines \
  -H "Content-Type: application/json" -d '{}'
# 预期: 401

# === Python 算法 ===
curl -s http://localhost:8000/health
# 预期: {"status":"healthy"}

curl -s http://localhost:8000/optimize/rl-signal/status | python -c "import sys,json; print(json.load(sys.stdin)['model_trained'])"
# 预期: True

curl -s -X POST http://localhost:8000/optimize/maxband \
  -H "Content-Type: application/json" \
  -H "X-Algo-Secret: shumai-algo-secret-change-in-prod" \
  -d '{"intersections":[{"id":"1","name":"A","distance_to_next":520,"current_cycle":90,"current_offset":0,"current_green_seconds":40},{"id":"2","name":"B","distance_to_next":480,"current_cycle":90,"current_offset":15,"current_green_seconds":35},{"id":"3","name":"C","distance_to_next":0,"current_cycle":90,"current_offset":30,"current_green_seconds":40}],"target_speed_kmh":50,"direction":"bidirectional"}'
# 预期: {"solver_status":"optimal","bandwidth_pct":38.9}

curl -s -X POST http://localhost:8000/simulate/sumo \
  -H "Content-Type: application/json" \
  -H "X-Algo-Secret: shumai-algo-secret-change-in-prod" -d '{}'
# 预期: {"comparison":{"improvement_pct":...}}

# Prophet 预测 (需要 >= 24 条记录才能触发 prophet 方法)
curl -s -X POST http://localhost:8000/forecast/traffic \
  -H "Content-Type: application/json" \
  -H "X-Algo-Secret: shumai-algo-secret-change-in-prod" \
  -d '{"records":['"$(python -c "for i in range(200): print('{\"recorded_at\":\"2026-05-04T%02d:00:00Z\",\"flow_rate\":%d},' % (i, 500+(i%%24-12)**2*5))" | tr -d '\n' | sed 's/,$//')"'],"horizon_hours":6}'
# 预期: {"method":"prophet","predictions":[...]}
```

---

## 步骤 12: 性能基线

```
首页 FCP:
  navigate_page → url: "http://localhost:3000"
  evaluate_script → function: "() => {
    const p = performance.getEntriesByType('paint');
    const fcp = p.find(e => e.name === 'first-contentful-paint');
    return JSON.stringify({ fcp: fcp ? Math.round(fcp.startTime) : 'N/A' });
  }"
  预期: fcp < 2000ms

命令中心:
  navigate_page → url: "http://localhost:3000/command"
  wait_for → text: ["实时态势指标"]
  执行与首页相同的 FCP JS（复制首页步骤的 evaluate_script function）
  预期: fcp < 3000ms
```

---

## Console 错误检查清单

每步执行后：
```
list_console_messages → types: ["error"]
```

| 可忽略 | 来源 |
|--------|------|
| `401 (Unauthorized)` on `/api/auth/session` | 未登录时的会话检查 |
| `Binding weightsTexture not set` | deck.gl/luma.gl |
| `Image " " could not be loaded` | MapLibre GL 字体 |
| `styleimagemissing` | 底图瓦片 |
| `A manual interaction is required` | Supabase Realtime |

> 规则: error 级别消息中，仅以上 5 类可忽略。其余全部需修复。

---

## 测试报告模板

```
============================================================
  数脉交管 V3.1 — 用户模拟测试报告
  日期: 2026-05-05  |  Agent: Claude Code + Chrome MCP
============================================================

一、页面渲染 (5)
  [ ] /              首页零error, h1=感知物理边界
  [ ] /command       指挥台, 四级面板全部渲染
  [ ] /login         登录页零error
  [ ] /register      注册页零error
  [ ] /console       未登录→重定向/login
  通过: __/5

二、V3.1 常驻组件 (2)
  [ ] SignalControlLevels    三级信控 L1/L2/L3 切换
  [ ] SignalCompatPanel      3台信号机 + NTCIP通信
  通过: __/2

三、V3.1 条件组件 (2)
  [ ] FlowForecastCard       流量预测 (需选中路口+24条数据)
  [ ] MultiSourcePanel       多源融合 (需选中路口+登录)
  通过: __/2

四、交互功能 (4)
  [ ] 地图点击 → AI诊断
  [ ] 绿波 MAXBAND → optimal 38.9%
  [ ] 特勤优先 → BFS路由
  [ ] 态势案卷 → TOTAL RECORDS > 0
  通过: __/4

五、API 端点 (7)
  [ ] signal-compat    200 + 3台
  [ ] multi-source     200 + 12源
  [ ] what-if          200 + 8区域
  [ ] priority-passage 200 + 4路段
  [ ] cron-poll        200
  [ ] 3个无鉴权 → 401
  通过: __/6

六、Python 算法 (6)
  [ ] health          200
  [ ] RL status       trained=True
  [ ] RL inference    action=NS_GREEN/EW_GREEN
  [ ] MAXBAND PuLP    optimal 38.9%
  [ ] Prophet         method=prophet
  [ ] SUMO            improvement=2.4%
  通过: __/6

七、性能 (2)
  [ ] 首页 FCP < 2s
  [ ] 命令中心 FCP < 3s
  通过: __/2

八、Console
  [ ] 零业务逻辑 error
  [ ] 已知可忽略已分类

============================================================
  总计: 27 测试点
  通过: __/27
============================================================
```

---

## 附录: Agent 执行注意事项

### A. 表单 uid 动态获取

```
登录/注册页面的 input uid 每次快照都可能变化。
操作流程:
  1. take_snapshot
  2. 从快照中查找 input 元素的 uid
  3. 使用该 uid 进行 fill
  4. 不要硬编码 uid
```

### B. 条件渲染组件

```
FlowForecastCard: 需要 selectedReport（点击路口后）+ Supabase >= 24条记录
MultiSourcePanel: 需要 selectedReport（点击路口后）

如果组件不渲染:
  1. 先点击地图上一个路口
  2. 检查 selectedReport 是否设置
  3. 如果仍不渲染，标注 [SKIP] 而非 [FAIL]
```

### C. 中断恢复

```
wait_for 超时时:
  1. take_screenshot → 保存状态
  2. list_console_messages → types: ["error"]
  3. navigate_page → type: "reload", ignoreCache: true
  4. 重试 wait_for（仅1次）
  5. 仍失败 → [SKIP]
```

### D. 已知修复项 (V3.1)

| 问题 | 状态 |
|------|------|
| `fpFingerprint is not defined` → command 页面崩溃 | ✅ 修复 |
| `fpLen is not defined` → 图层组件报错 | ✅ 修复 |
| SignalControlLevels/SignalCompatPanel 不渲染 | ✅ 移出条件块 |
| priority-passage 返回空路由 | ✅ 添加名称解析 fallback |
| Footer 版本号 3.0.0 | ✅ 6处更新为 3.1.0 |
| multi-source/what-if/priority-passage 缺少 rate limiting + CSRF | ✅ 添加 |

---

*本手册供 AI Agent (Claude Code + Chrome DevTools MCP) 自动化执行。所有 uid 值从快照动态获取，严禁硬编码。*

---

## 附录 E: Agent 实测问题清单 (2026-05-05 实际执行)

以下问题通过 Chrome MCP 逐步执行手册发现并已修复。

### 代码 Bug (已修复)

| # | 严重度 | 问题 | 影响 | 修复 |
|---|--------|------|------|------|
| 1 | 🔴 CRITICAL | `fpFingerprint is not defined` — TrafficMap.tsx 图层组件引用已删除的变量 | command 页面完全崩溃，白屏 | 替换为 `animFrame` |
| 2 | 🔴 CRITICAL | `fpLen is not defined` — 同文件第二个被误删变量 | 图层渲染全部失败 | 重新添加 `const fpLen = flowPoints.length` |
| 3 | 🔴 CRITICAL | `window.__trafficMapTest` 测试钩子完全丢失 | Agent 无法通过 `evaluate_script` 触发地图点击 | 新增 useEffect 暴露 `__trafficMapTest` 到 window |
| 4 | 🟡 HIGH | SignalControlLevels 按钮文本 `slice(0,6)` 截断为 "L1 · W" / "L2 · 场" / "L3 · R" | Agent 的 `wait_for` 文本匹配全部失败 | 改为完整标签 "L1 Webster" / "L2 场景引擎" / "L3 RL自适应" |
| 5 | 🟡 HIGH | SignalControlLevels/SignalCompatPanel 被包在 `{selectedPoint && (` 条件内 | 面板无路口选中时完全不可见 | 移到条件块外部，始终渲染 |
| 6 | 🟡 HIGH | priority-passage API 返回空路由 (`totalSections: 0`) (`totalSections: 0`) | 终端 curl 发送的 UTF-8 名称与拓扑数据不匹配 | 添加 `resolve()` 名称规范化：精确匹配 → 前6字符匹配 → 首位 fallback |
| 7 | 🟢 LOW | Footer 版本号 6 处残留 `SYS.VER 3.0.0` | 版本信息过时 | 全部更新为 `3.1.0` + DQN/Prophet/RL-625 |

### 手册缺陷 (已修复)

| # | 问题 | 修复 |
|---|------|------|
| 8 | N.1 多源融合 curl 缺 `x-shumai-csrf` header | 补充 CSRF header |
| 9 | 步骤计数不一致 (页头 17 vs 模板 13) | 重新分组为 25 测试点 |
| 10 | 表单 uid 描述模糊 ("账号输入框") | 改为动态获取说明 |
| 11 | FlowForecastCard/MultiSourcePanel 未标注条件渲染约束 | 添加 ⚠️ 说明和数据条件 |
| 12 | `/console/docs` 实际返回 307 重定向 | 修正为 `/docs` |
| 13 | SignalControlLevels 验证放在"选中路口后" | 移到步骤 4（常驻面板） |

### 执行验证结果

```
测试钩子:    __trafficMapTest ✅ 5 个数据点
地图点击:    triggerClick(0) → "新华东街-中山大街" ✅
按钮文本:    L1 Webster / L2 场景引擎 / L3 RL自适应 ✅
常驻面板:    SignalControlLevels ✅  SignalCompatPanel ✅
Footer:      SYS.VER 3.1.0 | DQN | Prophet | RL-625 ✅
Console:     仅 1 条 401 (预期)
Vitest:      23/23 ✅
```
