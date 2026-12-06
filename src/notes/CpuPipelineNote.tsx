import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Cpu, GitBranch, Pause, Play, RotateCcw, Workflow } from 'lucide-react';

const CARD = 'rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-6';
const KICKER = 'text-sm font-bold tracking-wider text-amber-800 uppercase';
const BODY = 'text-[15px] leading-relaxed text-[#4A443F]';

const NODES = [
  { id: 'pc', x: 40, y: 62, w: 128, h: 62, title: 'PC', sub: '下一条指令地址' },
  { id: 'mar', x: 198, y: 62, w: 128, h: 62, title: 'MAR', sub: '地址寄存器' },
  { id: 'mem', x: 372, y: 44, w: 204, h: 98, title: '主存', sub: '指令 / 数据' },
  { id: 'mdr', x: 618, y: 62, w: 150, h: 62, title: 'MDR', sub: '数据寄存器' },
  { id: 'ir', x: 618, y: 174, w: 150, h: 62, title: 'IR', sub: '指令寄存器' },
  { id: 'ctrl', x: 372, y: 174, w: 204, h: 66, title: '控制器', sub: '译码 · 发控制信号' },
  { id: 'regs', x: 96, y: 300, w: 204, h: 88, title: '通用寄存器', sub: 'R0 / R1 / R2 / R3' },
  { id: 'alu', x: 372, y: 306, w: 184, h: 76, title: 'ALU 运算器', sub: '加减乘除 / 与或非' },
  { id: 'psw', x: 618, y: 306, w: 150, h: 70, title: 'PSW', sub: 'ZF / SF / OF / CF' },
];

function DataPathSvg({ active }: { active: string[] }) {
  return (
    <svg viewBox="0 0 820 430" className="w-full" role="img" aria-label="CPU 内部数据通路">
      <defs>
        <marker id="cpuArrow" markerWidth="9" markerHeight="9" refX="7" refY="4.5" orient="auto">
          <path d="M0,0 L9,4.5 L0,9 z" fill="#9C948B" />
        </marker>
        <marker id="cpuArrowHot" markerWidth="9" markerHeight="9" refX="7" refY="4.5" orient="auto">
          <path d="M0,0 L9,4.5 L0,9 z" fill="#C4925A" />
        </marker>
      </defs>

      <line x1="66" y1="124" x2="196" y2="124" stroke="#9C948B" strokeWidth="2" markerEnd="url(#cpuArrow)" />
      <line x1="326" y1="124" x2="370" y2="124" stroke="#9C948B" strokeWidth="2" markerEnd="url(#cpuArrow)" />
      <line x1="576" y1="124" x2="616" y2="124" stroke="#9C948B" strokeWidth="2" markerEnd="url(#cpuArrow)" />
      <line x1="700" y1="124" x2="700" y2="172" stroke="#9C948B" strokeWidth="2" markerEnd="url(#cpuArrow)" />
      <line x1="616" y1="205" x2="578" y2="205" stroke="#9C948B" strokeWidth="2" markerEnd="url(#cpuArrow)" />
      <line x1="470" y1="240" x2="470" y2="304" stroke="#9C948B" strokeWidth="2" markerEnd="url(#cpuArrow)" />
      <line x1="300" y1="344" x2="370" y2="344" stroke="#9C948B" strokeWidth="2" markerEnd="url(#cpuArrow)" />
      <line x1="558" y1="344" x2="616" y2="344" stroke="#9C948B" strokeWidth="2" markerEnd="url(#cpuArrow)" />
      <path d="M 464 306 C 464 286 470 286 470 262" fill="none" stroke="#9C948B" strokeWidth="2" markerEnd="url(#cpuArrow)" />
      <path d="M 372 206 C 250 206 200 240 200 298" fill="none" stroke="#9C948B" strokeWidth="2" markerEnd="url(#cpuArrow)" />

      <text x="112" y="118" fontSize="12" fill="#8A7D6B">地址</text>
      <text x="336" y="118" fontSize="12" fill="#8A7D6B">地址</text>
      <text x="584" y="118" fontSize="12" fill="#8A7D6B">数据</text>
      <text x="522" y="206" fontSize="12" fill="#8A7D6B">指令</text>
      <text x="482" y="278" fontSize="12" fill="#8A7D6B">控制</text>
      <text x="316" y="338" fontSize="12" fill="#8A7D6B">操作数</text>
      <text x="562" y="338" fontSize="12" fill="#8A7D6B">结果</text>

      {NODES.map((n) => {
        const hot = active.includes(n.id);
        return (
          <g key={n.id}>
            <rect
              x={n.x}
              y={n.y}
              width={n.w}
              height={n.h}
              rx="11"
              fill={hot ? '#FFF1DE' : '#FDFBF7'}
              stroke={hot ? '#C4925A' : '#D8D0C5'}
              strokeWidth={hot ? 2.4 : 1.4}
            />
            <text x={n.x + 14} y={n.y + 26} fontSize="15" fontWeight="700" fill={hot ? '#8A5A2B' : '#3F3A36'}>
              {n.title}
            </text>
            <text x={n.x + 14} y={n.y + 46} fontSize="12" fill="#78716C">
              {n.sub}
            </text>
          </g>
        );
      })}

      <text x="40" y="414" fontSize="12" fill="#8A7D6B">橙色高亮 = 本步正在工作的部件；一条指令就是让这些部件按顺序接力。</text>
    </svg>
  );
}

