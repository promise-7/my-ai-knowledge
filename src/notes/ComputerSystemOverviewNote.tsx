import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw, Cpu, Gauge, Lightbulb, Timer } from 'lucide-react';

const CARD = 'rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-6';
const KICKER = 'text-sm font-bold tracking-wider text-amber-800 uppercase';
const BODY = 'text-[15px] leading-relaxed text-[#4A443F]';

function VonNeumannSvg() {
  return (
    <svg viewBox="0 0 920 470" className="w-full" role="img" aria-label="冯·诺依曼五大部件与存储程序工作流">
      <defs>
        <marker id="co1Arrow" markerWidth="10" markerHeight="10" refX="8" refY="5" orient="auto">
          <path d="M0,0 L10,5 L0,10 z" fill="#7FA38D" />
        </marker>
        <marker id="co1ArrowAmber" markerWidth="10" markerHeight="10" refX="8" refY="5" orient="auto">
          <path d="M0,0 L10,5 L0,10 z" fill="#C4925A" />
        </marker>
      </defs>

      <rect x="24" y="24" width="360" height="422" rx="18" fill="#F4F7F3" stroke="#DCE6DE" />
      <text x="46" y="54" fontSize="14" fontWeight="700" fill="#5F7F6A">CPU 芯片内部（厨房后厨）</text>

      <rect x="52" y="76" width="304" height="76" rx="12" fill="#FFFFFF" stroke="#B8D0C1" strokeWidth="1.6" />
      <text x="70" y="104" fontSize="15" fontWeight="700" fill="#2F5D45">控制器（主厨的大脑）</text>
      <text x="70" y="128" fontSize="12" fill="#4A5D52">取指令 · 译码 · 发控制信号 · PC 自增</text>

      <rect x="52" y="176" width="304" height="86" rx="12" fill="#FFFFFF" stroke="#B8D0C1" strokeWidth="1.6" />
      <text x="70" y="204" fontSize="15" fontWeight="700" fill="#2F5D45">运算器 ALU（主厨的双手）</text>
      <text x="70" y="228" fontSize="12" fill="#4A5D52">算术运算 + − × ÷ · 逻辑与或非 · 暂存 ACC</text>

      <rect x="52" y="284" width="304" height="66" rx="12" fill="#FFF8EE" stroke="#D9B88F" strokeWidth="1.4" />
      <text x="70" y="310" fontSize="14" fontWeight="700" fill="#8A5A2B">寄存器组</text>
      <text x="70" y="332" fontSize="12" fill="#7A633F">PC / IR / MAR / MDR / PSW / 通用寄存器</text>

      <rect x="52" y="370" width="304" height="56" rx="12" fill="#F3EFE8" stroke="#D8D0C5" />
      <text x="70" y="394" fontSize="13" fontWeight="700" fill="#4A443F">片内总线</text>
      <text x="70" y="414" fontSize="12" fill="#57534E">部件之间搬运地址、数据与控制信号</text>

      <rect x="428" y="96" width="212" height="112" rx="14" fill="#EFF5F1" stroke="#B8D0C1" strokeWidth="1.6" />
      <text x="448" y="126" fontSize="15" fontWeight="700" fill="#2F5D45">存储器（冰箱 / 储物柜）</text>
      <text x="448" y="150" fontSize="12" fill="#4A5D52">按地址存取程序与数据</text>
      <text x="448" y="172" fontSize="12" fill="#4A5D52">指令和数据长得一样，都是 0/1</text>
      <text x="448" y="194" fontSize="12" fill="#4A5D52">靠“取指阶段”区分二者</text>

      <rect x="428" y="278" width="212" height="92" rx="14" fill="#FAF1E6" stroke="#E3C6A4" strokeWidth="1.6" />
      <text x="448" y="306" fontSize="15" fontWeight="700" fill="#7A4A25">输入设备（点菜口）</text>
      <text x="448" y="328" fontSize="12" fill="#7A633F">键盘 / 鼠标 / 摄像头 / 网卡</text>
      <text x="448" y="350" fontSize="12" fill="#7A633F">把外界信息变成二进制电信号</text>

      <rect x="428" y="392" width="212" height="54" rx="14" fill="#FAF1E6" stroke="#E3C6A4" strokeWidth="1.6" />
      <text x="448" y="416" fontSize="15" fontWeight="700" fill="#7A4A25">输出设备（上菜口）</text>
      <text x="448" y="436" fontSize="12" fill="#7A633F">显示器 / 打印机 / 音响 / 网卡</text>

      <rect x="700" y="150" width="190" height="170" rx="14" fill="#FDFBF7" stroke="#D8D0C5" strokeWidth="1.6" />
      <text x="720" y="180" fontSize="15" fontWeight="700" fill="#4A443F">存储程序工作流</text>
      <text x="720" y="208" fontSize="12" fill="#57534E">① 程序与数据预先存入</text>
      <text x="720" y="232" fontSize="12" fill="#57534E">② PC 指向第一条指令</text>
      <text x="720" y="256" fontSize="12" fill="#57534E">③ 取指 → 译码 → 执行</text>
      <text x="720" y="280" fontSize="12" fill="#57534E">④ 结果写回，PC 继续</text>
      <text x="720" y="304" fontSize="12" fill="#8A5A2B">⑤ 顺序执行，遇跳转改 PC</text>

      <path d="M 356 114 L 424 140" fill="none" stroke="#7FA38D" strokeWidth="2.4" markerEnd="url(#co1Arrow)" />
      <path d="M 424 178 L 360 200" fill="none" stroke="#C4925A" strokeWidth="2.4" markerEnd="url(#co1ArrowAmber)" />
      <path d="M 356 216 L 424 320" fill="none" stroke="#7FA38D" strokeWidth="2.4" markerEnd="url(#co1Arrow)" />
      <path d="M 424 348 L 360 246" fill="none" stroke="#C4925A" strokeWidth="2.4" markerEnd="url(#co1ArrowAmber)" />
      <path d="M 528 278 L 528 212" fill="none" stroke="#7FA38D" strokeWidth="2.4" markerEnd="url(#co1Arrow)" />
      <path d="M 600 392 L 600 374" fill="none" stroke="#C4925A" strokeWidth="2.4" markerEnd="url(#co1ArrowAmber)" />
      <text x="366" y="100" fontSize="12" fill="#4F7A63">地址 / 控制</text>
      <text x="366" y="178" fontSize="12" fill="#A65E35">指令 / 数据</text>
      <text x="366" y="300" fontSize="12" fill="#4F7A63">输入数据</text>
      <text x="366" y="258" fontSize="12" fill="#A65E35">输出结果</text>
    </svg>
  );
}

