import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Calculator,
  Check,
  ChevronLeft,
  ChevronRight,
  Database,
  Disc3,
  FileText,
  Film,
  Gauge,
  HardDrive,
  Layers,
  Lightbulb,
  ListOrdered,
  Map,
  MoveHorizontal,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Target,
  Timer,
} from 'lucide-react';

const DEFAULT_HEAD = 53;
const DEFAULT_REQUESTS: number[] = [98, 183, 37, 122, 14, 124, 65, 67];
const MAX_TRACK = 199;

type DiskAlgo = 'FCFS' | 'SSTF' | 'SCAN' | 'CSCAN';
type TargetKind = 'request' | 'boundary' | 'jump';

interface DiskAlgoMeta {
  id: DiskAlgo;
  label: string;
  short: string;
  desc: string;
}

const DISK_ALGOS: DiskAlgoMeta[] = [
  {
    id: 'FCFS',
    label: 'FCFS 先来先服务',
    short: '按请求到达顺序',
    desc: '按到达顺序依次服务。公平、实现简单，但磁头会在盘面两端来回横跳，平均寻道通常最差。',
  },
  {
    id: 'SSTF',
    label: 'SSTF 最短寻道时间优先',
    short: '每次挑最近的',
    desc: '每次选择离当前磁头最近的请求。平均寻道最短，但远端请求可能长期得不到服务（饥饿）。',
  },
  {
    id: 'SCAN',
    label: 'SCAN 电梯扫描算法',
    short: '单向扫到底再折返',
    desc: '沿磁道号增大方向一路服务，扫到 199 端点再折返。像电梯一样只改一次方向，寻道更平稳。',
  },
  {
    id: 'CSCAN',
    label: 'C-SCAN 循环扫描算法',
    short: '单向服务 + 快速回程',
    desc: '只在一个方向服务，到达 199 后快速回到 0 再继续单向扫描。等待时间更均匀，代价是回程磁道。',
  },
];

interface TargetMove {
  track: number;
  kind: TargetKind;
}

interface SeekPoint {
  track: number;
  distance: number;
  total: number;
  isJump: boolean;
  isBoundary: boolean;
  served: number | null;
}

interface DiskSim {
  points: SeekPoint[];
  servedOrder: number[];
  total: number;
  average: number;
}

function buildTargets(algo: DiskAlgo, head: number, requests: number[]): TargetMove[] {
  if (algo === 'FCFS') {
    return requests.map((track) => ({ track, kind: 'request' as TargetKind }));
  }

  if (algo === 'SSTF') {
    const remaining = [...requests];
    const out: TargetMove[] = [];
    let cursor = head;
    while (remaining.length > 0) {
      let bestIdx = 0;
      for (let i = 1; i < remaining.length; i += 1) {
        const d = Math.abs(remaining[i] - cursor);
        const bd = Math.abs(remaining[bestIdx] - cursor);
        if (d < bd || (d === bd && remaining[i] < remaining[bestIdx])) bestIdx = i;
      }
      const [track] = remaining.splice(bestIdx, 1);
      out.push({ track, kind: 'request' });
      cursor = track;
    }
    return out;
  }

  const up = requests.filter((track) => track >= head).sort((a, b) => a - b);
  const down = requests.filter((track) => track < head).sort((a, b) => b - a);
  const out: TargetMove[] = up.map((track) => ({ track, kind: 'request' }));

  if (algo === 'SCAN') {
    if (down.length > 0) {
      if (out.length === 0 || out[out.length - 1].track !== MAX_TRACK) {
        out.push({ track: MAX_TRACK, kind: 'boundary' });
      }
      down.forEach((track) => out.push({ track, kind: 'request' }));
    }
    return out;
  }

  if (down.length > 0) {
    if (out.length === 0 || out[out.length - 1].track !== MAX_TRACK) {
      out.push({ track: MAX_TRACK, kind: 'boundary' });
    }
    out.push({ track: 0, kind: 'jump' });
    down
      .slice()
      .sort((a, b) => a - b)
      .forEach((track) => out.push({ track, kind: 'request' }));
  }
  return out;
}

function buildSimulation(head: number, requests: number[], algo: DiskAlgo): DiskSim {
  const targets = buildTargets(algo, head, requests);
  const points: SeekPoint[] = [
    { track: head, distance: 0, total: 0, isJump: false, isBoundary: false, served: null },
  ];
  const servedOrder: number[] = [];
  let total = 0;
  let last = head;

  for (const target of targets) {
    const distance = Math.abs(target.track - last);
    total += distance;
    points.push({
      track: target.track,
      distance,
      total,
      isJump: target.kind === 'jump',
      isBoundary: target.kind === 'boundary',
      served: target.kind === 'request' ? target.track : null,
    });
    if (target.kind === 'request') servedOrder.push(target.track);
    last = target.track;
  }

  return {
    points,
    servedOrder,
    total,
    average: servedOrder.length > 0 ? total / servedOrder.length : 0,
  };
}

function describeStep(sim: DiskSim, step: number, algo: DiskAlgo): string {
  if (step <= 0) {
    return `起点：磁头停在 ${sim.points[0].track} 号磁道。选择一种算法后点“下一步”，每段折线代表一次磁头移动；折线越陡，说明这次跨过的磁道越多。`;
  }
  const pt = sim.points[step];
  const prev = sim.points[step - 1];
  const name = DISK_ALGOS.find((item) => item.id === algo)?.short ?? algo;
  if (pt.isJump) {
    return `第 ${step} 步 · C-SCAN 回程：磁头从 ${prev.track} 号磁道快速回到 0 号磁道，回程 ${pt.distance} 个磁道。回程不服务请求，但真实磁头仍要走这段路，所以计入总寻道。`;
  }
  if (pt.isBoundary) {
    return `第 ${step} 步 · ${name} 端点折返：磁头已扫到 ${pt.track} 号端点，在这里掉头，本段距离 ${pt.distance}。边界移动不是请求，却真实消耗寻道时间。`;
  }
  return `第 ${step} 步：磁头从 ${prev.track} 号磁道移到 ${pt.track} 号磁道，寻道距离 |${pt.track} − ${prev.track}| = ${pt.distance}，累计 ${pt.total}。目标 ${pt.track} 号请求完成服务。`;
}

const ALLOCATIONS = [
  {
    name: '连续分配',
    tag: '目录记「起始块 + 块数」',
    idea: '给文件分配一段物理上连续的盘块，像电影院里买下一整排连号座位。',
    pros: '顺序访问与随机访问都能 O(1) 定位，磁头移动少，吞吐量高。',
    cons: '反复增删后产生外部碎片；文件长大往往要整体搬家；预留空间难估计。',
    fit: '只读、大小固定的镜像与媒体文件。',
  },
  {
    name: '链接分配 / FAT',
    tag: '每块末尾藏下一块指针',
    idea: '盘块可以散落各处，用指针把它们串成一条链；把指针集中成 FAT 表就是显式链接。',
    pros: '没有外部碎片，文件可随时在尾部追加新块；FAT 常驻内存后随机访问明显改善。',
    cons: '隐式链接只能顺序访问；指针占空间、断链会丢数据；FAT 表本身要占内存。',
    fit: 'U 盘 FAT32、早期文件系统。',
  },
  {
    name: '索引分配',
    tag: '索引块集中存放块号',
    idea: '给文件配一张“块号目录”，所有数据块号集中写在索引块里，要找第 i 块直接查表。',
    pros: '支持随机访问，没有外部碎片，块号集中便于管理与扩展。',
    cons: '每个文件至少一个索引块开销；超大文件需要多级索引，访问深层块要多次读盘。',
    fit: 'UNIX inode、ext 系列文件系统。',
  },
];

const ALLOCATION_ROWS = [
  {
    dim: '随机访问',
    contiguous: 'O(1)：起始块 + 逻辑块号',
    linked: '隐式 O(i)；FAT 查表近似 O(1)',
    indexed: 'O(1) 查索引块，再读数据块',
  },
  {
    dim: '外部碎片',
    contiguous: '有，且需要紧凑整理',
    linked: '没有，块可以散落',
    indexed: '没有，块可以散落',
  },
  {
    dim: '文件扩展',
    contiguous: '困难，常需整体搬迁',
    linked: '容易，尾部追加新块',
    indexed: '容易，增加索引块或数据块',
  },
  {
    dim: '额外空间',
    contiguous: '几乎为零',
    linked: '每块一个指针；FAT 常驻内存',
    indexed: '每个文件至少一个索引块',
  },
  {
    dim: '可靠性',
    contiguous: '较高，结构简单',
    linked: '指针损坏可能丢失整条链',
    indexed: '索引块损坏影响面较大',
  },
];

const INODE_TIERS = [
  { name: '直接地址', range: '0 – 9', blocks: '10', bytes: '40 KB', derive: '10 × 4KB' },
  { name: '一级间址', range: '10 – 1,033', blocks: '1,024', bytes: '4 MB', derive: '1024 × 4KB' },
  {
    name: '二级间址',
    range: '1,034 – 1,049,609',
    blocks: '1,048,576',
    bytes: '4 GB',
    derive: '1024² × 4KB',
  },
  {
    name: '三级间址',
    range: '1,049,610 – 1,074,791,433',
    blocks: '1,073,741,824',
    bytes: '4 TB',
    derive: '1024³ × 4KB',
  },
];

const PITFALLS = [
  {
    title: '把 inode 当成“文件内容 + 文件名”',
    body: 'inode 只存元数据与数据块指针，不存文件名。文件名放在目录项里，目录项保存“名字 → inode 号”的映射；硬链接让多个名字共享同一个 inode。',
  },
  {
    title: '以为三级间址总会被用到',
    body: '混合索引是“按需爬楼”：逻辑块号落在哪一段，就走哪一级。小文件只用到直接地址项，根本不会为它建立三级索引块。',
  },
  {
    title: '把 13 个地址项都当成数据块',
    body: '只有 10 个直接项直接指向数据块；一级、二级、三级项指向的是索引块，索引块里才存放数据块号。容量必须按“指针的指针”逐层乘开。',
  },
  {
    title: '把 4KB 盘块算成 1KB，或忘记先算“每块地址数”',
    body: '4KB ÷ 4B = 1024，不是 256。每块能放 1024 个地址，所以三级间址是 1024³ 块、约 4TB；若题目改成 1KB 块，才会回到 256 与约 16GB 的旧结论。',
  },
  {
    title: '漏算索引块自身的磁盘 I/O',
    body: 'inode 在内存时，读直接块要 1 次读盘；一级间址要读索引块再读数据块，共 2 次；二级 3 次；三级 4 次。层级越深，随机访问越慢。',
  },
  {
    title: '把 SSTF 的平均寻道最短当成最好',
    body: 'SSTF 是局部贪心，平均寻道通常最小，但远端请求可能一直等不到磁头，形成饥饿。SCAN / C-SCAN 用“扫一遍”的规则换取公平与可预测性。',
  },
  {
    title: 'SCAN 与 LOOK、C-SCAN 回程口径混淆',
    body: 'SCAN 扫到 199 端点才折返，LOOK 扫到最远请求就折返；C-SCAN 到 199 后回到 0。回程磁道是否计入总寻道要看题目口径，本实验室明确计入。',
  },
  {
    title: '把旋转延迟当成“转一整圈”',
    body: '平均旋转延迟按“半圈”估算：7200 RPM 转一圈约 8.33 ms，平均等待约 4.17 ms。只有题目明确给出“目标扇区刚好在磁头下”时才是 0。',
  },
];

const SCHEDULE_ROWS = [
  {
    dim: '选谁下一个',
    fcfs: '按请求到达顺序，排到谁就是谁',
    sstf: '离当前磁头最近的请求',
    scan: '沿一个方向扫，遇到就服务，到头折返',
    cscan: '只沿一个方向扫，到头回到起点再扫',
  },
  {
    dim: '平均寻道',
    fcfs: '通常最大，磁头来回横跳',
    sstf: '通常最小，但只是局部贪心',
    scan: '较小且稳定，介于 SSTF 与 FCFS 之间',
    cscan: '略大于 SCAN，回程空跑要算成本',
  },
  {
    dim: '公平性',
    fcfs: '最公平，先来先得',
    sstf: '差，远端请求可能长期饥饿',
    scan: '较好，但中间磁道会被反复优先',
    cscan: '最好，各磁道等待时间更均匀',
  },
  {
    dim: '一句话直觉',
    fcfs: '排队买奶茶，不管队伍多绕',
    sstf: '打车总接最近的单，远处乘客等不到车',
    scan: '电梯先上到顶，再一路向下接人',
    cscan: '电梯只向上载客，到顶后空车回一楼',
  },
  {
    dim: '典型代价',
    fcfs: '寻道距离大，吞吐量低',
    sstf: '饥饿 + 可能被新请求不断插队',
    scan: '两端磁道刚扫过就要等一整趟',
    cscan: '回程完全空跑，浪费一段寻道',
  },
];

