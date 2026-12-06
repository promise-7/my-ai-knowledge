import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Calculator,
  Check,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Lightbulb,
  ListOrdered,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Zap,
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
            OS.04 · 文件与 I/O
          </span>
          <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-sm font-semibold tracking-wide text-amber-800">
            操作系统
          </span>
          <span className="text-sm text-[#78716C]">阅读约 30 分钟</span>
        </div>
        <h1 className="font-serif-book text-3xl font-bold tracking-tight text-[#2C2825] sm:text-4xl">
          文件系统与磁盘调度：FCB / Inode 混合索引推导、磁盘访问时间与磁头调度算法
        </h1>
        <p className="max-w-4xl text-[15px] leading-relaxed text-[#57534E]">
          本篇详解<strong>FCB 与索引节点 Inode 结构</strong>，推导<strong>Unix 混合索引最大文件字节数</strong>，
          解析<strong>磁盘访问时间</strong>（寻道+旋转+传输）公式，并给出四大磁头调度算法的完整对比与手算例题。
        </p>
      </header>

      <section className="space-y-6">
        <div className="rounded-2xl border border-[#E3C6A4] bg-[#FFF8EE] p-5">
          <div className="flex items-center gap-2 text-sm font-bold tracking-wider text-[#8A5A2B] uppercase">
            <Lightbulb className="h-4 w-4" /> 直觉破冰（仅此一段类比）
          </div>
          <p className="mt-2 text-[15px] leading-relaxed text-[#7A4A25]">
            大文件存储在磁盘上不是连续一整块，而是分散的盘块，通过<strong>索引结构</strong>串联。
            读取文件时，磁头需要到各个磁道上去取块，<strong>磁头调度算法</strong>决定服务的顺序。
            以下全部使用标准术语与定量分析。
          </p>
        </div>

        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-6">
          <div className="mb-4 flex items-center gap-2">
            <Cpu className="h-5 w-5 text-amber-700" />
            <h2 className="text-sm font-bold tracking-wider text-amber-800 uppercase">模块 1 · 核心概念与严谨定义</h2>
          </div>
          <div className="text-[15px] leading-relaxed text-[#4A443F]">
            <h3 className="font-serif-book text-xl font-bold text-[#2C2825]">1.1 FCB 与索引节点（Inode）</h3>
            <p>
              每个文件对应一个<strong>文件控制块（FCB）</strong>。在 Unix 中称为<strong>索引节点（Inode）</strong>，存储全部元信息：
            </p>
            <ul className="ml-1 list-disc space-y-1.5 pl-5">
              <li><strong>inode 编号</strong>：文件系统内唯一</li>
              <li><strong>文件类型与权限位</strong>：普通文件/目录/设备，rwx 位</li>
              <li>硬链接计数、属主 UID/GID</li>
              <li>文件大小（字节数）、时间戳（atime/mtime/ctime）</li>
              <li><strong>数据块指针数组</strong>：指向实际数据块存储位置</li>
            </ul>

            <h3 className="pt-4 font-serif-book text-xl font-bold text-[#2C2825]">1.2 Unix 混合索引</h3>
            <p>
              典型 32 位版本：10 个直接块指针 + 1 个一级间接 + 1 个二级间接 + 1 个三级间接。
              设块大小 4 KB，指针 4 字节，每块可存 P = 4096 / 4 = 1024 个指针。
              直接块→10 × 4 KB = 40 KB；一级间址→1024 × 4 KB = 4 MB；二级间址→1024² × 4 KB = 4 GB；三级间址→1024³ × 4 KB = 4 TB。
              最大文件 ≈ 4.004 TB。
            </p>

            <div className="mt-4 rounded-2xl border border-[#E8E2D9] bg-white p-4">
              <InodeDiagram />
            </div>

            <h3 className="pt-4 font-serif-book text-xl font-bold text-[#2C2825]">1.3 磁盘访问时间公式</h3>
            <div className="rounded-xl border border-[#DCE6DE] bg-[#F4F7F3] p-4 font-mono text-[15px] leading-relaxed text-[#2F5D45]">
              T_access = T_seek + T_rotation + T_transfer
            </div>
            <ul className="ml-1 list-disc space-y-1.5 pl-5">
              <li><strong>T_seek（寻道时间）</strong>：磁头移到目标磁道，平均 4–10 ms</li>
              <li><strong>T_rotation（旋转延迟）</strong>：目标扇区转到磁头下，平均 = 60 / (2 × RPM) s，7200 RPM 约 4.17 ms</li>
              <li><strong>T_transfer（传输时间）</strong>：数据从磁盘到总线，4 KB / 200 MB/s ≈ 0.02 ms</li>
            </ul>
            <p className="rounded-xl border border-[#DCE6DE] bg-[#F4F7F3] px-4 py-3">
              <strong>关键：</strong>寻道 + 旋转占一次访问时间的 95% 以上，优化核心是减少寻道距离。
            </p>

            <div className="mt-4 rounded-2xl border border-[#E8E2D9] bg-white p-4">
              <DiskMechanicsSvg />
            </div>

            <h3 className="pt-4 font-serif-book text-xl font-bold text-[#2C2825]">1.4 磁盘物理分配方式</h3>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-left text-[15px]">
                <thead>
                  <tr className="border-b border-[#DCD4C8] text-sm text-[#6B6258]">
                    <th className="py-2 pr-4 font-semibold">分配方式</th>
                    <th className="py-2 pr-4 font-semibold">连续分配</th>
                    <th className="py-2 pr-4 font-semibold">链式分配</th>
                    <th className="py-2 font-semibold">索引分配</th>
                  </tr>
                </thead>
                <tbody className="text-[#4A443F]">
                  <tr className="border-b border-[#EFEAE1]"><td className="py-2 pr-4 font-semibold">读取第 n 块</td><td className="py-2 pr-4">O(1)</td><td className="py-2 pr-4">O(n)</td><td className="py-2">O(1)</td></tr>
                  <tr className="border-b border-[#EFEAE1]"><td className="py-2 pr-4 font-semibold">外碎片</td><td className="py-2 pr-4">多</td><td className="py-2 pr-4">无</td><td className="py-2">无</td></tr>
                  <tr className="border-b border-[#EFEAE1]"><td className="py-2 pr-4 font-semibold">扩容</td><td className="py-2 pr-4">难</td><td className="py-2 pr-4">易</td><td className="py-2">易</td></tr>
                  <tr><td className="py-2 pr-4 font-semibold">小文件效率</td><td className="py-2 pr-4">好</td><td className="py-2 pr-4">中</td><td className="py-2">好（混合直接块）</td></tr>
                </tbody>
              </table>
            </div>
            <div className="mt-4 rounded-2xl border border-[#E8E2D9] bg-white p-4">
              <AllocationDiagram />
            </div>

            <h3 className="pt-4 font-serif-book text-xl font-bold text-[#2C2825]">1.5 四大磁头调度算法</h3>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] border-collapse text-left text-[15px]">
                <thead>
                  <tr className="border-b border-[#DCD4C8] text-sm text-[#6B6258]">
                    <th className="py-2 pr-4 font-semibold">算法</th>
                    <th className="py-2 pr-4 font-semibold">规则</th>
                    <th className="py-2 pr-4 font-semibold">寻道</th>
                    <th className="py-2 pr-4 font-semibold">饥饿</th>
                    <th className="py-2 font-semibold">特点</th>
                  </tr>
                </thead>
                <tbody className="text-[#4A443F]">
                  <tr className="border-b border-[#EFEAE1]"><td className="py-2 pr-4 font-semibold">FCFS</td><td className="py-2 pr-4">到达顺序</td><td className="py-2 pr-4">较大</td><td className="py-2 pr-4">无</td><td className="py-2">公平，磁头折返多</td></tr>
                  <tr className="border-b border-[#EFEAE1]"><td className="py-2 pr-4 font-semibold">SSTF</td><td className="py-2 pr-4">距当前头最近</td><td className="py-2 pr-4">较小</td><td className="py-2 pr-4">有（边缘）</td><td className="py-2">平均小，边缘饥饿</td></tr>
                  <tr className="border-b border-[#EFEAE1]"><td className="py-2 pr-4 font-semibold">SCAN（电梯）</td><td className="py-2 pr-4">单向到端掉头</td><td className="py-2 pr-4">均匀</td><td className="py-2 pr-4">无</td><td className="py-2">两端等待久</td></tr>
                  <tr><td className="py-2 pr-4 font-semibold">C-SCAN</td><td className="py-2 pr-4">单向到端，快速回 0</td><td className="py-2 pr-4">更均匀</td><td className="py-2 pr-4">无</td><td className="py-2">各道等待最公平</td></tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-6">
          <div className="mb-4 flex items-center gap-2">
            <Shield className="h-5 w-5 text-amber-700" />
            <h2 className="text-sm font-bold tracking-wider text-amber-800 uppercase">模块 2 · 核心公式与数学推导</h2>
          </div>
          <div className="space-y-4 text-[15px] leading-relaxed text-[#4A443F]">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-left text-[15px]">
                <thead>
                  <tr className="border-b border-[#DCD4C8] text-sm text-[#6B6258]">
                    <th className="py-3 pr-4 font-semibold">量</th>
                    <th className="py-3 pr-4 font-semibold">表达式</th>
                    <th className="py-3 font-semibold">说明</th>
                  </tr>
                </thead>
                <tbody className="text-[#4A443F]">
                  <tr className="border-b border-[#EFEAE1]"><td className="py-3 pr-4 font-semibold">磁盘访问时间</td><td className="py-3 pr-4 font-mono text-sm">T = T_s + T_r + T_t</td><td className="py-3">T_s 寻道，T_r 旋转，T_t 传输</td></tr>
                  <tr className="border-b border-[#EFEAE1]"><td className="py-3 pr-4 font-semibold">平均旋转延迟</td><td className="py-3 pr-4 font-mono text-sm">T_r_avg = 60 / (2 × RPM) s</td><td className="py-3">7200 RPM 约 4.17 ms</td></tr>
                  <tr className="border-b border-[#EFEAE1]"><td className="py-3 pr-4 font-semibold">传输时间</td><td className="py-3 pr-4 font-mono text-sm">T_t = block_size / transfer_rate</td><td className="py-3">4 KB / 200 MB/s ≈ 0.02 ms</td></tr>
                  <tr className="border-b border-[#EFEAE1]"><td className="py-3 pr-4 font-semibold">混合索引最大文件</td><td className="py-3 pr-4 font-mono text-sm">Max = D · (10 + P + P² + P³)</td><td className="py-3">D = 块大小，P = 每块指针数 = D / 4</td></tr>
                  <tr><td className="py-3 pr-4 font-semibold">平均寻道距离（SCAN）</td><td className="py-3 pr-4 font-mono text-sm">{'上界 ≈ 总磁道数 / 2'}</td><td className="py-3">单向扫描端点折返</td></tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-6">
          <div className="mb-4 flex items-center gap-2">
            <Zap className="h-5 w-5 text-amber-700" />
            <h2 className="text-sm font-bold tracking-wider text-amber-800 uppercase">模块 3 · 易混概念深度对比</h2>
          </div>
          <div className="space-y-5 text-[15px] leading-relaxed text-[#4A443F]">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] border-collapse text-left text-[15px]">
                <thead>
                  <tr className="border-b border-[#DCD4C8] text-sm text-[#6B6258]">
                    <th className="py-2 pr-4 font-semibold">维度</th><th className="py-2 pr-4 font-semibold">FCFS</th><th className="py-2 pr-4 font-semibold">SSTF</th><th className="py-2 pr-4 font-semibold">SCAN（电梯）</th><th className="py-2 font-semibold">C-SCAN</th>
                  </tr>
                </thead>
                <tbody className="text-[#4A443F]">
                  <tr className="border-b border-[#EFEAE1]"><td className="py-2 pr-4 font-semibold">选请求策略</td><td className="py-2 pr-4">队列顺序</td><td className="py-2 pr-4">最短寻道</td><td className="py-2 pr-4">当前方向最近</td><td className="py-2">单向最近，到端回 0</td></tr>
                  <tr className="border-b border-[#EFEAE1]"><td className="py-2 pr-4 font-semibold">平均寻道</td><td className="py-2 pr-4">最差</td><td className="py-2 pr-4">好</td><td className="py-2 pr-4">较好</td><td className="py-2">较好（更均匀）</td></tr>
                  <tr className="border-b border-[#EFEAE1]"><td className="py-2 pr-4 font-semibold">饥饿风险</td><td className="py-2 pr-4">无</td><td className="py-2 pr-4">有</td><td className="py-2 pr-4">无</td><td className="py-2">无</td></tr>
                  <tr className="border-b border-[#EFEAE1]"><td className="py-2 pr-4 font-semibold">等待方差</td><td className="py-2 pr-4">大</td><td className="py-2 pr-4">较大</td><td className="py-2 pr-4">中（两端偏大）</td><td className="py-2">小（最均匀）</td></tr>
                  <tr><td className="py-2 pr-4 font-semibold">适用场景</td><td className="py-2 pr-4">请求少</td><td className="py-2 pr-4">嵌入式/简单</td><td className="py-2 pr-4">通用磁盘</td><td className="py-2">现代磁盘/SSD</td></tr>
                </tbody>
              </table>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-left text-[15px]">
                <thead>
                  <tr className="border-b border-[#DCD4C8] text-sm text-[#6B6258]">
                    <th className="py-2 pr-4 font-semibold">对比项</th><th className="py-2 pr-4 font-semibold">FCB（文件控制块）</th><th className="py-2 font-semibold">目录项（Directory Entry）</th>
                  </tr>
                </thead>
                <tbody className="text-[#4A443F]">
                  <tr className="border-b border-[#EFEAE1]"><td className="py-2 pr-4 font-semibold">存储内容</td><td className="py-2 pr-4">全部元数据（inode）</td><td className="py-2">文件名 + inode 编号</td></tr>
                  <tr className="border-b border-[#EFEAE1]"><td className="py-2 pr-4 font-semibold">位置</td><td className="py-2 pr-4">inode 表区（磁盘固定区域）</td><td className="py-2">目录文件的数据区</td></tr>
                  <tr className="border-b border-[#EFEAE1]"><td className="py-2 pr-4 font-semibold">硬链接</td><td className="py-2 pr-4">多个目录项共享同一 inode</td><td className="py-2">每个目录项指向一个 inode</td></tr>
                  <tr><td className="py-2 pr-4 font-semibold">文件删除</td><td className="py-2 pr-4">链接计数归零时回收</td><td className="py-2">仅删除目录项（unlink）</td></tr>
                </tbody>
              </table>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-left text-[15px]">
                <thead>
                  <tr className="border-b border-[#DCD4C8] text-sm text-[#6B6258]">
                    <th className="py-2 pr-4 font-semibold">对比项</th><th className="py-2 pr-4 font-semibold">寻道 T_seek</th><th className="py-2 pr-4 font-semibold">旋转 T_rotation</th><th className="py-2 font-semibold">传输 T_transfer</th>
                  </tr>
                </thead>
                <tbody className="text-[#4A443F]">
                  <tr className="border-b border-[#EFEAE1]"><td className="py-2 pr-4 font-semibold">物理动作</td><td className="py-2 pr-4">磁头臂移动</td><td className="py-2 pr-4">盘片旋转</td><td className="py-2">电磁读写 + 总线</td></tr>
                  <tr className="border-b border-[#EFEAE1]"><td className="py-2 pr-4 font-semibold">典型耗时</td><td className="py-2 pr-4">4–10 ms</td><td className="py-2 pr-4">2–5 ms</td><td className="py-2">0.01–0.1 ms</td></tr>
                  <tr><td className="py-2 pr-4 font-semibold">优化方式</td><td className="py-2 pr-4">调度算法</td><td className="py-2 pr-4">提高 RPM</td><td className="py-2">提高接口带宽</td></tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-6">
          <div className="mb-4 flex items-center gap-2">
            <Shield className="h-5 w-5 text-amber-700" />
            <h2 className="text-sm font-bold tracking-wider text-amber-800 uppercase">模块 4 · 典型计算例题与分步解析</h2>
          </div>
          <div className="space-y-6 text-[15px] leading-relaxed text-[#4A443F]">
            <div>
              <h3 className="font-serif-book text-xl font-bold text-[#2C2825]">例题 1：磁盘访问时间计算</h3>
              <p className="mt-2">
                磁盘 7200 RPM，平均寻道 5 ms，传输率 200 MB/s，块大小 4 KB。求一次随机读的平均访问时间。
              </p>
              <div className="mt-3 rounded-xl border border-[#DCE6DE] bg-[#F4F7F3] p-4 font-mono text-[15px] leading-relaxed text-[#2F5D45]">
                T_seek = 5 ms<br />
                T_rotation = 60 / (2 × 7200) ≈ 4.167 ms<br />
                T_transfer = 4096 / (200 × 10⁶) ≈ 0.0205 ms<br />
                T_access = 5.0 + 4.167 + 0.0205 ≈ <strong>9.19 ms</strong>
              </div>
              <p className="mt-2 text-sm text-[#8A5A2B]">
                连续读 16 块（相邻扇区）：仅一次寻道 + 一次旋转 + 16×传输 = 9.50 ms，平均每块 0.59 ms——顺序读比随机读快 15 倍。
              </p>
            </div>

            <div>
              <h3 className="font-serif-book text-xl font-bold text-[#2C2825]">例题 2：混合索引最大文件字节数推导</h3>
              <p className="mt-2">
                块大小 4 KB，指针 4 字节，inode 含 10 直接 + 1 一级 + 1 二级 + 1 三级间接。求最大文件大小。
              </p>
              <div className="mt-3 rounded-xl border border-[#DCE6DE] bg-[#F4F7F3] p-4 font-mono text-[15px] leading-relaxed text-[#2F5D45]">
                P = 4096 / 4 = 1024<br /><br />
                直接块：10 × 4 KB = 40 KB<br />
                一级间址：1024 × 4 KB = 4 MB<br />
                二级间址：1024² × 4 KB = 4 GB<br />
                三级间址：1024³ × 4 KB = 4 TB<br /><br />
                最大文件 ≈ <strong>4.004 TB</strong>
              </div>
            </div>

            <div>
              <h3 className="font-serif-book text-xl font-bold text-[#2C2825]">例题 3：FCFS / SSTF / SCAN / C-SCAN 手算</h3>
              <p className="mt-2">
                磁头初始位置 <strong>53</strong>，请求序列：<strong>[98, 183, 37, 122, 14, 124, 65, 67]</strong>，磁道 0–199。
                SCAN 和 C-SCAN 初始方向向外（向 0）。
              </p>

              <h4 className="pt-3 font-serif-book text-lg font-bold text-[#2C2825]">FCFS</h4>
              <div className="mt-2 rounded-xl border border-[#DCE6DE] bg-[#F4F7F3] p-4 font-mono text-[15px] leading-relaxed text-[#2F5D45]">
                |53−98|=45 → |98−183|=85 → |183−37|=146 → |37−122|=85 → |122−14|=108<br />
                → |14−124|=110 → |124−65|=59 → |65−67|=2<br />
                总寻道 = 45+85+146+85+108+110+59+2 = <strong>640</strong>
              </div>

              <h4 className="pt-3 font-serif-book text-lg font-bold text-[#2C2825]">SSTF</h4>
              <div className="mt-2 rounded-xl border border-[#DCE6DE] bg-[#F4F7F3] p-4 font-mono text-[15px] leading-relaxed text-[#2F5D45]">
                53→65(12)→67(2)→37(30)→14(23)→98(84)→122(24)→124(2)→183(59)<br />
                总寻道 = 12+2+30+23+84+24+2+59 = <strong>236</strong>
              </div>

              <h4 className="pt-3 font-serif-book text-lg font-bold text-[#2C2825]">SCAN（向 0）</h4>
              <div className="mt-2 rounded-xl border border-[#DCE6DE] bg-[#F4F7F3] p-4 font-mono text-[15px] leading-relaxed text-[#2F5D45]">
                ←: 53→37(16)→14(23)→0(14) 掉头<br />
                →: 0→65(65)→67(2)→98(31)→122(24)→124(2)→183(59)<br />
                总寻道 = 16+23+14+65+2+31+24+2+59 = <strong>236</strong>
              </div>

              <h4 className="pt-3 font-serif-book text-lg font-bold text-[#2C2825]">C-SCAN（向 0）</h4>
              <div className="mt-2 rounded-xl border border-[#DCE6DE] bg-[#F4F7F3] p-4 font-mono text-[15px] leading-relaxed text-[#2F5D45]">
                ←: 53→37(16)→14(23)→0(14) 快速回 199<br />
                →: 199→65(134)→67(2)→98(31)→122(24)→124(2)→183(59)<br />
                总寻道 = 16+23+14+134+2+31+24+2+59 = <strong>305</strong>
              </div>

              <h4 className="pt-3 font-serif-book text-lg font-bold text-[#2C2825]">对比汇总</h4>
              <div className="mt-2 overflow-x-auto">
                <table className="w-full min-w-[600px] border-collapse text-left text-[15px]">
                  <thead><tr className="border-b border-[#DCD4C8] text-sm text-[#6B6258]"><th className="py-2 pr-4 font-semibold">算法</th><th className="py-2 pr-4 font-semibold">总寻道</th><th className="py-2 font-semibold">平均每请求</th></tr></thead>
                  <tbody className="text-[#4A443F]">
                    <tr className="border-b border-[#EFEAE1]"><td className="py-2 pr-4">FCFS</td><td className="py-2 pr-4 font-bold text-red-700">640</td><td className="py-2">80.0</td></tr>
                    <tr className="border-b border-[#EFEAE1]"><td className="py-2 pr-4">SSTF</td><td className="py-2 pr-4 font-bold text-green-700">236</td><td className="py-2">29.5</td></tr>
                    <tr className="border-b border-[#EFEAE1]"><td className="py-2 pr-4">SCAN</td><td className="py-2 pr-4 font-bold text-green-700">236</td><td className="py-2">29.5</td></tr>
                    <tr><td className="py-2 pr-4">C-SCAN</td><td className="py-2 pr-4 font-bold text-amber-700">305</td><td className="py-2">38.1</td></tr>
                  </tbody>
                </table>
              </div>
              <p className="mt-2 text-sm text-[#8A5A2B]">SSTF 与 SCAN 在此数据中总寻道相同（236），但 SSTF 使外侧 183 被延迟，存在边缘饥饿。C-SCAN 略高（305）但各磁道等待时间更均匀。</p>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-6">
          <div className="mb-4 flex items-center gap-2">
            <Cpu className="h-5 w-5 text-amber-700" />
            <h2 className="text-sm font-bold tracking-wider text-amber-800 uppercase">速查：磁盘物理分配与机械结构图</h2>
          </div>
          <div className="mt-5 space-y-6">
            <div className="overflow-x-auto rounded-2xl border border-[#E8E2D9] bg-white p-4">
              <DiskMechanicsSvg />
            </div>
            <div className="overflow-x-auto rounded-2xl border border-[#E8E2D9] bg-white p-4">
              <AllocationDiagram />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-6">
          <div className="mb-4 flex items-center gap-2">
            <Zap className="h-5 w-5 text-amber-700" />
            <h2 className="text-sm font-bold tracking-wider text-amber-800 uppercase">实验室：磁头调度四算法单步模拟器</h2>
          </div>
          <div className="mb-5 text-[15px] leading-relaxed text-[#4A443F]">
            <p>调整初始位置与请求序列，切换 FCFS / SSTF / SCAN / C-SCAN，单步观察磁头路径与累计寻道距离。</p>
          </div>
          <DiskScheduleSimulator />
        </div>
      </section>
    </article>
  );
};

export default FileDiskScheduleNote;