interface MicroStep {
  title: string;
  micro: string;
  detail: string;
  active: string[];
  regs: { PC: string; IR: string; MAR: string; MDR: string; R1: string; PSW: string };
}

const MICRO_STEPS: MicroStep[] = [
  {
    title: '初始状态：准备执行 ADD R1, [0x0100]',
    micro: 'PC = 0x0100',
    detail: 'PC 指向指令地址，R1 里已有初值 5。接下来所有动作都由控制器按节拍发出。',
    active: ['pc'],
    regs: { PC: '0x0100', IR: '—', MAR: '—', MDR: '—', R1: '5', PSW: 'ZF=0' },
  },
  {
    title: '微操作 1：PC → MAR',
    micro: 'MAR ← PC',
    detail: '把指令地址送上地址寄存器。PC 是“指针”，MAR 是真正连到地址总线的那扇门。',
    active: ['pc', 'mar'],
    regs: { PC: '0x0100', IR: '—', MAR: '0x0100', MDR: '—', R1: '5', PSW: 'ZF=0' },
  },
  {
    title: '微操作 2：主存读出指令 → MDR',
    micro: 'MDR ← M[MAR]',
    detail: '主存按 0x0100 读出 16 位指令码 0x2140，经数据总线进入 MDR。',
    active: ['mem', 'mdr', 'mar'],
    regs: { PC: '0x0100', IR: '—', MAR: '0x0100', MDR: '0x2140', R1: '5', PSW: 'ZF=0' },
  },
  {
    title: '微操作 3：MDR → IR，同时 PC + 2',
    micro: 'IR ← MDR；PC ← PC + 2',
    detail: '指令进入指令寄存器 IR，控制器终于拿到“菜谱”。PC 自动加 2 指向下一条指令。',
    active: ['mdr', 'ir', 'pc'],
    regs: { PC: '0x0102', IR: '0x2140', MAR: '0x0100', MDR: '0x2140', R1: '5', PSW: 'ZF=0' },
  },
  {
    title: '微操作 4：控制器译码',
    micro: '操作码 → 控制信号',
    detail: '控制器拆出操作码 ADD 和地址字段 0x0100，知道要“把内存里的数加到 R1”。',
    active: ['ir', 'ctrl'],
    regs: { PC: '0x0102', IR: '0x2140', MAR: '0x0100', MDR: '0x2140', R1: '5', PSW: 'ZF=0' },
  },
  {
    title: '微操作 5：地址字段 → MAR',
    micro: 'MAR ← IR[addr]',
    detail: '把操作数地址 0x0100 送进 MAR。取指令和取数据走同一套 MAR/MDR，只是目的不同。',
    active: ['ctrl', 'mar', 'ir'],
    regs: { PC: '0x0102', IR: '0x2140', MAR: '0x0100', MDR: '0x2140', R1: '5', PSW: 'ZF=0' },
  },
  {
    title: '微操作 6：读出操作数 → MDR',
    micro: 'MDR ← M[MAR]',
    detail: '主存把地址 0x0100 里的数据 7 送进 MDR。现在 MDR 里是数值，不再是指令。',
    active: ['mem', 'mdr', 'mar'],
    regs: { PC: '0x0102', IR: '0x2140', MAR: '0x0100', MDR: '0x0007', R1: '5', PSW: 'ZF=0' },
  },
  {
    title: '微操作 7：R1 与 MDR 送入 ALU',
    micro: 'ALU ← R1, MDR',
    detail: '两个操作数到位，ALU 执行 5 + 7。控制器根据操作码选择“加法”功能。',
    active: ['regs', 'alu', 'mdr'],
    regs: { PC: '0x0102', IR: '0x2140', MAR: '0x0100', MDR: '0x0007', R1: '5', PSW: 'ZF=0' },
  },
  {
    title: '微操作 8：结果写回 R1，更新 PSW',
    micro: 'R1 ← ALU；PSW ← 标志位',
    detail: '12 写回 R1，同时根据结果更新 ZF、SF、OF、CF。一条指令执行完毕，CPU 回到取指。',
    active: ['alu', 'regs', 'psw', 'pc'],
    regs: { PC: '0x0102', IR: '0x2140', MAR: '0x0100', MDR: '0x0007', R1: '12', PSW: 'ZF=0, SF=0' },
  },
];

