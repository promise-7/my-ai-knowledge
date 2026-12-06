import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bus, ChevronLeft, ChevronRight, HardDrive, Pause, Play, RotateCcw, Zap } from 'lucide-react';

const CARD = 'rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-6';
const KICKER = 'text-sm font-bold tracking-wider text-amber-800 uppercase';
const BODY = 'text-[15px] leading-relaxed text-[#4A443F]';

function BusArchSvg() {
  return (
    <svg viewBox="0 0 900 480" className="w-full" role="img" aria-label="系统三总线、DMA 控制器与中断向量表架构图">
      <defs>
        <marker id="busArrow" markerWidth="9" markerHeight="9" refX="7" refY="4.5" orient="auto">
          <path d="M0,0 L9,4.5 L0,9 z" fill="#9C948B" />
        </marker>
        <marker id="busArrowAmber" markerWidth="9" markerHeight="9" refX="7" refY="4.5" orient="auto">
          <path d="M0,0 L9,4.5 L0,9 z" fill="#C4925A" />
        </marker>
      </defs>

      <rect x="40" y="38" width="190" height="86" rx="12" fill="#EFF5F1" stroke="#B8D0C1" strokeWidth="1.8" />
      <text x="60" y="66" fontSize="15" fontWeight="700" fill="#2F5D45">CPU</text>
      <text x="60" y="88" fontSize="12" fill="#4A5D52">取指 / 执行 / 响应中断</text>
      <text x="60" y="108" fontSize="12" fill="#4A5D52">PC · PSW · 通用寄存器</text>

      <rect x="300" y="38" width="220" height="86" rx="12" fill="#F4F7F3" stroke="#B8D0C1" strokeWidth="1.8" />
      <text x="320" y="66" fontSize="15" fontWeight="700" fill="#2F5D45">主存</text>
      <text x="320" y="88" fontSize="12" fill="#4A5D52">程序 / 数据 / DMA 缓冲区</text>
      <text x="320" y="108" fontSize="12" fill="#4A5D52">按地址读写</text>

      <rect x="590" y="38" width="260" height="86" rx="12" fill="#FAF1E6" stroke="#E3C6A4" strokeWidth="1.8" />
      <text x="610" y="66" fontSize="15" fontWeight="700" fill="#7A4A25">DMA 控制器</text>
      <text x="610" y="88" fontSize="12" fill="#7A633F">源地址 / 目的地址 / 计数器</text>
      <text x="610" y="108" fontSize="12" fill="#7A633F">接管总线，成批搬运，结束时中断</text>

      <rect x="40" y="286" width="190" height="76" rx="12" fill="#FDFBF7" stroke="#D8D0C5" strokeWidth="1.6" />
      <text x="60" y="312" fontSize="15" fontWeight="700" fill="#4A443F">中断控制器</text>
      <text x="60" y="334" fontSize="12" fill="#57534E">IRQ 排队 · 优先级 · 屏蔽</text>
      <text x="60" y="352" fontSize="12" fill="#57534E">向 CPU 发中断请求</text>

      <rect x="300" y="286" width="220" height="76" rx="12" fill="#FDFBF7" stroke="#D8D0C5" strokeWidth="1.6" />
      <text x="320" y="312" fontSize="15" fontWeight="700" fill="#4A443F">中断向量表</text>
      <text x="320" y="334" fontSize="12" fill="#57534E">向量号 → 服务程序入口</text>
      <text x="320" y="352" fontSize="12" fill="#57534E">保存 PC / PSW 后查表跳转</text>

      <rect x="590" y="286" width="260" height="76" rx="12" fill="#FAF1E6" stroke="#E3C6A4" strokeWidth="1.6" />
      <text x="610" y="312" fontSize="15" fontWeight="700" fill="#7A4A25">磁盘 / 网卡等外设</text>
      <text x="610" y="334" fontSize="12" fill="#7A633F">设备控制器 + 数据缓冲区</text>
      <text x="610" y="352" fontSize="12" fill="#7A633F">DMA 请求线 DRQ / 应答 DACK</text>

      <rect x="40" y="172" width="810" height="88" rx="14" fill="#F8F4EC" stroke="#E0D6C7" strokeWidth="1.6" />
      <text x="60" y="196" fontSize="14" fontWeight="700" fill="#5C5348">系统总线（三组线共享）</text>

      <line x1="70" y1="216" x2="820" y2="216" stroke="#7FA38D" strokeWidth="4" />
      <text x="70" y="248" fontSize="12" fontWeight="700" fill="#2F5D45">数据总线 DB</text>
      <text x="180" y="248" fontSize="12" fill="#4F7F63">一次能传多少位（8/16/32/64）</text>

      <line x1="70" y1="228" x2="820" y2="228" stroke="#C4925A" strokeWidth="4" />
      <text x="500" y="200" fontSize="12" fontWeight="700" fill="#8A5A2B">地址总线 AB</text>
      <text x="610" y="200" fontSize="12" fill="#A65E35">宽度决定寻址空间 2ⁿ</text>

      <line x1="70" y1="240" x2="820" y2="240" stroke="#8C837A" strokeWidth="4" />
      <text x="360" y="262" fontSize="12" fontWeight="700" fill="#57534E">控制总线 CB</text>
      <text x="460" y="262" fontSize="12" fill="#78716C">读 / 写 / 中断 / 总线请求 / 仲裁 / 时钟</text>

      <path d="M 135 126 L 135 170" fill="none" stroke="#9C948B" strokeWidth="2" markerEnd="url(#busArrow)" />
      <path d="M 410 126 L 410 170" fill="none" stroke="#9C948B" strokeWidth="2" markerEnd="url(#busArrow)" />
      <path d="M 720 126 L 720 170" fill="none" stroke="#9C948B" strokeWidth="2" markerEnd="url(#busArrow)" />
      <path d="M 135 260 L 135 284" fill="none" stroke="#9C948B" strokeWidth="2" markerEnd="url(#busArrow)" />
      <path d="M 410 260 L 410 284" fill="none" stroke="#9C948B" strokeWidth="2" markerEnd="url(#busArrow)" />
      <path d="M 720 260 L 720 284" fill="none" stroke="#9C948B" strokeWidth="2" markerEnd="url(#busArrow)" />

      <path d="M 232 94 C 270 94 270 94 298 94" fill="none" stroke="#7FA38D" strokeWidth="2" markerEnd="url(#busArrow)" />
      <text x="234" y="84" fontSize="12" fill="#4F7F63">地址 + 数据</text>
      <path d="M 522 94 C 552 94 560 94 588 94" fill="none" stroke="#C4925A" strokeWidth="2" markerEnd="url(#busArrowAmber)" />
      <text x="520" y="84" fontSize="12" fill="#A65E35">DRQ / DACK</text>
      <path d="M 588 120 C 430 150 250 150 160 128" fill="none" stroke="#C4925A" strokeWidth="2" markerEnd="url(#busArrowAmber)" />
      <text x="330" y="148" fontSize="12" fill="#A65E35">DMA 请求 / CPU 让出总线（Hold / HLDA）</text>

      <rect x="40" y="390" width="810" height="64" rx="10" fill="#FDFBF7" stroke="#E6DFD3" />
      <text x="58" y="414" fontSize="12" fill="#4A443F">程序查询：CPU 反复读状态寄存器，忙等，效率最低。</text>
      <text x="58" y="438" fontSize="12" fill="#4A443F">中断驱动：设备就绪才打断 CPU，适合少量、随机到达的数据。</text>
      <text x="430" y="414" fontSize="12" fill="#4A443F">DMA：硬件成批搬运，CPU 只在开始/结束时介入。</text>
      <text x="430" y="438" fontSize="12" fill="#4A443F">周期挪用：DMA 每次偷一个总线周期，CPU 短暂等待。</text>
    </svg>
  );
}