const SCHEDULE_CARDS = [
  {
    id: 'FCFS',
    title: 'FCFS 先来先服务',
    analogy: '排队买奶茶：谁先到，谁先做',
    body: '完全按请求到达的先后顺序服务。实现最简单，也不会饿死任何人，但磁头会被牵着在盘面两端来回横跳。',
    pros: '公平、直观、不会饥饿',
    cons: '平均寻道通常最大，吞吐量低',
  },
  {
    id: 'SSTF',
    title: 'SSTF 最短寻道优先',
    analogy: '打车只接最近的单：远处乘客永远等不到',
    body: '每一步都挑离当前磁头最近的请求，像贪心算法。磁头走的“下一步”最短，但全局不一定最优。',
    pros: '平均寻道通常最小，响应快',
    cons: '远端请求可能长期饥饿；新请求可不断插队',
  },
  {
    id: 'SCAN',
    title: 'SCAN 电梯算法',
    analogy: '电梯一路向上接人，到顶再掉头向下',
    body: '磁头沿一个方向扫到端点，沿途遇到请求就服务；到端点后掉头反向，像电梯一样往返。',
    pros: '寻道较稳定，兼顾吞吐与公平',
    cons: '中间磁道被反复优先，两端刚扫过要等整趟',
  },
  {
    id: 'C-SCAN',
    title: 'C-SCAN 循环扫描',
    analogy: '单向电梯：只向上载客，到顶空车回一楼',
    body: '只在一个方向上服务请求，扫到端点后直接跳回起点，回程不接客，再从头开始同一方向扫描。',
    pros: '各磁道等待时间最均匀，公平性最好',
    cons: '回程空跑一段，平均寻道略高于 SCAN',
  },
];

const Callout: React.FC<{
  tone?: 'amber' | 'rose' | 'emerald' | 'sky';
  title: React.ReactNode;
  children: React.ReactNode;
}> = ({ tone = 'amber', title, children }) => {
  const box =
    tone === 'rose'
      ? 'border-rose-200 bg-rose-50/70'
      : tone === 'emerald'
        ? 'border-emerald-200 bg-emerald-50/70'
        : tone === 'sky'
          ? 'border-sky-200 bg-sky-50/70'
          : 'border-amber-200 bg-amber-50/70';
  const titleColor =
    tone === 'rose'
      ? 'text-rose-900'
      : tone === 'emerald'
        ? 'text-emerald-900'
        : tone === 'sky'
          ? 'text-sky-900'
          : 'text-amber-900';
  const bodyColor =
    tone === 'rose'
      ? 'text-[#6B4A4A]'
      : tone === 'emerald'
        ? 'text-[#3F5B4A]'
        : tone === 'sky'
          ? 'text-[#3F506B]'
          : 'text-[#5A4A36]';
  return (
    <div className={`rounded-2xl border p-5 ${box}`}>
      <div className={`text-sm font-bold tracking-wider uppercase ${titleColor}`}>{title}</div>
      <div className={`mt-2 space-y-2 text-[15px] leading-relaxed ${bodyColor}`}>{children}</div>
    </div>
  );
};

const StepCard: React.FC<{ step: string; title: string; children: React.ReactNode }> = ({ step, title, children }) => (
  <div className="rounded-xl border border-[#EFEAE1] bg-white p-4">
    <div className="flex items-center gap-2">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-amber-100 text-sm font-bold text-amber-800">
        {step}
      </span>
      <div className="text-[15px] font-bold text-[#2C2825]">{title}</div>
    </div>
    <div className="mt-2 space-y-2 text-[15px] leading-relaxed text-[#57534E]">{children}</div>
  </div>
);

const AllocationDiagram: React.FC = () => {
  const blockX = (index: number) => 230 + index * 64;
  const blockCenter = (index: number) => blockX(index) + 26;
  const rows = [
    {
      y: 78,
      label: '① 连续分配',
      sub: '像电影院连座',
      detail: '目录记：起始 2，长度 5',
      tone: { bg: '#FAF1E6', border: '#C47A45', text: '#7A4A1C' },
      filled: [2, 3, 4, 5, 6],
    },
    {
      y: 196,
      label: '② 链接分配 / FAT',
      sub: '像寻宝藏宝图',
      detail: '每块末尾记下一块',
      tone: { bg: '#EFF5F1', border: '#6B8E78', text: '#2F5A43' },
      filled: [2, 4, 6, 8, 9],
    },
    {
      y: 314,
      label: '③ 索引分配',
      sub: '像目录索引卡片',
      detail: '索引块集中存块号',
      tone: { bg: '#EEF2FA', border: '#8FA3C9', text: '#3B527E' },
      filled: [2, 4, 6, 8, 9],
    },
  ];
  const chainArrows: Array<[number, number]> = [
    [2, 4],
    [4, 6],
    [6, 8],
    [8, 9],
  ];

  return (
    <div className="overflow-x-auto rounded-xl border border-[#E8E2D9] bg-[#FDFBF7] p-3">
      <svg
        viewBox="0 0 960 448"
        role="img"
        aria-label="连续分配、链接分配与索引分配在磁盘块上的布局对比"
        className="h-auto w-full min-w-[880px]"
      >
        <defs>
          <marker id="allocArrowSage" markerWidth="9" markerHeight="9" refX="7.5" refY="4.5" orient="auto">
            <path d="M 0 0 L 9 4.5 L 0 9 z" fill="#6B8E78" />
          </marker>
          <marker id="allocArrowBlue" markerWidth="9" markerHeight="9" refX="7.5" refY="4.5" orient="auto">
            <path d="M 0 0 L 9 4.5 L 0 9 z" fill="#8FA3C9" />
          </marker>
        </defs>

        <rect x="0" y="0" width="960" height="448" rx="16" fill="#FDFBF7" />
        <text x="480" y="28" textAnchor="middle" fontSize="15" fontWeight="700" fill="#2C2825">
          同一个 5 块文件，三种放法
        </text>
        <text x="480" y="48" textAnchor="middle" fontSize="12" fill="#78716C">
          颜色块 = 文件占用的盘块；磁盘被切成固定大小的块，编号 0 – 9
        </text>

        {rows.map((row, rowIndex) => {
          const filled = new Set(row.filled);
          return (
            <g key={row.label}>
              <text x="22" y={row.y + 18} fontSize="13" fontWeight="700" fill="#2C2825">
                {row.label}
              </text>
              <text x="22" y={row.y + 38} fontSize="12" fill="#8C837A">
                {row.sub}
              </text>
              <text x="22" y={row.y + 58} fontSize="11.5" fill="#645D57">
                {row.detail}
              </text>

              <rect x="222" y={row.y - 8} width="660" height="56" rx="8" fill="#F8F7F4" stroke="#EFEAE1" />
              {Array.from({ length: 10 }, (_, index) => {
                const active = filled.has(index);
                const isLastChain = rowIndex === 1 && index === 9;
                return (
                  <g key={`${row.label}-block-${index}`}>
                    <rect
                      x={blockX(index)}
                      y={row.y}
                      width="52"
                      height="40"
                      rx="6"
                      fill={active ? row.tone.bg : '#FFFFFF'}
                      stroke={active ? row.tone.border : '#D8D0C5'}
                      strokeWidth={active ? 2 : 1}
                    />
                    <text
                      x={blockCenter(index)}
                      y={row.y + 19}
                      textAnchor="middle"
                      fontSize="15"
                      fontWeight={active ? 700 : 400}
                      fill={active ? row.tone.text : '#8C837A'}
                    >
                      {index}
                    </text>
                    {rowIndex === 1 && active ? (
                      <text x={blockCenter(index)} y={row.y + 33} textAnchor="middle" fontSize="10.5" fill={row.tone.text}>
                        {isLastChain ? 'END' : 'next→'}
                      </text>
                    ) : rowIndex === 2 && active ? (
                      <text x={blockCenter(index)} y={row.y + 33} textAnchor="middle" fontSize="10.5" fill={row.tone.text}>
                        idx
                      </text>
                    ) : null}
                  </g>
                );
              })}
            </g>
          );
        })}

        {/* 连续分配的起始 + 长度括线 */}
        <path d="M 384 124 L 384 132 L 640 132 L 640 124" fill="none" stroke="#C47A45" strokeWidth="1.6" />
        <text x="512" y="148" textAnchor="middle" fontSize="12" fontWeight="600" fill="#7A4A1C">
          起始块 2 + 长度 5：第 i 块直接算 2 + i
        </text>

        {/* 链接分配的指针跳跃 */}
        {chainArrows.map(([from, to]) => (
          <line
            key={`chain-${from}-${to}`}
            x1={blockCenter(from)}
            y1="250"
            x2={blockCenter(to) - 3}
            y2="250"
            stroke="#6B8E78"
            strokeWidth="1.8"
            markerEnd="url(#allocArrowSage)"
          />
        ))}
        <text x="880" y="254" textAnchor="end" fontSize="11.5" fill="#4F6B58">
          沿 next 指针跳转
        </text>

        {/* 索引块与数据块 */}
        <rect x="360" y="272" width="400" height="32" rx="7" fill="#EEF2FA" stroke="#8FA3C9" strokeWidth="1.6" />
        <text x="560" y="293" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="#3B527E">
          索引块：[ 2, 4, 6, 8, 9 ] 集中存放块号
        </text>
        {rows[2].filled.map((index) => (
          <line
            key={`index-arrow-${index}`}
            x1={blockCenter(index)}
            y1="304"
            x2={blockCenter(index)}
            y2="312"
            stroke="#8FA3C9"
            strokeWidth="1.6"
            markerEnd="url(#allocArrowBlue)"
          />
        ))}
        <text x="880" y="328" textAnchor="end" fontSize="11.5" fill="#3B527E">
          一次查表，直接定位
        </text>

        <text x="480" y="424" textAnchor="middle" fontSize="12.5" fill="#57534E">
          连续靠“位置”，链接靠“指针”，索引靠“索引块”；inode 把三者的优点折中在一起。
        </text>
      </svg>
    </div>
  );
};

