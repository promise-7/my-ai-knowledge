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
    detail: '把指令地址送入地址寄存器。PC 只是片内指针，必须经 MAR 才能驱动地址总线。',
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
    detail: '指令进入指令寄存器 IR，控制器由此获得操作码与地址字段。PC 自动加 2 指向下一条指令。',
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
            CO.04 · 中央处理器
          </span>
          <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-sm font-semibold tracking-wide text-amber-800">
            计算机组成原理
          </span>
          <span className="text-sm text-[#78716C]">阅读约 28 分钟</span>
        </div>
        <h1 className="font-serif-book text-3xl font-bold tracking-tight text-[#2C2825] sm:text-4xl">
          CPU 数据通路与指令流水线：微操作序列、TP / S / E 推导与三类冒险
        </h1>
        <p className="max-w-4xl text-[15px] leading-relaxed text-[#57534E]">
          本篇给出 CPU 的寄存器组织与数据通路、取指 / 间址 / 执行 / 中断四阶段的逐拍微操作，
          推导流水线<strong>吞吐率 TP、加速比 S、效率 E</strong> 的完整公式，
          并对结构冒险、数据冒险、控制冒险给出硬件级解决方案与舍入例题。
        </p>
      </header>

      <section className="space-y-6">
        <div className="rounded-2xl border border-[#E3C6A4] bg-[#FFF8EE] p-5">
          <div className="flex items-center gap-2 text-sm font-bold tracking-wider text-[#8A5A2B] uppercase">
            <Workflow className="h-4 w-4" /> 直觉破冰（仅此一段类比）
          </div>
          <p className="mt-2 text-[15px] leading-relaxed text-[#7A4A25]">
            流水线可以类比为一条分工明确的装配线：每道工序只做一件事，工件依次通过各工位。
            单件产品的完成时间并没有缩短，但单位时间内产出的数量成倍增加——
            这正是流水线提高<strong>吞吐率</strong>而不降低<strong>单条指令延迟</strong>的本质。
          </p>
        </div>

        <div className={CARD}>
          <div className="mb-4 flex items-center gap-2">
            <Cpu className="h-5 w-5 text-amber-700" />
            <h2 className={KICKER}>模块 1 · 核心概念与严谨定义</h2>
          </div>
          <div className={`space-y-4 ${BODY}`}>
            <p>
              <strong>中央处理器（CPU）</strong>由<strong>运算器</strong>与<strong>控制器</strong>构成，
              前者完成算术逻辑运算，后者产生时序与控制信号。二者通过
              <strong>数据通路（Datapath）</strong>连接——数据通路指寄存器之间、
              寄存器与 ALU 之间传送数据的物理路径及其控制门电路。
            </p>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[800px] border-collapse text-left text-[15px]">
                <thead>
                  <tr className="border-b border-[#DCD4C8] text-sm text-[#6B6258]">
                    <th className="py-2.5 pr-4 font-semibold">寄存器</th>
                    <th className="py-2.5 pr-4 font-semibold">全称</th>
                    <th className="py-2.5 pr-4 font-semibold">位宽与作用</th>
                    <th className="py-2.5 font-semibold">是否程序员可见</th>
                  </tr>
                </thead>
                <tbody className="text-[#4A443F]">
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-mono font-semibold">PC</td>
                    <td className="py-3 pr-4">Program Counter</td>
                    <td className="py-3 pr-4">与地址线同宽，存放下一条指令地址</td>
                    <td className="py-3">转移指令可读，一般不可直接写</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-mono font-semibold">IR</td>
                    <td className="py-3 pr-4">Instruction Register</td>
                    <td className="py-3 pr-4">与指令字长同宽，暂存当前指令</td>
                    <td className="py-3">不可见</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-mono font-semibold">MAR</td>
                    <td className="py-3 pr-4">Memory Address Register</td>
                    <td className="py-3 pr-4">驱动地址总线，决定访存地址</td>
                    <td className="py-3">不可见</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-mono font-semibold">MDR</td>
                    <td className="py-3 pr-4">Memory Data Register</td>
                    <td className="py-3 pr-4">连接数据总线，暂存读出或待写数据</td>
                    <td className="py-3">不可见</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-mono font-semibold">PSW</td>
                    <td className="py-3 pr-4">Program Status Word</td>
                    <td className="py-3 pr-4">ZF / SF / OF / CF 等条件码与中断位</td>
                    <td className="py-3">条件转移指令间接读取</td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-mono font-semibold">R0–Rn</td>
                    <td className="py-3 pr-4">General Registers</td>
                    <td className="py-3 pr-4">通用操作数与地址暂存，支持双端口读</td>
                    <td className="py-3">完全可见</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <h3 className="pt-2 font-serif-book text-xl font-bold text-[#2C2825]">指令周期的四个阶段与逐拍微操作</h3>
            <p>
              一条指令的完整执行分为<strong>取指周期（IF）、间址周期（IND）、执行周期（EX）、中断周期（INT）</strong>。
              前两者对所有指令基本一致，执行周期因指令而异，中断周期只在响应中断时插入。
              设指令字长 16 位、按字节编址，微操作序列如下（T 为节拍）：
            </p>
            <div className="overflow-x-auto rounded-xl border border-[#DCE6DE] bg-[#F4F7F3] p-4">
              <pre className="whitespace-pre-wrap font-mono text-[15px] leading-relaxed text-[#2F5D45]">
{`① 取指周期 IF（公共）
   T0:  (PC) → MAR                 送指令地址
   T1:  M(MAR) → MDR, 读命令        主存读出指令码
   T2:  (MDR) → IR, (PC) + 2 → PC  指令入 IR，PC 自增

② 间址周期 IND（仅间接寻址）
   T3:  (IR[addr]) → MAR           送形式地址
   T4:  M(MAR) → MDR               读出有效地址
   T5:  (MDR) → IR[addr]           回填有效地址

③ 执行周期 EX（以 ADD R1,[addr] 为例）
   T6:  (IR[addr]) → MAR           送操作数地址
   T7:  M(MAR) → MDR               读出操作数
   T8:  (R1) + (MDR) → ALU → R1    运算并写回
   T9:  ALU 状态 → PSW             更新 ZF / SF / OF / CF

④ 中断周期 INT（仅响应中断时）
   T10: 关中断；SP − 1 → SP        屏蔽新中断，栈指针下移
   T11: (PC) → M(SP)，(PSW) → M(SP) 断点与状态入栈
   T12: 中断向量地址 → PC          转入服务程序`}
              </pre>
            </div>
            <p>
              <strong>关键点：</strong>取指与取数<strong>复用同一套 MAR / MDR 通路</strong>，
              硬件靠控制器在不同阶段发出的控制信号区分语义；
              PC 自增在取指末尾完成，因此“顺序执行”是数据通路的默认行为。
            </p>

            <h3 className="pt-2 font-serif-book text-xl font-bold text-[#2C2825]">流水线的分段与流水寄存器</h3>
            <p>
              <strong>指令流水线</strong>把一条指令的执行划分为 k 个功能段，每段由独立部件承担，
              段间用<strong>流水寄存器</strong>（IF/ID、ID/EX、EX/MEM、MEM/WB）暂存本段结果。
              经典五段流水线的功能划分是：
            </p>
            <ul className="ml-1 list-disc space-y-2 pl-5">
              <li><strong>IF（Instruction Fetch）</strong>：PC → MAR，从 I-Cache 取指令写入 IF/ID。</li>
              <li><strong>ID（Instruction Decode）</strong>：译码、读寄存器堆、生成立即数、判断分支。</li>
              <li><strong>EX（Execute）</strong>：ALU 运算、计算访存有效地址、计算分支目标。</li>
              <li><strong>MEM（Memory Access）</strong>：访问 D-Cache 读写数据。</li>
              <li><strong>WB（Write Back）</strong>：将结果写回寄存器堆。</li>
            </ul>
          </div>

          <div className="mt-5 overflow-x-auto rounded-2xl border border-[#E8E2D9] bg-white p-5">
            <div className="min-w-[720px]">
              <DataPathSvg active={[]} />
            </div>
          </div>
        </div>

        <div className={CARD}>
          <div className="mb-4 flex items-center gap-2">
            <Workflow className="h-5 w-5 text-amber-700" />
            <h2 className={KICKER}>模块 2 · 核心公式与数学推导</h2>
          </div>
          <div className={`space-y-4 ${BODY}`}>
            <p>
              设流水线共 k 段，各段耗时不等。为保证所有段在同一时钟下工作，
              <strong>时钟周期取最长段的时间加上流水寄存器延迟</strong>：
            </p>
            <div className="rounded-xl border border-[#E3C6A4] bg-[#FFF8EE] px-4 py-3 font-mono text-[15px] leading-relaxed text-[#7A4A25]">
              T = max(t₁, t₂, …, t_k) + t_reg
              <br />
              T_pipeline = (k + n − 1) · T　（n 条指令，k 段）
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[840px] border-collapse text-left text-[15px]">
                <thead>
                  <tr className="border-b border-[#DCD4C8] text-sm text-[#6B6258]">
                    <th className="py-2.5 pr-4 font-semibold">指标</th>
                    <th className="py-2.5 pr-4 font-semibold">表达式</th>
                    <th className="py-2.5 font-semibold">变量说明</th>
                  </tr>
                </thead>
                <tbody className="text-[#4A443F]">
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">时钟周期</td>
                    <td className="py-3 pr-4 font-mono text-sm">T = t_max + t_reg</td>
                    <td className="py-3">t_max 为最慢段耗时，t_reg 为段间寄存器建立与传输延迟</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">总执行时间</td>
                    <td className="py-3 pr-4 font-mono text-sm">(k + n − 1) · T</td>
                    <td className="py-3">填满流水需 k 个周期，之后每周期完成一条</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">吞吐率 TP</td>
                    <td className="py-3 pr-4 font-mono text-sm">n / [(k + n − 1)·T]</td>
                    <td className="py-3">单位时间完成的指令条数，极限为 1/T</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">加速比 S</td>
                    <td className="py-3 pr-4 font-mono text-sm">n·k·T / [(k + n − 1)·T] = nk / (k + n − 1)</td>
                    <td className="py-3">相对串行执行（每段依次占用 1 个 T）的倍数</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">效率 E</td>
                    <td className="py-3 pr-4 font-mono text-sm">n / (k + n − 1)</td>
                    <td className="py-3">流水线时空图中有效工作面积占矩形总面积的比例</td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-semibold">极限值</td>
                    <td className="py-3 pr-4 font-mono text-sm">S → k，E → 1，TP → 1/T</td>
                    <td className="py-3">n → ∞ 时成立；k 越大理论加速上限越高</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p>
              <strong>推导：</strong>串行执行 n 条指令需 n·k·T；流水执行时第 1 条占用 k 个周期，
              之后每周期流入一条，共 k + n − 1 个周期。二者相除即得 S，
              再除以 k 个并行段即得效率 E。当 n ≫ k 时 S ≈ k，说明
              <strong>加速比上限由段数决定，而不是由指令条数决定</strong>。
            </p>
            <p>
              <strong>不等长分段的修正：</strong>若各段时间不等且无法再细分，瓶颈段决定 T，
              其余段在每周期内空闲，此时实际效率进一步下降为
              <em>Σtᵢ / (k · t_max)</em>。工程上通过细分瓶颈段或重复设置瓶颈段部件来提升 E。
            </p>
          </div>
        </div>

        <div className={CARD}>
          <div className="mb-4 flex items-center gap-2">
            <GitBranch className="h-5 w-5 text-amber-700" />
            <h2 className={KICKER}>模块 3 · 易混概念深度对比</h2>
          </div>
          <div className={`space-y-5 ${BODY}`}>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] border-collapse text-left text-[15px]">
                <thead>
                  <tr className="border-b border-[#DCD4C8] text-sm text-[#6B6258]">
                    <th className="py-2.5 pr-4 font-semibold">冒险类型</th>
                    <th className="py-2.5 pr-4 font-semibold">成因</th>
                    <th className="py-2.5 pr-4 font-semibold">典型场景</th>
                    <th className="py-2.5 font-semibold">硬件解决方案</th>
                  </tr>
                </thead>
                <tbody className="text-[#4A443F]">
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">结构冒险</td>
                    <td className="py-3 pr-4">多条指令在同一周期争用同一硬件资源</td>
                    <td className="py-3 pr-4">IF 与 MEM 同时访问同一存储器；寄存器堆写端口不足</td>
                    <td className="py-3">指令 / 数据 Cache 分离（哈佛化）、多端口寄存器堆、增加存储体、停顿</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">数据冒险</td>
                    <td className="py-3 pr-4">后一条指令在前一条写回前读取同一寄存器</td>
                    <td className="py-3 pr-4">RAW（先写后读）最常见；WAR / WAW 见于乱序执行</td>
                    <td className="py-3">转发 / 旁路（Forwarding / Bypass）、插气泡停顿、编译器指令调度、寄存器重命名</td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-semibold">控制冒险</td>
                    <td className="py-3 pr-4">分支结果未定，已取的后续指令可能无效</td>
                    <td className="py-3 pr-4">条件转移、无条件跳转、异常与中断</td>
                    <td className="py-3">静态预测、动态预测（BTB + 2 位饱和计数器）、延迟槽、尽早计算分支目标</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-left text-[15px]">
                <thead>
                  <tr className="border-b border-[#DCD4C8] text-sm text-[#6B6258]">
                    <th className="py-2.5 pr-4 font-semibold">维度</th>
                    <th className="py-2.5 pr-4 font-semibold">转发（Forwarding）</th>
                    <th className="py-2.5 font-semibold">停顿（Stall / 气泡）</th>
                  </tr>
                </thead>
                <tbody className="text-[#4A443F]">
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">原理</td>
                    <td className="py-3 pr-4">把 EX/MEM 或 MEM/WB 的结果直接旁路到 ALU 输入端</td>
                    <td className="py-3 pr-4">冻结 PC 与 IF/ID，向流水线插入空操作</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">代价</td>
                    <td className="py-3 pr-4">增加多路选择器与旁路总线，几乎不损失周期</td>
                    <td className="py-3 pr-4">每个气泡损失 1 个周期，直接降低 IPC</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">无法解决的情形</td>
                    <td className="py-3 pr-4">load-use：数据在 MEM 末尾才就绪，仍必须停 1 拍</td>
                    <td className="py-3 pr-4">可解决一切数据依赖，但性能代价最大</td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-semibold">优先级</td>
                    <td className="py-3 pr-4">首选：优先转发，不得已才停顿</td>
                    <td className="py-3">兜底：转发无法覆盖时才插入气泡</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-left text-[15px]">
                <thead>
                  <tr className="border-b border-[#DCD4C8] text-sm text-[#6B6258]">
                    <th className="py-2.5 pr-4 font-semibold">维度</th>
                    <th className="py-2.5 pr-4 font-semibold">静态分支预测</th>
                    <th className="py-2.5 font-semibold">动态分支预测</th>
                  </tr>
                </thead>
                <tbody className="text-[#4A443F]">
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">决策依据</td>
                    <td className="py-3 pr-4">编译期固定策略（总是跳 / 总是不跳 / 后向跳转预测跳）</td>
                    <td className="py-3 pr-4">运行期历史记录（BTB + 2 位饱和计数器 / 相关预测）</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">硬件开销</td>
                    <td className="py-3 pr-4">几乎为零，仅需预测位</td>
                    <td className="py-3">需要 BTB、历史表与更新逻辑</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">预测失败代价</td>
                    <td className="py-3 pr-4">清空流水，重取目标指令（通常 2~3 拍）</td>
                    <td className="py-3">同样需清空，但失败率显著更低</td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-semibold">适用场景</td>
                    <td className="py-3 pr-4">简单嵌入式核、教学模型机</td>
                    <td className="py-3">高性能通用处理器</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="rounded-xl border border-[#DCE6DE] bg-[#F4F7F3] px-4 py-3">
              <strong>易混点：</strong>流水线<strong>不缩短单条指令的延迟</strong>（仍是 k·T），
              它提高的是吞吐率；超流水线通过细分段数提高主频，但会放大冒险代价；
              超标量通过每周期发射多条指令提高 IPC，与流水线是两个正交维度。
            </p>
          </div>
        </div>

        <div className={CARD}>
          <div className="mb-4 flex items-center gap-2">
            <Workflow className="h-5 w-5 text-amber-700" />
            <h2 className={KICKER}>模块 4 · 典型计算例题与分步解析</h2>
          </div>
          <div className={`space-y-6 ${BODY}`}>
            <div>
              <h3 className="font-serif-book text-xl font-bold text-[#2C2825]">例题 1：五段流水线的时间、吞吐率与效率</h3>
              <p className="mt-2">
                某五段流水线各段耗时为 2 ns、3 ns、4 ns、2 ns、2 ns，流水寄存器延迟 0.5 ns。
                连续执行 <strong>100 条</strong>指令，求时钟周期、总时间、吞吐率、加速比与效率。
              </p>
              <div className="mt-3 rounded-xl border border-[#DCE6DE] bg-[#F4F7F3] p-4 font-mono text-[15px] leading-relaxed text-[#2F5D45]">
                T = max(2,3,4,2,2) + 0.5 = 4.5 ns
                <br />
                T_pipeline = (5 + 100 − 1) × 4.5 = 104 × 4.5 = 468 ns
                <br />
                串行时间 = 100 × 5 × 4.5 = 2250 ns
                <br />
                S = 2250 / 468 ≈ 4.81
                <br />
                TP = 100 / 468 ns ≈ 0.2137 条/ns = 213.7 MIPS
                <br />
                E = 100 / 104 ≈ 96.2%
              </div>
              <p className="mt-2 text-sm text-[#8A5A2B]">
                易错点：时钟周期必须取<strong>最长段</strong>，不能用各段平均；
                加速比与效率都用同一组 T 计算，T 会在比值中约去。
              </p>
            </div>

            <div>
              <h3 className="font-serif-book text-xl font-bold text-[#2C2825]">例题 2：load-use 冒险与气泡数</h3>
              <p className="mt-2">
                五段流水线中执行以下序列，其中 I2 依赖 I1 的 load 结果：
                <br />
                <span className="font-mono text-sm">I1: LW R1, 0(R2)</span>　
                <span className="font-mono text-sm">I2: ADD R3, R1, R4</span>
                <br />
                若仅用转发而不停顿，最早可在哪个阶段取得正确值？需要插入几个气泡？
              </p>
              <div className="mt-3 rounded-xl border border-[#DCE6DE] bg-[#F4F7F3] p-4 font-mono text-[15px] leading-relaxed text-[#2F5D45]">
                I1 的 load 数据在 MEM 末尾（第 4 段结束）才就绪
                <br />
                I2 的 EX 在第 3 段，需要该值 → 时间上不满足
                <br />
                转发路径：MEM/WB → EX 输入端
                <br />
                需插入 1 个气泡（1 个周期），使 I2 的 EX 推迟到第 4 段之后
                <br />
                含 1 个气泡时：总周期 = 5 + 3 − 1 + 1 = 8
              </div>
              <p className="mt-2 text-sm text-[#8A5A2B]">
                易错点：ALU 运算结果可在 EX 末尾转发（0 气泡），
                但 load 结果必须等到 MEM 末尾，因此 load-use 至少 1 个气泡；
                这是编译器做指令调度时要优先填满的间隙。
              </p>
            </div>

            <div>
              <h3 className="font-serif-book text-xl font-bold text-[#2C2825]">例题 3：分支预测准确率对 CPI 的影响</h3>
              <p className="mt-2">
                某五段流水线理想 CPI = 1，分支指令占 20%，预测失败时罚 2 个周期。
                (1) 预测准确率 90% 时的实际 CPI；(2) 若要把 CPI 控制在 1.2 以内，准确率至少多少？
              </p>
              <div className="mt-3 rounded-xl border border-[#DCE6DE] bg-[#F4F7F3] p-4 font-mono text-[15px] leading-relaxed text-[#2F5D45]">
                (1) 每条指令的平均罚拍 = 20% × 10% × 2 = 0.04
                <br />
                CPI = 1 + 0.04 = 1.04
                <br />
                (2) 1 + 0.2 × (1 − p) × 2 ≤ 1.2
                <br />
                0.4 × (1 − p) ≤ 0.2　⇒　1 − p ≤ 0.5　⇒　p ≥ 50%
              </div>
              <p className="mt-2 text-sm text-[#8A5A2B]">
                易错点：罚拍要乘“分支比例 × 失败率”，漏乘分支比例会高估损失；
                本题中准确率只需 50% 即可达标，说明分支比例小时预测精度压力并不大。
              </p>
            </div>
          </div>
        </div>

        <div className={CARD}>
          <div className="mb-4 flex items-center gap-2">
            <Cpu className="h-5 w-5 text-amber-700" />
            <h2 className={KICKER}>实验室一：单条指令的微操作与数据通路</h2>
          </div>
          <div className={`mb-5 ${BODY}`}>
            <p>
              逐拍观察 <span className="font-mono text-sm">ADD R1, [0x0100]</span> 的取指、译码与执行，
              橙色高亮表示本拍被驱动的寄存器与部件，右侧同步显示寄存器值。
            </p>
          </div>
          <MicroOpLab />
        </div>

        <div className={CARD}>
          <div className="mb-4 flex items-center gap-2">
            <GitBranch className="h-5 w-5 text-amber-700" />
            <h2 className={KICKER}>实验室二：流水线时空图与冒险代价</h2>
          </div>
          <div className={`mb-5 ${BODY}`}>
            <p>
              切换“无冒险 / 数据冒险 / 控制冒险”三种场景，对比开启与关闭停顿时的时空图：
              气泡以空白格表示，右上角给出总周期数与理想周期的差值。
            </p>
          </div>
          <PipelineLab />
        </div>
      </section>
    </article>
  );
}

export default CpuPipelineNote;
