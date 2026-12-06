import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw, Cpu, Gauge, Lightbulb, Timer } from 'lucide-react';

const CARD = 'rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-6';
const KICKER = 'text-sm font-bold tracking-wider text-amber-800 uppercase';
const BODY = 'text-[15px] leading-relaxed text-[#4A443F]';
const MONO = 'font-mono text-[15px] leading-relaxed';

function VonNeumannSvg() {
  return (
    <svg viewBox="0 0 920 470" className="w-full" role="img" aria-label="冯·诺依曼五大部件、系统总线与存储程序工作流">
      <defs>
        <marker id="co1Arrow" markerWidth="10" markerHeight="10" refX="8" refY="5" orient="auto">
          <path d="M0,0 L10,5 L0,10 z" fill="#7FA38D" />
        </marker>
        <marker id="co1ArrowAmber" markerWidth="10" markerHeight="10" refX="8" refY="5" orient="auto">
          <path d="M0,0 L10,5 L0,10 z" fill="#C4925A" />
        </marker>
      </defs>

      <rect x="24" y="24" width="360" height="422" rx="18" fill="#F4F7F3" stroke="#DCE6DE" />
      <text x="46" y="54" fontSize="14" fontWeight="700" fill="#5F7F6A">CPU 芯片内部</text>

      <rect x="52" y="76" width="304" height="76" rx="12" fill="#FFFFFF" stroke="#B8D0C1" strokeWidth="1.6" />
      <text x="70" y="104" fontSize="15" fontWeight="700" fill="#2F5D45">控制器 CU（Control Unit）</text>
      <text x="70" y="128" fontSize="12" fill="#4A5D52">取指 · 译码 · 时序控制 · 发微命令 · 中断响应</text>

      <rect x="52" y="176" width="304" height="86" rx="12" fill="#FFFFFF" stroke="#B8D0C1" strokeWidth="1.6" />
      <text x="70" y="204" fontSize="15" fontWeight="700" fill="#2F5D45">运算器 ALU + 寄存器堆</text>
      <text x="70" y="228" fontSize="12" fill="#4A5D52">算术 / 逻辑 / 移位运算 · ACC · 通用寄存器 · PSW</text>

      <rect x="52" y="284" width="304" height="66" rx="12" fill="#FFF8EE" stroke="#D9B88F" strokeWidth="1.4" />
      <text x="70" y="310" fontSize="14" fontWeight="700" fill="#8A5A2B">专用寄存器组</text>
      <text x="70" y="332" fontSize="12" fill="#7A633F">PC · IR · MAR · MDR · PSW</text>

      <rect x="52" y="370" width="304" height="56" rx="12" fill="#F3EFE8" stroke="#D8D0C5" />
      <text x="70" y="394" fontSize="13" fontWeight="700" fill="#4A443F">片内总线 / 数据通路</text>
      <text x="70" y="414" fontSize="12" fill="#57534E">寄存器与 ALU 之间的数据传送路径</text>

      <rect x="428" y="96" width="212" height="112" rx="14" fill="#EFF5F1" stroke="#B8D0C1" strokeWidth="1.6" />
      <text x="448" y="126" fontSize="15" fontWeight="700" fill="#2F5D45">主存 DRAM</text>
      <text x="448" y="150" fontSize="12" fill="#4A5D52">按字节编址，存储程序与数据</text>
      <text x="448" y="172" fontSize="12" fill="#4A5D52">指令与数据同为二进制位串</text>
      <text x="448" y="194" fontSize="12" fill="#4A5D52">由取指 / 执行阶段区分语义</text>

      <rect x="428" y="278" width="212" height="92" rx="14" fill="#FAF1E6" stroke="#E3C6A4" strokeWidth="1.6" />
      <text x="448" y="306" fontSize="15" fontWeight="700" fill="#7A4A25">输入设备</text>
      <text x="448" y="328" fontSize="12" fill="#7A633F">键盘 / 鼠标 / 摄像头 / 网卡</text>
      <text x="448" y="350" fontSize="12" fill="#7A633F">将外界信息转换为二进制电信号</text>

      <rect x="428" y="392" width="212" height="54" rx="14" fill="#FAF1E6" stroke="#E3C6A4" strokeWidth="1.6" />
      <text x="448" y="416" fontSize="15" fontWeight="700" fill="#7A4A25">输出设备</text>
      <text x="448" y="436" fontSize="12" fill="#7A633F">显示器 / 打印机 / 音响 / 网卡</text>

      <rect x="700" y="150" width="190" height="186" rx="14" fill="#FDFBF7" stroke="#D8D0C5" strokeWidth="1.6" />
      <text x="720" y="180" fontSize="15" fontWeight="700" fill="#4A443F">存储程序工作流</text>
      <text x="720" y="208" fontSize="12" fill="#57534E">① 程序与数据预先装入主存</text>
      <text x="720" y="232" fontSize="12" fill="#57534E">② PC 指向第一条指令</text>
      <text x="720" y="256" fontSize="12" fill="#57534E">③ 取指 → 译码 → 执行</text>
      <text x="720" y="280" fontSize="12" fill="#57534E">④ 结果写回，PC 自增</text>
      <text x="720" y="304" fontSize="12" fill="#57534E">⑤ 顺序执行，遇转移改写 PC</text>
      <text x="720" y="326" fontSize="12" fill="#8A5A2B">⑥ 指令结束检查中断请求</text>

      <path d="M 356 114 L 424 140" fill="none" stroke="#7FA38D" strokeWidth="2.4" markerEnd="url(#co1Arrow)" />
      <path d="M 424 178 L 360 200" fill="none" stroke="#C4925A" strokeWidth="2.4" markerEnd="url(#co1ArrowAmber)" />
      <path d="M 356 216 L 424 320" fill="none" stroke="#7FA38D" strokeWidth="2.4" markerEnd="url(#co1Arrow)" />
      <path d="M 424 348 L 360 246" fill="none" stroke="#C4925A" strokeWidth="2.4" markerEnd="url(#co1ArrowAmber)" />
      <path d="M 528 278 L 528 212" fill="none" stroke="#7FA38D" strokeWidth="2.4" markerEnd="url(#co1Arrow)" />
      <path d="M 600 392 L 600 374" fill="none" stroke="#C4925A" strokeWidth="2.4" markerEnd="url(#co1ArrowAmber)" />
      <text x="364" y="100" fontSize="12" fill="#4F7A63">AB / CB</text>
      <text x="362" y="182" fontSize="12" fill="#A65E35">DB（指令）</text>
      <text x="366" y="300" fontSize="12" fill="#4F7A63">输入数据</text>
      <text x="366" y="258" fontSize="12" fill="#A65E35">输出数据</text>
    </svg>
  );
}

