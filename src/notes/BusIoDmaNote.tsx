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
          <span className="text-sm text-[#78716C]">阅读约 26 分钟</span>
        </div>
        <h1 className="font-serif-book text-3xl font-bold tracking-tight text-[#2C2825] sm:text-4xl">
          系统总线、中断机制与 DMA：定时方式、向量寻址与 CPU 开销定量分析
        </h1>
        <p className="max-w-4xl text-[15px] leading-relaxed text-[#57534E]">
          本篇给出总线的三组信号与同步 / 异步定时方式、中断隐指令与向量寻址的完整硬件流程，
          推导<strong>总线带宽、中断开销、DMA 周期挪用比例</strong>，
          并用两道数值例题量化程序查询、中断驱动与 DMA 的 CPU 代价。
        </p>
      </header>

      <section className="space-y-6">
        <div className="rounded-2xl border border-[#E3C6A4] bg-[#FFF8EE] p-5">
          <div className="flex items-center gap-2 text-sm font-bold tracking-wider text-[#8A5A2B] uppercase">
            <Bus className="h-4 w-4" /> 直觉破冰（仅此一段类比）
          </div>
          <p className="mt-2 text-[15px] leading-relaxed text-[#7A4A25]">
            总线可以类比为一条多车道公路：地址是“门牌号”，数据是“货物”，控制信号是“信号灯”。
            外设与 CPU 共用这条公路，因此需要仲裁决定谁先上路；
            DMA 相当于让搬运车队长期占用车道，只在启程与抵达时通知调度中心。
          </p>
        </div>

        <div className={CARD}>
          <div className="mb-4 flex items-center gap-2">
            <Bus className="h-5 w-5 text-amber-700" />
            <h2 className={KICKER}>模块 1 · 核心概念与严谨定义</h2>
          </div>
          <div className={`space-y-4 ${BODY}`}>
            <p>
              <strong>总线（Bus）</strong>是连接多个部件、被各部件分时共享的一组信号线及其协议。
              按层次分为片内总线、系统总线与通信总线；系统总线又分为
              <strong>数据总线 DB、地址总线 AB、控制总线 CB</strong> 三组：
            </p>
            <ul className="ml-1 list-disc space-y-2 pl-5">
              <li><strong>数据总线</strong>宽度决定一次传输的位数，通常等于机器字长或存储字长，双向。</li>
              <li><strong>地址总线</strong>宽度决定可直接寻址的空间大小 2<sup>n</sup>，单向（由主设备发出）。</li>
              <li><strong>控制总线</strong>传送读写、中断请求、总线请求 / 应答、时钟与复位等时序信号。</li>
            </ul>

            <h3 className="pt-2 font-serif-book text-xl font-bold text-[#2C2825]">总线定时：同步与异步</h3>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] border-collapse text-left text-[15px]">
                <thead>
                  <tr className="border-b border-[#DCD4C8] text-sm text-[#6B6258]">
                    <th className="py-2.5 pr-4 font-semibold">方式</th>
                    <th className="py-2.5 pr-4 font-semibold">时序依据</th>
                    <th className="py-2.5 pr-4 font-semibold">优点</th>
                    <th className="py-2.5 font-semibold">缺点与适用</th>
                  </tr>
                </thead>
                <tbody className="text-[#4A443F]">
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">同步定时</td>
                    <td className="py-3 pr-4">统一时钟，固定节拍数完成一次传输</td>
                    <td className="py-3 pr-4">协议简单、时序确定、易于流水</td>
                    <td className="py-3">必须按最慢设备设计节拍，快设备被拖慢；不适合跨速率总线</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">异步定时</td>
                    <td className="py-3 pr-4">请求 / 应答握手，无公共时钟</td>
                    <td className="py-3 pr-4">按设备实际速度传输，兼容性好</td>
                    <td className="py-3">握手线多、协议复杂、延迟不确定</td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-semibold">半同步定时</td>
                    <td className="py-3 pr-4">同步时钟 + 一条 WAIT 握手线</td>
                    <td className="py-3 pr-4">兼顾确定性与兼容慢设备</td>
                    <td className="py-3">仍需等待最慢设备的 WAIT 撤销</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p>
              异步握手的三种互锁方式：<strong>不互锁</strong>（请求与应答各自保持固定时间）、
              <strong>半互锁</strong>（请求方等应答到达才撤销请求）、
              <strong>全互锁</strong>（应答方也要等请求撤销才撤销应答）。全互锁最可靠，速度最慢。
            </p>

            <h3 className="pt-2 font-serif-book text-xl font-bold text-[#2C2825]">总线仲裁</h3>
            <p>
              多个主设备竞争总线时由仲裁器裁决。<strong>集中式仲裁</strong>有三种典型方式：
              <strong>链式查询</strong>（BR / BG 串行传递，线少但优先级固定、故障敏感）、
              <strong>计数器定时查询</strong>（设备号计数，优先级可轮转）、
              <strong>独立请求</strong>（每个设备独立 BR / BG，响应最快、线数最多）。
            </p>

            <h3 className="pt-2 font-serif-book text-xl font-bold text-[#2C2825]">中断隐指令与向量寻址流程</h3>
            <p>
              <strong>中断隐指令</strong>不是程序中的指令，而是 CPU 响应中断时由硬件自动完成的一组操作：
            </p>
            <ol className="ml-1 list-decimal space-y-1.5 pl-5">
              <li><strong>关中断</strong>：清除 PSW 中的中断允许位 IF，防止响应过程被同级中断打断。</li>
              <li><strong>保存断点</strong>：将当前 PC 压入系统栈（或保存到指定单元）。</li>
              <li><strong>保存现场</strong>：将 PSW 与通用寄存器压栈（部分体系由服务程序软件完成）。</li>
              <li><strong>引出服务程序</strong>：由中断类型号查向量表，取得入口地址送入 PC。</li>
            </ol>
            <p>
              向量寻址的地址计算为：<span className="font-mono text-sm">入口地址 = 向量表基址 + 类型号 × 表项长度</span>，
              取出表项内容（即服务程序首地址）后写入 PC，下一条取指即跳入中断服务程序。
              返回时执行中断返回指令，从栈中恢复 PSW 与 PC，实现断点续执行。
            </p>
            <p>
              按中断源分为<strong>外部中断（可屏蔽 INTR / 不可屏蔽 NMI）</strong>与
              <strong>内部异常</strong>；按处理方式分为<strong>屏蔽中断</strong>与<strong>不可屏蔽中断</strong>。
              优先级由中断控制器（如 8259A）或 CPU 内部逻辑裁定，高优先级可打断低优先级服务程序，形成<strong>中断嵌套</strong>。
            </p>
          </div>

          <div className="mt-5 overflow-x-auto rounded-2xl border border-[#E8E2D9] bg-white p-5">
            <div className="min-w-[720px]">
              <BusArchSvg />
            </div>
          </div>
        </div>

        <div className={CARD}>
          <div className="mb-4 flex items-center gap-2">
            <Zap className="h-5 w-5 text-amber-700" />
            <h2 className={KICKER}>模块 2 · 核心公式与数学推导</h2>
          </div>
          <div className={`space-y-4 ${BODY}`}>
            <div className="rounded-xl border border-[#E3C6A4] bg-[#FFF8EE] px-4 py-3 font-mono text-[15px] leading-relaxed text-[#7A4A25]">
              总线带宽 B = (总线宽度 W / 8) × 总线频率 f / 每次传输所需时钟数 N
              <br />
              传输时间 t = 数据量 / B
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[840px] border-collapse text-left text-[15px]">
                <thead>
                  <tr className="border-b border-[#DCD4C8] text-sm text-[#6B6258]">
                    <th className="py-2.5 pr-4 font-semibold">量</th>
                    <th className="py-2.5 pr-4 font-semibold">表达式</th>
                    <th className="py-2.5 font-semibold">变量说明</th>
                  </tr>
                </thead>
                <tbody className="text-[#4A443F]">
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">总线带宽</td>
                    <td className="py-3 pr-4 font-mono text-sm">B = W/8 × f / N</td>
                    <td className="py-3">W 为数据线位数，f 为总线时钟，N 为一次传输占用周期数</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">程序查询开销率</td>
                    <td className="py-3 pr-4 font-mono text-sm">η = t_poll / t_io</td>
                    <td className="py-3">t_poll 为轮询耗时，t_io 为设备完成一次传输的时间</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">中断方式 CPU 时间</td>
                    <td className="py-3 pr-4 font-mono text-sm">T_int = N_byte × c_int / f_cpu</td>
                    <td className="py-3">每字节 / 每字一次中断，c_int 为单次响应加服务周期数</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">DMA 方式 CPU 时间</td>
                    <td className="py-3 pr-4 font-mono text-sm">T_dma = (c_init + c_done) / f_cpu</td>
                    <td className="py-3">整块传送只在初始化与结束中断时占用 CPU</td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-semibold">周期挪用比例</td>
                    <td className="py-3 pr-4 font-mono text-sm">ρ = R_dev / W_blk × t_cycle</td>
                    <td className="py-3">R_dev 为设备速率，W_blk 为每次搬运字节数，t_cycle 为总线周期</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p>
              <strong>推导要点：</strong>中断方式的 CPU 开销与数据块大小成正比（每个字节都要进出内核一次），
              DMA 方式的 CPU 开销与数据块大小<strong>无关</strong>（只与传送次数有关）。
              因此块越大，DMA 的相对优势越明显——这正是磁盘、网卡等块设备必须使用 DMA 的定量原因。
            </p>
          </div>
        </div>

        <div className={CARD}>
          <div className="mb-4 flex items-center gap-2">
            <HardDrive className="h-5 w-5 text-amber-700" />
            <h2 className={KICKER}>模块 3 · 易混概念深度对比</h2>
          </div>
          <div className={`space-y-5 ${BODY}`}>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[880px] border-collapse text-left text-[15px]">
                <thead>
                  <tr className="border-b border-[#DCD4C8] text-sm text-[#6B6258]">
                    <th className="py-2.5 pr-4 font-semibold">方式</th>
                    <th className="py-2.5 pr-4 font-semibold">CPU 参与程度</th>
                    <th className="py-2.5 pr-4 font-semibold">并行性</th>
                    <th className="py-2.5 font-semibold">适用场景</th>
                  </tr>
                </thead>
                <tbody className="text-[#4A443F]">
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">程序查询</td>
                    <td className="py-3 pr-4">全程忙等，反复读状态寄存器</td>
                    <td className="py-3 pr-4">CPU 与 I/O 完全串行</td>
                    <td className="py-3">低速、简单设备；教学与裸机初始化</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">中断驱动</td>
                    <td className="py-3 pr-4">每次数据就绪进入一次内核</td>
                    <td className="py-3 pr-4">设备准备期间 CPU 可执行其他任务</td>
                    <td className="py-3">键盘、鼠标、串口等少量随机数据</td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-semibold">DMA</td>
                    <td className="py-3 pr-4">仅初始化与结束中断介入</td>
                    <td className="py-3 pr-4">数据搬运由 DMA 控制器独立完成</td>
                    <td className="py-3">磁盘、网卡、摄像头等高速块设备</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[880px] border-collapse text-left text-[15px]">
                <thead>
                  <tr className="border-b border-[#DCD4C8] text-sm text-[#6B6258]">
                    <th className="py-2.5 pr-4 font-semibold">维度</th>
                    <th className="py-2.5 pr-4 font-semibold">中断方式</th>
                    <th className="py-2.5 font-semibold">DMA 方式</th>
                  </tr>
                </thead>
                <tbody className="text-[#4A443F]">
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">数据通路</td>
                    <td className="py-3 pr-4">经 CPU 寄存器中转</td>
                    <td className="py-3">外设与主存直接交换</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">传输单位</td>
                    <td className="py-3 pr-4">字节或字</td>
                    <td className="py-3">数据块</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">CPU 响应时机</td>
                    <td className="py-3 pr-4">每次数据就绪都响应</td>
                    <td className="py-3">仅块传送开始与结束</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">总线占用</td>
                    <td className="py-3 pr-4">CPU 通过中断服务程序占用</td>
                    <td className="py-3">DMA 控制器接管，CPU 让出（Hold / HLDA）</td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-semibold">与主存冲突</td>
                    <td className="py-3 pr-4">无（由 CPU 统一访问）</td>
                    <td className="py-3">存在，需周期挪用或成组传送解决</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[880px] border-collapse text-left text-[15px]">
                <thead>
                  <tr className="border-b border-[#DCD4C8] text-sm text-[#6B6258]">
                    <th className="py-2.5 pr-4 font-semibold">维度</th>
                    <th className="py-2.5 pr-4 font-semibold">中断（Interrupt）</th>
                    <th className="py-2.5 font-semibold">异常（Exception）</th>
                  </tr>
                </thead>
                <tbody className="text-[#4A443F]">
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">来源</td>
                    <td className="py-3 pr-4">CPU 外部设备，异步</td>
                    <td className="py-3">CPU 内部执行指令时产生，同步</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">断点位置</td>
                    <td className="py-3 pr-4">当前指令执行完毕之后</td>
                    <td className="py-3">故障指令处或其后（视类型而定）</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-3 pr-4 font-semibold">典型例子</td>
                    <td className="py-3 pr-4">键盘、时钟、DMA 结束</td>
                    <td className="py-3">除零、缺页、越界、非法指令</td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-semibold">可屏蔽性</td>
                    <td className="py-3 pr-4">可屏蔽（IF=0 时被挂起）</td>
                    <td className="py-3">不可屏蔽，必须立刻处理</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="rounded-xl border border-[#DCE6DE] bg-[#F4F7F3] px-4 py-3">
              <strong>易混点：</strong>中断隐指令由硬件完成，程序员无法用指令调用；
              中断向量是“入口地址”而非“返回地址”；DMA 结束仍通过中断通知 CPU，
              所以 DMA <strong>并不取消中断</strong>，只是把“每字节一次”降为“每块一次”。
            </p>
          </div>
        </div>

        <div className={CARD}>
          <div className="mb-4 flex items-center gap-2">
            <Zap className="h-5 w-5 text-amber-700" />
            <h2 className={KICKER}>模块 4 · 典型计算例题与分步解析</h2>
          </div>
          <div className={`space-y-6 ${BODY}`}>
            <div>
              <h3 className="font-serif-book text-xl font-bold text-[#2C2825]">例题 1：中断方式与 DMA 方式的 CPU 开销</h3>
              <p className="mt-2">
                从磁盘读入 <strong>4 KB</strong> 数据块，CPU 主频 <strong>1 GHz</strong>。
                中断方式下每次中断的响应加服务共 <strong>200</strong> 个时钟周期；
                DMA 方式下初始化占 <strong>1000</strong> 个周期，结束中断占 <strong>200</strong> 个周期。
                分别求两种方式的 CPU 占用时间与倍数关系。
              </p>
              <div className="mt-3 rounded-xl border border-[#DCE6DE] bg-[#F4F7F3] p-4 font-mono text-[15px] leading-relaxed text-[#2F5D45]">
                中断：4096 字节 × 200 周期 = 819 200 周期
                <br />
                T_int = 819 200 / 10⁹ = 0.8192 ms
                <br />
                DMA：1000 + 200 = 1 200 周期
                <br />
                T_dma = 1 200 / 10⁹ = 1.2 μs
                <br />
                倍数 = 819 200 / 1 200 ≈ 683
              </div>
              <p className="mt-2 text-sm text-[#8A5A2B]">
                易错点：中断方式按<strong>字节数</strong>计次，不是按块计次；
                DMA 初始化开销是常数，与块大小无关，因此块越大优势越显著。
              </p>
            </div>

            <div>
              <h3 className="font-serif-book text-xl font-bold text-[#2C2825]">例题 2：总线带宽与传输时间</h3>
              <p className="mt-2">
                某同步总线数据线 <strong>32 位</strong>，总线时钟 <strong>100 MHz</strong>，
                每次传输占用 <strong>2</strong> 个时钟周期。求总线带宽；传输 4 KB 数据块需要多长时间？
              </p>
              <div className="mt-3 rounded-xl border border-[#DCE6DE] bg-[#F4F7F3] p-4 font-mono text-[15px] leading-relaxed text-[#2F5D45]">
                B = (32 / 8) B × 100×10⁶ / 2 = 4 × 50×10⁶ = 200 MB/s
                <br />
                t = 4096 B / 200×10⁶ B/s = 20.48 μs
                <br />
                若改为每周期传输一次：B = 400 MB/s，t = 10.24 μs
              </div>
              <p className="mt-2 text-sm text-[#8A5A2B]">
                易错点：总线宽度单位是<strong>位</strong>，带宽单位是<strong>字节/秒</strong>，必须除以 8；
                地址线宽度只决定寻址空间，不决定带宽。
              </p>
            </div>

            <div>
              <h3 className="font-serif-book text-xl font-bold text-[#2C2825]">例题 3：DMA 周期挪用的 CPU 影响</h3>
              <p className="mt-2">
                某外设速率 <strong>20 MB/s</strong>，DMA 每次搬运 <strong>4 B</strong>，
                每次占用总线 <strong>100 ns</strong>。求总线被 DMA 占用的比例；
                若 CPU 存取周期同为 100 ns，CPU 有效算力下降多少？
              </p>
              <div className="mt-3 rounded-xl border border-[#DCE6DE] bg-[#F4F7F3] p-4 font-mono text-[15px] leading-relaxed text-[#2F5D45]">
                每秒搬运次数 = 20×10⁶ / 4 = 5×10⁶ 次
                <br />
                占用比例 ρ = 5×10⁶ × 100×10⁻⁹ = 0.5 = 50%
                <br />
                CPU 可用总线时间降至 50%，等效算力下降 50%
              </div>
              <p className="mt-2 text-sm text-[#8A5A2B]">
                易错点：周期挪用是“偷一个总线周期”，不是“停止 CPU”；
                当 ρ 接近 1 时，DMA 会显著拖慢 CPU，此时应改用成组传送（突发模式）以摊薄仲裁开销。
              </p>
            </div>
          </div>
        </div>

        <div className={CARD}>
          <div className="mb-4 flex items-center gap-2">
            <HardDrive className="h-5 w-5 text-amber-700" />
            <h2 className={KICKER}>速查：三种 I/O 方式的工程取舍</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left text-[15px]">
              <thead>
                <tr className="border-b border-[#DCD4C8] text-sm text-[#6B6258]">
                  <th className="py-2.5 pr-4 font-semibold">方式</th>
                  <th className="py-2.5 pr-4 font-semibold">CPU 开销</th>
                  <th className="py-2.5 pr-4 font-semibold">传输速率</th>
                  <th className="py-2.5 font-semibold">典型设备</th>
                </tr>
              </thead>
              <tbody>
                {COMPARE.map((c) => (
                  <tr key={c.key} className="border-b border-[#EFEAE1] last:border-0">
                    <td className="py-3 pr-4 font-semibold text-[#2C2825]">{c.key}</td>
                    <td className="py-3 pr-4 text-[#57534E]">{c.cpu}</td>
                    <td className="py-3 pr-4 text-[#57534E]">{c.speed}</td>
                    <td className="py-3 text-[#57534E]">{c.os}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className={CARD}>
          <div className="mb-4 flex items-center gap-2">
            <Zap className="h-5 w-5 text-amber-700" />
            <h2 className={KICKER}>实验室：4 KB 数据块的三种 I/O 时序对比</h2>
          </div>
          <div className={`mb-5 ${BODY}`}>
            <p>
              单步观察中断驱动与 DMA 两种方式下 CPU、总线与设备的状态切换，
              右侧实时统计 CPU 占用周期与总线空闲比例。注意 DMA 只在首尾两处打断 CPU。
            </p>
          </div>
          <IoLab />
        </div>
      </section>
    </article>
  );
}

export default BusIoDmaNote;