interface CycleStep {
  phase: string;
  title: string;
  detail: string;
  regs: { PC: string; IR: string; MAR: string; MDR: string; R1: string; PSW: string };
  active: string[];
  note: string;
}

const CYCLE_STEPS: CycleStep[] = [
  {
    phase: '准备',
    title: '程序已装入内存，PC 指向第一条指令',
    detail:
      '执行前，程序和数据都已被装入主存。PC（程序计数器）保存下一条要执行指令的地址 0x0100，CPU 从这一刻开始“照单做菜”。',
    regs: { PC: '0x0100', IR: '—', MAR: '—', MDR: '—', R1: '5', PSW: 'ZF=0' },
    active: ['PC'],
    note: '冯·诺依曼机的核心：指令和数据都放在同一个存储器里。',
  },
  {
    phase: '取指 T0',
    title: 'PC → MAR：把“下一条指令在哪”送到地址寄存器',
    detail:
      '控制器把 PC 的值 0x0100 送进 MAR（存储器地址寄存器）。MAR 连着地址总线，相当于把“取 0x0100 号柜子”的地址牌递给存储器。',
    regs: { PC: '0x0100', IR: '—', MAR: '0x0100', MDR: '—', R1: '5', PSW: 'ZF=0' },
    active: ['PC', 'MAR'],
    note: 'PC 本身不直接连主存，必须经过 MAR 才能给出地址。',
  },
  {
    phase: '取指 T1',
    title: 'M[MAR] → MDR：主存把指令内容交出来',
    detail:
      '存储器按 MAR 给出的地址读出内容，经数据总线送进 MDR（存储器数据寄存器）。此时 MDR 里是一条二进制指令码，但 CPU 还不知道它是什么意思。',
    regs: { PC: '0x0100', IR: '—', MAR: '0x0100', MDR: '0x2140', R1: '5', PSW: 'ZF=0' },
    active: ['MAR', 'MDR'],
    note: '读存储器需要几十纳秒，这就是为什么后面要加 Cache。',
  },
  {
    phase: '取指 T2',
    title: 'MDR → IR，同时 PC + 2',
    detail:
      '指令码从 MDR 送进 IR（指令寄存器），控制器终于“拿到菜谱”。同时 PC 自动加 2（假设指令长 16 位），指向下一条指令 0x0102。',
    regs: { PC: '0x0102', IR: '0x2140', MAR: '0x0100', MDR: '0x2140', R1: '5', PSW: 'ZF=0' },
    active: ['PC', 'IR'],
    note: 'PC 自增发生在取指阶段，所以顺序执行是硬件的默认行为。',
  },
  {
    phase: '译码',
    title: '控制器拆开 IR：这是一条“ADD R1, [0x0100]”',
    detail:
      '控制器把指令拆成操作码和操作数字段：操作码 ADD 表示加法，源操作数是内存地址 0x0100，目的操作数是寄存器 R1。它随即发出对应的控制信号。',
    regs: { PC: '0x0102', IR: '0x2140', MAR: '0x0100', MDR: '0x2140', R1: '5', PSW: 'ZF=0' },
    active: ['IR', '控制信号'],
    note: '译码的结果决定“接下来让哪些部件动起来”。',
  },
  {
    phase: '执行 T0',
    title: '地址字段 → MAR：准备读取操作数',
    detail:
      '指令要求从内存 0x0100 取操作数，于是控制器把该地址送进 MAR。注意：取指和取操作数都走 MAR/MDR，只是目的不同。',
    regs: { PC: '0x0102', IR: '0x2140', MAR: '0x0100', MDR: '0x2140', R1: '5', PSW: 'ZF=0' },
    active: ['MAR', 'IR'],
    note: '这就是“间址/访存”阶段，指令周期并不总是只有取指和执行。',
  },
  {
    phase: '访存',
    title: 'M[MAR] → MDR：读出操作数 7',
    detail:
      '主存把地址 0x0100 单元里的数据 7 送进 MDR。此时 MDR 里不再是指令，而是参与运算的数值。',
    regs: { PC: '0x0102', IR: '0x2140', MAR: '0x0100', MDR: '0x0007', R1: '5', PSW: 'ZF=0' },
    active: ['MAR', 'MDR'],
    note: '同一个地址既可能存指令也可能存数据，全靠 CPU 处于哪个阶段来解释。',
  },
  {
    phase: '执行 T1',
    title: 'ALU 计算 R1 + MDR = 5 + 7',
    detail:
      '运算器把 R1 的 5 与 MDR 的 7 相加，得到 12。ALU 同时根据结果更新 PSW 里的标志位（ZF 是否为零、SF 符号、CF 进位等）。',
    regs: { PC: '0x0102', IR: '0x2140', MAR: '0x0100', MDR: '0x0007', R1: '12', PSW: 'ZF=0, SF=0' },
    active: ['运算器', 'PSW'],
    note: '分支指令后面就是靠 PSW 的标志位决定跳不跳。',
  },
  {
    phase: '写回',
    title: '结果写回 R1，一条指令执行完毕',
    detail:
      '12 被写回 R1，指令正式退休。PC 已经是 0x0102，CPU 回到取指阶段，开始下一条指令。整条指令周期周而复始。',
    regs: { PC: '0x0102', IR: '0x2140', MAR: '0x0100', MDR: '0x0007', R1: '12', PSW: 'ZF=0, SF=0' },
    active: ['R1', 'PC'],
    note: '一条指令可能要访问多次主存；流水线就是让多条指令的不同阶段重叠。',
  },
];