function HarvardVsVonSvg() {
  return (
    <svg viewBox="0 0 900 300" className="w-full" role="img" aria-label="冯·诺依曼结构与哈佛结构对比">
      <rect x="20" y="20" width="410" height="260" rx="16" fill="#FDFBF7" stroke="#D8D0C5" />
      <text x="42" y="50" fontSize="15" fontWeight="700" fill="#4A443F">冯·诺依曼结构（统一存储）</text>

      <rect x="44" y="74" width="120" height="56" rx="10" fill="#EFF5F1" stroke="#B8D0C1" />
      <text x="104" y="107" textAnchor="middle" fontSize="14" fontWeight="700" fill="#2F5D45">CPU</text>
      <rect x="244" y="74" width="160" height="56" rx="10" fill="#F4F7F3" stroke="#DCE6DE" />
      <text x="324" y="98" textAnchor="middle" fontSize="13" fontWeight="700" fill="#2F5D45">统一主存</text>
      <text x="324" y="118" textAnchor="middle" fontSize="12" fill="#57534E">指令 + 数据</text>
      <path d="M 164 102 L 240 102" stroke="#7FA38D" strokeWidth="3" markerEnd="url(#co1Arrow)" />
      <text x="172" y="92" fontSize="11" fill="#4F7A63">单总线</text>

      <text x="44" y="170" fontSize="12" fill="#57534E">• 取指与取数不能同时进行（总线争用）</text>
      <text x="44" y="194" fontSize="12" fill="#57534E">• 结构简单、成本低，通用计算机主流</text>
      <text x="44" y="218" fontSize="12" fill="#57534E">• 存在“指令与数据同源”的存储墙问题</text>
      <text x="44" y="242" fontSize="12" fill="#8A5A2B">典型：x86 / ARM 通用处理器</text>

      <rect x="464" y="20" width="416" height="260" rx="16" fill="#FFFCF7" stroke="#E3C6A4" />
      <text x="486" y="50" fontSize="15" fontWeight="700" fill="#7A4A25">哈佛结构（分离存储）</text>

      <rect x="490" y="96" width="112" height="52" rx="10" fill="#EFF5F1" stroke="#B8D0C1" />
      <text x="546" y="128" textAnchor="middle" fontSize="14" fontWeight="700" fill="#2F5D45">CPU</text>

      <rect x="690" y="66" width="150" height="48" rx="10" fill="#FAF1E6" stroke="#E3C6A4" />
      <text x="765" y="95" textAnchor="middle" fontSize="13" fontWeight="700" fill="#7A4A25">指令存储器</text>
      <rect x="690" y="140" width="150" height="48" rx="10" fill="#F4F7F3" stroke="#B8D0C1" />
      <text x="765" y="169" textAnchor="middle" fontSize="13" fontWeight="700" fill="#2F5D45">数据存储器</text>

      <path d="M 602 112 L 684 90" stroke="#C4925A" strokeWidth="3" markerEnd="url(#co1ArrowAmber)" />
      <path d="M 602 134 L 684 164" stroke="#7FA38D" strokeWidth="3" markerEnd="url(#co1Arrow)" />
      <text x="608" y="82" fontSize="11" fill="#A65E35">指令总线</text>
      <text x="608" y="190" fontSize="11" fill="#4F7A63">数据总线</text>

      <text x="486" y="222" fontSize="12" fill="#57534E">• 取指与取数可并行，无结构冒险</text>
      <text x="486" y="246" fontSize="12" fill="#57534E">• 总线与存储端口翻倍，成本更高</text>
      <text x="486" y="270" fontSize="12" fill="#8A5A2B">典型：DSP、单片机、CPU 的 L1 I-Cache / D-Cache</text>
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
    phase: '初始状态',
    title: '程序装入主存，PC = 0x0100',
    detail:
      '程序与数据已由加载器写入主存。PC（程序计数器）保存下一条待执行指令的地址 0x0100，MAR、MDR、IR 均为空，R1 初值为 5。',
    regs: { PC: '0x0100', IR: '—', MAR: '—', MDR: '—', R1: '5', PSW: 'ZF=0' },
    active: ['PC'],
    note: '存储程序原理：指令与数据以同等形式存放在同一主存中。',
  },
  {
    phase: '取指 T0',
    title: 'PC → MAR：送出指令地址',
    detail:
      'CU 将 PC 的内容经内部数据通路送入 MAR（存储器地址寄存器）。MAR 的输出连接地址总线，因此这一步等价于在地址总线上建立 0x0100。',
    regs: { PC: '0x0100', IR: '—', MAR: '0x0100', MDR: '—', R1: '5', PSW: 'ZF=0' },
    active: ['PC', 'MAR'],
    note: 'PC 不直接连接主存，必须经 MAR 驱动地址总线。',
  },
  {
    phase: '取指 T1',
    title: 'M[MAR] → MDR：读周期',
    detail:
      'CU 发出存储器读信号（MEMR），主存按地址 0x0100 译码选中存储单元，将其内容经数据总线送入 MDR。此时 MDR 中是一条 16 位指令码，语义尚未确定。',
    regs: { PC: '0x0100', IR: '—', MAR: '0x0100', MDR: '0x2140', R1: '5', PSW: 'ZF=0' },
    active: ['MAR', 'MDR'],
    note: '读周期长度由存储器存取时间决定，是取指阶段的主要延迟来源。',
  },
  {
    phase: '取指 T2',
    title: 'MDR → IR，PC ← PC + 2',
    detail:
      '指令码由 MDR 送入 IR（指令寄存器），同时 PC 自增 2（指令字长 16 位 = 2 字节），指向下一条指令 0x0102。取指阶段结束。',
    regs: { PC: '0x0102', IR: '0x2140', MAR: '0x0100', MDR: '0x2140', R1: '5', PSW: 'ZF=0' },
    active: ['PC', 'IR'],
    note: 'PC 自增由硬件在取指末尾自动完成，这是顺序执行的硬件基础。',
  },
  {
    phase: '译码',
    title: 'CU 译码：ADD R1, [0x0100]',
    detail:
      'CU 将 IR 拆分为操作码字段与地址字段：操作码 ADD 经译码器产生加法微命令，源操作数为主存地址 0x0100，目的操作数为 R1。控制信号随后按时序逐拍发出。',
    regs: { PC: '0x0102', IR: '0x2140', MAR: '0x0100', MDR: '0x2140', R1: '5', PSW: 'ZF=0' },
    active: ['IR', '控制信号'],
    note: '译码结果决定后续微操作序列，是“指令 → 控制信号”的翻译步骤。',
  },
  {
    phase: '执行 T0',
    title: 'IR[addr] → MAR：建立操作数地址',
    detail:
      '指令采用直接寻址，地址字段 0x0100 被送入 MAR。取指与取操作数复用同一套 MAR/MDR 通路，区别只在 CU 发出的控制信号与所处阶段。',
    regs: { PC: '0x0102', IR: '0x2140', MAR: '0x0100', MDR: '0x2140', R1: '5', PSW: 'ZF=0' },
    active: ['MAR', 'IR'],
    note: '若为间接寻址，还需增加一次访存（间址周期）才能得到有效地址。',
  },
  {
    phase: '执行 T1',
    title: 'M[MAR] → MDR：读取操作数',
    detail:
      '主存读出地址 0x0100 单元的内容 7，经数据总线写入 MDR。此时 MDR 中为参加运算的数据，而非指令。',
    regs: { PC: '0x0102', IR: '0x2140', MAR: '0x0100', MDR: '0x0007', R1: '5', PSW: 'ZF=0' },
    active: ['MAR', 'MDR'],
    note: '同一存储单元在不同阶段可被解释为指令或数据，取决于 CPU 当前状态。',
  },
  {
    phase: '执行 T2',
    title: 'ALU：R1 + MDR → 12，更新 PSW',
    detail:
      'ALU 接收 R1（5）与 MDR（7），执行加法得到 12，并依据结果更新 PSW：ZF=0（非零）、SF=0（非负）、CF=0（无进位）、OF=0（无溢出）。',
    regs: { PC: '0x0102', IR: '0x2140', MAR: '0x0100', MDR: '0x0007', R1: '12', PSW: 'ZF=0, SF=0' },
    active: ['运算器', 'PSW'],
    note: '条件转移指令正是读取 PSW 中的标志位来决定是否改写 PC。',
  },
  {
    phase: '写回',
    title: '结果写回 R1，指令退休',
    detail:
      '12 写回 R1，指令执行完毕。PC 已指向 0x0102，CPU 在指令边界检查中断请求，无请求则进入下一条指令的取指阶段。',
    regs: { PC: '0x0102', IR: '0x2140', MAR: '0x0100', MDR: '0x0007', R1: '12', PSW: 'ZF=0, SF=0' },
    active: ['R1', 'PC'],
    note: '一条指令可包含多次访存；流水线技术让多条指令的不同阶段在时间上重叠。',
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
          <div className="text-sm font-bold tracking-wider text-[#8A6A45] uppercase">当前微操作</div>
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
              <div className="font-mono text-sm font-bold text-[#8A6A45]">执行部件</div>
              <div className="mt-1 text-sm font-semibold text-[#2C2825]">
                {step.active.includes('运算器')
                  ? 'ALU 运算中'
                  : step.active.includes('控制信号')
                    ? 'CU 发微命令'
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
    { label: '指令条数 IC', hint: '百万条', min: 100, max: 5000, step: 100, key: 'instr', unit: 'M 条' },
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
          <div className="text-sm font-bold tracking-wider text-[#4F6F5A] uppercase">量化对比</div>
          <span className="rounded-full bg-white px-3 py-1 text-sm font-semibold text-[#2F5D45]">
            {faster.name} 快 {speedup.toFixed(2)} 倍
          </span>
        </div>
        <p className={`mt-2 ${BODY}`}>
          执行时间 T = IC × CPI ÷ f。主频只是分母中的一个因子，CPI 与指令条数同样决定性能：
          把 CPI 拉高到 4.0，再高的主频也可能输给低主频、低 CPI 的机器。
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
      { name: '字长', symbol: 'W', desc: 'CPU 一次能并行处理的二进制位数，决定寄存器与数据总线宽度', example: '64 位 CPU 一次处理 64 bit' },
      { name: '主频', symbol: 'f', desc: '时钟发生器每秒产生的时钟周期数，单位 Hz', example: '3.2 GHz = 每秒 3.2×10⁹ 个时钟周期' },
      { name: 'CPI', symbol: 'CPI', desc: '每条指令平均消耗的时钟周期数', example: 'CPI = 2 表示平均 2 个周期完成一条指令' },
      { name: 'IPC', symbol: 'IPC', desc: '每个时钟周期平均完成的指令数', example: 'IPC = 1 / CPI，CPI=2 则 IPC=0.5' },
      { name: 'MIPS', symbol: 'MIPS', desc: '每秒执行多少百万条指令，衡量定点性能', example: 'MIPS = f ÷ (CPI × 10⁶)' },
      { name: 'MFLOPS', symbol: 'MFLOPS', desc: '每秒执行多少百万次浮点运算，衡量科学计算性能', example: 'MFLOPS = 浮点运算次数 ÷ (T × 10⁶)' },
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
          <span className="text-sm text-[#78716C]">阅读约 22 分钟</span>
        </div>
        <h1 className="font-serif-book text-3xl font-bold tracking-tight text-[#2C2825] sm:text-4xl">
          冯·诺依曼体系、指令微流程与性能度量：从五大部件到 CPI 建模
        </h1>
        <p className="max-w-4xl text-[15px] leading-relaxed text-[#57534E]">
          本篇按 408 考纲口径给出计算机系统的严谨定义、取指—译码—执行的逐拍微操作序列，以及
          <strong> CPU 执行时间、CPI、MIPS、MFLOPS</strong> 的完整推导与计算例题，并用交互时序器还原一次真实的访存指令。
        </p>
      </header>

      <section className="space-y-6">
        <div className="rounded-2xl border border-[#E3C6A4] bg-[#FFF8EE] p-5">
          <div className="flex items-center gap-2 text-sm font-bold tracking-wider text-[#8A5A2B] uppercase">
            <Lightbulb className="h-4 w-4" /> 直觉破冰（仅此一段类比）
          </div>
          <p className="mt-2 text-[15px] leading-relaxed text-[#7A4A25]">
            把整机想成一条高度自动化的加工线：<strong>控制器 CU</strong> 是调度中枢，按程序顺序下发微命令；
            <strong>运算器 ALU</strong> 是执行机构，负责算术逻辑加工；<strong>主存</strong>是原料与图纸仓库；
            <strong>总线</strong>是传送带。区别在于，这条产线的“图纸”本身就是二进制指令，由机器自行读取并执行。
          </p>
        </div>

        <div className={CARD}>
          <div className="mb-4 flex items-center gap-2">
            <Cpu className="h-5 w-5 text-amber-700" />
            <h2 className={KICKER}>模块 1 · 核心概念与严谨定义</h2>
          </div>
          <div className={`space-y-4 ${BODY}`}>
            <p>
              <strong>冯·诺依曼计算机</strong>的核心是<strong>存储程序（Stored-Program）</strong>与
              <strong>程序控制</strong>：程序和数据以二进制形式不加区分地存放在同一主存中，CPU 按地址顺序取出指令并执行。
              其五大部件及职责如下：
            </p>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] border-collapse text-left text-[15px]">
                <thead>
                  <tr className="border-b border-[#DCD4C8] text-sm text-[#6B6258]">
                    <th className="py-2.5 pr-4 font-semibold">部件</th>
                    <th className="py-2.5 pr-4 font-semibold">英文 / 缩写</th>
                    <th className="py-2.5 pr-4 font-semibold">精确职责</th>
                    <th className="py-2.5 font-semibold">关键寄存器 / 信号</th>
                  </tr>
                </thead>
                <tbody className="text-[#4A443F]">
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">运算器</td>
                    <td className="py-3 pr-4">ALU</td>
                    <td className="py-3 pr-4">完成算术、逻辑、移位运算；产生条件码</td>
                    <td className="py-3">ACC、通用寄存器、PSW 标志位</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">控制器</td>
                    <td className="py-3 pr-4">CU</td>
                    <td className="py-3 pr-4">取指、译码、时序控制、发微命令、响应中断</td>
                    <td className="py-3">PC、IR、MAR、MDR、时序发生器</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">存储器</td>
                    <td className="py-3 pr-4">Main Memory / DRAM</td>
                    <td className="py-3 pr-4">按地址存取程序与数据；容量 = 2^MAR位数 × 存储字长</td>
                    <td className="py-3">MAR、MDR、片选 CS、读写 WE</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">输入设备</td>
                    <td className="py-3 pr-4">Input</td>
                    <td className="py-3 pr-4">将外界信息转换为机器可识别的二进制电信号</td>
                    <td className="py-3">设备控制器、状态寄存器、数据寄存器</td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-semibold">输出设备</td>
                    <td className="py-3 pr-4">Output</td>
                    <td className="py-3 pr-4">将机器内部二进制结果转换为人或外设可用的形式</td>
                    <td className="py-3">显存、D/A 转换、DMA 通道</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="rounded-xl border border-[#DCE6DE] bg-[#F4F7F3] px-4 py-3">
              <strong>结构演进：</strong>早期冯·诺依曼机以<strong>运算器为中心</strong>，输入输出需经运算器转发；
              现代计算机改为<strong>以存储器为中心</strong>，各部件通过<strong>系统总线</strong>互联，
              CPU 与 I/O 可并行工作，这也是 DMA 得以实现的结构前提。
            </p>

            <h3 className="pt-2 font-serif-book text-xl font-bold text-[#2C2825]">指令执行的完整微操作序列</h3>
            <p>
              一条指令的执行可拆为<strong>取指周期、间址周期、执行周期、中断周期</strong>四个阶段。
              以 16 位定长指令 <span className="font-mono text-sm">ADD R1, [0x0100]</span> 为例，逐拍微操作如下：
            </p>
            <div className="overflow-x-auto rounded-xl border border-[#DCE6DE] bg-[#F4F7F3] p-4">
              <pre className={`${MONO} whitespace-pre-wrap text-[#2F5D45]`}>
{`取指周期（所有指令公共）
  T0: (PC) → MAR            送指令地址
  T1: M(MAR) → MDR，读命令   主存读出指令码
  T2: (MDR) → IR，(PC)+2 → PC 指令入 IR，PC 自增

译码阶段
  T3: IR[op] → CU 译码 → 微命令序列

执行周期（加法、直接寻址）
  T4: IR[addr] → MAR         送操作数地址
  T5: M(MAR) → MDR，读命令    读出操作数
  T6: (R1)+(MDR) → ALU → R1  运算并写回
  T7: ALU 结果 → PSW         更新 ZF/SF/CF/OF

中断周期（指令边界检查，可选）
  T8: 关中断；(PC)/(PSW) → 栈；(向量地址) → PC`}
              </pre>
            </div>
            <p>
              关键点：<strong>取指与取数复用同一条 MAR/MDR 通路</strong>，硬件通过 CU 在不同阶段发出不同控制信号来区分；
              <strong>PC 自增发生在取指末尾</strong>，因此顺序执行是硬件默认行为，只有转移类指令才会显式改写 PC。
            </p>
          </div>

          <div className="mt-5 overflow-x-auto rounded-2xl border border-[#E8E2D9] bg-white p-5">
            <div className="min-w-[760px]">
              <VonNeumannSvg />
            </div>
          </div>
        </div>

        <div className={CARD}>
          <div className="mb-4 flex items-center gap-2">
            <Timer className="h-5 w-5 text-amber-700" />
            <h2 className={KICKER}>模块 2 · 核心公式与数学推导</h2>
          </div>
          <div className={`space-y-4 ${BODY}`}>
            <p>性能度量的全部公式都由同一个恒等式推导而来：</p>
            <div className="rounded-xl border border-[#E3C6A4] bg-[#FFF8EE] px-4 py-3 font-mono text-[15px] leading-relaxed text-[#7A4A25]">
              CPU 执行时间 T = 指令条数 IC × 平均 CPI × 时钟周期 T<sub>clk</sub>
              <br />
              T<sub>clk</sub> = 1 / f　⇒　T = (IC × CPI) / f
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] border-collapse text-left text-[15px]">
                <thead>
                  <tr className="border-b border-[#DCD4C8] text-sm text-[#6B6258]">
                    <th className="py-2.5 pr-4 font-semibold">公式</th>
                    <th className="py-2.5 pr-4 font-semibold">表达式</th>
                    <th className="py-2.5 font-semibold">变量含义</th>
                  </tr>
                </thead>
                <tbody className="text-[#4A443F]">
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">平均 CPI</td>
                    <td className="py-3 pr-4 font-mono text-sm">CPI = Σ(CPIᵢ × ICᵢ) / IC</td>
                    <td className="py-3">CPIᵢ 为第 i 类指令的周期数，ICᵢ 为其条数，IC 为总条数</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">MIPS</td>
                    <td className="py-3 pr-4 font-mono text-sm">MIPS = f / (CPI × 10⁶)</td>
                    <td className="py-3">f 单位 Hz；结果为每秒百万条指令</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">MFLOPS</td>
                    <td className="py-3 pr-4 font-mono text-sm">MFLOPS = N<sub>float</sub> / (T × 10⁶)</td>
                    <td className="py-3">N<sub>float</sub> 为浮点运算次数，T 为秒</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">IPC</td>
                    <td className="py-3 pr-4 font-mono text-sm">IPC = 1 / CPI</td>
                    <td className="py-3">每周期完成的指令数，与 CPI 互为倒数</td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-semibold">加速比</td>
                    <td className="py-3 pr-4 font-mono text-sm">S = T<sub>old</sub> / T<sub>new</sub></td>
                    <td className="py-3">同一程序在两种机器 / 优化前后的执行时间之比</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p>
              <strong>推导要点：</strong>MIPS 只反映定点指令吞吐，不能跨指令集比较；
              浮点性能要用 MFLOPS；真实性能比较必须固定<strong>同一程序、同一编译器、同一输入</strong>，
              否则 IC 与 CPI 都不可比。
            </p>
          </div>
        </div>

        <div className={CARD}>
          <div className="mb-4 flex items-center gap-2">
            <Gauge className="h-5 w-5 text-amber-700" />
            <h2 className={KICKER}>模块 3 · 易混概念深度对比</h2>
          </div>
          <div className={`space-y-4 ${BODY}`}>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-left text-[15px]">
                <thead>
                  <tr className="border-b border-[#DCD4C8] text-sm text-[#6B6258]">
                    <th className="py-2.5 pr-4 font-semibold">对比维度</th>
                    <th className="py-2.5 pr-4 font-semibold">冯·诺依曼结构</th>
                    <th className="py-2.5 font-semibold">哈佛结构</th>
                  </tr>
                </thead>
                <tbody className="text-[#4A443F]">
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">存储组织</td>
                    <td className="py-3 pr-4">指令与数据共用同一存储空间</td>
                    <td className="py-3">指令存储器与数据存储器物理分离</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">总线</td>
                    <td className="py-3 pr-4">一套地址 / 数据总线，分时复用</td>
                    <td className="py-3">两套独立总线，可同时访问</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">取指与取数</td>
                    <td className="py-3 pr-4">不能同时进行，存在结构冒险</td>
                    <td className="py-3">可并行，适合流水线</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">成本 / 复杂度</td>
                    <td className="py-3 pr-4">低，存储器利用率高</td>
                    <td className="py-3">高，需要双端口或双存储体</td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-semibold">典型应用</td>
                    <td className="py-3 pr-4">通用 PC、服务器</td>
                    <td className="py-3">DSP、单片机；现代 CPU 的 L1 I-Cache / D-Cache 属“改进哈佛”</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-left text-[15px]">
                <thead>
                  <tr className="border-b border-[#DCD4C8] text-sm text-[#6B6258]">
                    <th className="py-2.5 pr-4 font-semibold">概念</th>
                    <th className="py-2.5 pr-4 font-semibold">定义</th>
                    <th className="py-2.5 font-semibold">常见误区</th>
                  </tr>
                </thead>
                <tbody className="text-[#4A443F]">
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">机器字长</td>
                    <td className="py-3 pr-4">CPU 一次整数运算能处理的位数，通常等于通用寄存器宽度</td>
                    <td className="py-3">不等于地址线位数，也不等于存储字长</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">指令字长</td>
                    <td className="py-3 pr-4">一条指令的二进制位数，可以是定长或变长</td>
                    <td className="py-3">RISC 通常定长，CISC 常为变长</td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-semibold">存储字长</td>
                    <td className="py-3 pr-4">一个存储单元所含的二进制位数，由 MDR 宽度决定</td>
                    <td className="py-3">按字节编址时存储字长常为 8 的倍数</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className={CARD}>
          <div className="mb-4 flex items-center gap-2">
            <Lightbulb className="h-5 w-5 text-amber-700" />
            <h2 className={KICKER}>模块 4 · 典型计算例题与分步解析</h2>
          </div>
          <div className={`space-y-5 ${BODY}`}>
            <div>
              <h3 className="font-serif-book text-xl font-bold text-[#2C2825]">例题 1：加权平均 CPI 与执行时间</h3>
              <p className="mt-2">
                某程序共 <strong>10⁶ 条</strong>指令，指令分布为：算术运算 40%（CPI=1）、
                访存 30%（CPI=2）、分支 20%（CPI=3）、其他 10%（CPI=4）。CPU 主频 <strong>2 GHz</strong>。
                求平均 CPI、执行时间与 MIPS。
              </p>
              <div className="mt-3 rounded-xl border border-[#DCE6DE] bg-[#F4F7F3] p-4 font-mono text-[15px] leading-relaxed text-[#2F5D45]">
                CPI = 0.4×1 + 0.3×2 + 0.2×3 + 0.1×4 = 0.4 + 0.6 + 0.6 + 0.4 = 2.0
                <br />
                T = IC × CPI / f = 10⁶ × 2.0 / (2×10⁹) = 1×10⁻³ s = 1 ms
                <br />
                MIPS = f / (CPI × 10⁶) = 2×10⁹ / (2.0×10⁶) = 1000
              </div>
              <p className="mt-2 text-sm text-[#8A5A2B]">
                易错点：平均 CPI 必须按<strong>指令条数比例加权</strong>，不能对各类 CPI 直接取算术平均；
                若题目给的是“各类指令的执行时间占比”，要先换算成条数占比。
              </p>
            </div>

            <div>
              <h3 className="font-serif-book text-xl font-bold text-[#2C2825]">例题 2：主频、CPI 与性能反解</h3>
              <p className="mt-2">
                机器 A：4 GHz、CPI = 2.0；机器 B：3 GHz、CPI = 1.5。同一程序指令数均为 10⁷ 条。
                (1) 比较两机执行时间；(2) 若要让 A 比 B 快 20%，A 的主频至少多少？
              </p>
              <div className="mt-3 rounded-xl border border-[#DCE6DE] bg-[#F4F7F3] p-4 font-mono text-[15px] leading-relaxed text-[#2F5D45]">
                T_A = 10⁷ × 2.0 / (4×10⁹) = 5 ms
                <br />
                T_B = 10⁷ × 1.5 / (3×10⁹) = 5 ms　→　两者性能相同
                <br />
                目标 T_A′ = T_B / 1.2 = 5 ms / 1.2 ≈ 4.167 ms
                <br />
                f_A′ = IC × CPI / T_A′ = 10⁷ × 2.0 / 4.167×10⁻³ ≈ 4.8 GHz
              </div>
              <p className="mt-2 text-sm text-[#8A5A2B]">
                易错点：“A 比 B 快 20%”指 T_A = T_B / 1.2，而不是 T_B × 0.8 后再除以 1.2；
                同时注意 GHz 与 10⁹ 的单位换算。
              </p>
            </div>
          </div>
        </div>

        <div className={CARD}>
          <div className="mb-4 flex items-center gap-2">
            <Gauge className="h-5 w-5 text-amber-700" />
            <h2 className={KICKER}>性能指标速查</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-left text-[15px]">
              <thead>
                <tr className="border-b border-[#DCD4C8] text-sm text-[#6B6258]">
                  <th className="py-2.5 pr-4 font-semibold">指标</th>
                  <th className="py-2.5 pr-4 font-semibold">符号</th>
                  <th className="py-2.5 pr-4 font-semibold">定义</th>
                  <th className="py-2.5 font-semibold">示例</th>
                </tr>
              </thead>
              <tbody>
                {metrics.map((m) => (
                  <tr key={m.name} className="border-b border-[#EFEAE1] last:border-0">
                    <td className="py-3 pr-4 font-semibold text-[#2C2825]">{m.name}</td>
                    <td className="py-3 pr-4 font-mono text-sm text-[#8A6A45]">{m.symbol}</td>
                    <td className="py-3 pr-4 text-[#57534E]">{m.desc}</td>
                    <td className="py-3 text-[#57534E]">{m.example}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-5 overflow-x-auto rounded-2xl border border-[#E8E2D9] bg-white p-5">
            <div className="min-w-[720px]">
              <HarvardVsVonSvg />
            </div>
          </div>
        </div>

        <div className={CARD}>
          <div className="mb-4 flex items-center gap-2">
            <Cpu className="h-5 w-5 text-amber-700" />
            <h2 className={KICKER}>实验室一：单条指令的逐拍微操作时序</h2>
          </div>
          <div className={`mb-5 ${BODY}`}>
            <p>
              逐步观察 <span className="font-mono text-sm">ADD R1, [0x0100]</span> 的取指、译码、执行全过程。
              橙色高亮表示本拍被驱动的寄存器或部件，右侧实时显示 PC / IR / MAR / MDR / PSW 的值。
            </p>
          </div>
          <InstructionCycleLab />
        </div>

        <div className={CARD}>
          <div className="mb-4 flex items-center gap-2">
            <Timer className="h-5 w-5 text-amber-700" />
            <h2 className={KICKER}>实验室二：双机性能参数联动计算</h2>
          </div>
          <div className={`mb-5 ${BODY}`}>
            <p>
              调节主频、CPI 与指令条数，实时观察执行时间、MIPS 与 IPC。重点验证：
              主频提升 25% 但 CPI 提升 60% 时，性能反而下降。
            </p>
          </div>
          <PerformanceLab />
        </div>
      </section>
    </article>
  );
}

export default ComputerSystemOverviewNote;
