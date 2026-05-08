import { DiagnosisReport } from "./types";

const MOCK_SCENARIOS: DiagnosisReport[] = [
  {
    id: "diag-001",
    timestamp: new Date().toISOString(),
    location: "通州区新华东街与中山大街交汇口",
    confidence: 94.2,
    severity: "congested",
    rootCause: [
      {
        id: "rc-001",
        description: "画面右下角检测到无牌三轮车违停挡道，侵占右转专用道宽度约1.8米",
        category: "vehicle_violation",
        locationHint: "右下角 F3-F5 网格区",
      },
      {
        id: "rc-002",
        description: "左转车道绿灯配时不足（当前仅18秒），导致早高峰积压长度达120米",
        category: "signal_timing",
        locationHint: "西向进口道",
      },
    ],
    interventions: [
      {
        id: "int-001",
        tactic: "建议指派网格化铁骑前往清除路障，同步呼叫清障车待命",
        priority: "immediate",
        estimatedImpact: "预计5分钟内恢复右转通行能力",
        assignedUnit: "铁骑-03编队",
      },
      {
        id: "int-002",
        tactic: "将左转相位绿灯时长临时延长至28秒，并启用西向直左叠加相位",
        priority: "high",
        estimatedImpact: "预计积压消散时间缩短至8分钟",
        assignedUnit: "信号控制室",
      },
    ],
  },
  {
    id: "diag-002",
    timestamp: new Date().toISOString(),
    location: "朝阳区建国路与大望路交叉口",
    confidence: 91.7,
    severity: "paralyzed",
    rootCause: [
      {
        id: "rc-003",
        description: "北向南主干道发生三车追尾事故，占据两条直行车道",
        category: "vehicle_violation",
        locationHint: "中心网格 C4-D5 区",
      },
      {
        id: "rc-004",
        description: "行人过街按钮被持续触发，导致机动车绿灯频繁中断",
        category: "pedestrian",
        locationHint: "东南角人行横道",
      },
    ],
    interventions: [
      {
        id: "int-003",
        tactic: "启动事故快处预案，封锁北向南方向，引导车辆绕行西大望路",
        priority: "immediate",
        estimatedImpact: "防止次生事故，保障救援通道",
        assignedUnit: "事故科-07组",
      },
      {
        id: "int-004",
        tactic: "临时关闭行人请求式过街按钮，切换为定周期控制模式",
        priority: "high",
        estimatedImpact: "恢复机动车通行连续性",
        assignedUnit: "信号控制室",
      },
    ],
  },
];

export async function mockVisionLLMAnalysis(
  imageFile: File
): Promise<DiagnosisReport> {
  await new Promise((resolve) => setTimeout(resolve, 2000));

  const randomIndex = Math.floor(Math.random() * MOCK_SCENARIOS.length);
  const base = MOCK_SCENARIOS[randomIndex];

  return {
    ...base,
    id: `diag-${Date.now()}`,
    timestamp: new Date().toISOString(),
    confidence: Number((88 + Math.random() * 11).toFixed(1)),
  };
}