const DiskMechanicsSvg: React.FC = () => (
  <div className="overflow-x-auto rounded-xl border border-[#E8E2D9] bg-[#FDFBF7] p-3">
    <svg
      viewBox="0 0 960 440"
      role="img"
      aria-label="机械硬盘盘片、磁头臂与寻道、旋转延迟、传输时间示意"
      className="h-auto w-full min-w-[860px]"
    >
      <defs>
        <marker id="diskSeekArrow" markerWidth="9" markerHeight="9" refX="7.5" refY="4.5" orient="auto">
          <path d="M 0 0 L 9 4.5 L 0 9 z" fill="#C47A45" />
        </marker>
        <marker id="diskRotateArrow" markerWidth="9" markerHeight="9" refX="7.5" refY="4.5" orient="auto">
          <path d="M 0 0 L 9 4.5 L 0 9 z" fill="#6B8E78" />
        </marker>
      </defs>

      <rect x="0" y="0" width="960" height="440" rx="16" fill="#FDFBF7" />
      <text x="480" y="30" textAnchor="middle" fontSize="15" fontWeight="700" fill="#2C2825">
        机械硬盘：唱片（盘片）一直在转，唱针（磁头）只能沿半径移动
      </text>
      <text x="480" y="50" textAnchor="middle" fontSize="12" fill="#78716C">
        磁头悬停在盘片上方，不接触盘面；换磁道靠磁臂摆动，换扇区靠盘片自己转
      </text>

      {/* 盘片 */}
      <circle cx="250" cy="240" r="150" fill="#FDFBF7" stroke="#D8D0C5" strokeWidth="1.6" />
      {[45, 85, 125, 150].map((r) => (
        <circle key={`track-${r}`} cx="250" cy="240" r={r} fill="none" stroke="#E8E2D9" strokeDasharray="4 5" />
      ))}
      <circle cx="250" cy="240" r="16" fill="#E3C6A4" stroke="#C9AE8A" />
      <text x="250" y="272" textAnchor="middle" fontSize="11" fill="#8A6A3F">
        主轴
      </text>

      {/* 目标扇区高亮 */}
      <path
        d="M 125.8 182.1 A 137 137 0 0 1 192.1 115.8"
        fill="none"
        stroke="#C47A45"
        strokeWidth="14"
        strokeLinecap="round"
        opacity="0.55"
      />
      <text x="105" y="102" fontSize="11.5" fontWeight="600" fill="#A65E35">
        目标扇区
      </text>

      {/* 磁头臂 */}
      <line x1="470" y1="90" x2="172" y2="162" stroke="#57534E" strokeWidth="7" strokeLinecap="round" />
      <circle cx="470" cy="90" r="12" fill="#57534E" />
      <circle cx="172" cy="162" r="7" fill="#C47A45" stroke="#FDFBF7" strokeWidth="2" />
      <text x="486" y="76" fontSize="12" fontWeight="600" fill="#3F3A36">
        磁头臂转轴
      </text>
      <text x="150" y="188" fontSize="11.5" fill="#A65E35">
        磁头
      </text>

      {/* 寻道方向 */}
      <line
        x1="370"
        y1="126"
        x2="286"
        y2="146"
        stroke="#C47A45"
        strokeWidth="2"
        markerEnd="url(#diskSeekArrow)"
      />
      <text x="384" y="132" fontSize="12" fontWeight="600" fill="#A65E35">
        寻道：径向换磁道
      </text>

      {/* 旋转方向 */}
      <path
        d="M 270.5 183.6 A 60 60 0 0 1 296 278.6"
        fill="none"
        stroke="#6B8E78"
        strokeWidth="2.2"
        markerEnd="url(#diskRotateArrow)"
      />
      <text x="250" y="318" textAnchor="middle" fontSize="11.5" fontWeight="600" fill="#4F7B63">
        盘片旋转（旋转延迟）
      </text>

      {/* 右侧拆解卡片 */}
      <rect x="580" y="76" width="350" height="90" rx="12" fill="#FAF1E6" stroke="#E3C6A4" strokeWidth="1.4" />
      <text x="600" y="104" fontSize="14" fontWeight="700" fill="#7A4E1D">
        ① 寻道时间（最耗时）
      </text>
      <text x="600" y="128" fontSize="12.5" fill="#5A4A36">
        磁臂带着磁头移动到目标磁道
      </text>
      <text x="600" y="150" fontSize="12.5" fill="#5A4A36">
        典型值约 9 ms，调度算法主攻这一段
      </text>

      <rect x="580" y="182" width="350" height="90" rx="12" fill="#EFF5F1" stroke="#B8D0C1" strokeWidth="1.4" />
      <text x="600" y="210" fontSize="14" fontWeight="700" fill="#2F5A43">
        ② 旋转延迟（等半圈）
      </text>
      <text x="600" y="234" fontSize="12.5" fill="#3F5B4A">
        盘片转动，让目标扇区滑到磁头下
      </text>
      <text x="600" y="256" fontSize="12.5" fill="#3F5B4A">
        7200 RPM：平均约 4.17 ms
      </text>

      <rect x="580" y="288" width="350" height="90" rx="12" fill="#EEF2FA" stroke="#C7D3E6" strokeWidth="1.4" />
      <text x="600" y="316" fontSize="14" fontWeight="700" fill="#3B527E">
        ③ 传输时间（最短）
      </text>
      <text x="600" y="340" fontSize="12.5" fill="#3F506B">
        扇区数据从磁头下流过
      </text>
      <text x="600" y="362" fontSize="12.5" fill="#3F506B">
        4KB @ 128MB/s：约 0.03 ms
      </text>

      <text x="480" y="414" textAnchor="middle" fontSize="12.5" fill="#57534E">
        一次 4KB 随机读 ≈ 9 + 4.17 + 0.03 ≈ 13.2 ms，寻道约占 68%：所以减少磁头折返最划算。
      </text>
    </svg>
  </div>
);

const InodeDiagram: React.FC = () => {
  const directRows = Array.from({ length: 10 }, (_, index) => index);
  const indirectRows = [
    { label: 'a[10]', name: '一级间址', y: 296 },
    { label: 'a[11]', name: '二级间址', y: 326 },
    { label: 'a[12]', name: '三级间址', y: 356 },
  ];

  return (
    <div className="overflow-x-auto rounded-xl border border-[#E8E2D9] bg-[#FDFBF7] p-3">
      <svg
        viewBox="0 0 1060 760"
        role="img"
        aria-label="UNIX inode 混合索引结构：直接地址项与一级、二级、三级间址树形指针"
        className="h-auto w-full min-w-[980px]"
      >
        <defs>
          <marker id="inodeArrowSoft" markerWidth="9" markerHeight="9" refX="7.5" refY="4.5" orient="auto">
            <path d="M 0 0 L 9 4.5 L 0 9 z" fill="#A8B8AD" />
          </marker>
          <marker id="inodeArrowSage" markerWidth="9" markerHeight="9" refX="7.5" refY="4.5" orient="auto">
            <path d="M 0 0 L 9 4.5 L 0 9 z" fill="#7FA38D" />
          </marker>
          <marker id="inodeArrowAmber" markerWidth="9" markerHeight="9" refX="7.5" refY="4.5" orient="auto">
            <path d="M 0 0 L 9 4.5 L 0 9 z" fill="#C4925A" />
          </marker>
        </defs>

        <rect x="0" y="0" width="1060" height="760" rx="16" fill="#FDFBF7" />

        <text x="310" y="44" fontSize="13" fontWeight="700" fill="#8A6A3F">
          ① 直接寻址：10 个直接项，各自指向一个数据块
        </text>
        <text x="931" y="70" textAnchor="middle" fontSize="12" fill="#57534E">
          直接数据块 ×10
        </text>
        <text x="931" y="300" textAnchor="middle" fontSize="12" fontWeight="700" fill="#7A633F">
          10 × 4KB = 40KB
        </text>

        <rect x="14" y="20" width="270" height="384" rx="12" fill="#FFFDF9" stroke="#E3C6A4" strokeWidth="1.6" />
        <rect x="14" y="20" width="270" height="54" rx="12" fill="#FAF1E6" />
        <rect x="14" y="58" width="270" height="16" fill="#FAF1E6" />
        <line x1="14" y1="74" x2="284" y2="74" stroke="#E3C6A4" strokeWidth="1.2" />
        <text x="149" y="44" textAnchor="middle" fontSize="15.5" fontWeight="700" fill="#4A3219">
          inode 索引节点
        </text>
        <text x="149" y="63" textAnchor="middle" fontSize="11.5" fill="#7A633F">
          i_mode · i_uid · i_size · i_times
        </text>

        {directRows.map((index) => {
          const y = 88 + index * 20;
          const center = y + 9;
          return (
            <g key={`direct-${index}`}>
              <text x="26" y={y + 13} fontSize="11.5" fill="#57534E" fontFamily="ui-monospace, Menlo, monospace">
                a[{index}]
              </text>
              <text x="72" y={y + 13} fontSize="11.5" fill="#8C837A">
                直接
              </text>
              <rect x="132" y={y} width="136" height="18" rx="4" fill="#F6F1E8" stroke="#DFD5C6" />
              <text x="200" y={y + 13} textAnchor="middle" fontSize="11" fill="#6B5B47">
                数据块指针
              </text>
              <line
                x1="286"
                y1={center}
                x2="862"
                y2={center}
                stroke="#B9C7BE"
                strokeWidth="1.2"
                markerEnd="url(#inodeArrowSoft)"
              />
              <rect x="872" y={center - 7} width="118" height="14" rx="4" fill="#FAF1E6" stroke="#E3C6A4" />
              <text x="931" y={center + 4} textAnchor="middle" fontSize="11" fill="#4A3219">
                D{index}
              </text>
            </g>
          );
        })}

        <line x1="26" y1="290" x2="272" y2="290" stroke="#E8DFD3" strokeWidth="1.2" />
        <text x="26" y="398" fontSize="11.5" fill="#7A633F">
          13 个地址项：10 直接 + 3 间址
        </text>

        {indirectRows.map((row) => (
          <g key={row.label}>
            <rect x="22" y={row.y} width="250" height="24" rx="6" fill="#EFF5F1" stroke="#B8D0C1" />
            <text x="30" y={row.y + 16} fontSize="11.5" fontWeight="600" fill="#243B2E">
              {row.label} {row.name}
            </text>
            <text x="256" y={row.y + 16} textAnchor="end" fontSize="11" fill="#4F6B58">
              → 索引块
            </text>
          </g>
        ))}

        <path
          d="M 286 308 L 350 455"
          fill="none"
          stroke="#7FA38D"
          strokeWidth="1.8"
          markerEnd="url(#inodeArrowSage)"
        />
        <path
          d="M 286 338 L 350 552"
          fill="none"
          stroke="#7FA38D"
          strokeWidth="1.8"
          markerEnd="url(#inodeArrowSage)"
        />
        <path
          d="M 286 368 L 330 660"
          fill="none"
          stroke="#7FA38D"
          strokeWidth="1.8"
          markerEnd="url(#inodeArrowSage)"
        />

        <text x="360" y="407" fontSize="13" fontWeight="700" fill="#4F6B58">
          ② 一级间址：1 次间接 → 1024 × 4KB = 4MB
        </text>
        <rect x="360" y="420" width="150" height="70" rx="10" fill="#EFF5F1" stroke="#7FA38D" strokeWidth="1.5" />
        <text x="435" y="441" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="#243B2E">
          一级索引块
        </text>
        <text x="435" y="458" textAnchor="middle" fontSize="11" fill="#4F6B58">
          1024 个块号指针
        </text>
        {Array.from({ length: 5 }, (_, index) => (
          <rect
            key={`single-cell-${index}`}
            x={372 + index * 24}
            y="466"
            width="18"
            height="12"
            rx="2"
            fill="#FFFFFF"
            stroke="#B8D0C1"
          />
        ))}
        <text x="496" y="476" fontSize="11" fill="#4F6B58">
          …
        </text>
        <line x1="512" y1="455" x2="862" y2="455" stroke="#7FA38D" strokeWidth="1.6" markerEnd="url(#inodeArrowSage)" />
        <rect x="872" y="447" width="118" height="16" rx="4" fill="#FAF1E6" stroke="#E3C6A4" />
        <text x="931" y="459" textAnchor="middle" fontSize="11" fill="#4A3219">
          数据块
        </text>

        <text x="360" y="507" fontSize="13" fontWeight="700" fill="#4F6B58">
          ③ 二级间址：2 次间接 → 1024² × 4KB = 4GB
        </text>
        <rect x="360" y="520" width="150" height="64" rx="10" fill="#EFF5F1" stroke="#7FA38D" strokeWidth="1.5" />
        <text x="435" y="541" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="#243B2E">
          二级索引块
        </text>
        <text x="435" y="558" textAnchor="middle" fontSize="11" fill="#4F6B58">
          指向 1024 个一级索引块
        </text>
        {Array.from({ length: 5 }, (_, index) => (
          <rect
            key={`double-cell-${index}`}
            x={372 + index * 24}
            y="566"
            width="18"
            height="12"
            rx="2"
            fill="#FFFFFF"
            stroke="#B8D0C1"
          />
        ))}
        <text x="496" y="576" fontSize="11" fill="#4F6B58">
          …
        </text>
        <line x1="512" y1="552" x2="556" y2="552" stroke="#7FA38D" strokeWidth="1.6" markerEnd="url(#inodeArrowSage)" />
        <rect x="560" y="520" width="140" height="64" rx="10" fill="#EFF5F1" stroke="#7FA38D" strokeWidth="1.5" />
        <text x="630" y="541" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="#243B2E">
          一级索引块
        </text>
        <text x="630" y="558" textAnchor="middle" fontSize="11" fill="#4F6B58">
          1024 个块号
        </text>
        {Array.from({ length: 4 }, (_, index) => (
          <rect
            key={`double-l1-cell-${index}`}
            x={574 + index * 24}
            y="566"
            width="18"
            height="12"
            rx="2"
            fill="#FFFFFF"
            stroke="#B8D0C1"
          />
        ))}
        <text x="680" y="576" fontSize="11" fill="#4F6B58">
          …
        </text>
        <line x1="702" y1="552" x2="862" y2="552" stroke="#7FA38D" strokeWidth="1.6" markerEnd="url(#inodeArrowSage)" />
        <rect x="872" y="544" width="118" height="16" rx="4" fill="#FAF1E6" stroke="#E3C6A4" />
        <text x="931" y="556" textAnchor="middle" fontSize="11" fill="#4A3219">
          数据块
        </text>

        <text x="340" y="615" fontSize="13" fontWeight="700" fill="#4F6B58">
          ④ 三级间址：3 次间接 → 1024³ × 4KB = 4TB
        </text>
        <rect x="340" y="628" width="120" height="64" rx="10" fill="#EFF5F1" stroke="#7FA38D" strokeWidth="1.5" />
        <text x="400" y="649" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="#243B2E">
          三级索引块
        </text>
        <text x="400" y="666" textAnchor="middle" fontSize="11" fill="#4F6B58">
          → 二级索引块
        </text>
        <line x1="462" y1="660" x2="496" y2="660" stroke="#7FA38D" strokeWidth="1.6" markerEnd="url(#inodeArrowSage)" />
        <rect x="500" y="628" width="120" height="64" rx="10" fill="#EFF5F1" stroke="#7FA38D" strokeWidth="1.5" />
        <text x="560" y="649" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="#243B2E">
          二级索引块
        </text>
        <text x="560" y="666" textAnchor="middle" fontSize="11" fill="#4F6B58">
          → 一级索引块
        </text>
        <line x1="622" y1="660" x2="656" y2="660" stroke="#7FA38D" strokeWidth="1.6" markerEnd="url(#inodeArrowSage)" />
        <rect x="660" y="628" width="120" height="64" rx="10" fill="#EFF5F1" stroke="#7FA38D" strokeWidth="1.5" />
        <text x="720" y="649" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="#243B2E">
          一级索引块
        </text>
        <text x="720" y="666" textAnchor="middle" fontSize="11" fill="#4F6B58">
          1024 个块号
        </text>
        <line x1="782" y1="660" x2="862" y2="660" stroke="#7FA38D" strokeWidth="1.6" markerEnd="url(#inodeArrowSage)" />
        <rect x="872" y="652" width="118" height="16" rx="4" fill="#FAF1E6" stroke="#E3C6A4" />
        <text x="931" y="664" textAnchor="middle" fontSize="11" fill="#4A3219">
          数据块
        </text>

        <text x="20" y="738" fontSize="12" fill="#645D57">
          读逻辑块：inode 在内存时，直接块 1 次读盘；一级间址 2 次；二级 3 次；三级 4 次。层级越深，随机访问越慢。
        </text>
      </svg>
    </div>
  );
};