interface IoStep {
  label: string;
  detail: string;
  duration: number;
  cpu: number;
  bus: 'cpu' | 'dma' | 'device' | 'idle';
}

const SECTORS = 4;

const INTERRUPT_STEPS: IoStep[] = Array.from({ length: SECTORS }, (_, i) => [
  {
    label: `设备准备第 ${i + 1} 扇区（1 KB）`,
    detail: '磁盘把数据读入设备控制器缓冲区，CPU 可以继续执行其他进程，此时总线归设备使用。',
    duration: 4,
    cpu: 0,
    bus: 'device' as const,
  },
  {
    label: `第 ${i + 1} 扇区就绪 → 中断响应`,
    detail: '设备发出中断请求，CPU 执行完当前指令后进入中断周期：关中断、保存 PC/PSW、查中断向量表。',
    duration: 1,
    cpu: 1,
    bus: 'cpu' as const,
  },
  {
    label: `中断服务程序 PIO 搬运第 ${i + 1} 扇区`,
    detail: 'CPU 在中断服务程序里用程序控制方式逐字搬运 1 KB，期间总线被 CPU 占用，无法做别的事。',
    duration: 10,
    cpu: 10,
    bus: 'cpu' as const,
  },
]).flat();

const DMA_STEPS: IoStep[] = [
  {
    label: 'CPU 初始化 DMA 控制器',
    detail: 'CPU 设置源地址（磁盘缓冲区）、目的地址（内存）、传送字节数 4 KB 和方向，然后启动 DMA。',
    duration: 2,
    cpu: 2,
    bus: 'cpu',
  },
  ...Array.from({ length: SECTORS }, (_, i) => ({
    label: `DMA 接管总线搬运第 ${i + 1} 扇区`,
    detail:
      'DMA 控制器直接在主存与设备之间搬运数据，CPU 通过“周期挪用”偶尔让出一个总线周期，仍能继续执行指令。',
    duration: 6,
    cpu: 1,
    bus: 'dma' as const,
  })),
  {
    label: 'DMA 完成 → 中断后处理',
    detail: '整块 4 KB 搬完后 DMA 才发一次中断，CPU 进入驱动做校验、唤醒等待进程等收尾工作。',
    duration: 2,
    cpu: 2,
    bus: 'cpu',
  },
];

