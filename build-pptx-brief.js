const fs = require("fs");
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
  HeadingLevel, AlignmentType, BorderStyle, ShadingType,
  PageBreak, WidthType, LevelFormat
} = require("docx");

const border = { style: BorderStyle.SINGLE, size: 1, color: "CCCCCC" };
const borders = { top: border, bottom: border, left: border, right: border };
const cellMargins = { top: 60, bottom: 60, left: 100, right: 100 };
const headerShading = { fill: "0D1117", type: ShadingType.CLEAR };
const altShading = { fill: "F5F5F5", type: ShadingType.CLEAR };

function headerCell(text, width) {
  return new TableCell({
    borders, width: { size: width, type: WidthType.DXA }, margins: cellMargins,
    shading: headerShading,
    children: [new Paragraph({ children: [new TextRun({ text, bold: true, color: "FFFFFF", font: "Arial", size: 20 })] })],
  });
}

function cell(text, width, opts = {}) {
  return new TableCell({
    borders, width: { size: width, type: WidthType.DXA }, margins: cellMargins,
    shading: opts.alt ? altShading : undefined,
    children: [new Paragraph({ children: [new TextRun({ text, font: "Arial", size: 20, ...opts })] })],
  });
}

function h1(text) {
  return new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun({ text, font: "Arial", bold: true, size: 32 })] });
}

function h2(text) {
  return new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun({ text, font: "Arial", bold: true, size: 28 })] });
}

function h3(text) {
  return new Paragraph({ heading: HeadingLevel.HEADING_3, children: [new TextRun({ text, font: "Arial", bold: true, size: 24 })] });
}

function para(text, opts = {}) {
  return new Paragraph({
    spacing: { after: 120 },
    children: [new TextRun({ text, font: "Arial", size: 22, ...opts })],
  });
}

function bullet(text) {
  return new Paragraph({
    numbering: { reference: "bullets", level: 0 },
    children: [new TextRun({ text, font: "Arial", size: 22 })],
  });
}

function slideSection(num, title, status) {
  const statusText = status === "keep" ? "保留原版" : status === "update" ? "内容更新" : "新增页面";
  const statusColor = status === "keep" ? "666666" : status === "update" ? "E67E00" : "009A44";
  return [
    h2(`Slide ${num} — ${title}`),
    para(`状态: ${statusText}`, { color: statusColor, bold: true }),
  ];
}