const MetricBox: React.FC<{ label: string; value: string; unit?: string; accent?: 'amber' | 'green' | 'ink' }> = ({
  label,
  value,
  unit,
  accent = 'ink',
}) => {
  const tone =
    accent === 'amber'
      ? 'border-[#E8D3B8] bg-[#FAF1E6] text-[#7A4E1D]'
      : accent === 'green'
        ? 'border-[#CFE0D6] bg-[#EFF5F1] text-[#2F5741]'
        : 'border-[#E6DFD3] bg-[#F8F7F4] text-[#2C2825]';
  return (
    <div className={`rounded-xl border px-3 py-2.5 ${tone}`}>
      <div className="text-sm font-semibold opacity-75">{label}</div>
      <div className="mt-0.5 font-mono text-xl leading-tight font-bold">
        {value}
        {unit ? <span className="ml-1 text-sm font-semibold opacity-75">{unit}</span> : null}
      </div>
    </div>
  );
};

export const DiskScheduleSimulator: React.FC = () => {
  const [algo, setAlgo] = useState<DiskAlgo>('FCFS');
  const [head, setHead] = useState(DEFAULT_HEAD);
  const [requests, setRequests] = useState<number[]>(() => [...DEFAULT_REQUESTS]);
  const [headInput, setHeadInput] = useState(String(DEFAULT_HEAD));
  const [reqInput, setReqInput] = useState(DEFAULT_REQUESTS.join(', '));
  const [inputError, setInputError] = useState<string | null>(null);
  const [currentStep, setCurrentStep] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const runRef = useRef(0);

  const sim = useMemo(() => buildSimulation(head, requests, algo), [head, requests, algo]);
  const maxStep = sim.points.length - 1;
  const current = sim.points[Math.min(currentStep, maxStep)] ?? sim.points[0];
  const prevPoint = currentStep > 0 ? sim.points[currentStep - 1] : null;
  const activeAlgo = DISK_ALGOS.find((item) => item.id === algo) ?? DISK_ALGOS[0];

  const servedNow = sim.points
    .slice(0, currentStep + 1)
    .filter((point) => point.served !== null)
    .map((point) => point.served as number);

  const direction = !prevPoint
    ? '等待起步'
    : current.isJump
      ? '回程复位'
      : current.track > prevPoint.track
        ? '磁道号增大 ↑'
        : current.track < prevPoint.track
          ? '磁道号减小 ↓'
          : '原地';

  const stopPlay = useCallback(() => {
    runRef.current += 1;
    setIsPlaying(false);
  }, []);

  const nextStep = useCallback(() => {
    stopPlay();
    setCurrentStep((prev) => Math.min(prev + 1, maxStep));
  }, [stopPlay, maxStep]);

  const prevStep = useCallback(() => {
    stopPlay();
    setCurrentStep((prev) => Math.max(prev - 1, 0));
  }, [stopPlay]);

  const resetStep = useCallback(() => {
    stopPlay();
    setCurrentStep(0);
  }, [stopPlay]);

  const togglePlay = useCallback(() => {
    runRef.current += 1;
    if (isPlaying) {
      setIsPlaying(false);
      return;
    }
    if (currentStep >= maxStep) setCurrentStep(0);
    setIsPlaying(true);
  }, [currentStep, isPlaying, maxStep]);

  useEffect(() => {
    if (!isPlaying) return;
    const runId = runRef.current;
    const timer = window.setInterval(() => {
      if (runId !== runRef.current) return;
      setCurrentStep((prev) => Math.min(prev + 1, maxStep));
    }, 950);
    return () => window.clearInterval(timer);
  }, [isPlaying, maxStep]);

  useEffect(() => {
    if (isPlaying && currentStep >= maxStep) setIsPlaying(false);
  }, [currentStep, isPlaying, maxStep]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        nextStep();
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        prevStep();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [nextStep, prevStep]);

  const chooseAlgo = (next: DiskAlgo) => {
    if (next === algo) return;
    stopPlay();
    setAlgo(next);
    setCurrentStep(0);
  };

  const applyCustom = () => {
    const nextHead = Number(headInput.trim());
    const nums = reqInput
      .split(/[,，\s]+/)
      .map((item) => item.trim())
      .filter((item) => item.length > 0)
      .map(Number);

    if (!Number.isInteger(nextHead) || nextHead < 0 || nextHead > MAX_TRACK) {
      setInputError('初始磁头需为 0 ~ 199 的整数');
      return;
    }
    if (nums.length < 1 || nums.length > 10) {
      setInputError('请输入 1 ~ 10 个磁道号（用逗号或空格分隔）');
      return;
    }
    if (nums.some((num) => !Number.isInteger(num) || num < 0 || num > MAX_TRACK)) {
      setInputError('请求磁道号需为 0 ~ 199 的整数');
      return;
    }

    stopPlay();
    setInputError(null);
    setHead(nextHead);
    setRequests(nums);
    setCurrentStep(0);
  };

  const restoreDefaults = () => {
    stopPlay();
    setHead(DEFAULT_HEAD);
    setRequests([...DEFAULT_REQUESTS]);
    setHeadInput(String(DEFAULT_HEAD));
    setReqInput(DEFAULT_REQUESTS.join(', '));
    setInputError(null);
    setCurrentStep(0);
  };

  const compareRows = useMemo(
    () =>
      DISK_ALGOS.map((item) => {
        const result = buildSimulation(head, requests, item.id);
        return {
          ...item,
          sim: result,
          order: result.points
            .slice(1)
            .map((point) => (point.isJump ? '0*' : point.isBoundary ? `${point.track}†` : String(point.track)))
            .join(' → '),
        };
      }),
    [head, requests],
  );

  const chartW = 900;
  const chartH = 452;
  const padL = 64;
  const padR = 30;
  const padT = 28;
  const padB = 60;
  const plotW = chartW - padL - padR;
  const plotBottom = padT + (chartH - padT - padB);
  const pointCount = sim.points.length;
  const xFor = (index: number) => (pointCount <= 1 ? padL : padL + (index / (pointCount - 1)) * plotW);
  const yFor = (track: number) => padT + ((MAX_TRACK - track) / MAX_TRACK) * (chartH - padT - padB);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-[#E6DFD3] bg-[#FDFBF7] p-4 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 flex-1">
            <div className="mb-2 text-sm font-bold tracking-wider text-amber-800 uppercase">选择磁盘调度算法</div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {DISK_ALGOS.map((item) => {
                const active = item.id === algo;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => chooseAlgo(item.id)}
                    className={`rounded-xl border px-3 py-2.5 text-left transition ${
                      active
                        ? 'border-[#2C2825] bg-[#2C2825] text-[#FAF8F5] shadow-sm'
                        : 'border-[#E2DBD0] bg-white text-[#3F3A36] hover:border-[#C9BFB1] hover:bg-[#F8F5EF]'
                    }`}
                  >
                    <span className="block text-sm font-bold">{item.label}</span>
                    <span className={`mt-0.5 block text-sm ${active ? 'text-[#E8E2D9]' : 'text-[#8C837A]'}`}>
                      {item.short}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="w-full shrink-0 rounded-xl border border-[#E6DFD3] bg-white p-3 lg:w-[340px]">
            <div className="mb-2 text-sm font-bold tracking-wider text-amber-800 uppercase">自定义实验参数</div>
            <div className="space-y-2">
              <label className="flex items-center gap-2">
                <span className="w-16 shrink-0 text-sm font-semibold text-[#57534E]">初始磁头</span>
                <input
                  type="text"
                  value={headInput}
                  onChange={(event) => setHeadInput(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') applyCustom();
                  }}
                  className="min-w-0 flex-1 rounded-lg border border-[#D8D0C5] bg-white px-2.5 py-1.5 font-mono text-sm text-[#2C2825] outline-none transition focus:border-amber-600 focus:ring-2 focus:ring-amber-600/15"
                />
              </label>
              <label className="flex items-center gap-2">
                <span className="w-16 shrink-0 text-sm font-semibold text-[#57534E]">请求序列</span>
                <input
                  type="text"
                  value={reqInput}
                  onChange={(event) => setReqInput(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') applyCustom();
                  }}
                  className="min-w-0 flex-1 rounded-lg border border-[#D8D0C5] bg-white px-2.5 py-1.5 font-mono text-sm text-[#2C2825] outline-none transition focus:border-amber-600 focus:ring-2 focus:ring-amber-600/15"
                />
              </label>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={applyCustom}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#D8D0C5] bg-white px-3 py-1.5 text-sm font-semibold text-[#3F3A36] transition hover:bg-[#F3EFE8]"
                >
                  <Check className="h-4 w-4" />
                  应用参数
                </button>
                <button
                  type="button"
                  onClick={restoreDefaults}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#D8D0C5] bg-white px-3 py-1.5 text-sm font-semibold text-[#3F3A36] transition hover:bg-[#F3EFE8]"
                >
                  <RotateCcw className="h-4 w-4" />
                  恢复默认
                </button>
              </div>
              {inputError && <p className="text-[15px] font-semibold text-rose-700">{inputError}</p>}
            </div>
          </div>
        </div>

        <p className="mt-3 border-t border-[#EFEAE1] pt-2.5 text-sm leading-relaxed text-[#8C837A]">
          SCAN / C-SCAN 在本实验室固定先向磁道号增大方向（→ 199）；端点移动与 C-SCAN 的 199 → 0
          回程均计入总寻道。题目若采用 LOOK / C-LOOK 口径，请按“扫到最远请求即折返”另算。
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="flex min-w-0 flex-col gap-3 rounded-2xl border border-[#E6DFD3] bg-white p-4 shadow-sm xl:col-span-8 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={prevStep}
                disabled={currentStep === 0}
                className="inline-flex items-center gap-1 rounded-lg bg-[#F3EFE8] px-3 py-1.5 text-sm font-semibold text-[#3F3A36] transition hover:bg-[#E7E0D5] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <ChevronLeft className="h-4 w-4" />
                上一步
              </button>
              <button
                type="button"
                onClick={togglePlay}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-sm font-semibold text-white transition hover:bg-emerald-800"
              >
                {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                {isPlaying ? '暂停' : '自动播放'}
              </button>
              <button
                type="button"
                onClick={nextStep}
                disabled={currentStep >= maxStep}
                className="inline-flex items-center gap-1 rounded-lg bg-blue-700 px-3 py-1.5 text-sm font-semibold text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-45"
              >
                下一步
                <ChevronRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={resetStep}
                className="inline-flex items-center gap-1 rounded-lg bg-white px-3 py-1.5 text-sm font-semibold text-[#3F3A36] ring-1 ring-[#E2DBD0] transition hover:bg-[#F3EFE8]"
                title="回到起点"
              >
                <RotateCcw className="h-4 w-4" />
                重置
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-amber-50 px-3 py-1.5 font-mono text-sm font-semibold text-amber-800">
                步骤 {currentStep} / {maxStep}
              </span>
              <span className="rounded-md bg-[#F3EFE8] px-3 py-1.5 font-mono text-sm font-semibold text-[#57534E]">
                已完成 {servedNow.length} / {requests.length}
              </span>
            </div>
          </div>

          <div className="h-2 w-full overflow-hidden rounded-full bg-[#EFEAE1]">
            <div
              className="h-full rounded-full bg-[#6B8E78] transition-all duration-300"
              style={{ width: `${maxStep > 0 ? (currentStep / maxStep) * 100 : 0}%` }}
            />
          </div>

          <div className="rounded-xl border border-[#E8E2D9] bg-[#FDFBF7] p-2">
            <svg
              viewBox={`0 0 ${chartW} ${chartH}`}
              role="img"
              aria-label="磁盘磁头寻道轨迹折线图，纵轴为 0 到 199 磁道"
              className="h-auto w-full"
            >
              <rect x="0" y="0" width={chartW} height={chartH} rx="12" fill="#FDFBF7" />

              {[0, 50, 100, 150, 199].map((track) => (
                <g key={`grid-${track}`}>
                  <line
                    x1={padL}
                    y1={yFor(track)}
                    x2={chartW - padR}
                    y2={yFor(track)}
                    stroke={track === 0 || track === 199 ? '#DCD3C6' : '#E9E3D9'}
                    strokeWidth="1"
                    strokeDasharray={track === 0 || track === 199 ? undefined : '4 5'}
                  />
                  <text x={padL - 10} y={yFor(track) + 4} textAnchor="end" fontSize="12" fill="#8C837A">
                    {track}
                  </text>
                </g>
              ))}

              <text
                transform={`translate(16 ${padT + (chartH - padT - padB) / 2}) rotate(-90)`}
                textAnchor="middle"
                fontSize="12.5"
                fill="#645D57"
              >
                磁道号 0 – 199
              </text>

              <line x1={padL} y1={plotBottom} x2={chartW - padR} y2={plotBottom} stroke="#DCD3C6" strokeWidth="1.2" />

              {sim.points.map((point, index) => {
                if (index === 0 || index > currentStep) return null;
                const prev = sim.points[index - 1];
                const x1 = xFor(index - 1);
                const y1 = yFor(prev.track);
                const x2 = xFor(index);
                const y2 = yFor(point.track);
                const isLast = index === currentStep;
                const color = point.isJump ? '#B07C7C' : isLast ? '#B77932' : '#6B8E78';
                const label = point.isJump ? `复位 ${point.distance}` : String(point.distance);
                const midX = (x1 + x2) / 2;
                const midY = (y1 + y2) / 2;
                const labelY = y2 < y1 ? midY - 10 : midY + 16;
                const labelWidth = point.isJump ? 68 : label.length * 7.4 + 14;
                return (
                  <g key={`segment-${index}`}>
                    <line
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke={color}
                      strokeWidth={isLast ? 3.2 : 2}
                      strokeDasharray={point.isJump ? '7 5' : undefined}
                      strokeLinecap="round"
                      opacity={isLast ? 1 : 0.82}
                    />
                    <rect
                      x={midX - labelWidth / 2}
                      y={labelY - 13}
                      width={labelWidth}
                      height="18"
                      rx="5"
                      fill="#FDFBF7"
                      stroke={color}
                      strokeWidth="0.9"
                      opacity="0.96"
                    />
                    <text
                      x={midX}
                      y={labelY}
                      textAnchor="middle"
                      fontSize="12"
                      fontWeight="700"
                      fill={point.isJump ? '#9A5F5F' : isLast ? '#8A5A1F' : '#4F6B58'}
                    >
                      {label}
                    </text>
                  </g>
                );
              })}

              {sim.points.map((point, index) => {
                if (index > currentStep) return null;
                const x = xFor(index);
                const y = yFor(point.track);
                const isCurrent = index === currentStep;
                const isStart = index === 0;
                return (
                  <g key={`point-${index}`}>
                    {isCurrent && (
                      <circle cx={x} cy={y} r="11" fill="none" stroke="#B77932" strokeWidth="2" opacity="0.35" />
                    )}
                    <circle
                      cx={x}
                      cy={y}
                      r={isCurrent ? 6.5 : 4.5}
                      fill={isStart ? '#2C2825' : point.isJump ? '#B07C7C' : point.isBoundary ? '#9C948B' : '#6B8E78'}
                      stroke="#FDFBF7"
                      strokeWidth="1.8"
                    />
                    {isCurrent && (
                      <text
                        x={x > chartW - 130 ? x - 12 : x + 12}
                        y={y - 12}
                        textAnchor={x > chartW - 130 ? 'end' : 'start'}
                        fontSize="13"
                        fontWeight="700"
                        fill="#8A5A1F"
                      >
                        {isStart ? `起点 ${point.track}` : `#${point.track}`}
                      </text>
                    )}
                  </g>
                );
              })}

              {sim.points.map((_, index) => (
                <g key={`tick-${index}`}>
                  <line
                    x1={xFor(index)}
                    y1={plotBottom}
                    x2={xFor(index)}
                    y2={plotBottom + 5}
                    stroke="#CFC5B8"
                    strokeWidth="1"
                  />
                  <text x={xFor(index)} y={plotBottom + 21} textAnchor="middle" fontSize="11.5" fill="#8C837A">
                    {index === 0 ? '起' : index}
                  </text>
                </g>
              ))}

              <text x={padL + plotW / 2} y={chartH - 6} textAnchor="middle" fontSize="12.5" fill="#645D57">
                移动步序（每段 = 磁头从当前磁道移到下一目标，段旁数字为寻道距离）
              </text>
            </svg>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl bg-[#F8F7F4] px-3 py-2">
            <span className="inline-flex items-center gap-1.5 text-sm text-[#57534E]">
              <span className="h-2.5 w-2.5 rounded-full bg-[#2C2825]" />
              起点
            </span>
            <span className="inline-flex items-center gap-1.5 text-sm text-[#57534E]">
              <span className="h-2.5 w-2.5 rounded-full bg-[#6B8E78]" />
              已服务请求
            </span>
            <span className="inline-flex items-center gap-1.5 text-sm text-[#57534E]">
              <span className="h-2.5 w-2.5 rounded-full bg-[#B77932]" />
              当前磁头
            </span>
            <span className="inline-flex items-center gap-1.5 text-sm text-[#57534E]">
              <span className="h-0.5 w-4 border-t-2 border-dashed border-[#B07C7C]" />
              回程 / 端点
            </span>
          </div>

          <div className="min-h-[64px] rounded-lg border-l-4 border-amber-700 bg-[#F8F7F4] px-4 py-3 text-[15px] leading-relaxed text-[#2C2825]">
            {describeStep(sim, currentStep, algo)}
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-3 rounded-2xl border border-[#E6DFD3] bg-white p-4 shadow-sm xl:col-span-4 sm:p-5">
          <div className="flex items-center gap-2 text-base font-bold text-[#2C2825]">
            <Activity className="h-5 w-5 text-amber-700" />
            实时指标
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <MetricBox label="当前磁头" value={String(current.track)} unit="号磁道" accent="amber" />
            <MetricBox label="累计寻道" value={String(current.total)} unit="磁道" accent="green" />
            <MetricBox
              label="平均寻道"
              value={servedNow.length > 0 ? (current.total / servedNow.length).toFixed(2) : '—'}
              unit="磁道/请求"
            />
            <MetricBox label="本次移动" value={currentStep > 0 ? String(current.distance) : '0'} unit="磁道" />
          </div>

          <div className="rounded-xl border border-[#E6DFD3] bg-[#FDFBF7] p-3">
            <div className="mb-1.5 flex items-center gap-1.5 text-sm font-bold tracking-wider text-amber-800 uppercase">
              <ListOrdered className="h-4 w-4" />
              已服务序列
            </div>
            {servedNow.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {servedNow.map((track, index) => (
                  <span
                    key={`${track}-${index}`}
                    className="rounded-md border border-[#CFE0D6] bg-[#EFF5F1] px-2 py-0.5 font-mono text-sm font-semibold text-[#2F5741]"
                  >
                    {track}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-[15px] leading-relaxed text-[#8C837A]">还没有服务任何请求，点“下一步”开始。</p>
            )}
            <p className="mt-2 text-sm leading-relaxed text-[#8C837A]">
              剩余 {Math.max(0, requests.length - servedNow.length)} 个请求 · 当前方向：{direction}
            </p>
          </div>

          <div className="rounded-xl border border-[#E6DFD3] bg-[#FDFBF7] p-3">
            <div className="text-sm font-bold tracking-wider text-amber-800 uppercase">当前算法速览</div>
            <p className="mt-1.5 text-[15px] leading-relaxed text-[#4A443F]">{activeAlgo.desc}</p>
            <div className="mt-2 grid grid-cols-2 gap-2 border-t border-dashed border-[#E2DBD0] pt-2">
              <div className="text-sm text-[#8C837A]">
                总寻道
                <div className="font-mono text-lg font-bold text-[#2C2825]">{sim.total}</div>
              </div>
              <div className="text-sm text-[#8C837A]">
                平均寻道
                <div className="font-mono text-lg font-bold text-[#2C2825]">{sim.average.toFixed(2)}</div>
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-[#F8F7F4] p-3 text-[15px] leading-relaxed text-[#57534E]">
            <div className="mb-1 flex items-center gap-1.5 font-semibold text-[#2C2825]">
              <Lightbulb className="h-4 w-4 text-amber-600" />
              操作提示
            </div>
            支持键盘 <code className="rounded bg-[#EAE4DA] px-1 py-0.5 font-mono">←</code> /{' '}
            <code className="rounded bg-[#EAE4DA] px-1 py-0.5 font-mono">→</code>{' '}
            单步。先切换算法，再逐步前进，重点比较同样一串请求下折线的“折返次数”和总寻道长度。
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-[#E6DFD3] bg-white p-5 shadow-sm">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Calculator className="h-5 w-5 text-amber-700" />
            <h3 className="text-lg font-bold text-[#2C2825]">四算法手算对照（基于当前参数）</h3>
          </div>
          <span className="rounded-md bg-[#F3EFE8] px-3 py-1 font-mono text-sm text-[#645D57]">
            磁头 {head} · 请求 {requests.length} 个
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px] border-collapse text-[15px] leading-relaxed text-[#4A443F]">
            <thead>
              <tr className="border-b-2 border-[#E6DFD3] text-left">
                <th className="py-2 pr-4 font-bold text-[#2C2825]">算法</th>
                <th className="py-2 pr-4 font-bold text-[#2C2825]">服务顺序</th>
                <th className="py-2 pr-4 text-right font-bold text-[#2C2825]">总寻道</th>
                <th className="py-2 pr-4 text-right font-bold text-[#2C2825]">平均寻道</th>
                <th className="py-2 text-right font-bold text-[#2C2825]">相对表现</th>
              </tr>
            </thead>
            <tbody>
              {compareRows.map((row) => (
                <tr key={row.id} className={`border-b border-[#EFEAE1] align-top ${row.id === algo ? 'bg-amber-50/60' : ''}`}>
                  <td className="py-2.5 pr-4 font-bold whitespace-nowrap text-amber-800">{row.label}</td>
                  <td className="py-2.5 pr-4 font-mono text-sm text-[#57534E]">{row.order}</td>
                  <td className="py-2.5 pr-4 text-right font-mono font-bold text-[#2C2825]">{row.sim.total}</td>
                  <td className="py-2.5 pr-4 text-right font-mono text-[#2C2825]">
                    {row.sim.average.toFixed(2)}
                  </td>
                  <td className="py-2.5 text-right text-sm text-[#8C837A]">
                    {row.sim.total === Math.min(...compareRows.map((item) => item.sim.total))
                      ? '总寻道最短'
                      : row.sim.total === Math.max(...compareRows.map((item) => item.sim.total))
                        ? '总寻道最长'
                        : '居中'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-[#8C837A]">
          * 表示 C-SCAN 的 199 → 0 回程复位；† 表示 SCAN / C-SCAN 扫到 199 端点的边界移动。两者都不是请求，但都会真实消耗磁头移动时间。平均寻道 =
          总寻道 ÷ 请求数。
        </p>
      </div>
    </div>
  );
};

export const FileDiskScheduleNote: React.FC = () => {
  return (
    <article className="space-y-10">
      <header className="space-y-4 border-b border-[#E8E2D9] pb-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center rounded-full border border-[#E6DFD3] bg-[#FAF8F5] px-3 py-1 text-sm font-semibold tracking-wide text-[#57534E]">
            OS.04 · 文件与I/O
          </span>
          <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-sm font-semibold tracking-wide text-amber-800">
            操作系统
          </span>
          <span className="text-sm text-[#78716C]">交互式笔记 · 阅读约 30 分钟</span>
        </div>
        <h1 className="font-serif-book text-3xl font-bold tracking-tight text-[#2C2825] sm:text-4xl">
          文件与磁盘管理：从 inode 混合索引到磁头调度
        </h1>
        <p className="max-w-4xl text-[15px] leading-relaxed text-[#57534E]">
          一个 4GB 的电影，为什么能塞进一堆并不连续的磁盘块里，还能被秒开？操作系统其实只做了两件事：先用
          <strong className="text-[#2C2825]">“块 + 指针 + 索引”</strong>把文件在磁盘上安放好，再用
          <strong className="text-[#2C2825]">“少走路”</strong>的规则安排磁头去取。这篇从零开始，把三种物理分配、inode
          混合索引的手算、机械硬盘的三段时间和四种调度算法一次讲透，最后在磁道坐标上逐帧看磁头怎么跑。
        </p>
        <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-5">
          <div className="text-sm font-bold tracking-wider text-amber-900 uppercase">一句话答案</div>
          <p className="mt-2 text-[15px] leading-relaxed text-[#5A4A36]">
            文件在磁盘上不是一个连续的整体，而是<strong>一组盘块 + 一张记录块号的表</strong>；inode 把 10
            个直接项和三级间址拼起来，用 4KB 的小块撑起约 4TB 的大文件；磁头调度则决定先服务哪个请求，
            目标只有一个——<strong>减少磁头折返</strong>。
          </p>
        </div>
      </header>

      <section className="space-y-5">
        <div className="flex items-center gap-2">
          <Layers className="h-5 w-5 text-amber-700" />
          <h2 className="font-serif-book text-2xl font-bold text-[#2C2825]">文件到底怎么放进磁盘？</h2>
        </div>

        <p className="text-[15px] leading-relaxed text-[#57534E]">
          先建立一个最小心智模型：磁盘并不是按字节随手读写，而是被切成一个个固定大小的
          <strong className="text-[#2C2825]">盘块</strong>（常见 4KB）。文件系统分配空间时，只能以块为单位发放。
          所以真正的问题不是“文件占多少字节”，而是<strong className="text-[#2C2825]">这些块要不要挨在一起、怎么找到下一块</strong>。
          三种经典方案，正好对应三个生活画面。
        </p>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="flex items-start gap-3 rounded-xl border border-[#E3C6A4] bg-[#FAF1E6] p-4">
            <Film className="mt-0.5 h-5 w-5 shrink-0 text-[#A65E35]" />
            <div>
              <div className="text-[15px] font-bold text-[#7A4A1C]">连续分配 = 电影院连座</div>
              <p className="mt-1 text-sm leading-relaxed text-[#8A6A48]">买下一整排连号座位，找第 i 个座位直接数过去。</p>
            </div>
          </div>
          <div className="flex items-start gap-3 rounded-xl border border-[#B8D0C1] bg-[#EFF5F1] p-4">
            <Map className="mt-0.5 h-5 w-5 shrink-0 text-[#4F7B63]" />
            <div>
              <div className="text-[15px] font-bold text-[#2F5A43]">链接分配 = 寻宝图</div>
              <p className="mt-1 text-sm leading-relaxed text-[#4F7A63]">每张纸条写着下一张藏在哪里，块可以散落各处。</p>
            </div>
          </div>
          <div className="flex items-start gap-3 rounded-xl border border-[#C7D3E6] bg-[#EEF2FA] p-4">
            <FileText className="mt-0.5 h-5 w-5 shrink-0 text-[#4E648F]" />
            <div>
              <div className="text-[15px] font-bold text-[#3B527E]">索引分配 = 目录索引卡</div>
              <p className="mt-1 text-sm leading-relaxed text-[#4E648F]">所有块号集中写在一张卡片上，查第 i 块直接翻卡。</p>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E8E2D9] bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-lg font-bold text-[#2C2825]">同一个 5 块文件，三种摆法</h3>
            <span className="rounded-md bg-[#F3EFE8] px-3 py-1 font-mono text-sm text-[#645D57]">
              磁盘块 0 – 9 · 彩色块 = 文件占用
            </span>
          </div>
          <AllocationDiagram />
          <p className="mt-3 text-[15px] leading-relaxed text-[#57534E]">
            看图时只盯一个区别：<strong className="text-[#2C2825]">连续分配靠“位置”算地址</strong>，块号 = 起始块 +
            逻辑块号；<strong className="text-[#2C2825]">链接分配靠“指针”跳转</strong>，必须顺着链子一块块走；
            <strong className="text-[#2C2825]">索引分配靠“查表”定位</strong>，先读索引块拿到块号，再去读数据块。
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {ALLOCATIONS.map((item, index) => (
            <div key={item.name} className="flex flex-col rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
              <div className="mb-2 flex items-center gap-2">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-amber-100 font-mono text-sm font-bold text-amber-900">
                  {index + 1}
                </span>
                <span className="text-base font-bold text-[#2C2825]">{item.name}</span>
              </div>
              <div className="mb-2 text-sm font-semibold text-amber-800">{item.tag}</div>
              <p className="text-[15px] leading-relaxed text-[#4A443F]">{item.idea}</p>
              <div className="mt-3 space-y-2 border-t border-dashed border-[#E2DBD0] pt-3">
                <p className="text-[15px] leading-relaxed text-[#3F5E4A]">
                  <strong>优势：</strong>
                  {item.pros}
                </p>
                <p className="text-[15px] leading-relaxed text-[#7A4E1D]">
                  <strong>代价：</strong>
                  {item.cons}
                </p>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-[#8C837A]">典型场景：{item.fit}</p>
            </div>
          ))}
        </div>

        <div className="rounded-2xl border border-[#E8E2D9] bg-white p-5 shadow-sm">
          <div className="mb-3 text-sm font-bold tracking-wider text-amber-800 uppercase">三种方式横向对比</div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-[15px] leading-relaxed text-[#4A443F]">
              <thead>
                <tr className="border-b-2 border-[#E6DFD3] text-left">
                  <th className="py-2 pr-4 font-bold text-[#2C2825]">维度</th>
                  <th className="py-2 pr-4 font-bold text-[#2C2825]">连续分配</th>
                  <th className="py-2 pr-4 font-bold text-[#2C2825]">链接分配 / FAT</th>
                  <th className="py-2 font-bold text-[#2C2825]">索引分配</th>
                </tr>
              </thead>
              <tbody>
                {ALLOCATION_ROWS.map((row) => (
                  <tr key={row.dim} className="border-b border-[#EFEAE1] align-top">
                    <td className="py-2.5 pr-4 font-bold whitespace-nowrap text-amber-800">{row.dim}</td>
                    <td className="py-2.5 pr-4">{row.contiguous}</td>
                    <td className="py-2.5 pr-4">{row.linked}</td>
                    <td className="py-2.5">{row.indexed}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <Callout tone="sky" title="既然各有缺点，现实文件系统怎么选？">
          <p>
            <strong>答案是“混着用”。</strong>UNIX / Linux 的 ext 系列用 inode
            做索引分配：小文件只吃十几个直接指针，几乎没有额外开销；大文件再逐级挂上索引块。这样既保留了索引分配的
            <strong>随机访问</strong>与<strong>无外部碎片</strong>，又避免了“每个小文件都浪费一整个索引块”的问题。
          </p>
          <p className="text-sm text-[#4E648F]">
            一句话：连续分配赢在速度，链接分配赢在灵活，索引分配赢在随机访问；inode 想把三者折中。
          </p>
        </Callout>
      </section>

      <section className="space-y-5">
        <div className="flex items-center gap-2 border-t border-[#E8E2D9] pt-8">
          <Database className="h-5 w-5 text-amber-700" />
          <h2 className="font-serif-book text-2xl font-bold text-[#2C2825]">
            UNIX inode 混合索引：小文件走直线，大文件爬楼梯
          </h2>
        </div>

        <p className="text-[15px] leading-relaxed text-[#57534E]">
          索引分配很好，但每个文件都配一个索引块太浪费——一个 10 字节的说明文件也占 4KB 索引块。UNIX 的解法是
          <strong className="text-[#2C2825]">混合索引</strong>：在 inode 里放 13 个地址项，前 10 个直接指向数据块，
          后 3 个分别指向一级、二级、三级索引块。小文件只走前几个直接项，大文件才逐层“爬楼梯”。
        </p>

        <div className="rounded-2xl border border-[#E8E2D9] bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-3 flex items-center gap-1.5 text-sm font-bold tracking-wider text-amber-800 uppercase">
            <Calculator className="h-4 w-4" />
            手把手算一遍：4KB 块能撑起多大的文件？
          </div>
          <p className="mb-4 text-[15px] leading-relaxed text-[#57534E]">
            题目给定：盘块大小 <strong className="text-[#2C2825]">4KB</strong>，每个块地址占
            <strong className="text-[#2C2825]"> 4B</strong>，inode 有 <strong className="text-[#2C2825]">10 个直接项</strong>
            + 1 个一级间址 + 1 个二级间址 + 1 个三级间址。按下面四步走，不要跳步。
          </p>

          <div className="grid gap-3 md:grid-cols-2">
            <StepCard step="1" title="一个索引块能装多少个块地址？">
              <p>
                索引块本身也是一个 4KB 盘块，里面密密麻麻全是 4B 的地址：
              </p>
              <p className="rounded-lg bg-[#F6F1E8] px-3 py-2 font-mono text-[15px] font-semibold text-[#4A3219]">
                4KB ÷ 4B = 4096 ÷ 4 = 1024 个
              </p>
              <p className="text-sm text-[#8C837A]">这个 1024，就是后面每一层要乘的“放大倍数”。</p>
            </StepCard>

            <StepCard step="2" title="10 个直接项能装多少？">
              <p>每个直接项指向一个 4KB 数据块，10 个直接项就是 10 块：</p>
              <p className="rounded-lg bg-[#FAF1E6] px-3 py-2 font-mono text-[15px] font-semibold text-[#7A4A1C]">
                10 × 4KB = 40KB
              </p>
              <p className="text-sm text-[#8C837A]">逻辑块 0 ~ 9 走这里，小于 40KB 的小文件完全不需要索引块。</p>
            </StepCard>

            <StepCard step="3" title="三级间址逐层放大 1024 倍">
              <p>
                一级索引块里有 1024 个地址，每个指向一个数据块：
              </p>
              <p className="rounded-lg bg-[#EFF5F1] px-3 py-2 font-mono text-[15px] font-semibold text-[#2F5A43]">
                一级：1024 × 4KB = 4MB
                <br />
                二级：1024 × 4MB = 1024² × 4KB = 4GB
                <br />
                三级：1024 × 4GB = 1024³ × 4KB = 4TB
              </p>
              <p className="text-sm text-[#4F7A63]">每多一级，容量乘 1024，但读数据前也要多读一层索引块。</p>
            </StepCard>

            <StepCard step="4" title="四段相加，得到最大文件">
              <p>把直接、一级、二级、三级四段容量加起来：</p>
              <p className="rounded-lg bg-amber-50 px-3 py-2 font-mono text-[15px] font-semibold text-amber-900">
                40KB + 4MB + 4GB + 4TB
                <br />= 4,402,345,713,664 B
                <br />≈ 4.004 TiB ≈ 4.4 TB（十进制）
              </p>
              <p className="text-sm text-[#8A6A48]">
                最大逻辑块号约为 10.7 亿；考试写“约 4TB”即可，但要能说清是按 1024 进制还是十进制。
              </p>
            </StepCard>
          </div>

          <div className="mt-4 rounded-xl border border-[#E3C6A4] bg-[#FAF1E6] px-4 py-3">
            <p className="text-[15px] leading-relaxed text-[#5A4A36]">
              <strong>为什么小文件秒开？</strong>因为它只用到 a[0] ~ a[9]，inode 在内存里时，读数据只要 1 次磁盘
              I/O。<strong>为什么几 TB 大文件也能存？</strong>因为三级间址把 1024³ 个块地址串了起来，容量足够覆盖
              4TB。代价是访问文件末尾时要多读 3 层索引块。
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
            <div className="mb-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
              为什么叫“混合”索引
            </div>
            <p className="text-[15px] leading-relaxed text-[#4A443F]">
              inode 里预留 <strong>13 个地址项</strong>：前 10 个是<strong>直接地址项</strong>，直接指向数据块；后 3
              个分别是<strong>一级、二级、三级间址项</strong>，指向索引块，索引块里再放数据块号或下一级索引块号。
              小文件只吃直接项，几乎零额外开销；大文件才逐层“爬楼梯”扩展容量。
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <span className="rounded-md bg-[#FAF1E6] px-2.5 py-1 font-mono text-sm font-semibold text-[#7A4E1D]">
                10 × 直接
              </span>
              <span className="rounded-md bg-[#EFF5F1] px-2.5 py-1 font-mono text-sm font-semibold text-[#2F5741]">
                1 × 一级间址
              </span>
              <span className="rounded-md bg-[#EFF5F1] px-2.5 py-1 font-mono text-sm font-semibold text-[#2F5741]">
                1 × 二级间址
              </span>
              <span className="rounded-md bg-[#EFF5F1] px-2.5 py-1 font-mono text-sm font-semibold text-[#2F5741]">
                1 × 三级间址
              </span>
            </div>
            <p className="mt-3 text-[15px] leading-relaxed text-[#57534E]">
              inode 本身只存元数据与指针，<strong className="text-[#2C2825]">不存文件名</strong>；文件名放在目录项里，
              目录项保存“文件名 → inode 号”的映射。
            </p>
          </div>

          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
            <div className="mb-2 flex items-center gap-1.5 text-sm font-bold tracking-wider text-amber-800 uppercase">
              <Gauge className="h-4 w-4" />
              记住这四个数就够了
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[360px] border-collapse text-[15px] leading-relaxed text-[#4A443F]">
                <tbody>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-2 pr-3 text-[#8C837A]">盘块大小</td>
                    <td className="py-2 text-right font-mono font-semibold">4KB</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-2 pr-3 text-[#8C837A]">每个地址</td>
                    <td className="py-2 text-right font-mono font-semibold">4B</td>
                  </tr>
                  <tr className="border-b border-[#EFEAE1]">
                    <td className="py-2 pr-3 text-[#8C837A]">每块地址数</td>
                    <td className="py-2 text-right font-mono font-semibold">1024</td>
                  </tr>
                  <tr>
                    <td className="py-2 pr-3 text-[#8C837A]">地址项总数</td>
                    <td className="py-2 text-right font-mono font-semibold">10 + 3</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-[#8C837A]">
              题目一换数字，方法不变：先把“每块地址数”算出来，再逐级乘方、乘块大小。
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E8E2D9] bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-lg font-bold text-[#2C2825]">
              <HardDrive className="h-5 w-5 text-amber-700" />
              inode 混合索引树形指针图解
            </h3>
            <span className="rounded-md bg-[#F3EFE8] px-3 py-1 font-mono text-sm text-[#645D57]">
              4KB 盘块 · 4B 地址 · 10 直接 + 3 间址
            </span>
          </div>
          <InodeDiagram />
          <p className="mt-3 text-[15px] leading-relaxed text-[#57534E]">
            看图的顺序：左边 inode 的 <code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono">a[0] ~ a[9]</code>{' '}
            是 10 条直连数据块的“直达电梯”；<code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono">a[10]</code> 需要先进一级索引块，
            <code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono">a[11]</code> 要先进二级、再进一级，
            <code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono">a[12]</code> 则要连下三级索引块才摸到数据块。
            层级越深，容量越大，但单次随机访问的磁盘 I/O 次数也越多。
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-2xl border border-[#E8E2D9] bg-white p-5 shadow-sm">
            <div className="mb-3 text-sm font-bold tracking-wider text-amber-800 uppercase">
              逻辑块号落在哪一级
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] border-collapse text-[15px] leading-relaxed text-[#4A443F]">
                <thead>
                  <tr className="border-b-2 border-[#E6DFD3] text-left">
                    <th className="py-2 pr-3 font-bold text-[#2C2825]">层级</th>
                    <th className="py-2 pr-3 font-bold text-[#2C2825]">逻辑块号范围</th>
                    <th className="py-2 pr-3 text-right font-bold text-[#2C2825]">覆盖块数</th>
                    <th className="py-2 text-right font-bold text-[#2C2825]">容量</th>
                  </tr>
                </thead>
                <tbody>
                  {INODE_TIERS.map((tier) => (
                    <tr key={tier.name} className="border-b border-[#EFEAE1]">
                      <td className="py-2.5 pr-3 font-bold text-amber-800">{tier.name}</td>
                      <td className="py-2.5 pr-3 font-mono text-sm">{tier.range}</td>
                      <td className="py-2.5 pr-3 text-right font-mono">{tier.blocks}</td>
                      <td className="py-2.5 text-right font-mono font-semibold">{tier.bytes}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-[#8C837A]">
              逻辑块号从 0 开始编号；直接项覆盖 0 ~ 9，一级间址接棒 10 ~ 1,033，依此类推。
            </p>
          </div>

          <div className="rounded-2xl border border-[#E8E2D9] bg-white p-5 shadow-sm">
            <div className="mb-2 flex items-center gap-1.5 text-sm font-bold tracking-wider text-amber-800 uppercase">
              <ArrowRight className="h-4 w-4" />
              逻辑块号 → 地址路径（伪代码）
            </div>
            <pre className="overflow-x-auto rounded-xl bg-[#0F172A] p-4 font-mono text-[15px] leading-relaxed text-slate-200">
              <code>{`if (b < 10)          return inode.addr[b];
b -= 10;
if (b < 1024)        return single[b];
b -= 1024;
if (b < 1024 * 1024) return double[b / 1024][b % 1024];
b -= 1024 * 1024;
return triple[b / (1024 * 1024)]
              [(b / 1024) % 1024]
              [b % 1024];`}</code>
            </pre>
            <p className="mt-3 text-[15px] leading-relaxed text-[#57534E]">
              同一份文件可能同时用到四种路径：前 40KB 走直接项，接下来的 4MB 走一级，再往上是 4GB、4TB。
              索引层次不是“文件的属性”，而是“逻辑块号落在哪一段”决定的。
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-amber-300 bg-[#FAF1E6] px-5 py-4">
          <div className="mb-1.5 flex items-center gap-1.5 text-sm font-bold tracking-wider text-amber-900 uppercase">
            <Lightbulb className="h-4 w-4" />
            一句话记忆
          </div>
          <p className="text-[15px] leading-relaxed text-[#4A3219]">
            小文件走直线（直接项），40KB 以内零间接；跨过 10 块进一级，一级能装 1024 块；再往上二级、三级，
            容量按 1024 倍逐层放大。计算时永远记住：<strong>间接项指向的是“指针表”，不是数据本身</strong>。
          </p>
        </div>
      </section>

      <section className="space-y-5">
        <div className="flex items-center gap-2 border-t border-[#E8E2D9] pt-8">
          <Disc3 className="h-5 w-5 text-amber-700" />
          <h2 className="font-serif-book text-2xl font-bold text-[#2C2825]">
            机械硬盘：为什么“少走路”比“算得快”更重要
          </h2>
        </div>

        <p className="text-[15px] leading-relaxed text-[#57534E]">
          把机械硬盘想成一台老式唱片机：<strong className="text-[#2C2825]">盘片一直在转</strong>，上面一圈圈同心圆叫
          <strong className="text-[#2C2825]">磁道</strong>；<strong className="text-[#2C2825]">磁头（唱针）悬在盘片上方</strong>，
          靠磁臂沿半径方向摆动去换磁道。它不接触盘面，但机械运动有惯性，换一次磁道要花实打实的时间。
        </p>

        <div className="rounded-2xl border border-[#E8E2D9] bg-white p-5 shadow-sm sm:p-6">
          <DiskMechanicsSvg />
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-[#E3C6A4] bg-[#FAF1E6] p-5">
            <div className="mb-2 flex items-center gap-2">
              <MoveHorizontal className="h-5 w-5 text-[#A65E35]" />
              <span className="text-base font-bold text-[#7A4A1C]">① 寻道时间</span>
            </div>
            <p className="text-[15px] leading-relaxed text-[#5A4A36]">
              磁臂把磁头从当前磁道移动到目标磁道所需的时间。典型值约 <strong>9 ms</strong>，是三者中最贵的一段，
              也是调度算法唯一能大幅优化的部分。
            </p>
            <p className="mt-2 text-sm text-[#8A6A48]">类比：唱针从唱片外圈挪到内圈，胳膊要真的动过去。</p>
          </div>

          <div className="rounded-2xl border border-[#B8D0C1] bg-[#EFF5F1] p-5">
            <div className="mb-2 flex items-center gap-2">
              <Timer className="h-5 w-5 text-[#4F7B63]" />
              <span className="text-base font-bold text-[#2F5A43]">② 旋转延迟</span>
            </div>
            <p className="text-[15px] leading-relaxed text-[#3F5B4A]">
              磁头到位后，还得等目标扇区随盘片转到磁头下方。7200 RPM 的盘转一圈约 8.33 ms，
              平均要等<strong>半圈</strong>，约 <strong>4.17 ms</strong>。
            </p>
            <p className="mt-2 text-sm text-[#4F7A63]">类比：唱针放好了，还得等唱片把那段旋律转过来。</p>
          </div>

          <div className="rounded-2xl border border-[#C7D3E6] bg-[#EEF2FA] p-5">
            <div className="mb-2 flex items-center gap-2">
              <Gauge className="h-5 w-5 text-[#4E648F]" />
              <span className="text-base font-bold text-[#3B527E]">③ 传输时间</span>
            </div>
            <p className="text-[15px] leading-relaxed text-[#3F506B]">
              数据从磁头下真正流过的瞬间。4KB 数据在 128MB/s 下只需约 <strong>0.03 ms</strong>，
              和寻道、旋转相比几乎可以忽略。
            </p>
            <p className="mt-2 text-sm text-[#4E648F]">类比：旋律已经转到针下，录下来只是一眨眼。</p>
          </div>
        </div>

        <div className="rounded-2xl border border-amber-300 bg-[#FAF1E6] px-5 py-4">
          <div className="text-sm font-bold tracking-wider text-amber-900 uppercase">一次 4KB 随机读的时间账</div>
          <p className="mt-2 font-mono text-[15px] font-semibold text-[#4A3219]">
            T ≈ 寻道 9 ms + 旋转 4.17 ms + 传输 0.03 ms ≈ 13.2 ms
          </p>
          <p className="mt-2 text-[15px] leading-relaxed text-[#5A4A36]">
            寻道占了约 <strong>68%</strong>，旋转占约 32%，传输不到 1%。所以磁盘调度的主战场不是“传得更快”，
            而是<strong>让磁头少折返、少空跑</strong>——这正是 FCFS / SSTF / SCAN / C-SCAN 要解决的问题。
          </p>
        </div>
      </section>

      <section className="space-y-5">
        <div className="flex items-center gap-2 border-t border-[#E8E2D9] pt-8">
          <Activity className="h-5 w-5 text-amber-700" />
          <h2 className="font-serif-book text-2xl font-bold text-[#2C2825]">
            四种磁头调度算法：先服务谁，才能少走路？
          </h2>
        </div>

        <p className="text-[15px] leading-relaxed text-[#57534E]">
          所有调度算法都在回答同一个问题：<strong className="text-[#2C2825]">当前磁头在 53 号磁道，桌上还有一堆请求，
          下一个该去哪个？</strong>规则不同，磁头走出的折线就完全不同，总寻道距离也差出几倍。
        </p>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {SCHEDULE_CARDS.map((item, index) => (
            <div key={item.id} className="flex flex-col rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
              <div className="mb-1 flex items-center gap-2">
                <span className="inline-flex h-6 items-center justify-center rounded-md bg-amber-100 px-2 font-mono text-sm font-bold text-amber-900">
                  {item.id}
                </span>
                <span className="text-base font-bold text-[#2C2825]">{item.title}</span>
                {index === 1 ? (
                  <span className="ml-auto rounded-full bg-rose-50 px-2 py-0.5 text-xs font-semibold text-rose-700">
                    可能饥饿
                  </span>
                ) : null}
              </div>
              <div className="mb-2 text-sm font-semibold text-amber-800">{item.analogy}</div>
              <p className="text-[15px] leading-relaxed text-[#4A443F]">{item.body}</p>
              <div className="mt-3 space-y-1.5 border-t border-dashed border-[#E2DBD0] pt-3">
                <p className="text-[15px] leading-relaxed text-[#3F5E4A]">
                  <strong>优点：</strong>
                  {item.pros}
                </p>
                <p className="text-[15px] leading-relaxed text-[#7A4E1D]">
                  <strong>代价：</strong>
                  {item.cons}
                </p>
              </div>
            </div>
          ))}
        </div>

        <div className="rounded-2xl border border-[#E8E2D9] bg-white p-5 shadow-sm">
          <div className="mb-3 text-sm font-bold tracking-wider text-amber-800 uppercase">四种算法横向对比</div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] border-collapse text-[15px] leading-relaxed text-[#4A443F]">
              <thead>
                <tr className="border-b-2 border-[#E6DFD3] text-left">
                  <th className="py-2 pr-4 font-bold text-[#2C2825]">维度</th>
                  <th className="py-2 pr-4 font-bold text-[#2C2825]">FCFS</th>
                  <th className="py-2 pr-4 font-bold text-[#2C2825]">SSTF</th>
                  <th className="py-2 pr-4 font-bold text-[#2C2825]">SCAN</th>
                  <th className="py-2 font-bold text-[#2C2825]">C-SCAN</th>
                </tr>
              </thead>
              <tbody>
                {SCHEDULE_ROWS.map((row) => (
                  <tr key={row.dim} className="border-b border-[#EFEAE1] align-top">
                    <td className="py-2.5 pr-4 font-bold whitespace-nowrap text-amber-800">{row.dim}</td>
                    <td className="py-2.5 pr-4">{row.fcfs}</td>
                    <td className="py-2.5 pr-4">{row.sstf}</td>
                    <td className="py-2.5 pr-4">{row.scan}</td>
                    <td className="py-2.5">{row.cscan}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <Callout tone="emerald" title="SSTF 平均最短，为什么考试不总选它？">
          <p>
            因为<strong>平均最短 ≠ 每个请求都及时</strong>。假设磁头正忙着服务中间连续的请求，最远端的 183
            号可能一直排不上；只要有新请求不断落在磁头附近，远端请求就会被无限插队，形成
            <strong>饥饿</strong>。SCAN / C-SCAN 用“扫一遍”的规则，牺牲一点平均寻道，换来可预测的等待上限。
          </p>
          <p className="text-sm text-[#3F5B4A]">
            考场口诀：FCFS 最公平但最慢，SSTF 最快但会饿，SCAN 像电梯两头跑，C-SCAN 单向循环最均匀。
          </p>
        </Callout>
      </section>

      <section className="space-y-4">
        <div className="flex items-center gap-2 border-t border-[#E8E2D9] pt-8">
          <Sparkles className="h-5 w-5 text-amber-700" />
          <h2 className="font-serif-book text-2xl font-bold text-[#2C2825]">磁盘磁头寻道调度实验室</h2>
        </div>
        <p className="text-[15px] leading-relaxed text-[#57534E]">
          默认磁头在 <strong>53 号磁道</strong>，请求序列为{' '}
          <code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono">98, 183, 37, 122, 14, 124, 65, 67</code>。
          切换算法后，用“上一步 / 下一步 / 自动播放 / 重置”逐段观察：<strong>折线是在来回横跳，还是被压成一条平缓的扫掠线</strong>。
        </p>

        <div className="rounded-2xl border border-[#E8E2D9] bg-white p-5 shadow-sm">
          <div className="mb-3 text-sm font-bold tracking-wider text-amber-800 uppercase">
            默认序列下四种算法的结果（本实验室口径）
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-[15px] leading-relaxed text-[#4A443F]">
              <thead>
                <tr className="border-b-2 border-[#E6DFD3] text-left">
                  <th className="py-2 pr-4 font-bold text-[#2C2825]">算法</th>
                  <th className="py-2 pr-4 font-bold text-[#2C2825]">服务顺序</th>
                  <th className="py-2 pr-4 text-right font-bold text-[#2C2825]">总寻道</th>
                  <th className="py-2 text-right font-bold text-[#2C2825]">平均寻道</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-[#EFEAE1]">
                  <td className="py-2.5 pr-4 font-bold text-amber-800">FCFS</td>
                  <td className="py-2.5 pr-4 font-mono text-sm">98 → 183 → 37 → 122 → 14 → 124 → 65 → 67</td>
                  <td className="py-2.5 pr-4 text-right font-mono font-semibold">640</td>
                  <td className="py-2.5 text-right font-mono">80.00</td>
                </tr>
                <tr className="border-b border-[#EFEAE1]">
                  <td className="py-2.5 pr-4 font-bold text-amber-800">SSTF</td>
                  <td className="py-2.5 pr-4 font-mono text-sm">65 → 67 → 37 → 14 → 98 → 122 → 124 → 183</td>
                  <td className="py-2.5 pr-4 text-right font-mono font-semibold">236</td>
                  <td className="py-2.5 text-right font-mono">29.50</td>
                </tr>
                <tr className="border-b border-[#EFEAE1]">
                  <td className="py-2.5 pr-4 font-bold text-amber-800">SCAN</td>
                  <td className="py-2.5 pr-4 font-mono text-sm">65 → 67 → 98 → 122 → 124 → 183 → 199 → 37 → 14</td>
                  <td className="py-2.5 pr-4 text-right font-mono font-semibold">331</td>
                  <td className="py-2.5 text-right font-mono">41.38</td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 font-bold text-amber-800">C-SCAN</td>
                  <td className="py-2.5 pr-4 font-mono text-sm">65 → 67 → 98 → 122 → 124 → 183 → 199 → 0 → 14 → 37</td>
                  <td className="py-2.5 pr-4 text-right font-mono font-semibold">382</td>
                  <td className="py-2.5 text-right font-mono">47.75</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-[#8C837A]">
            注意口径：SCAN 与 C-SCAN 都把“扫到端点”和“回程/复位”的距离计入总寻道；若题目不计回程，结果会不同。
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-[#EFEAE1] bg-[#FDFBF7] p-4">
            <div className="text-[15px] font-bold text-[#2C2825]">① 看折线形状</div>
            <p className="mt-1 text-sm leading-relaxed text-[#57534E]">FCFS 来回横跳，SCAN 是一条扫掠线，C-SCAN 还有一段虚线回程。</p>
          </div>
          <div className="rounded-xl border border-[#EFEAE1] bg-[#FDFBF7] p-4">
            <div className="text-[15px] font-bold text-[#2C2825]">② 看累计距离</div>
            <p className="mt-1 text-sm leading-relaxed text-[#57534E]">每走一步把 |新磁道 − 旧磁道| 累加，数字涨得越快，磁头越累。</p>
          </div>
          <div className="rounded-xl border border-[#EFEAE1] bg-[#FDFBF7] p-4">
            <div className="text-[15px] font-bold text-[#2C2825]">③ 算平均寻道</div>
            <p className="mt-1 text-sm leading-relaxed text-[#57534E]">平均寻道 = 总寻道 ÷ 请求数；端点和回程算距离，但不算“被服务的请求”。</p>
          </div>
        </div>

        <DiskScheduleSimulator />
      </section>

      <section className="space-y-4">
        <div className="flex items-center gap-2 border-t border-[#E8E2D9] pt-8">
          <AlertTriangle className="h-5 w-5 text-amber-700" />
          <h2 className="font-serif-book text-2xl font-bold text-[#2C2825]">高频误区与考场口径</h2>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {PITFALLS.map((item) => (
            <div key={item.title} className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
              <div className="mb-2 text-sm font-bold tracking-wider text-amber-800 uppercase">{item.title}</div>
              <p className="text-[15px] leading-relaxed text-[#4A443F]">{item.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-center gap-2 border-t border-[#E8E2D9] pt-8">
          <Target className="h-5 w-5 text-amber-700" />
          <h2 className="font-serif-book text-2xl font-bold text-[#2C2825]">一页速记：容量与调度</h2>
        </div>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
            <div className="mb-2 text-sm font-bold tracking-wider text-amber-800 uppercase">混合索引容量</div>
            <div className="space-y-2 text-[15px] leading-relaxed text-[#4A443F]">
              <p>
                每索引块指针数 <code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono">P = 块大小 ÷ 地址长度</code>。
              </p>
              <p>
                最大块数 <code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono">d + P + P² + P³</code>，再乘块大小。
              </p>
              <p>
                4KB 块、4B 地址、10 直接项：<strong className="text-[#2C2825]">≈ 4.004 TiB ≈ 4.4 TB</strong>；
                若题目改成 12 直接项，只多 2 块、8KB，结果几乎不变。
              </p>
              <p>
                访问一次数据块的磁盘读次数：直接 1 次，一级 2 次，二级 3 次，三级 4 次（inode 已在内存时）。
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
            <div className="mb-2 text-sm font-bold tracking-wider text-amber-800 uppercase">四种磁盘调度</div>
            <div className="space-y-2 text-[15px] leading-relaxed text-[#4A443F]">
              <p>
                <strong>FCFS：</strong>按到达顺序，公平但折返多，平均寻道通常最大。
              </p>
              <p>
                <strong>SSTF：</strong>每次挑最近，平均寻道通常最小，但可能饿死远端请求。
              </p>
              <p>
                <strong>SCAN：</strong>像电梯扫到端点再折返，寻道平稳，中间磁道更容易被优先服务。
              </p>
              <p>
                <strong>C-SCAN：</strong>单向服务，到端点后回到 0 再扫，等待更均匀，代价是多走回程。
              </p>
              <p className="border-t border-dashed border-[#E2DBD0] pt-2 text-sm text-[#8C837A]">
                算总寻道时先把“访问顺序”写出来，再逐段求相邻差的绝对值并累加；不要漏掉端点和回程。
              </p>
            </div>
          </div>
        </div>
      </section>
    </article>
  );
};

export default FileDiskScheduleNote;