const BUS_LABEL: Record<IoStep['bus'], string> = {
  cpu: 'CPU 占用',
  dma: 'DMA 占用',
  device: '设备占用',
  idle: '空闲',
};

const BUS_COLOR: Record<IoStep['bus'], { bar: string; chip: string; text: string }> = {
  cpu: { bar: '#6B8E78', chip: '#EFF5F1', text: '#2F5D45' },
  dma: { bar: '#C4925A', chip: '#FFF8EE', text: '#8A5A2B' },
  device: { bar: '#B8AFA4', chip: '#F3EFE8', text: '#57534E' },
  idle: { bar: '#E6DFD3', chip: '#FAF8F5', text: '#8C837A' },
};

function IoLab() {
  const [mode, setMode] = useState<'interrupt' | 'dma'>('interrupt');
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const runRef = useRef(0);
  const timerRef = useRef<number | null>(null);

  const steps = mode === 'interrupt' ? INTERRUPT_STEPS : DMA_STEPS;
  const max = steps.length - 1;
  const total = steps.reduce((s, x) => s + x.duration, 0);
  const cpuTotal = steps.reduce((s, x) => s + x.cpu, 0);
  const cpuRate = (cpuTotal / total) * 100;

  const intTotal = INTERRUPT_STEPS.reduce((s, x) => s + x.duration, 0);
  const intCpu = INTERRUPT_STEPS.reduce((s, x) => s + x.cpu, 0);
  const dmaTotal = DMA_STEPS.reduce((s, x) => s + x.duration, 0);
  const dmaCpu = DMA_STEPS.reduce((s, x) => s + x.cpu, 0);

  const elapsed = useMemo(() => steps.slice(0, index + 1).reduce((s, x) => s + x.duration, 0), [steps, index]);
  const current = steps[Math.min(index, max)];
  const finished = index === max;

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
    }, 1300);
    return () => {
      if (timerRef.current !== null) window.clearInterval(timerRef.current);
      timerRef.current = null;
    };
  }, [playing, max]);

  useEffect(() => {
    setIndex(0);
    setPlaying(false);
  }, [mode]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex rounded-xl border border-[#D8D0C5] bg-[#F3EFE8] p-1">
          {(['interrupt', 'dma'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`rounded-lg px-3.5 py-2 text-sm font-semibold transition ${
                mode === m ? 'bg-white text-[#2C2825] shadow-sm' : 'text-[#6B6258] hover:text-[#2C2825]'
              }`}
            >
              {m === 'interrupt' ? '传统中断 + PIO（4 KB）' : 'DMA 方式（4 KB）'}
            </button>
          ))}
        </div>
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

      <div className="grid gap-3 sm:grid-cols-2">
        {[
          { key: 'interrupt', name: '传统中断 + PIO', total: intTotal, cpu: intCpu },
          { key: 'dma', name: 'DMA 方式', total: dmaTotal, cpu: dmaCpu },
        ].map((m) => {
          const rate = (m.cpu / m.total) * 100;
          const active = mode === m.key;
          return (
            <div
              key={m.key}
              className={`rounded-2xl border p-4 transition ${
                active ? 'border-[#C4925A] bg-[#FFFCF7] shadow-sm' : 'border-[#E8E1D6] bg-white'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-[#57534E]">{m.name}</span>
                <span className={`rounded-full px-2.5 py-0.5 text-sm font-bold ${rate > 50 ? 'bg-[#C4925A] text-white' : 'bg-[#6B8E78] text-white'}`}>
                  CPU {rate.toFixed(1)}%
                </span>
              </div>
              <div className="mt-2 h-3 overflow-hidden rounded-full bg-[#EDE7DC]">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{ width: `${rate}%`, backgroundColor: rate > 50 ? '#C4925A' : '#6B8E78' }}
                />
              </div>
              <div className="mt-2 flex justify-between text-sm text-[#78716C]">
                <span>总耗时 {m.total} 单位</span>
                <span>CPU 忙 {m.cpu} 单位</span>
              </div>
            </div>
          );
        })}
      </div>

      <div className="rounded-2xl border border-[#E8E1D6] bg-[#FAF8F5] p-4">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-bold tracking-wider text-[#6B6258] uppercase">总线占用时间轴</span>
          <span className="font-mono text-sm text-[#8C837A]">已推进 {elapsed} / {total} 单位</span>
        </div>
        <div className="flex h-10 overflow-hidden rounded-lg border border-[#D8D0C5]">
          {steps.map((s, i) => (
            <div
              key={`${mode}-${i}`}
              className={`flex items-center justify-center border-r border-white/60 text-[11px] font-bold text-white transition ${
                i === index ? 'ring-2 ring-inset ring-[#2C2825]' : ''
              } ${i < index ? 'opacity-60' : ''}`}
              style={{ width: `${(s.duration / total) * 100}%`, backgroundColor: BUS_COLOR[s.bus].bar }}
              title={`${s.label}（${s.duration} 单位，${BUS_LABEL[s.bus]}）`}
            >
              {i === index ? '▶' : ''}
            </div>
          ))}
        </div>
        <div className="mt-2 flex flex-wrap gap-3 text-sm text-[#6B6258]">
          {(Object.keys(BUS_LABEL) as IoStep['bus'][]).map((b) => (
            <span key={b} className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: BUS_COLOR[b].bar }} />
              {BUS_LABEL[b]}
            </span>
          ))}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="rounded-2xl border border-[#E8E1D6] bg-white p-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-[#2F4A3C] px-3 py-1 text-sm font-semibold text-white">
              第 {index + 1} / {steps.length} 步
            </span>
            <span
              className="rounded-full px-3 py-1 text-sm font-semibold"
              style={{ backgroundColor: BUS_COLOR[current.bus].chip, color: BUS_COLOR[current.bus].text }}
            >
              当前总线：{BUS_LABEL[current.bus]}
            </span>
          </div>
          <h4 className="mt-2.5 font-serif-book text-xl font-bold text-[#2C2825]">{current.label}</h4>
          <p className={`mt-2 ${BODY}`}>{current.detail}</p>
        </div>
        <div className="rounded-2xl border border-[#E8E1D6] bg-white p-5">
          <div className="text-sm font-bold tracking-wider text-[#6B6258] uppercase">CPU 时间去哪了</div>
          <div className="mt-2 text-[15px] leading-relaxed text-[#4A443F]">
            本步耗时 <strong>{current.duration}</strong> 单位，其中 CPU 忙 <strong>{current.cpu}</strong> 单位。
            {current.cpu === 0 ? ' CPU 完全空闲，可以运行其他进程。' : current.bus === 'dma' ? ' CPU 只被周期挪用少量总线周期。' : ' CPU 被 I/O 占用，无法推进其他工作。'}
          </div>
          <div className="mt-3 border-t border-[#EFEAE1] pt-3">
            <div className="flex justify-between text-sm text-[#6B6258]">
              <span>当前方式累计 CPU 占用率</span>
              <span className="font-mono font-bold text-[#2C2825]">{finished ? cpuRate.toFixed(1) : ((steps.slice(0, index + 1).reduce((s, x) => s + x.cpu, 0) / Math.max(elapsed, 1)) * 100).toFixed(1)}%</span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#EDE7DC]">
              <div className="h-full rounded-full bg-[#6B8E78] transition-all" style={{ width: `${finished ? cpuRate : (steps.slice(0, index + 1).reduce((s, x) => s + x.cpu, 0) / Math.max(elapsed, 1)) * 100}%` }} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const COMPARE = [
  { key: '查询', cpu: '最高（忙等）', speed: '慢', use: '简单嵌入式、低速设备', os: 'OS 很少用，浪费 CPU' },
  { key: '中断', cpu: '较高（每批数据都要进内核）', speed: '中', use: '键盘、鼠标、少量随机数据', os: '系统调用 / 时钟 / 设备完成通知' },
  { key: 'DMA', cpu: '最低（只参与开始和结束）', speed: '快', use: '磁盘、网卡、摄像头等成块数据', os: '块设备驱动 + DMA 缓冲区管理' },
];

export function BusIoDmaNote() {
  return (
    <article className="space-y-10">
      <header className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center rounded-full border border-[#E6DFD3] bg-[#FAF8F5] px-3 py-1 text-sm font-semibold tracking-wide text-[#57534E]">
            CO.05 · 总线与 I/O
          </span>
          <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-sm font-semibold tracking-wide text-amber-800">
            计算机组成原理
          </span>
          <span className="text-sm text-[#78716C]">阅读约 20 分钟</span>
        </div>
        <h1 className="font-serif-book text-3xl font-bold tracking-tight text-[#2C2825] sm:text-4xl">
          外设通信桥梁：系统总线仲裁、中断隐指令与 DMA 实验室
        </h1>
        <p className="max-w-4xl text-[15px] leading-relaxed text-[#57534E]">
          CPU 再快，也得通过<strong>总线</strong>才能和内存、磁盘、网卡说话。这一篇讲清三总线、中断隐指令与
          DMA 的“硬件秘书”分工，并用 4 KB 磁盘读取实验对比 CPU 占用率——这正是操作系统中断与设备驱动的地基。
        </p>
      </header>

      <section className="space-y-6">
        <div className={CARD}>
          <div className="mb-4 flex items-center gap-2">
            <Bus className="h-5 w-5 text-amber-700" />
            <h2 className={KICKER}>三总线：地址线指路，数据线送货，控制线下命令</h2>
          </div>
          <div className={`space-y-4 ${BODY}`}>
            <p>
              把主板想成一条<strong>城市主干道</strong>。CPU、内存、磁盘控制器、网卡都住在路边，
              谁想送东西，都得先上路。这条路不是一根线，而是三组分工明确的线：
            </p>
            <ul className="ml-1 list-disc space-y-2 pl-5">
              <li>
                <strong>地址总线（AB）：</strong>负责“去哪”。宽度决定能寻址多少空间：
                32 根地址线 = 2³² = 4 GB 寻址空间；64 根就是 2⁶⁴。
              </li>
              <li>
                <strong>数据总线（DB）：</strong>负责“送什么”。宽度决定一次能并行传多少位：
                64 位数据总线一次传 8 字节。
              </li>
              <li>
                <strong>控制总线（CB）：</strong>负责“怎么传”。读/写信号、中断请求、总线请求/应答、时钟、复位都在这里。
              </li>
            </ul>
            <p>
              总线是<strong>共享资源</strong>，同一时刻只能有一个主设备控制它。CPU、DMA 控制器都可能想当“主设备”，
              于是需要<strong>总线仲裁</strong>：链式查询、计数器定时查询、独立请求等方式，决定谁先上车。
              仲裁的意义是公平与效率，避免多个设备同时驱动总线导致数据冲突。
            </p>
            <p>
              带宽也很直观：总线带宽 = 每次传输字节数 × 每秒传输次数。16 位宽、100 MHz、每个周期传一次，
              带宽就是 2 B × 100 M = 200 MB/s。I/O 再快，也快不过这条路的带宽上限。
            </p>
          </div>
        </div>

        <div className={CARD}>
          <div className="mb-4 flex items-center gap-2">
            <Zap className="h-5 w-5 text-amber-700" />
            <h2 className={KICKER}>三种 I/O 方式：从“反复问”到“硬件秘书”</h2>
          </div>
          <div className={`space-y-4 ${BODY}`}>
            <p>
              <strong>① 程序查询（轮询）：</strong>CPU 一遍遍读设备状态寄存器：“好了吗？好了吗？”
              好了就自己搬一个数据。设备慢的时候，CPU 大量时间浪费在忙等上。就像你站在快递柜前不停刷新，
              什么正事也干不了。
            </p>
            <p>
              <strong>② 中断驱动：</strong>设备准备好后主动拉高中断请求线。CPU 执行完当前指令，
              进入<strong>中断周期</strong>，由硬件“隐指令”自动完成三件事：<strong>关中断、保存 PC 和 PSW、
              根据中断向量号查中断向量表</strong>，跳到中断服务程序。这样 CPU 平时可以干别的，只在设备就绪时被打断。
            </p>
            <p>
              <strong>③ DMA（直接存储器访问）：</strong>磁盘要读 4 KB，如果每读一个字都中断一次，CPU 会被打断上千次。
              DMA 的思路是请一个<strong>硬件秘书</strong>：CPU 只需告诉 DMA 控制器“从磁盘缓冲区搬到内存 0x2000，
              共 4 KB”，然后就可以去忙别的。DMA 控制器自己接管总线，成批搬运，搬完才发一次中断。
              CPU 只在开始和结束介入，中间几乎不操心。
            </p>
            <div className="rounded-xl border border-[#E3C6A4] bg-[#FFF8EE] px-4 py-3 text-[15px] leading-relaxed text-[#7A4A25]">
              <strong>周期挪用（Cycle Stealing）：</strong>DMA 不能永远霸占总线，否则 CPU 没法取指。
              它通常一次只“偷”一个总线周期，搬一个数据就让出，CPU 短暂等待后继续。这样既保证传输，
              又不让 CPU 完全停摆。
            </div>
            <p>
              <strong>与操作系统的衔接：</strong>中断是用户态进入内核态的唯一硬件入口，时钟中断驱动时间片轮转，
              设备中断唤醒阻塞进程；DMA 完成中断则是块设备驱动的工作起点。理解隐指令保存 PC/PSW，
              就理解了进程上下文切换为什么要保存这些寄存器。
            </p>
          </div>

          <div className="mt-5 overflow-x-auto rounded-2xl border border-[#E8E2D9] bg-white p-5">
            <div className="min-w-[760px]">
              <BusArchSvg />
            </div>
          </div>

          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left text-[15px]">
              <thead>
                <tr className="border-b border-[#DCD4C8] text-sm text-[#6B6258]">
                  <th className="py-2.5 pr-4 font-semibold">方式</th>
                  <th className="py-2.5 pr-4 font-semibold">CPU 占用</th>
                  <th className="py-2.5 pr-4 font-semibold">速度</th>
                  <th className="py-2.5 pr-4 font-semibold">典型场景</th>
                  <th className="py-2.5 font-semibold">OS 中的对应</th>
                </tr>
              </thead>
              <tbody>
                {COMPARE.map((r) => (
                  <tr key={r.key} className="border-b border-[#EFEAE1] last:border-0">
                    <td className="py-3 pr-4 font-semibold text-[#2C2825]">{r.key}</td>
                    <td className="py-3 pr-4 text-[#57534E]">{r.cpu}</td>
                    <td className="py-3 pr-4 text-[#57534E]">{r.speed}</td>
                    <td className="py-3 pr-4 text-[#57534E]">{r.use}</td>
                    <td className="py-3 text-[#57534E]">{r.os}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className={CARD}>
          <div className="mb-4 flex items-center gap-2">
            <HardDrive className="h-5 w-5 text-amber-700" />
            <h2 className={KICKER}>实验室：磁盘读取 4 KB，中断 vs DMA 谁更省 CPU</h2>
          </div>
          <div className={`mb-5 ${BODY}`}>
            <p>
              下面用<strong>示意时间单位</strong>模拟两种方式读取 4 KB（分 4 个 1 KB 扇区）。
              切换方式、单步推进，观察总线时间轴上绿色（CPU）与陶土色（DMA）的占比，
              以及右侧 CPU 占用率如何变化。传统方式每个扇区都要 CPU 亲自搬；DMA 只在开始和结束出现。
            </p>
          </div>
          <IoLab />
        </div>

        <div className={CARD}>
          <div className="mb-4 flex items-center gap-2">
            <Zap className="h-5 w-5 text-amber-700" />
            <h2 className={KICKER}>把这一章接回操作系统</h2>
          </div>
          <div className={`space-y-4 ${BODY}`}>
            <p>
              学完 CO.05，你已经握住了《操作系统》的三把钥匙：
            </p>
            <ul className="ml-1 list-disc space-y-2 pl-5">
              <li>
                <strong>中断：</strong>从用户态陷入内核、时钟中断触发调度、设备完成唤醒进程，全部以中断响应和
                隐指令保存现场为起点。没有中断，OS 就无法从用户程序手里拿回 CPU。
              </li>
              <li>
                <strong>DMA：</strong>块设备驱动把缓冲区地址和长度交给 DMA 控制器，自己阻塞等待；DMA 完成后发中断，
                驱动被唤醒并做校验。这就是“同步阻塞 I/O”背后的硬件流程。
              </li>
              <li>
                <strong>总线与寄存器：</strong>驱动读写设备控制器的寄存器，本质上是通过总线访问特定地址；
                设备的中断号、DMA 通道、I/O 端口都是 OS 需要管理的资源。
              </li>
            </ul>
            <p>
              下一站《操作系统》会把这些硬件动作抽象成进程、中断处理程序、设备驱动和 I/O 子系统。
              回头再看这张总线图，你会发现 OS 并不是悬空的管理者，而是踩在这些电信号上工作的。
            </p>
          </div>
        </div>
      </section>
    </article>
  );
}

export default BusIoDmaNote;