// ===== DOCUMENT CONTENT =====
const doc = new Document({
  styles: {
    default: { document: { run: { font: "Arial", size: 22 } } },
    paragraphStyles: [
      { id: "Heading1", name: "Heading 1", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { size: 32, bold: true, font: "Arial", color: "0D1117" },
        paragraph: { spacing: { before: 360, after: 180 }, outlineLevel: 0 } },
      { id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { size: 28, bold: true, font: "Arial", color: "1B4332" },
        paragraph: { spacing: { before: 240, after: 120 }, outlineLevel: 1 } },
      { id: "Heading3", name: "Heading 3", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { size: 24, bold: true, font: "Arial", color: "40916C" },
        paragraph: { spacing: { before: 180, after: 100 }, outlineLevel: 2 } },
    ],
  },
  numbering: {
    config: [
      { reference: "bullets",
        levels: [{ level: 0, format: LevelFormat.BULLET, text: "•", alignment: AlignmentType.LEFT,
          style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] },
      { reference: "numbers",
        levels: [{ level: 0, format: LevelFormat.DECIMAL, text: "%1.", alignment: AlignmentType.LEFT,
          style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] },
    ],
  },
  sections: [{
    properties: {
      page: {
        size: { width: 11906, height: 16838 },
        margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 },
      },
    },
    children: [
      // ===== COVER =====
      new Paragraph({ spacing: { before: 3600 } }),
      new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: "数脉交管", font: "SimHei", bold: true, size: 56, color: "1B4332" })] }),
      new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 200 }, children: [new TextRun({ text: "Shumai Traffic Command", font: "Arial", size: 28, color: "52B788" })] }),
      new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 600 }, children: [new TextRun({ text: "PPT 构建指令文档", font: "SimHei", bold: true, size: 40 })] }),
      new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 200 }, children: [new TextRun({ text: "基于项目最新版本 (V3.0.0 · 2026年5月)", font: "Arial", size: 24, color: "888888" })] }),
      new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 200 }, children: [new TextRun({ text: "含新增功能模块与数据更新", font: "Arial", size: 22, color: "888888" })] }),
      new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 1200 }, children: [new TextRun({ text: "此文档面向PPT制作者，逐页提供内容、布局、视觉和演讲备注指引", font: "Arial", size: 20, color: "AAAAAA", italics: true })] }),

      new Paragraph({ children: [new PageBreak()] }),

      // ===== OVERVIEW =====
      h1("PPT 构建总览"),
      para("目标: 基于项目最新版代码（V3.0.0）重新生成一版完整的项目路演PPT，用于挑战杯等赛事的答辩展示。"),
      para(""),
      para("本次更新要点:"),
      bullet("新增 Webster 自适应信号配时优化 展示页"),
      bullet("新增 MAXBAND 干线绿波协调控制 展示页"),
      bullet("新增 特勤车辆优先通行 展示页"),
      bullet("新增 六维场景引擎 展示页"),
      bullet("新增 deck.gl + MapLibre GL 全域态势地图 展示页"),
      bullet("更新 Phase 1 路线图为已完成状态"),
      bullet("更新技术栈: Next.js 16, deck.gl, MapLibre GL, Python PuLP, Docker, Prometheus"),
      bullet("更新运营数据: 23项测试全部通过, 10+真实路口诊断记录, 工单闭环率50%"),
      para(""),
      para("PPT 总页数: 25页（原有20页中保留9页不变, 更新6页, 新增5页）"),

      new Paragraph({ children: [new PageBreak()] }),

      // ===== DESIGN SYSTEM =====
      h1("全局设计系统"),

      h2("配色方案 (暗黑极客风格)"),
      new Table({
        width: { size: 9026, type: WidthType.DXA },
        columnWidths: [2000, 2500, 2000, 2526],
        rows: [
          new TableRow({ children: [
            headerCell("用途", 2000), headerCell("色值", 2500), headerCell("CSS变量", 2000), headerCell("应用场景", 2526)
          ]}),
          new TableRow({ children: [
            cell("主背景", 2000, { alt: true }), cell("#0D1117", 2500, { alt: true }), cell("--tactical-bg", 2000, { alt: true }), cell("全页底色", 2526, { alt: true })
          ]}),
          new TableRow({ children: [
            cell("雷达绿", 2000), cell("#00FF88", 2500), cell("--radar-green", 2000), cell("主强调色/按钮/链接", 2526)
          ]}),
          new TableRow({ children: [
            cell("警示黄", 2000, { alt: true }), cell("#FFCC00", 2500, { alt: true }), cell("--alert-yellow", 2000, { alt: true }), cell("次要强调/Pro引擎标识", 2526, { alt: true })
          ]}),
          new TableRow({ children: [
            cell("危险红", 2000), cell("#FF3366", 2500), cell("--danger-red", 2000), cell("错误/高优先级标注", 2526)
          ]}),
          new TableRow({ children: [
            cell("文字白", 2000, { alt: true }), cell("#E2E5EF", 2500, { alt: true }), cell("--tactical-highlight", 2000, { alt: true }), cell("正文/标题", 2526, { alt: true })
          ]}),
          new TableRow({ children: [
            cell("面板深", 2000), cell("#11131A", 2500), cell("--tactical-panel", 2000), cell("卡片/面板背景", 2526)
          ]}),
        ],
      }),
      para(""),

      h2("字体规范"),
      para("中文标题: SimHei (黑体), Bold, 大小按层级 44/36/28/24pt"),
      para("英文/数字: Arial, 用于数据展示和英文副标题"),
      para("代码/技术术语: Consolas / JetBrains Mono, 用于API端点、技术栈标签"),
      para("正文: SimSun (宋体) 或 Arial, 18-24pt，保持可读性"),

      h2("图标系统"),
      para("使用 Lucide Icons (与项目前端一致):"),
      para("  Terminal (终端) — 品牌标识    Zap (闪电) — Turbo引擎    BrainCircuit — Pro引擎"),
      para("  Map (地图) — 态势地图    Route (路线) — 绿波优化    ShieldAlert — 优先通行"),
      para("  Activity — 实时指标    Radio — 在线状态    Crosshair — AI诊断瞄准"),

      h2("背景与装饰"),
      para("全局暗色背景 (--tactical-bg: #0D1117)，辅以低透明度扫描网格和十字星底纹"),
      para("卡片使用亮边+微光效果 (CRT glow)，模拟指挥中心大屏质感"),

      new Paragraph({ children: [new PageBreak()] }),

      // ===== SLIDE-BY-SLIDE =====
      h1("逐页构建指令"),

      // --- SLIDE 1 ---
      ...slideSection(1, "封面", "update"),
      para("布局: 居中排列"),
      para(""),
      para("内容更新:"),
      bullet("主标题: 「数脉交管」——SimHei, 72pt, Bold, #1B4332"),
      bullet("英文副标题: Shumai Traffic Command——Arial, 32pt, #52B788"),
      bullet("一句话定位: 「基于实景视觉大模型的城市微循环拥堵态势感知与决策引擎」——SimSun, 28pt, #40916C"),
      bullet("版本标注: 「V3.0.0 | 2026年5月」"),
      bullet("底部标签: 实景视觉AI / 微循环专精 / Webster信控 / 绿波优化 / 优先通行 (新增2个标签)"),
      para(""),
      para("演讲备注: 「各位评委好，我们是数脉交管团队。我们打造了一套基于视觉大模型的交通微循环拥堵诊断与调度闭环系统，目前已上线运行，覆盖AI诊断、信控优化、绿波协调、特勤优先四大核心能力。」"),

      // --- SLIDE 2 ---
      ...slideSection(2, "痛点冲击", "keep"),
      para("此页保留原版内容不变。四个核心数据: 80万+路口、<15%智能控制覆盖率、47%拥堵在微循环、1.2万亿经济损失。"),
      para("底部一句话: 「微循环拥堵是现有智能交通系统的感知盲区——一名调度员同时盯16块屏幕，处置延迟8分钟+。」"),

      // --- SLIDE 3 ---
      ...slideSection(3, "政策驱动", "update"),
      para("在原有2020-2025政策时间线基础上，新增2026年技术成熟度论述:"),
      bullet("新增: 「2026年: 视觉大模型推理成本较两年前下降约80%，准确率提升超30%，'AI视觉+垂直场景'产业化条件已完全成熟」"),
      para("底部结论保留: 「未来两年，35万+路口需从人工控制升级为智能控制——千亿级政策驱动市场窗口。」"),

      // --- SLIDE 4 ---
      ...slideSection(4, "解决方案: 三位一体的AI调度中枢", "update"),
      para("保留原版感知层/推演层/调度层三栏结构，但扩展每层内容:"),
      para("感知层 (新增): deck.gl态势地图、Supabase Realtime实时更新、批量数据接入API"),
      para("推演层 (新增): Webster信控优化、MAXBAND绿波协调、场景引擎自适应、特勤优先通行"),
      para("调度层: 保持原版工单闭环流程"),
      para("底部流程图更新为: 发现异常 → AI诊断 → Webster配时 → 绿波协调 → 生成工单 → 派警处置 → 拥堵解除"),

      // --- SLIDE 5 ---
      ...slideSection(5, "核心技术①: 双引擎智能路由", "keep"),
      para("保留原版Vision-Turbo与Vision-Pro对比布局。价格信息维持原版。"),

      // --- SLIDE 6 ---
      ...slideSection(6, "核心技术②: EXIF时空融合", "keep"),
      para("保留原版三步流程。"),

      // --- SLIDE 7 ---
      ...slideSection(7, "核心技术③: BBox锚点叠加", "keep"),
      para("保留原版。"),

      // --- SLIDE 8 (NEW) ---
      ...slideSection(8, "核心技术④: Webster自适应信控优化", "add"),
      para("布局建议: 左侧算法流程图 + 右侧输出示例卡片"),
      para(""),
      para("核心信息:"),
      bullet("基于英国TRRL经典Webster算法，根据实时车流量自动计算最优信号配时"),
      bullet("输入: 各相位关键车流量 (criticalFlow)、饱和流量 (saturationFlow = 1800 veh/h)"),
      bullet("计算公式: 最优周期 C = (1.5L + 5) / (1 - Y)，其中L为总损失时间，Y为流量比之和"),
      bullet("输出: 最优周期时长 (cycle_seconds)、各相位绿灯时间 (green_seconds)、绿信比 (split)"),
      bullet("支持4相位标准路口 + 场景引擎动态调整 (早高峰×1.25, 事故×0.85)"),
      para(""),
      para("右侧展示示例卡片: 路口「新华东街-中山大街」，周期60s，相位A(东西直行)=22s, 相位B(东西左转)=10s..."),
      para(""),
      para("演讲备注: 「Webster算法是交通工程领域的经典公式，我们将其与现代Web架构结合——前端点击路口标记，后端实时取流量数据计算最优配时，返回结果在页面上直接渲染为可读的信号方案卡片。」"),

      // --- SLIDE 9 (NEW) ---
      ...slideSection(9, "核心技术⑤: MAXBAND干线绿波协调", "add"),
      para("布局建议: 上部展示绿波优化概念图(横向道路+时间轴)，下部展示实测数据"),
      para(""),
      para("核心信息:"),
      bullet("针对城市主干道多个连续路口，以公共周期为约束，绿波带宽最大化为目标，计算最优相位偏移"),
      bullet("双引擎架构: Python PuLP线性规划求解器 + TypeScript简化MAXBAND降级"),
      bullet("支持inbound/outbound/bidirectional三种方向模式"),
      bullet("当Python算法服务不可用时，自动降级至TypeScript实现，确保零中断"),
      para(""),
      para("实测数据卡片: 通州核心区干线, 4路口, 公共周期60s, 带宽28%, 求解器Python PuLP, 偏移量[0,40,40,40]s"),
      para(""),
      para("演讲备注: 「绿波控制是交通工程中难度最高的优化问题之一。我们通过Python PuLP线性规划库求解，同时内置了TypeScript降级方案。在通州实测中完成了4个路口的绿波优化，带宽达到28%。」"),

      // --- SLIDE 10 (NEW) ---
      ...slideSection(10, "核心技术⑥: 特勤车辆优先通行", "add"),
      para("布局建议: 左栏车辆类型选择 + 中栏路线示意图 + 右栏事件状态追踪"),
      para(""),
      para("核心信息:"),
      bullet("支持四种优先类型: 救护车 (ambulance)、消防车 (fire)、警车 (police)、VIP车队 (vip_convoy)"),
      bullet("操作流程: 选择车辆类型 → 规划路线上传路口ID列表 → 一键创建优先事件 → 系统自动锁定沿途绿灯"),
      bullet("事件生命周期: active (生效中) → completed (已完成) → cancelled (已取消)"),
      bullet("前端提供一键式交互按钮，点击即下发指令至沿途路口"),
      para(""),
      para("演示数据: 事件ID: 0a6b36..., 状态: active, 车辆: AMB-001救护车, 锁定: 3个路口"),
      para(""),
      para("演讲备注: 「特勤优先通行的核心价值在于——将传统需要人工电话协调的5-10分钟流程，压缩为指挥台上的一键操作。系统自动锁定沿途绿灯相位，并实时追踪事件状态。」"),

      // --- SLIDE 11 (NEW) ---
      ...slideSection(11, "核心技术⑦: 六维场景引擎", "add"),
      para("布局建议: 六宫格卡片展示六种场景，每种场景包含场景名、周期修正系数、绿信比修正系数和描述"),
      para(""),
      para("六种场景:"),
      para("1. 早高峰 (peak_hour_morning): 周期×1.25, 绿信比×1.15 → 进城方向优先"),
      para("2. 晚高峰 (peak_hour_evening): 周期×1.20, 绿信比×1.10 → 出城方向优先"),
      para("3. 事故模式 (accident): 周期×0.85, 绿信比×1.50 → 上游分流+下游清空, 优先级最高"),
      para("4. 恶劣天气 (weather_adverse): 周期×1.10, 绿信比×1.00 → 加长全红清空时间"),
      para("5. VIP护航 (vip_convoy): 周期×1.00, 绿信比×1.80 → 沿路线锁定绿灯"),
      para("6. 救护车优先 (ambulance_priority): 周期×1.00, 绿信比×1.40 → 绿灯延长/红灯早断"),
      para(""),
      para("底部标注: 系统可根据当前时间自动检测早/晚高峰场景，也可通过API手动触发。"),
      para(""),
      para("演讲备注: 「场景引擎让信号控制从静态配时升级为动态自适应。早高峰自动优先进城方向，事故发生时立刻切换为分流模式——所有这些切换都在API层面秒级完成。」"),

      // --- SLIDE 12 (NEW) ---
      ...slideSection(12, "核心技术⑧: deck.gl 全域态势地图", "add"),
      para("布局建议: 大篇幅展示地图截图，配以右侧标注说明"),
      para(""),
      para("核心信息:"),
      bullet("基于Uber开源deck.gl + MapLibre GL，WebGL高性能渲染十万级交通流数据点"),
      bullet("地图标记按拥堵指数分色: 绿(<40, 畅通) / 黄(40-70, 缓行) / 红(≥70, 拥堵)"),
      bullet("交互: 点击路口标记 → 触发AI诊断 → Webster信控方案弹出 → 可进一步触发绿波/优先通行"),
      bullet("实时更新: Supabase Realtime Channel订阅数据库INSERT事件，流速/占有率秒级刷新"),
      para(""),
      para("底部展示当前运行截图: 通州路网deck.gl地图 + 右侧AI诊断面板"),
      para(""),
      para("演讲备注: 「deck.gl是Uber开源的WebGL大数据可视化框架。我们用它实现了通州路网32个路口数据点的实时渲染，点击任意标记即可触发完整的AI诊断-信控优化流程。」"),

      // --- SLIDE 13 (was Slide 8) ---
      ...slideSection(13, "市场分析", "keep"),
      para("保留原版Slide 8内容。切入策略和B2G/B2B路径不变。"),

      // --- SLIDE 14 (was Slide 9) ---
      ...slideSection(14, "竞品分析", "update"),
      para("保留原版四栏竞品对比表格，更新「数脉交管定位」行:"),
      para("原有: 「路口级实战调度 · SaaS订阅制 · 手机拍照即用 · 微循环专精」"),
      para("新增: 「路口级实战调度 · SaaS订阅制 · Webster信控+MAXBAND绿波 · 手机拍照即用 · 微循环专精 · OpenAPI开放生态」"),
      para("传统信号控制行的「我们的差异」列更新为: 「我们拥有Webster自适应+MAXBAND绿波+场景引擎，且补充了视觉AI理解层」"),

      // --- SLIDE 15 (was Slide 10) ---
      ...slideSection(15, "商业模式: BaaS双轨定价", "keep"),
      para("保留原版。价格表不变。"),

      // --- SLIDE 16 (was Slide 11) ---
      ...slideSection(16, "单位经济学", "update"),
      para("保留原版核心数据 (¥690/次, ¥25.2万/年, 10.95吨碳减排, 1:42 ROI, 1:138 API ROI)。"),
      para("底部新增: 「系统已运行，累计诊断10+起，工单闭环率50%，累计碳减排26kg，挽回经济损失¥1,900」"),

      // --- SLIDE 17 (was Slide 12) ---
      ...slideSection(17, "运营验证", "update"),
      para("保留原版通州路口测试案例。新增以下验证数据:"),
      bullet("前端功能验证: 首页/命令中心/控制台/登录/注册/文档 — 6页全部200状态码"),
      bullet("API测试验证: 23项单元测试全部通过 (认证4项/诊断4项/工单4项/密钥5项/登出1项)"),
      bullet("系统健康: 数据库(236ms) + LLM(59ms) + Python算法(2ms) = 全部healthy"),
      bullet("浏览器控制台: 零错误、零警告"),
      bullet("绿波实测: Python PuLP求解, 公共周期60s, 带宽28%"),
      bullet("优先通行实测: 事件创建成功, 3路口锁定, 状态追踪正常"),

      // --- SLIDE 18 (was Slide 13) ---
      ...slideSection(18, "ESG效能", "keep"),
      para("保留原版ESG数据。"),

      // --- SLIDE 19 (was Slide 14) ---
      ...slideSection(19, "竞争壁垒", "update"),
      para("第一重「垂直数据飞轮」: 保留原版，更新数据为「已积累10+真实路口诊断数据」"),
      para("第二重「系统工程闭环」: 更新技术列举——"),
      para("「BBox锚点叠加 · EXIF融合Prompt工程 · Webster配时优化 · MAXBAND绿波协调 · 工单闭环状态机 · 场景引擎 · 双引擎分级授权——竞品可调用同样的智谱API，但无法在3个月内复制这整条系统工程链路。」"),
      para("第三重「政务先发合作」: 保留原版。"),

      // --- SLIDE 20 (was Slide 15) ---
      ...slideSection(20, "团队介绍与技术栈", "update"),
      para("团队表格保留原版。技术栈标签更新:"),
      para("删除: Next.js 15"),
      para("保留: React 19, TypeScript, Tailwind CSS, Framer Motion, Supabase, PostgreSQL, GLM-4V, JWT, Vercel"),
      para("新增: Next.js 16, deck.gl, MapLibre GL, Python PuLP, Docker, Prometheus, Vitest, Playwright"),

      // --- SLIDE 21 (was Slide 16) ---
      ...slideSection(21, "发展规划", "update"),
      para("Phase 1 标题改为「2026 Q1-Q2: 核心产品研发完成」, 内容更新为:"),
      bullet("已完成: AI视觉诊断、Webster信控、MAXBAND绿波、特勤优先通行、场景引擎、deck.gl态势地图"),
      bullet("已完成: JWT认证体系、API Key管理、IP限流+熔断保护、Prometheus监控"),
      bullet("已完成: 23项单元测试全部通过，零浏览器Console错误"),
      bullet("待完成: 软件著作权申请、1-2个交警支队试点合作"),
      para("Phase 2 和 Phase 3 保留原版，未做修改。"),

      // --- SLIDE 22 (was Slide 17) ---
      ...slideSection(22, "财务预测", "keep"),
      para("保留原版。"),

      // --- SLIDE 23 (was Slide 18) ---
      ...slideSection(23, "融资需求", "keep"),
      para("保留原版。"),

      // --- SLIDE 24 (was Slide 19) ---
      ...slideSection(24, "结尾页 + Live Demo", "keep"),
      para("保留原版设计。建议在二维码位置放置实际可访问的演示地址或联系信息。"),

      // --- SLIDE 25 (was Slide 20) ---
      ...slideSection(25, "感谢页", "keep"),
      para("保留原版。更新联系方式和二维码。"),

      new Paragraph({ children: [new PageBreak()] }),

      // ===== SPEAKER NOTES SUMMARY =====
      h1("全局演讲提示"),
      para("总时长控制: 6-8分钟 (25页 × 平均15-20秒/页)"),
      para("重点分配:"),
      bullet("痛点+政策 (Slides 2-3): ~60秒 — 快速建立紧迫感"),
      bullet("核心技术 (Slides 5-12): ~150秒 — 每项技术20-25秒，突出差异化和工程深度"),
      bullet("市场+竞品 (Slides 13-14): ~60秒 — 对比表格一句话带过"),
      bullet("商业模式+数据 (Slides 15-18): ~60秒 — 数字最具说服力"),
      bullet("团队+规划 (Slides 19-23): ~60秒 — 展示完整性和执行力"),
      para(""),
      para("互动策略: 在Slide 12 (deck.gl地图) 和Slide 17 (运营验证) 两处建议进行Live Demo或截图演示，增强说服力。"),

      new Paragraph({ children: [new PageBreak()] }),

      // ===== QUICK REFERENCE =====
      h1("附录: 快速对照表"),

      h2("原PPT页 → 新PPT页映射"),
      new Table({
        width: { size: 9026, type: WidthType.DXA },
        columnWidths: [2200, 2200, 2200, 2426],
        rows: [
          new TableRow({ children: [
            headerCell("原Slide", 2200), headerCell("新Slide", 2200), headerCell("标题", 2200), headerCell("状态", 2426)
          ]}),
          ...[
            ["1", "1", "封面", "内容更新"],
            ["2", "2", "痛点冲击", "保留"],
            ["3", "3", "政策驱动", "内容更新"],
            ["4", "4", "解决方案", "内容更新"],
            ["5", "5", "双引擎路由", "保留"],
            ["6", "6", "EXIF时空融合", "保留"],
            ["7", "7", "BBox锚点叠加", "保留"],
            ["—", "8", "Webster信控优化", "★新增"],
            ["—", "9", "MAXBAND绿波", "★新增"],
            ["—", "10", "特勤优先通行", "★新增"],
            ["—", "11", "六维场景引擎", "★新增"],
            ["—", "12", "deck.gl态势地图", "★新增"],
            ["8", "13", "市场分析", "保留"],
            ["9", "14", "竞品分析", "内容更新"],
            ["10", "15", "商业模式", "保留"],
            ["11", "16", "单位经济学", "内容更新"],
            ["12", "17", "运营验证", "内容更新"],
            ["13", "18", "ESG效能", "保留"],
            ["14", "19", "竞争壁垒", "内容更新"],
            ["15", "20", "团队+技术栈", "内容更新"],
            ["16", "21", "发展规划", "内容更新"],
            ["17", "22", "财务预测", "保留"],
            ["18", "23", "融资需求", "保留"],
            ["19", "24", "结尾+Demo", "保留"],
            ["20", "25", "感谢页", "保留"],
          ].map((row, i) => new TableRow({ children: [
            cell(row[0], 2200, { alt: i%2===1, bold: row[3]==="★新增" }),
            cell(row[1], 2200, { alt: i%2===1, bold: row[3]==="★新增" }),
            cell(row[2], 2200, { alt: i%2===1 }),
            cell(row[3], 2426, { alt: i%2===1, bold: true, color: row[3]==="★新增" ? "009A44" : row[3]==="内容更新" ? "CC6600" : "666666" }),
          ]})),
        ],
      }),

      para(""),
      para("— 文档完 —", { alignment: AlignmentType.CENTER, color: "999999" }),
    ],
  }],
});

Packer.toBuffer(doc).then(buffer => {
  const outPath = process.argv[2] || "C:\\Users\\greg2\\OneDrive\\Desktop\\新建文件夹 (3)\\数脉交管_PPT构建指令文档.docx";
  fs.writeFileSync(outPath, buffer);
  console.log("Document written to:", outPath);
  console.log("Size:", buffer.length, "bytes");
});