const REGS = ['PC', 'IR', 'MAR', 'MDR', 'R1', 'PSW'] as const;

function MicroOpLab() {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const runRef = useRef(0);
  const timerRef = useRef<number | null>(null);
  const max = MICRO_STEPS.length - 1;
  const step = MICRO_STEPS[index];

  const stop = useCallback(() => {
    runRef.current += 1;
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setPlaying(false);
  }, []);

  const reset = useCallback(() => {
    stop();
    setIndex(0);
  }, [stop]);

  const play = useCallback(() => {
    if (playing) {
      stop();
      return;
    }
    if (index >= max) setIndex(0);
    setPlaying(true);
  }, [playing, stop, index, max]);

  useEffect(() => {
    if (!playing) return;
    const runId = ++runRef.current;
    timerRef.current = window.setInterval(() => {
      if (runRef.current !== runId) return;
      setIndex((i) => {
        if (i >= max) {
          if (timerRef.current !== null) window.clearInterval(timerRef.current);
          timerRef.current = null;
          setPlaying(false);
          return i;
        }
        return i + 1;
      });
    }, 1500);
    return () => {
      if (timerRef.current !== null) window.clearInterval(timerRef.current);
      timerRef.current = null;
    };
  }, [playing, max]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="rounded-full bg-[#2F4A3C] px-3 py-1 text-sm font-semibold text-white">
          第 {index + 1} / {MICRO_STEPS.length} 步
        </span>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              stop();
              setIndex((i) => Math.max(0, i - 1));
            }}
            disabled={index === 0}
            className="inline-flex items-center gap-1 rounded-lg border border-[#D8D0C5] bg-white px-3 py-2 text-sm font-semibold text-[#4A443F] transition enabled:hover:bg-[#F3EFE8] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" /> 上一步
          </button>
          <button
            type="button"
            onClick={() => setIndex((i) => Math.min(max, i + 1))}
            disabled={index === max}
            className="inline-flex items-center gap-1 rounded-lg border border-[#D8D0C5] bg-white px-3 py-2 text-sm font-semibold text-[#4A443F] transition enabled:hover:bg-[#F3EFE8] disabled:cursor-not-allowed disabled:opacity-40"
          >
            下一步 <ChevronRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={play}
            className="inline-flex items-center gap-1 rounded-lg bg-[#6B8E78] px-3 py-2 text-sm font-semibold text-white transition hover:bg-[#5F816C]"
          >
            {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            {playing ? '暂停' : '自动播放'}
          </button>
          <button
            type="button"
            onClick={reset}
            className="inline-flex items-center gap-1 rounded-lg border border-[#D8D0C5] bg-white px-3 py-2 text-sm font-semibold text-[#4A443F] transition hover:bg-[#F3EFE8]"
          >
            <RotateCcw className="h-4 w-4" /> 重置
          </button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[#E8E1D6] bg-[#FAF8F5] p-4">
        <div className="min-w-[700px]">
          <DataPathSvg active={step.active} />
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="rounded-2xl border border-[#E8E1D6] bg-white p-5">
          <div className="text-sm font-bold tracking-wider text-[#8A6A45] uppercase">当前微操作</div>
          <h4 className="mt-2 font-serif-book text-xl font-bold text-[#2C2825]">{step.title}</h4>
          <div className="mt-3 rounded-lg bg-[#2F3A33] px-4 py-3 font-mono text-[15px] leading-relaxed text-[#F4F1E8]">
            {step.micro}
          </div>
          <p className={`mt-3 ${BODY}`}>{step.detail}</p>
        </div>
        <div className="rounded-2xl border border-[#E8E1D6] bg-[#FAF8F5] p-4">
          <div className="mb-3 text-sm font-bold tracking-wider text-[#6B6258] uppercase">寄存器实时状态</div>
          <div className="grid grid-cols-2 gap-2">
            {REGS.map((reg) => (
              <div key={reg} className="rounded-lg border border-[#E6DFD3] bg-white px-3 py-2">
                <div className="font-mono text-sm font-bold text-[#8A6A45]">{reg}</div>
                <div className="mt-0.5 font-mono text-sm font-semibold text-[#2C2825]">{step.regs[reg]}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

const STAGES = ['IF 取指', 'ID 译码', 'EX 执行', 'MEM 访存', 'WB 写回'];
const STAGE_STYLE = [
  'bg-[#EFF5F1] text-[#2F5D45] border-[#B8D0C1]',
  'bg-[#F1F6F2] text-[#2F5D45] border-[#C9DCCF]',
  'bg-[#FFF8EE] text-[#8A5A2B] border-[#E3C6A4]',
  'bg-[#F3EFE8] text-[#5C5348] border-[#D8D0C5]',
  'bg-[#E8EFEA] text-[#2F4A3C] border-[#AFC9B6]',
];

interface Instr {
  name: string;
  produces?: string;
  uses: string[];
  branch?: boolean;
}

interface Scenario {
  id: string;
  label: string;
  desc: string;
  instructions: Instr[];
}

const SCENARIOS: Scenario[] = [
  {
    id: 'independent',
    label: '无冒险：五条独立指令',
    desc: '五条指令互不依赖，流水线全速前进，理想情况下每个周期都有一条第 5 阶段完成。',
    instructions: [
      { name: 'I1 ADD R1,R2,R3', produces: 'R1', uses: ['R2', 'R3'] },
      { name: 'I2 SUB R4,R5,R6', produces: 'R4', uses: ['R5', 'R6'] },
      { name: 'I3 AND R7,R8,R9', produces: 'R7', uses: ['R8', 'R9'] },
      { name: 'I4 OR  R10,R11,R12', produces: 'R10', uses: ['R11', 'R12'] },
      { name: 'I5 XOR R13,R14,R15', produces: 'R13', uses: ['R14', 'R15'] },
    ],
  },
  {
    id: 'data',
    label: '数据冒险：下一条要用上一条的结果',
    desc: 'I2 在 ID 阶段要读 R1，但 I1 还没写回。无转发时必须让 I2 等 2 个周期（插入气泡），否则读到旧值。',
    instructions: [
      { name: 'I1 ADD R1,R2,R3', produces: 'R1', uses: ['R2', 'R3'] },
      { name: 'I2 SUB R4,R1,R5', produces: 'R4', uses: ['R1', 'R5'] },
      { name: 'I3 AND R6,R7,R8', produces: 'R6', uses: ['R7', 'R8'] },
      { name: 'I4 OR  R9,R10,R11', produces: 'R9', uses: ['R10', 'R11'] },
      { name: 'I5 XOR R12,R13,R14', produces: 'R12', uses: ['R13', 'R14'] },
    ],
  },
  {
    id: 'control',
    label: '控制冒险：分支指令改变 PC',
    desc: 'I2 是分支，要等 EX 阶段才知道跳不跳。若预测失败，紧跟其后的 I3、I4 已被取入，必须作废并插入 2 个气泡。下图用示意排程展示气泡如何占位；真实 CPU 会清空错误路径并改取跳转目标。',
    instructions: [
      { name: 'I1 ADD R1,R2,R3', produces: 'R1', uses: ['R2', 'R3'] },
      { name: 'I2 BNE R1,R2,LABEL', uses: ['R1', 'R2'], branch: true },
      { name: 'I3 ADD R4,R5,R6', produces: 'R4', uses: ['R5', 'R6'] },
      { name: 'I4 SUB R7,R8,R9', produces: 'R7', uses: ['R8', 'R9'] },
      { name: 'I5 OR  R10,R11,R12', produces: 'R10', uses: ['R11', 'R12'] },
    ],
  },
];

interface Schedule {
  starts: number[];
  cycles: number;
  ideal: number;
}

function buildSchedule(instructions: Instr[], stall: boolean): Schedule {
  const starts: number[] = [];
  for (let i = 0; i < instructions.length; i += 1) {
    let start = i === 0 ? 0 : starts[i - 1] + 1;
    if (stall) {
      for (let j = 0; j < i; j += 1) {
        const producer = instructions[j].produces;
        if (producer && instructions[i].uses.includes(producer)) {
          start = Math.max(start, starts[j] + 3);
        }
        if (instructions[j].branch) {
          start = Math.max(start, starts[j] + 3);
        }
      }
    }
    starts.push(start);
  }
  const cycles = Math.max(...starts) + 5;
  return { starts, cycles, ideal: instructions.length + 4 };
}

function PipelineLab() {
  const [scenarioId, setScenarioId] = useState('data');
  const [stall, setStall] = useState(true);
  const [cycle, setCycle] = useState(0);
  const [playing, setPlaying] = useState(false);
  const runRef = useRef(0);
  const timerRef = useRef<number | null>(null);

  const scenario = SCENARIOS.find((s) => s.id === scenarioId) ?? SCENARIOS[0];
  const schedule = useMemo(() => buildSchedule(scenario.instructions, stall), [scenario, stall]);
  const maxCycle = schedule.cycles - 1;

  const stop = useCallback(() => {
    runRef.current += 1;
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setPlaying(false);
  }, []);

  const reset = useCallback(() => {
    stop();
    setCycle(0);
  }, [stop]);

  useEffect(() => {
    setCycle(0);
    setPlaying(false);
  }, [scenarioId, stall]);

  const play = useCallback(() => {
    if (playing) {
      stop();
      return;
    }
    if (cycle >= maxCycle) setCycle(0);
    setPlaying(true);
  }, [playing, stop, cycle, maxCycle]);

  useEffect(() => {
    if (!playing) return;
    const runId = ++runRef.current;
    timerRef.current = window.setInterval(() => {
      if (runRef.current !== runId) return;
      setCycle((c) => {
        if (c >= maxCycle) {
          if (timerRef.current !== null) window.clearInterval(timerRef.current);
          timerRef.current = null;
          setPlaying(false);
          return c;
        }
        return c + 1;
      });
    }, 1100);
    return () => {
      if (timerRef.current !== null) window.clearInterval(timerRef.current);
      timerRef.current = null;
    };
  }, [playing, maxCycle]);

  const hazardCells = useMemo(() => {
    const set = new Set<string>();
    if (stall) return set;
    scenario.instructions.forEach((instr, i) => {
      for (let j = 0; j < i; j += 1) {
        const producer = scenario.instructions[j].produces;
        if (producer && instr.uses.includes(producer)) {
          const idCycle = schedule.starts[i] + 1;
          const wbCycle = schedule.starts[j] + 4;
          if (idCycle <= wbCycle) set.add(`${i}-${idCycle}`);
        }
      }
      if (scenario.instructions.slice(0, i).some((x) => x.branch)) {
        const branchAt = scenario.instructions.findIndex((x) => x.branch);
        if (i === branchAt + 1 || i === branchAt + 2) set.add(`${i}-${schedule.starts[i]}`);
      }
    });
    return set;
  }, [scenario, schedule, stall]);

  const flushRows = useMemo(() => {
    if (stall) return new Set<number>();
    const rows = new Set<number>();
    const branchAt = scenario.instructions.findIndex((instr) => instr.branch);
    if (branchAt >= 0) {
      rows.add(branchAt + 1);
      rows.add(branchAt + 2);
    }
    return rows;
  }, [scenario, stall]);

  const bubbles = schedule.cycles - schedule.ideal;
  const throughput = scenario.instructions.length / schedule.cycles;
  const speedup = (scenario.instructions.length * 5) / schedule.cycles;

  const active: string[] = [];
  scenario.instructions.forEach((instr, i) => {
    const stage = cycle - schedule.starts[i];
    if (stage >= 0 && stage < 5) active.push(`${instr.name} · ${STAGES[stage]}`);
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {SCENARIOS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setScenarioId(s.id)}
              className={`rounded-lg border px-3 py-2 text-sm font-semibold transition ${
                scenarioId === s.id
                  ? 'border-[#6B8E78] bg-[#EFF5F1] text-[#2F5D45]'
                  : 'border-[#D8D0C5] bg-white text-[#57534E] hover:bg-[#F3EFE8]'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setStall((v) => !v)}
          className={`rounded-full border px-4 py-2 text-sm font-bold transition ${
            stall
              ? 'border-[#6B8E78] bg-[#6B8E78] text-white'
              : 'border-[#C4925A] bg-[#FFF8EE] text-[#8A5A2B]'
          }`}
        >
          {stall ? '已插入气泡 Stall' : '未插气泡（观察冒险）'}
        </button>
      </div>

      <p className={`${BODY} rounded-xl border border-[#E8E1D6] bg-[#FAF8F5] px-4 py-3`}>{scenario.desc}</p>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              stop();
              setCycle((c) => Math.max(0, c - 1));
            }}
            disabled={cycle === 0}
            className="inline-flex items-center gap-1 rounded-lg border border-[#D8D0C5] bg-white px-3 py-2 text-sm font-semibold text-[#4A443F] transition enabled:hover:bg-[#F3EFE8] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" /> 上一周期
          </button>
          <button
            type="button"
            onClick={() => {
              stop();
              setCycle((c) => Math.min(maxCycle, c + 1));
            }}
            disabled={cycle === maxCycle}
            className="inline-flex items-center gap-1 rounded-lg border border-[#D8D0C5] bg-white px-3 py-2 text-sm font-semibold text-[#4A443F] transition enabled:hover:bg-[#F3EFE8] disabled:cursor-not-allowed disabled:opacity-40"
          >
            下一周期 <ChevronRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={play}
            className="inline-flex items-center gap-1 rounded-lg bg-[#6B8E78] px-3 py-2 text-sm font-semibold text-white transition hover:bg-[#5F816C]"
          >
            {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            {playing ? '暂停' : '自动播放'}
          </button>
          <button
            type="button"
            onClick={reset}
            className="inline-flex items-center gap-1 rounded-lg border border-[#D8D0C5] bg-white px-3 py-2 text-sm font-semibold text-[#4A443F] transition hover:bg-[#F3EFE8]"
          >
            <RotateCcw className="h-4 w-4" /> 重置
          </button>
        </div>
        <span className="rounded-full border border-[#D8D0C5] bg-white px-3 py-1 font-mono text-sm font-semibold text-[#57534E]">
          当前：第 {cycle + 1} 周期 / 共 {schedule.cycles} 周期
        </span>
      </div>

      <div className="rounded-2xl border border-[#E8E1D6] bg-[#FAF8F5] p-3">
        <div className="overflow-x-auto">
          <div className="min-w-[680px]">
            <div className="flex">
              <div className="w-40 shrink-0" />
              <div className="flex flex-1">
                {Array.from({ length: schedule.cycles }, (_, c) => (
                  <div
                    key={c}
                    className={`w-11 shrink-0 border-b-2 pb-1 text-center font-mono text-sm ${
                      c === cycle ? 'border-[#C4925A] font-bold text-[#8A5A2B]' : 'border-transparent text-[#9C948B]'
                    }`}
                  >
                    {c}
                  </div>
                ))}
              </div>
            </div>

            {scenario.instructions.map((instr, i) => {
              const start = schedule.starts[i];
              const flushed = flushRows.has(i);
              return (
                <div key={instr.name} className="flex items-stretch">
                  <div
                    className={`flex w-40 shrink-0 items-center pr-2 text-sm font-medium ${
                      flushed ? 'text-[#B45309] line-through' : 'text-[#4A443F]'
                    }`}
                  >
                    {instr.name}
                  </div>
                  <div className="flex flex-1">
                    {Array.from({ length: schedule.cycles }, (_, c) => {
                      const stage = c - start;
                      const inStage = stage >= 0 && stage < 5;
                      const isHazard = hazardCells.has(`${i}-${c}`);
                      const isCurrent = c === cycle;
                      return (
                        <div key={c} className="w-11 shrink-0 px-0.5 py-0.5">
                          <div
                            className={`flex h-9 items-center justify-center rounded-md border text-[11px] font-bold ${
                              inStage
                                ? STAGE_STYLE[stage]
                                : 'border-transparent bg-transparent text-transparent'
                            } ${isHazard ? 'ring-2 ring-[#B45309] ring-offset-1' : ''} ${
                              isCurrent ? 'brightness-[0.97]' : ''
                            }`}
                            title={
                              inStage
                                ? `${instr.name} 在 ${STAGES[stage]}${isHazard ? '（冒险：读到了旧值）' : ''}`
                                : undefined
                            }
                          >
                            {inStage ? STAGES[stage].slice(0, 2) : '·'}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-4 border-t border-[#E6DFD3] pt-3 text-sm text-[#6B6258]">
          <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded border border-[#B8D0C1] bg-[#EFF5F1]" />IF 取指</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded border border-[#C9DCCF] bg-[#F1F6F2]" />ID 译码</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded border border-[#E3C6A4] bg-[#FFF8EE]" />EX 执行</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded border border-[#D8D0C5] bg-[#F3EFE8]" />MEM 访存</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded border border-[#AFC9B6] bg-[#E8EFEA]" />WB 写回</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded border-2 border-[#B45309] bg-white" />冒险冲突</span>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-[#E8E1D6] bg-white p-4">
          <div className="text-sm text-[#8C837A]">本周期的流水线</div>
          <div className="mt-1 space-y-1 text-sm font-medium text-[#2C2825]">
            {active.length ? active.map((a) => <div key={a}>{a}</div>) : <div className="text-[#8A5A2B]">本周期全是气泡（停顿）</div>}
          </div>
        </div>
        <div className="rounded-xl border border-[#E8E1D6] bg-white p-4">
          <div className="text-sm text-[#8C837A]">气泡与周期</div>
          <div className="mt-1 font-mono text-lg font-bold text-[#2C2825]">
            {schedule.cycles} 周期 <span className="text-sm font-normal text-[#78716C]">（理想 {schedule.ideal}）</span>
          </div>
          <div className="text-sm text-[#8A5A2B]">插入气泡 {Math.max(0, bubbles)} 个</div>
        </div>
        <div className="rounded-xl border border-[#E8E1D6] bg-white p-4">
          <div className="text-sm text-[#8C837A]">吞吐率 / 加速比</div>
          <div className="mt-1 font-mono text-lg font-bold text-[#2C2825]">{throughput.toFixed(2)} 条/周期</div>
          <div className="text-sm text-[#4F7F63]">相对串行约 {speedup.toFixed(2)}×</div>
        </div>
      </div>
    </div>
  );
}

export function CpuPipelineNote() {
  return (
    <article className="space-y-10">
      <header className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center rounded-full border border-[#E6DFD3] bg-[#FAF8F5] px-3 py-1 text-sm font-semibold tracking-wide text-[#57534E]">
            CO.04 · 指令系统与 CPU
          </span>
          <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-sm font-semibold tracking-wide text-amber-800">
            计算机组成原理
          </span>
          <span className="text-sm text-[#78716C]">阅读约 24 分钟</span>
        </div>
        <h1 className="font-serif-book text-3xl font-bold tracking-tight text-[#2C2825] sm:text-4xl">
          CPU 大脑内部构造：关键寄存器、指令周期与流水线实验室
        </h1>
        <p className="max-w-4xl text-[15px] leading-relaxed text-[#57534E]">
          CPU 里没有魔法，只有寄存器、总线和 ALU 按节拍接力。看懂 PC、IR、MAR、MDR、PSW，
          你就看懂了操作系统进程切换时到底保存了什么；看懂流水线，你就明白“吞吐率”从哪来。
        </p>
      </header>

      <section className="space-y-6">
        <div className={CARD}>
          <div className="mb-4 flex items-center gap-2">
            <Cpu className="h-5 w-5 text-amber-700" />
            <h2 className={KICKER}>五个核心寄存器：CPU 的“工作台便签”</h2>
          </div>
          <div className={`space-y-4 ${BODY}`}>
            <p>
              把 CPU 想成一个忙碌的厨师。他不可能把所有信息都记在脑子里，于是手边贴了五张便签：
            </p>
            <ul className="ml-1 list-disc space-y-2 pl-5">
              <li>
                <strong>PC（程序计数器）：</strong>“下一道菜是几号单？”存放下一条指令的地址。
                顺序执行时自动加一（或加指令长度），遇到跳转就被改写。
              </li>
              <li>
                <strong>IR（指令寄存器）：</strong>“当前这张单写的是什么？”存放正在执行的指令本身，供控制器译码。
              </li>
              <li>
                <strong>MAR（存储器地址寄存器）：</strong>“要去几号柜子拿东西？”存放要访问的主存地址，直接连接地址总线。
              </li>
              <li>
                <strong>MDR（存储器数据寄存器）：</strong>“柜子里拿出来的东西放这。”存放从主存读出或要写入的数据，连接数据总线。
              </li>
              <li>
                <strong>PSW（程序状态字）：</strong>“现在是什么状态？”存放 ZF、SF、OF、CF 等标志位，以及中断允许位、特权级等。
              </li>
            </ul>
            <p>
              <strong>与操作系统的衔接：</strong>进程切换时，OS 要把当前进程的“现场”保存到 PCB，
              保存的正是 <strong>PC、PSW、通用寄存器、栈指针</strong> 这些内容；切回来时再恢复。
              所谓“上下文切换”，本质上就是把这五张便签换一套。
            </p>
            <p className="rounded-xl border border-[#DCE6DE] bg-[#F4F7F3] px-4 py-3">
              <strong>一句话记忆：</strong>PC 记“去哪”，IR 记“做什么”，MAR 记“访问谁”，MDR 记“拿到啥”，
              PSW 记“什么状态”。取指就是 PC→MAR→主存→MDR→IR 的接力。
            </p>
          </div>

          <div className="mt-5 overflow-x-auto rounded-2xl border border-[#E8E2D9] bg-white p-5">
            <div className="min-w-[700px]">
              <DataPathSvg active={[]} />
            </div>
          </div>
        </div>

        <div className={CARD}>
          <div className="mb-4 flex items-center gap-2">
            <Workflow className="h-5 w-5 text-amber-700" />
            <h2 className={KICKER}>指令周期：取指 → 间址 → 执行 → 中断</h2>
          </div>
          <div className={`space-y-4 ${BODY}`}>
            <p>
              一条指令从生到死，通常经历四个阶段。<strong>取指</strong>是所有指令都要走的公共流程：
              PC 给出地址，主存交出指令，送进 IR，PC 自增。
            </p>
            <ul className="ml-1 list-disc space-y-2 pl-5">
              <li>
                <strong>取指周期：</strong>PC→MAR→主存→MDR→IR。取完后控制器开始译码。
              </li>
              <li>
                <strong>间址周期：</strong>如果指令的操作数是“地址的地址”（间接寻址），还要再访存一次，把真正的操作数地址取回来。
                不是所有指令都有这一阶段。
              </li>
              <li>
                <strong>执行周期：</strong>ALU 运算、访存读写、跳转改 PC 等真正产生结果的动作。
              </li>
              <li>
                <strong>中断周期：</strong>一条指令执行完，CPU 检查是否有中断请求。有的话保存 PC/PSW、关中断、跳转到中断服务程序。
                这就是操作系统夺回 CPU 控制权的硬件入口。
              </li>
            </ul>
            <p>
              注意：<strong>中断周期发生在指令之间</strong>，不是每条指令都必须有；但它的存在让 CPU 能响应外部事件，
              也是“用户态程序无法霸占 CPU”的根本原因。
            </p>
          </div>
        </div>

        <div className={CARD}>
          <div className="mb-4 flex items-center gap-2">
            <GitBranch className="h-5 w-5 text-amber-700" />
            <h2 className={KICKER}>指令流水线：让五道工序同时开工</h2>
          </div>
          <div className={`space-y-4 ${BODY}`}>
            <p>
              如果 CPU 执行完一条指令才取下一条，取指、译码、执行会轮流空闲。流水线就像工厂装配线：
              第 1 条指令在译码时，第 2 条指令已经在取指；第 1 条在执行时，第 2 条在译码，第 3 条在取指……
              同一时刻，五个阶段都有活干。
            </p>
            <p>
              设流水线有 <strong>k</strong> 级，每级耗时 Δt，执行 <strong>n</strong> 条指令。
              第 1 条要 k 个周期才走完，之后每个周期完成一条，所以总周期数：
            </p>
            <div className="rounded-xl border border-[#E3C6A4] bg-[#FFF8EE] px-4 py-3 font-mono text-[15px] leading-relaxed text-[#7A4A25]">
              T = (k + n − 1) × Δt　　吞吐率 = n ÷ T　　加速比 S = nk ÷ (k + n − 1)
            </div>
            <p>
              <strong>手算例题：</strong>五级流水线，k = 5，执行 n = 100 条指令。
              总周期 = 5 + 100 − 1 = 104；若串行要 500 个周期，加速比 = 500 ÷ 104 ≈ <strong>4.81</strong>。
              当 n 很大时，S 趋近于 k = 5，但永远达不到 5，因为要扣掉“装满流水线”的 4 个周期。
            </p>
            <p>
              流水线并不是免费的午餐，它引入三类<strong>冒险（Hazard）</strong>：
            </p>
            <ul className="ml-1 list-disc space-y-2 pl-5">
              <li>
                <strong>结构冒险：</strong>两条指令同时抢同一个硬件，比如同时访问同一个存储器。解决办法是分开指令 Cache 和数据 Cache，或加停顿。
              </li>
              <li>
                <strong>数据冒险：</strong>后一条指令要用前一条还没写回的结果。解决办法是<strong>转发（Forwarding）</strong>把结果提前送过去，或插入<strong>气泡（Stall）</strong>等待。
              </li>
              <li>
                <strong>控制冒险：</strong>分支指令改变 PC，后面已经取入的指令可能作废。解决办法是分支预测、延迟槽，预测失败就清空流水线。
              </li>
            </ul>
            <p>
              下面的实验室把五级流水线画成时空图。切换场景、切换“是否插气泡”，再逐周期播放，
              你会看到气泡如何把后面的指令整体推后，以及冒险到底发生在哪一格。
            </p>
          </div>
        </div>

        <div className={CARD}>
          <div className="mb-4 flex items-center gap-2">
            <Cpu className="h-5 w-5 text-amber-700" />
            <h2 className={KICKER}>实验室一：单条指令的微操作数据流动</h2>
          </div>
          <div className={`mb-5 ${BODY}`}>
            <p>
              以 <span className="font-mono text-sm">ADD R1, [0x0100]</span> 为例，逐步观察 PC、MAR、MDR、IR、ALU、PSW
              如何接力。橙色高亮就是本步正在工作的部件。
            </p>
          </div>
          <MicroOpLab />
        </div>

        <div className={CARD}>
          <div className="mb-4 flex items-center gap-2">
            <GitBranch className="h-5 w-5 text-amber-700" />
            <h2 className={KICKER}>实验室二：五级流水线时空图与气泡 Stall</h2>
          </div>
          <div className={`mb-5 ${BODY}`}>
            <p>
              先在“数据冒险”场景下关闭气泡，看 I2 的 ID 阶段（红框）如何提前读取旧值；
              再打开气泡，观察总周期从 9 变成 11。最后切到“控制冒险”，看分支后的两条指令被标红作废。
            </p>
          </div>
          <PipelineLab />
        </div>
      </section>
    </article>
  );
}

export default CpuPipelineNote;
