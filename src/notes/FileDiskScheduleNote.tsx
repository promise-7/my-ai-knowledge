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
  HardDrive,
  Layers,
  Lightbulb,
  ListOrdered,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Target,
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
  { name: '直接地址', range: '0 – 9', blocks: '10', bytes: '10 KB', derive: '10 × 1KB' },
  { name: '一级间址', range: '10 – 265', blocks: '256', bytes: '256 KB', derive: '256 × 1KB' },
  { name: '二级间址', range: '266 – 65,801', blocks: '65,536', bytes: '64 MB', derive: '256² × 1KB' },
  {
    name: '三级间址',
    range: '65,802 – 16,843,017',
    blocks: '16,777,216',
    bytes: '16 GB',
    derive: '256³ × 1KB',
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
];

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
          10 × 1KB = 10KB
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
          ② 一级间址：1 次间接 → 256 × 1KB = 256KB
        </text>
        <rect x="360" y="420" width="150" height="70" rx="10" fill="#EFF5F1" stroke="#7FA38D" strokeWidth="1.5" />
        <text x="435" y="441" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="#243B2E">
          一级索引块
        </text>
        <text x="435" y="458" textAnchor="middle" fontSize="11" fill="#4F6B58">
          256 个块号指针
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
          ③ 二级间址：2 次间接 → 256² × 1KB = 64MB
        </text>
        <rect x="360" y="520" width="150" height="64" rx="10" fill="#EFF5F1" stroke="#7FA38D" strokeWidth="1.5" />
        <text x="435" y="541" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="#243B2E">
          二级索引块
        </text>
        <text x="435" y="558" textAnchor="middle" fontSize="11" fill="#4F6B58">
          指向 256 个一级索引块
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
          256 个块号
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
          ④ 三级间址：3 次间接 → 256³ × 1KB = 16GB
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
          256 个块号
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
      <header className="border-b border-[#E8E2D9] pb-6">
        <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
          <span className="rounded-full bg-[#EFEAE1] px-3 py-1 font-medium text-[#57534E]">OS.04 · 文件与I/O</span>
          <span className="rounded-full border border-[#E6DFD3] bg-white px-3 py-1 font-medium text-amber-800">操作系统</span>
          <span className="text-[#8C837A]">交互式笔记 · 约 15 分钟阅读</span>
        </div>
        <h1 className="font-serif-book text-3xl font-bold tracking-tight text-[#2C2825] sm:text-4xl">
          文件与磁盘管理：inode 混合索引与磁头调度实验室
        </h1>
        <p className="mt-3 text-base leading-relaxed text-[#645D57]">
          从“文件如何在磁盘上安放”讲到“磁头如何排队移动”：先对比连续、链接与索引三种物理分配方式，再逐层推导 UNIX inode
          混合索引的最大文件容量，最后在 0 ~ 199 磁道的坐标画布上，单步观察 FCFS / SSTF / SCAN / C-SCAN
          的寻道折线、累计距离与平均寻道长度。
        </p>
      </header>

      <section className="space-y-5">
        <div className="flex items-center gap-2">
          <Layers className="h-5 w-5 text-amber-700" />
          <h2 className="font-serif-book text-2xl font-bold text-[#2C2825]">文件的三种物理分配方式</h2>
        </div>

        <p className="text-[15px] leading-relaxed text-[#57534E]">
          逻辑结构回答“文件对用户长什么样”，物理结构回答“文件在磁盘上怎么放”。三种经典方式的核心取舍只有两个：
          <strong className="text-[#2C2825]">能不能随机访问</strong>，以及
          <strong className="text-[#2C2825]">空间会不会碎</strong>。
        </p>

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
      </section>

      <section className="space-y-5">
        <div className="flex items-center gap-2 border-t border-[#E8E2D9] pt-8">
          <Database className="h-5 w-5 text-amber-700" />
          <h2 className="font-serif-book text-2xl font-bold text-[#2C2825]">
            UNIX inode 混合索引：小文件走直线，大文件爬楼梯
          </h2>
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
              <Calculator className="h-4 w-4" />
              考场推导：三层数字怎么乘
            </div>
            <div className="space-y-2.5 text-[15px] leading-relaxed text-[#4A443F]">
              <p>
                <strong>第 1 步：</strong>每个索引块能放多少个块地址？
                <br />
                <code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono">
                  1KB ÷ 4B = 256 个
                </code>
              </p>
              <p>
                <strong>第 2 步：</strong>每一级能覆盖多少个数据块？
                <br />
                一级 256 块，二级 256² = 65,536 块，三级 256³ = 16,777,216 块。
              </p>
              <p>
                <strong>第 3 步：</strong>把块数乘回块大小再求和：
                <br />
                <code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono">
                  (10 + 256 + 256² + 256³) × 1KB
                </code>
              </p>
              <p className="rounded-lg border border-amber-300 bg-amber-50/70 px-3 py-2 font-mono text-[15px] font-bold text-amber-900">
                = 16,843,018 KB ≈ 16.06 GiB
              </p>
              <p className="text-sm leading-relaxed text-[#8C837A]">
                教材常把结果记作“约 16GB”；按十进制换算约 17.25 GB，答题时写清 1KB = 1024B 的口径即可。
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E8E2D9] bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-lg font-bold text-[#2C2825]">
              <HardDrive className="h-5 w-5 text-amber-700" />
              inode 混合索引树形指针图解
            </h3>
            <span className="rounded-md bg-[#F3EFE8] px-3 py-1 font-mono text-sm text-[#645D57]">
              1KB 盘块 · 4B 地址 · 10 直接 + 3 间址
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
              逻辑块号从 0 开始编号；直接项覆盖 0 ~ 9，一级间址接棒 10 ~ 265，依此类推。
            </p>
          </div>

          <div className="rounded-2xl border border-[#E8E2D9] bg-white p-5 shadow-sm">
            <div className="mb-2 flex items-center gap-1.5 text-sm font-bold tracking-wider text-amber-800 uppercase">
              <ArrowRight className="h-4 w-4" />
              逻辑块号 → 地址路径（伪代码）
            </div>
            <pre className="overflow-x-auto rounded-xl bg-[#0F172A] p-4 font-mono text-[15px] leading-relaxed text-slate-200">
              <code>{`if (b < 10)                  return inode.addr[b];
b -= 10;
if (b < 256)                 return single[b];
b -= 256;
if (b < 256 * 256)           return double[b / 256][b % 256];
b -= 256 * 256;
return triple[b / 65536][(b / 256) % 256][b % 256];`}</code>
            </pre>
            <p className="mt-3 text-[15px] leading-relaxed text-[#57534E]">
              同一份文件可能同时用到四种路径：前 10KB 走直接项，接下来的 256KB 走一级，再往上是二级、三级。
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
            小文件走直线（直接项），10 块以内零间接；跨过 10 块进一级，一级可装 256 块；再往上二级、三级，容量按
            256 倍逐层放大。计算时永远记住：<strong>间接项指向的是“指针表”，不是数据本身</strong>。
          </p>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-center gap-2 border-t border-[#E8E2D9] pt-8">
          <Sparkles className="h-5 w-5 text-amber-700" />
          <h2 className="font-serif-book text-2xl font-bold text-[#2C2825]">磁盘磁头寻道调度实验室</h2>
        </div>
        <p className="text-[15px] leading-relaxed text-[#57534E]">
          磁盘访问时间 = <strong>寻道时间 + 旋转延迟 + 传输时间</strong>，调度算法主要优化寻道。默认磁头在 53
          号磁道，请求序列为 <code className="rounded bg-[#EFEAE1] px-1.5 py-0.5 font-mono">98, 183, 37, 122, 14, 124, 65, 67</code>。
          切换算法后，用“上一步 / 下一步 / 自动播放 / 重置”逐段观察磁头折线如何被拉长或压平。
        </p>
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
                1KB 块、4B 地址、10 直接项：<strong className="text-[#2C2825]">≈ 16.06 GiB</strong>；
                若题目改成 12 直接项，只多 2KB，结果几乎不变。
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