const REG_ORDER = ['PC', 'IR', 'MAR', 'MDR', 'R1', 'PSW'] as const;

function InstructionCycleLab() {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const runRef = useRef(0);
  const timerRef = useRef<number | null>(null);
  const max = CYCLE_STEPS.length - 1;
  const step = CYCLE_STEPS[index];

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

  const next = useCallback(() => {
    setIndex((i) => Math.min(max, i + 1));
  }, [max]);

  const prev = useCallback(() => {
    stop();
    setIndex((i) => Math.max(0, i - 1));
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
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-[#2F4A3C] px-3 py-1 text-sm font-semibold text-white">
            第 {index + 1} / {CYCLE_STEPS.length} 步
          </span>
          <span className="rounded-full border border-[#D9B88F] bg-[#FFF8EE] px-3 py-1 text-sm font-semibold text-[#8A5A2B]">
            {step.phase}
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={prev}
            disabled={index === 0}
            className="inline-flex items-center gap-1 rounded-lg border border-[#D8D0C5] bg-white px-3 py-2 text-sm font-semibold text-[#4A443F] transition enabled:hover:bg-[#F3EFE8] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" /> 上一步
          </button>
          <button
            type="button"
            onClick={next}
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

      <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="rounded-2xl border border-[#E8E1D6] bg-white p-5">
          <div className="text-sm font-bold tracking-wider text-[#8A6A45] uppercase">当前动作</div>
          <h4 className="mt-2 font-serif-book text-xl font-bold text-[#2C2825]">{step.title}</h4>
          <p className={`mt-2 ${BODY}`}>{step.detail}</p>
          <p className="mt-3 rounded-xl border border-[#DCE6DE] bg-[#F4F7F3] px-3.5 py-2.5 text-sm leading-relaxed text-[#4F6F5A]">
            {step.note}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E8E1D6] bg-[#FAF8F5] p-4">
          <div className="mb-3 text-sm font-bold tracking-wider text-[#6B6258] uppercase">寄存器实时状态</div>
          <div className="grid grid-cols-2 gap-2">
            {REG_ORDER.map((reg) => {
              const active = step.active.includes(reg);
              return (
                <div
                  key={reg}
                  className={`rounded-lg border px-3 py-2 transition ${
                    active
                      ? 'border-[#C4925A] bg-[#FFF8EE] shadow-[0_0_0_3px_rgba(196,146,90,0.12)]'
                      : 'border-[#E6DFD3] bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-sm font-bold text-[#8A6A45]">{reg}</span>
                    {active && <span className="h-1.5 w-1.5 rounded-full bg-[#C4925A]" />}
                  </div>
                  <div className="mt-1 font-mono text-sm font-semibold text-[#2C2825]">{step.regs[reg]}</div>
                </div>
              );
            })}
            <div
              className={`rounded-lg border px-3 py-2 transition ${
                step.active.includes('运算器') || step.active.includes('控制信号')
                  ? 'border-[#C4925A] bg-[#FFF8EE]'
                  : 'border-[#E6DFD3] bg-white'
              }`}
            >
              <div className="font-mono text-sm font-bold text-[#8A6A45]">部件</div>
              <div className="mt-1 text-sm font-semibold text-[#2C2825]">
                {step.active.includes('运算器')
                  ? '运算器工作中'
                  : step.active.includes('控制信号')
                    ? '控制器发信号'
                    : '待命'}
              </div>
            </div>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-[#EDE7DC]">
            <div
              className="h-full rounded-full bg-[#7FA38D] transition-all duration-300"
              style={{ width: `${((index + 1) / CYCLE_STEPS.length) * 100}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

interface MachineConfig {
  name: string;
  color: string;
  freq: number;
  cpi: number;
  instr: number;
}

function PerformanceLab() {
  const [a, setA] = useState<MachineConfig>({ name: '机器 A', color: '#6B8E78', freq: 3.2, cpi: 2.0, instr: 2000 });
  const [b, setB] = useState<MachineConfig>({ name: '机器 B', color: '#C4925A', freq: 2.4, cpi: 1.1, instr: 2000 });

  const calc = (m: MachineConfig) => {
    const timeMs = (m.instr * m.cpi) / m.freq;
    const mips = (m.freq * 1000) / m.cpi;
    const ipc = 1 / m.cpi;
    return { timeMs, mips, ipc };
  };

  const ra = calc(a);
  const rb = calc(b);
  const faster = ra.timeMs <= rb.timeMs ? a : b;
  const speedup = Math.max(ra.timeMs, rb.timeMs) / Math.min(ra.timeMs, rb.timeMs);
  const maxTime = Math.max(ra.timeMs, rb.timeMs);

  const sliders: { label: string; hint: string; min: number; max: number; step: number; key: 'freq' | 'cpi' | 'instr'; unit: string }[] = [
    { label: '主频 f', hint: 'GHz', min: 0.5, max: 5, step: 0.1, key: 'freq', unit: 'GHz' },
    { label: '平均 CPI', hint: '周期/条', min: 0.5, max: 4, step: 0.1, key: 'cpi', unit: '周期/条' },
    { label: '指令条数', hint: '百万条', min: 100, max: 5000, step: 100, key: 'instr', unit: 'M 条' },
  ];

  const renderMachine = (m: MachineConfig, set: (v: MachineConfig) => void, r: ReturnType<typeof calc>) => (
    <div className="rounded-2xl border border-[#E8E1D6] bg-white p-5">
      <div className="flex items-center justify-between">
        <h4 className="flex items-center gap-2 font-serif-book text-lg font-bold text-[#2C2825]">
          <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: m.color }} />
          {m.name}
        </h4>
        <span className="rounded-full border border-[#E6DFD3] bg-[#FAF8F5] px-2.5 py-0.5 text-sm font-medium text-[#645D57]">
          {m.freq.toFixed(1)} GHz · CPI {m.cpi.toFixed(1)}
        </span>
      </div>

      <div className="mt-4 space-y-4">
        {sliders.map((s) => (
          <label key={s.key} className="block">
            <div className="flex items-center justify-between text-sm font-medium text-[#57534E]">
              <span>
                {s.label} <span className="text-[#9C948B]">({s.unit})</span>
              </span>
              <span className="font-mono font-semibold text-[#2C2825]">
                {s.key === 'instr' ? m.instr : m[s.key].toFixed(1)}
              </span>
            </div>
            <input
              type="range"
              min={s.min}
              max={s.max}
              step={s.step}
              value={m[s.key]}
              onChange={(e) => set({ ...m, [s.key]: Number(e.target.value) } as MachineConfig)}
              className="mt-1.5 w-full accent-[#6B8E78]"
            />
          </label>
        ))}
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2 border-t border-[#EFEAE1] pt-4">
        <div>
          <div className="text-sm text-[#8C837A]">执行时间</div>
          <div className="font-mono text-lg font-bold" style={{ color: m.color }}>
            {r.timeMs.toFixed(1)} ms
          </div>
        </div>
        <div>
          <div className="text-sm text-[#8C837A]">MIPS</div>
          <div className="font-mono text-lg font-bold text-[#2C2825]">{r.mips.toFixed(0)}</div>
        </div>
        <div>
          <div className="text-sm text-[#8C837A]">IPC</div>
          <div className="font-mono text-lg font-bold text-[#2C2825]">{r.ipc.toFixed(2)}</div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-5">
      <div className="grid gap-4 md:grid-cols-2">
        {renderMachine(a, setA, ra)}
        {renderMachine(b, setB, rb)}
      </div>

      <div className="rounded-2xl border border-[#DCE6DE] bg-[#F4F7F3] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-sm font-bold tracking-wider text-[#4F6F5A] uppercase">对比结论</div>
          <span className="rounded-full bg-white px-3 py-1 text-sm font-semibold text-[#2F5D45]">
            快 {speedup.toFixed(2)} 倍 · {faster.name} 胜出
          </span>
        </div>
        <p className={`mt-2 ${BODY}`}>
          执行时间 T = 指令条数 × CPI ÷ 主频。机器 B 主频更低，但 CPI 只有 1.1，反而可能更快——
          这就是“主频不等于性能”的直观例子。把 CPI 拉高到 4.0，再观察胜负变化。
        </p>
        <div className="mt-4 space-y-3">
          {[
            { m: a, r: ra },
            { m: b, r: rb },
          ].map(({ m, r }) => (
            <div key={m.name}>
              <div className="mb-1 flex justify-between text-sm font-medium text-[#57534E]">
                <span>{m.name}</span>
                <span className="font-mono">{r.timeMs.toFixed(1)} ms</span>
              </div>
              <div className="h-3 overflow-hidden rounded-full bg-white">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{ width: `${(r.timeMs / maxTime) * 100}%`, backgroundColor: m.color }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ComputerSystemOverviewNote() {
  const metrics = useMemo(
    () => [
      { name: '字长', symbol: 'W', desc: 'CPU 一次能并行处理的二进制位数', example: '64 位 CPU 一次处理 64 bit' },
      { name: '主频', symbol: 'f', desc: '时钟每秒振荡次数，单位 Hz', example: '3.2 GHz = 每秒 32 亿个时钟周期' },
      { name: 'CPI', symbol: 'CPI', desc: '每条指令平均消耗的时钟周期数', example: 'CPI = 2 表示平均 2 个周期执行一条' },
      { name: 'IPC', symbol: 'IPC', desc: '每个时钟周期平均完成的指令数', example: 'IPC = 1 / CPI，CPI=2 则 IPC=0.5' },
      { name: 'MIPS', symbol: 'MIPS', desc: '每秒执行多少百万条指令', example: 'MIPS = f ÷ (CPI × 10⁶)' },
      { name: 'CPU 时间', symbol: 'T', desc: '程序真正占用 CPU 执行的时间', example: 'T = 指令数 × CPI ÷ 主频' },
    ],
    []
  );

  return (
    <article className="space-y-10">
      <header className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center rounded-full border border-[#E6DFD3] bg-[#FAF8F5] px-3 py-1 text-sm font-semibold tracking-wide text-[#57534E]">
            CO.01 · 计算机系统概述
          </span>
          <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-sm font-semibold tracking-wide text-amber-800">
            计算机组成原理
          </span>
          <span className="text-sm text-[#78716C]">阅读约 16 分钟</span>
        </div>
        <h1 className="font-serif-book text-3xl font-bold tracking-tight text-[#2C2825] sm:text-4xl">
          计算机是如何跑起来的：冯·诺依曼架构与性能指标实验室
        </h1>
        <p className="max-w-4xl text-[15px] leading-relaxed text-[#57534E]">
          把电脑想象成一家<strong>自动化厨房</strong>：有人看单、有人炒菜、有人递食材、有人上菜。理解这套分工，
          再看懂“主频高为什么不等于快”，你就真正入门了计算机组成原理。
        </p>
      </header>

      <section className="space-y-6">
        <div className={CARD}>
          <div className="mb-4 flex items-center gap-2">
            <Lightbulb className="h-5 w-5 text-amber-700" />
            <h2 className={KICKER}>先建立画面：一台电脑就是一家自动化厨房</h2>
          </div>
          <div className={`space-y-4 ${BODY}`}>
            <p>
              你去餐厅点一份“番茄炒蛋”。这单要真正变成桌上的一盘菜，需要几个角色配合：
              <strong>服务员记下订单</strong>、<strong>主厨看单指挥</strong>、<strong>厨师动手炒</strong>、
              <strong>冰箱提供食材</strong>、<strong>传菜员把菜端出来</strong>。少一个环节，菜都出不来。
            </p>
            <p>
              计算机处理一条指令，几乎是同一套流程：
            </p>
            <ul className="ml-1 list-disc space-y-2 pl-5">
              <li>
                <strong>输入设备 = 点菜口 / 服务员</strong>：键盘、鼠标、摄像头把外界信息变成 0/1 电信号送进来。
              </li>
              <li>
                <strong>存储器 = 冰箱 + 储物柜</strong>：程序（菜谱）和数据（食材）都放在这里，按地址取用。
              </li>
              <li>
                <strong>控制器 = 主厨的大脑</strong>：看菜谱、决定下一步做什么，并向各个部件发号施令。
              </li>
              <li>
                <strong>运算器 = 厨师的双手</strong>：真正完成加减乘除、与或非等加工动作。
              </li>
              <li>
                <strong>输出设备 = 上菜口</strong>：显示器、打印机、音响把结果送出机器。
              </li>
            </ul>
            <p>
              这五个部件就是<strong>冯·诺依曼架构</strong>的五大部件。它最革命性的一点叫
              <strong>“存储程序”</strong>：菜谱不是刻在厨师脑子里，而是和食材一样提前放进储物柜；
              CPU 每次按地址取一条菜谱、照着做、再取下一条。程序和数据在存储器里长得一模一样，都是 0/1。
            </p>
            <p className="rounded-xl border border-[#DCE6DE] bg-[#F4F7F3] px-4 py-3">
              <strong>一句话记忆：</strong>输入送料、存储保存、控制指挥、运算加工、输出上菜；
              程序和数据都住进同一个“冰箱”，这就是存储程序计算机。
            </p>
          </div>

          <div className="mt-5 rounded-2xl border border-[#E8E2D9] bg-white p-5">
            <div className="mb-3 text-sm font-bold tracking-wider text-amber-800 uppercase">
              原创矢量图：五大部件与存储程序工作流
            </div>
            <p className="mb-4 text-[15px] leading-relaxed text-[#57534E]">
              绿色箭头表示“送地址 / 送数据进去”，陶土色箭头表示“取回结果”。注意所有部件都挂在总线上，
              而存储器同时装着指令和数据。
            </p>
            <div className="overflow-x-auto">
              <div className="min-w-[760px]">
                <VonNeumannSvg />
              </div>
            </div>
          </div>
        </div>

        <div className={CARD}>
          <div className="mb-4 flex items-center gap-2">
            <Gauge className="h-5 w-5 text-amber-700" />
            <h2 className={KICKER}>性能指标：别再只看“主频”一个数字</h2>
          </div>
          <div className={`space-y-4 ${BODY}`}>
            <p>
              很多人买电脑只看“3.2 GHz”“4.0 GHz”，好像数字越大越快。但厨房出菜快不快，不只看灶台火多旺，
              还要看<strong>每道菜要炒几下（CPI）</strong>、<strong>一共要做多少道菜（指令数）</strong>。
            </p>
            <p>
              <strong>主频 f</strong> 是时钟每秒“滴答”的次数。3.2 GHz 就是每秒 32 亿个时钟周期。
              <strong>CPI</strong>（Cycles Per Instruction）是平均每条指令要花几个周期。
              有的指令简单（加法 1 个周期），有的复杂（除法几十个周期），所以取平均。
            </p>
            <p>
              于是得到全章最重要的公式：
            </p>
            <div className="rounded-xl border border-[#E3C6A4] bg-[#FFF8EE] px-4 py-3 font-mono text-[15px] leading-relaxed text-[#7A4A25]">
              CPU 时间 T = 指令条数 IC × CPI ÷ 主频 f
              <br />
              MIPS = f ÷ (CPI × 10⁶)　　IPC = 1 ÷ CPI
            </div>
            <p>
              <strong>手把手例题：</strong>某程序共 2000 万条指令（即 2×10⁷ 条），CPU 主频 2.5 GHz，平均 CPI = 2.0。
              执行时间 = 2×10⁷ × 2.0 ÷ (2.5×10⁹) = 0.016 秒 = <strong>16 ms</strong>；
              MIPS = 2.5×10⁹ ÷ (2.0×10⁶) = <strong>1250</strong>。
              如果换一台 3.2 GHz、但 CPI = 3.2 的 CPU：T = 2×10⁷ × 3.2 ÷ (3.2×10⁹) = 0.020 秒 = 20 ms。
              主频从 2.5 GHz 升到 3.2 GHz（+28%），执行时间反而从 16 ms 变成 20 ms——
              因为 CPI 从 2.0 涨到 3.2（+60%），涨幅更大，把主频的优势彻底吃掉。
            </p>
            <p className="text-sm text-[#78716C]">
              注：上例刻意让 CPI 的涨幅超过主频，说明“主频提升可能被 CPI 抵消”。真实 CPU 还会受 Cache、流水线、
              分支预测影响，所以工程上用基准测试而不是单看参数。
            </p>
          </div>

          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left text-[15px]">
              <thead>
                <tr className="border-b border-[#DCD4C8] text-sm text-[#6B6258]">
                  <th className="py-2.5 pr-4 font-semibold">指标</th>
                  <th className="py-2.5 pr-4 font-semibold">符号</th>
                  <th className="py-2.5 pr-4 font-semibold">直观含义</th>
                  <th className="py-2.5 font-semibold">例子</th>
                </tr>
              </thead>
              <tbody>
                {metrics.map((m) => (
                  <tr key={m.name} className="border-b border-[#EFEAE1] last:border-0">
                    <td className="py-3 pr-4 font-semibold text-[#2C2825]">{m.name}</td>
                    <td className="py-3 pr-4 font-mono text-sm text-[#8A6A45]">{m.symbol}</td>
                    <td className="py-3 pr-4 text-[#57534E]">{m.desc}</td>
                    <td className="py-3 text-[#78716C]">{m.example}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className={CARD}>
          <div className="mb-4 flex items-center gap-2">
            <Cpu className="h-5 w-5 text-amber-700" />
            <h2 className={KICKER}>指令周期：一条指令到底经历了什么</h2>
          </div>
          <div className={`space-y-4 ${BODY}`}>
            <p>
              CPU 不是“一口吞下整条指令”，而是拆成固定的节拍：<strong>取指（Fetch）→ 译码（Decode）→
              执行（Execute）→ 访存（Memory）→ 写回（Write Back）</strong>。就像做菜先看单、再备料、再下锅、最后装盘。
            </p>
            <p>
              取指阶段用的是 <strong>PC → MAR → 主存 → MDR → IR</strong> 这条固定通路。理解它，后面学
              CPU 数据通路、中断保存现场、进程上下文切换都会顺理成章。
            </p>
          </div>
          <div className="mt-5 border-t border-[#EFEAE1] pt-5">
            <InstructionCycleLab />
          </div>
        </div>

        <div className={CARD}>
          <div className="mb-4 flex items-center gap-2">
            <Timer className="h-5 w-5 text-amber-700" />
            <h2 className={KICKER}>性能对比计算台：拖动参数，亲眼看见谁更快</h2>
          </div>
          <div className={`mb-5 space-y-2 ${BODY}`}>
            <p>
              下面两台机器的指令条数默认相同。试着只提高 A 的主频，再试着把 A 的 CPI 拉到 4.0，
              观察执行时间与 MIPS 如何变化。结论会写在下方的绿色面板里。
            </p>
          </div>
          <PerformanceLab />
        </div>
      </section>
    </article>
  );
}

export default ComputerSystemOverviewNote;
