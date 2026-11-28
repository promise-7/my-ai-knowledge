import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Cpu,
  Eye,
  GitBranch,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  Lightbulb,
  Loader2,
  MousePointer2,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Terminal,
} from 'lucide-react';

interface Region {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface AnswerToken {
  text: string;
  region: Region | null;
}

interface Scene {
  id: 'terminal' | 'tree';
  label: string;
  caption: string;
  textTokens: string[];
  answerTokens: AnswerToken[];
}

const SCENES: Scene[] = [
  {
    id: 'terminal',
    label: '终端报错截图',
    caption: 'TypeScript 构建报错：定位文件名、行号与类型错误',
    textTokens: ['这张', '终端', '截图', '里', '是', '什么', '报错', '？'],
    answerTokens: [
      { text: '根据截图，', region: null },
      { text: 'src/pages/Dashboard.tsx:42', region: { x: 0.03, y: 0.3, w: 0.72, h: 0.08 } },
      { text: ' 的 ', region: null },
      { text: 'value={row.count}', region: { x: 0.03, y: 0.55, w: 0.94, h: 0.09 } },
      { text: ' 存在', region: null },
      { text: '类型错误', region: { x: 0.03, y: 0.38, w: 0.94, h: 0.14 } },
      { text: '：', region: null },
      { text: 'string', region: { x: 0.03, y: 0.38, w: 0.94, h: 0.14 } },
      { text: ' 不能赋值给 ', region: null },
      { text: 'number', region: { x: 0.03, y: 0.64, w: 0.94, h: 0.08 } },
      { text: '。', region: null },
    ],
  },
  {
    id: 'tree',
    label: '二叉树结构草图',
    caption: '手绘二叉树：读取节点与层级关系，推导中序遍历',
    textTokens: ['请', '分析', '这棵', '二叉树', '的', '中序', '遍历', '顺序'],
    answerTokens: [
      { text: '这棵', region: { x: 0.4, y: 0.12, w: 0.2, h: 0.18 } },
      { text: '二叉树', region: { x: 0.06, y: 0.08, w: 0.88, h: 0.82 } },
      { text: '的中序遍历结果是：', region: { x: 0.08, y: 0.33, w: 0.42, h: 0.5 } },
      { text: '1', region: { x: 0.08, y: 0.55, w: 0.3, h: 0.3 } },
      { text: ' → ', region: null },
      { text: '3', region: { x: 0.08, y: 0.33, w: 0.42, h: 0.5 } },
      { text: ' → ', region: null },
      { text: '6', region: { x: 0.08, y: 0.55, w: 0.3, h: 0.3 } },
      { text: ' → ', region: null },
      { text: '8', region: { x: 0.4, y: 0.12, w: 0.2, h: 0.18 } },
      { text: ' → ', region: null },
      { text: '10', region: { x: 0.5, y: 0.33, w: 0.42, h: 0.5 } },
      { text: ' → ', region: null },
      { text: '14', region: { x: 0.5, y: 0.55, w: 0.3, h: 0.3 } },
      { text: '。', region: null },
    ],
  },
];

const PIPELINE_STEPS = [
  '切分 Image Patches 并编号',
  'ViT + Projector → Visual Tokens',
  '与 Text Tokens 拼接为统一序列',
  'LLM 生成回答（悬停看注意力）',
];

function overlapRatio(cellX: number, cellY: number, cellSize: number, region: Region): number {
  const x1 = Math.max(cellX, region.x);
  const y1 = Math.max(cellY, region.y);
  const x2 = Math.min(cellX + cellSize, region.x + region.w);
  const y2 = Math.min(cellY + cellSize, region.y + region.h);
  if (x2 <= x1 || y2 <= y1) return 0;
  return ((x2 - x1) * (y2 - y1)) / (cellSize * cellSize);
}

const TerminalMock: React.FC = () => (
  <svg viewBox="0 0 400 300" className="h-full w-full" role="img" aria-label="终端报错截图">
    <rect width="400" height="300" fill="#0F172A" />
    <rect width="400" height="26" fill="#1E293B" />
    <circle cx="14" cy="13" r="4" fill="#F87171" />
    <circle cx="28" cy="13" r="4" fill="#FBBF24" />
    <circle cx="42" cy="13" r="4" fill="#34D399" />
    <text x="58" y="17" fill="#94A3B8" fontSize="11" fontFamily="Consolas, monospace">
      build — zsh
    </text>
    <text x="14" y="52" fill="#CBD5E1" fontSize="12.5" fontFamily="Consolas, monospace">
      $ npm run build
    </text>
    <text x="14" y="74" fill="#94A3B8" fontSize="12" fontFamily="Consolas, monospace">
      &gt; tsc -b &amp;&amp; vite build
    </text>
    <text x="14" y="104" fill="#FCD34D" fontSize="12" fontFamily="Consolas, monospace">
      src/pages/Dashboard.tsx:42:18
    </text>
    <text x="14" y="126" fill="#FCA5A5" fontSize="12" fontFamily="Consolas, monospace">
      error TS2322: Type &apos;string&apos; is not
    </text>
    <text x="14" y="146" fill="#FCA5A5" fontSize="12" fontFamily="Consolas, monospace">
      assignable to type &apos;number&apos;.
    </text>
    <text x="14" y="178" fill="#CBD5E1" fontSize="12" fontFamily="Consolas, monospace">
      42 | &lt;StatCard value=&#123;row.count&#125; /&gt;
    </text>
    <text x="14" y="198" fill="#FCA5A5" fontSize="12" fontFamily="Consolas, monospace">
      {'   |          ^^^^^^^^'}
    </text>
  </svg>
);

const TreeMock: React.FC = () => (
  <svg viewBox="0 0 400 300" className="h-full w-full" role="img" aria-label="二叉树结构草图">
    <rect width="400" height="300" fill="#FDFBF7" />
    <text x="14" y="22" fill="#8C837A" fontSize="12" fontFamily="Consolas, monospace">
      二叉树结构草图
    </text>
    <line x1="200" y1="70" x2="120" y2="150" stroke="#A8A29A" strokeWidth="2" />
    <line x1="200" y1="70" x2="280" y2="150" stroke="#A8A29A" strokeWidth="2" />
    <line x1="120" y1="150" x2="70" y2="230" stroke="#A8A29A" strokeWidth="2" />
    <line x1="120" y1="150" x2="170" y2="230" stroke="#A8A29A" strokeWidth="2" />
    <line x1="280" y1="150" x2="330" y2="230" stroke="#A8A29A" strokeWidth="2" />
    {[
      { cx: 200, cy: 70, v: 8 },
      { cx: 120, cy: 150, v: 3 },
      { cx: 280, cy: 150, v: 10 },
      { cx: 70, cy: 230, v: 1 },
      { cx: 170, cy: 230, v: 6 },
      { cx: 330, cy: 230, v: 14 },
    ].map((node) => (
      <g key={node.v}>
        <circle cx={node.cx} cy={node.cy} r="20" fill="#FFFFFF" stroke="#57534E" strokeWidth="2" />
        <text
          x={node.cx}
          y={node.cy + 4}
          textAnchor="middle"
          fill="#2C2825"
          fontSize="13"
          fontWeight="700"
          fontFamily="Consolas, monospace"
        >
          {node.v}
        </text>
      </g>
    ))}
    <text x="14" y="285" fill="#A8A29A" fontSize="12" fontFamily="Consolas, monospace">
      中序遍历？
    </text>
  </svg>
);

export const MultimodalLab: React.FC = () => {
  const [sceneId, setSceneId] = useState<'terminal' | 'tree'>('terminal');
  const [gridN, setGridN] = useState<number>(4);
  const [stage, setStage] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [hoverRegion, setHoverRegion] = useState<Region | null>(null);
  const runRef = useRef(0);

  const scene = SCENES.find((item) => item.id === sceneId) ?? SCENES[0];
  const totalTokens = gridN * gridN;
  const cellSize = 1 / gridN;

  const stopAndReset = useCallback(() => {
    runRef.current += 1;
    setIsPlaying(false);
    setStage(0);
    setHoverRegion(null);
  }, []);

  useEffect(
    () => () => {
      runRef.current += 1;
    },
    []
  );

  useEffect(() => {
    if (stage < 4) {
      setHoverRegion(null);
    }
  }, [stage]);

  const stepForward = useCallback(() => {
    setIsPlaying(false);
    setStage((prev) => (prev >= 4 ? 4 : prev + 1));
  }, []);

  const stepBack = useCallback(() => {
    setIsPlaying(false);
    setStage((prev) => (prev > 0 ? prev - 1 : 0));
  }, []);

  const autoRun = useCallback(async () => {
    const id = runRef.current + 1;
    runRef.current = id;
    const stale = () => runRef.current !== id;

    setIsPlaying(true);
    setStage(0);
    setHoverRegion(null);

    for (let i = 1; i <= 4; i += 1) {
      await new Promise<void>((resolve) => window.setTimeout(resolve, 1000));
      if (stale()) return;
      setStage(i);
    }

    if (stale()) return;
    setIsPlaying(false);
  }, []);

  const togglePlay = () => {
    if (isPlaying) {
      runRef.current += 1;
      setIsPlaying(false);
    } else {
      void autoRun();
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepForward();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepBack();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [stepForward, stepBack]);

  const changeScene = (id: 'terminal' | 'tree') => {
    stopAndReset();
    setSceneId(id);
  };

  const changeGrid = (n: number) => {
    stopAndReset();
    setGridN(n);
  };

  const highlightedCells = hoverRegion
    ? Array.from({ length: totalTokens }).filter((_, index) => {
        const row = Math.floor(index / gridN);
        const col = index % gridN;
        return overlapRatio(col * cellSize, row * cellSize, cellSize, hoverRegion) > 0;
      }).length
    : 0;

  const stepStatus = (index: number): 'pending' | 'active' | 'done' => {
    if (stage >= index) return 'done';
    if (isPlaying && stage === index - 1) return 'active';
    return 'pending';
  };

  return (
    <div className="space-y-4">
      {/* 顶部控制栏 */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#E6DFD3] bg-[#FDFBF7] p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-[#78716C]">模拟输入图：</span>
            {SCENES.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => changeScene(item.id)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  sceneId === item.id
                    ? 'bg-[#2C2825] text-[#FAF8F5]'
                    : 'border border-[#D8D0C5] bg-white text-[#57534E] hover:bg-[#F3EFE8]'
                }`}
              >
                {item.id === 'terminal' ? <Terminal className="h-3.5 w-3.5" /> : <GitBranch className="h-3.5 w-3.5" />}
                {item.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-[#78716C]">切分粒度：</span>
            {[4, 8].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => changeGrid(n)}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-bold transition ${
                  gridN === n
                    ? 'border-violet-400 bg-violet-50 text-violet-800 ring-2 ring-violet-300/50'
                    : 'border-[#E2DBD0] bg-white text-[#57534E] hover:bg-[#F8F7F4]'
                }`}
              >
                {n}×{n} {n === 4 ? '粗粒度' : '高清细粒度'}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EFEAE1] pt-3">
          <span className="rounded-md bg-[#F3EFE8] px-2.5 py-1 font-mono text-xs font-semibold text-[#57534E]">
            阶段 {stage} / 4 · 图像 Token {totalTokens}
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={stepBack}
              disabled={stage === 0}
              className="inline-flex items-center gap-1 rounded-lg bg-[#F3EFE8] px-3 py-1.5 text-xs font-semibold text-[#3F3A36] transition hover:bg-[#E7E0D5] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              上一步
            </button>
            <button
              type="button"
              onClick={stepForward}
              disabled={stage >= 4}
              className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-45"
            >
              单步推进
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={togglePlay}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700"
            >
              {isPlaying ? (
                <>
                  <Pause className="h-3.5 w-3.5" />
                  暂停
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" />
                  自动演示
                </>
              )}
            </button>
            <button
              type="button"
              onClick={stopAndReset}
              className="inline-flex items-center gap-1 rounded-lg bg-[#F3EFE8] px-2.5 py-1.5 text-xs font-semibold text-[#3F3A36] transition hover:bg-[#E7E0D5]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              重置
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* 左：图像与 Patch 网格 */}
        <div className="flex flex-col gap-3 rounded-2xl border border-[#E6DFD3] bg-white p-5 shadow-sm lg:col-span-7">
          <div className="flex items-center justify-between border-b border-[#EFEAE1] pb-2.5">
            <span className="flex items-center gap-2 text-sm font-bold text-[#2C2825]">
              <ImageIcon className="h-4 w-4 text-amber-700" />
              输入图像与 Image Patches
            </span>
            <span className="rounded bg-[#F3EFE8] px-2 py-0.5 font-mono text-xs text-[#57534E]">
              {gridN} × {gridN} = {totalTokens} patches
            </span>
          </div>

          <div
            className={`relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-[#E2DBD0] ${
              scene.id === 'terminal' ? 'bg-[#0F172A]' : 'bg-[#FDFBF7]'
            }`}
          >
            <div className="absolute inset-0">
              {scene.id === 'terminal' ? <TerminalMock /> : <TreeMock />}
            </div>

            {stage >= 1 && (
              <div className="absolute inset-0">
                {Array.from({ length: totalTokens }).map((_, index) => {
                  const row = Math.floor(index / gridN);
                  const col = index % gridN;
                  const cellX = col * cellSize;
                  const cellY = row * cellSize;
                  const overlap = hoverRegion
                    ? overlapRatio(cellX, cellY, cellSize, hoverRegion)
                    : 0;
                  const isHot = overlap > 0;
                  return (
                    <div
                      key={index}
                      style={{
                        left: `${cellX * 100}%`,
                        top: `${cellY * 100}%`,
                        width: `${cellSize * 100}%`,
                        height: `${cellSize * 100}%`,
                        backgroundColor: isHot ? `rgba(245, 158, 11, ${0.2 + overlap * 0.55})` : undefined,
                      }}
                      className={`absolute border ${
                        scene.id === 'terminal' ? 'border-white/25' : 'border-[#57534E]/25'
                      } ${isHot ? 'z-10 ring-1 ring-amber-400' : ''} transition-colors duration-150`}
                    >
                      <span
                        className={`absolute left-0.5 top-0.5 rounded px-1 font-mono text-[8px] font-bold ${
                          scene.id === 'terminal'
                            ? 'bg-black/40 text-white/80'
                            : 'bg-white/70 text-[#57534E]'
                        } ${isHot ? 'bg-amber-500 text-white' : ''}`}
                      >
                        {index + 1}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm leading-relaxed text-[#78716C]">{scene.caption}</p>
            {hoverRegion && (
              <span className="rounded bg-amber-100 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-800">
                注意力聚焦 {highlightedCells} 个 Patch
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 rounded-xl bg-[#F8F7F4] px-3 py-2 text-xs text-[#57534E]">
            <span className="inline-flex items-center gap-1.5">
              <i className="inline-block h-3 w-3 rounded-[3px] border border-white/40 bg-violet-300" />
              Visual Token
            </span>
            <span className="inline-flex items-center gap-1.5">
              <i className="inline-block h-3 w-3 rounded-[3px] bg-blue-300" />
              Text Token
            </span>
            <span className="inline-flex items-center gap-1.5">
              <i className="inline-block h-3 w-3 rounded-[3px] bg-amber-400" />
              跨模态注意力热区
            </span>
          </div>
        </div>

        {/* 右：流水线、Token 融合与输出 */}
        <div className="flex flex-col gap-3 rounded-2xl border border-[#E6DFD3] bg-white p-5 shadow-sm lg:col-span-5">
          <div className="flex items-center justify-between border-b border-[#EFEAE1] pb-2.5">
            <span className="flex items-center gap-2 text-sm font-bold text-[#2C2825]">
              <LayoutGrid className="h-4 w-4 text-amber-700" />
              跨模态 Token 融合流水线
            </span>
            <span className="rounded bg-[#F3EFE8] px-2 py-0.5 font-mono text-xs text-[#57534E]">
              ViT · Projector · LLM
            </span>
          </div>

          <div className="space-y-1.5">
            {PIPELINE_STEPS.map((label, index) => {
              const stepIndex = index + 1;
              const status = stepStatus(stepIndex);
              return (
                <div
                  key={label}
                  className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs transition ${
                    status === 'active'
                      ? 'border-amber-400 bg-amber-50 text-amber-900'
                      : status === 'done'
                        ? 'border-emerald-200 bg-emerald-50/70 text-emerald-800'
                        : 'border-[#EFEAE1] bg-[#F8F7F4] text-[#8C837A]'
                  }`}
                >
                  {status === 'done' && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />}
                  {status === 'active' && <Loader2 className="h-4 w-4 shrink-0 animate-spin text-amber-600" />}
                  {status === 'pending' && <Circle className="h-4 w-4 shrink-0 text-[#C4BDB3]" />}
                  <span className="font-semibold">{stepIndex}.</span>
                  <span>{label}</span>
                </div>
              );
            })}
          </div>

          {stage >= 2 && (
            <div className="rounded-xl border border-violet-200 bg-violet-50/50 p-3">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-sm font-bold text-violet-800">
                  <Eye className="h-3.5 w-3.5" />
                  Visual Tokens（Projector 输出）
                </span>
                <span className="rounded bg-violet-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-violet-700">
                  {totalTokens} tokens
                </span>
              </div>
              <div className="flex flex-wrap gap-1">
                {Array.from({ length: totalTokens }).map((_, index) => (
                  <span
                    key={index}
                    className={`flex items-center justify-center rounded-[4px] bg-violet-300 font-mono text-violet-900 ${
                      gridN <= 4 ? 'h-6 w-6 text-[10px]' : 'h-4 w-4 text-[8px]'
                    }`}
                  >
                    {index + 1}
                  </span>
                ))}
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-violet-700">
                每个 Patch 变成一个视觉词元，粒度越细 Token 越多，显存与计算成本越高。
              </p>
            </div>
          )}

          {stage >= 3 && (
            <div className="rounded-xl border border-[#EFEAE1] bg-[#F8F7F4] p-3">
              <div className="mb-1.5 flex items-center gap-1.5 text-sm font-bold text-[#2C2825]">
                <Layers className="h-3.5 w-3.5 text-blue-600" />
                统一上下文序列（Visual + Text）
              </div>
              <div className="flex flex-wrap items-center gap-1">
                {Array.from({ length: totalTokens }).map((_, index) => (
                  <span
                    key={`v-${index}`}
                    className={`rounded-[4px] bg-violet-300 font-mono text-violet-900 ${
                      gridN <= 4 ? 'flex h-5 w-5 items-center justify-center text-[8px]' : 'h-3.5 w-3.5'
                    }`}
                  />
                ))}
                <span className="mx-1 h-4 w-px bg-[#C4BDB3]" />
                {scene.textTokens.map((token, index) => (
                  <span
                    key={`t-${index}`}
                    className="rounded-[4px] bg-blue-200 px-1.5 py-0.5 text-xs font-semibold text-blue-900"
                  >
                    {token}
                  </span>
                ))}
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-[#78716C]">
                视觉与文本 Token 在同一个序列中做自注意力，模型因此能把“文字问题”对齐到“图像区域”。
              </p>
            </div>
          )}

          {stage >= 4 ? (
            <div className="flex flex-col rounded-xl border border-[#EFEAE1] bg-white p-3">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-sm font-bold text-[#2C2825]">
                  <Sparkles className="h-3.5 w-3.5 text-amber-700" />
                  模型输出
                </span>
                <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold text-amber-800">
                  <MousePointer2 className="h-3 w-3" />
                  悬停文字看热区
                </span>
              </div>
              <p className="text-[15px] leading-relaxed text-[#2C2825]">
                {scene.answerTokens.map((token, index) =>
                  token.region ? (
                    <span
                      key={index}
                      onMouseEnter={() => setHoverRegion(token.region)}
                      onMouseLeave={() => setHoverRegion(null)}
                      className={`cursor-pointer rounded px-0.5 underline decoration-amber-400 decoration-dotted underline-offset-2 transition ${
                        hoverRegion === token.region ? 'bg-amber-200' : 'hover:bg-amber-100'
                      }`}
                    >
                      {token.text}
                    </span>
                  ) : (
                    <span key={index}>{token.text}</span>
                  )
                )}
              </p>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-[#D8D0C5] bg-[#F8F7F4] p-3 text-sm leading-relaxed text-[#8C837A]">
              推进到第 4 步，模型会输出回答。悬停带虚线下划线的文字，可反向高亮图片中对应的 Patch 区域。
            </div>
          )}

          <div className="rounded-xl bg-[#F8F7F4] p-3 text-sm leading-relaxed text-[#57534E]">
            <div className="mb-1 flex items-center gap-1.5 font-semibold text-[#2C2825]">
              <Lightbulb className="h-3.5 w-3.5 text-amber-600" />
              观察要点
            </div>
            切到 <strong>8×8</strong> 后图像 Token 从 16 涨到 64，细节更清晰，但序列更长、推理更慢。
            悬停回答中的关键词，可以看到跨模态注意力究竟落在哪一块像素上。
          </div>
        </div>
      </div>
    </div>
  );
};

export const MultimodalNote: React.FC = () => {
  return (
    <article className="space-y-10">
      {/* 笔记头部信息 */}
      <header className="border-b border-[#E8E2D9] pb-6">
        <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-full bg-[#EFEAE1] px-3 py-1 font-medium text-[#57534E]">
            AI.07 · 多模态感知
          </span>
          <span className="rounded-full border border-[#E6DFD3] bg-white px-3 py-1 font-medium text-amber-800">
            AI原理
          </span>
          <span className="text-[#8C837A]">交互式笔记 · 约 9 分钟阅读</span>
        </div>
        <h1 className="font-serif-book text-3xl font-bold tracking-tight text-[#2C2825] sm:text-4xl">
          多模态大模型（Multimodal）：AI 如何“看懂”图片与截图
        </h1>
        <p className="mt-3 text-base leading-relaxed text-[#645D57]">
          语言模型原本只能读文字。多模态模型通过<strong>视觉编码器</strong>把图片切成 Patch，
          再经<strong>投影器</strong>翻译成视觉词元，与文本词元一起送进同一个 Transformer，
          于是 AI 就能“看懂”截图、图表与手写公式。
        </p>
      </header>

      {/* 上半部分：核心概念精讲 */}
      <section className="space-y-6">
        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
          <div className="mb-2 flex items-center gap-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
            <Eye className="h-4 w-4" />
            01 · 大语言模型原本是个“盲人”
          </div>
          <p className="text-[15px] leading-relaxed text-[#4A443F]">
            LLM 只能处理一维的<strong>文本 Token 序列</strong>，完全看不懂<strong>像素矩阵</strong>。
            要让模型“看图”，必须先找到一种方式，把二维图像转换成它能消费的 Token 序列。
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
            <div className="mb-3 flex items-center gap-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
              <Layers className="h-4 w-4" />
              02 · 核心桥梁架构（ViT + Projector + LLM）
            </div>
            <div className="space-y-2.5">
              <div className="rounded-lg border-l-4 border-violet-400 bg-violet-50/60 px-3 py-2">
                <div className="text-sm font-bold text-violet-900">视觉编码器（Vision Encoder / ViT）</div>
                <p className="mt-0.5 text-[15px] leading-relaxed text-[#4A443F]">
                  把图片切分成一个个网格小块（<strong>Image Patches</strong>），提取出图像的
                  <strong>视觉特征向量</strong>。
                </p>
              </div>
              <div className="rounded-lg border-l-4 border-blue-400 bg-blue-50/60 px-3 py-2">
                <div className="text-sm font-bold text-blue-900">模态投影器（Projector / Adapter）</div>
                <p className="mt-0.5 text-[15px] leading-relaxed text-[#4A443F]">
                  充当“翻译官”，把视觉特征向量映射成 LLM 能听懂的
                  <strong>Visual Tokens（视觉词元）</strong>。
                </p>
              </div>
              <div className="rounded-lg border-l-4 border-emerald-400 bg-emerald-50/60 px-3 py-2">
                <div className="text-sm font-bold text-emerald-900">统一上下文融合</div>
                <p className="mt-0.5 text-[15px] leading-relaxed text-[#4A443F]">
                  把 <strong>Visual Tokens</strong> 与用户的 <strong>Text Tokens</strong> 拼进同一个序列，
                  送入 LLM 一起做<strong>自注意力计算</strong>与<strong>自回归生成</strong>。
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
            <div className="mb-2 flex items-center gap-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
              <Cpu className="h-4 w-4" />
              03 · 原生多模态（Native Multimodal）趋势
            </div>
            <p className="text-[15px] leading-relaxed text-[#4A443F]">
              新一代模型在预训练阶段就把<strong>文本、图像、音频、视频</strong>切分为统一 Token 联合训练，
              实现<strong>跨模态深度理解</strong>，而不是简单拼接一个外挂视觉模块。
              例如<strong>看代码截图直接定位报错行</strong>、<strong>看手写公式直接推导</strong>，
              都是跨模态注意力在发挥作用。
            </p>
            <div className="mt-3 rounded-xl bg-[#F8F7F4] p-3 text-sm leading-relaxed text-[#57534E]">
              <strong>关键区别</strong>：拼接式多模态是“先编码再翻译”，原生多模态是“从预训练起就在同一个表征空间里学习”。
            </div>
          </div>
        </div>

        {/* SVG 架构插画 */}
        <div className="rounded-2xl border border-[#E8E2D9] bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[#2C2825]">多模态融合架构：从像素到回答</h2>
            <span className="rounded-md bg-[#F3EFE8] px-2.5 py-1 font-mono text-xs text-[#645D57]">
              图片 → Patches → ViT → Projector → Visual Tokens → LLM
            </span>
          </div>

          <div className="overflow-x-auto rounded-xl bg-[#FAF8F5] p-3">
            <svg
              viewBox="0 0 900 340"
              className="mx-auto w-full max-w-[900px] min-w-[760px]"
              role="img"
              aria-label="多模态大模型视觉与文本 Token 融合架构图"
            >
              <defs>
                <marker
                  id="mm-arrow"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#78716C" />
                </marker>
              </defs>

              <text x="16" y="26" fill="#5B21B6" fontSize="13" fontWeight="700">
                视觉通路
              </text>

              {/* 输入图片 */}
              <rect x="16" y="40" width="130" height="98" rx="10" fill="#FFFFFF" stroke="#D8D0C5" strokeWidth="2" />
              <rect x="28" y="54" width="106" height="58" rx="6" fill="#E0F2FE" stroke="#93C5FD" strokeWidth="1.5" />
              <circle cx="60" cy="72" r="8" fill="#FCD34D" />
              <path d="M28 100 L58 76 L82 96 L108 72 L134 100 Z" fill="#86EFAC" opacity="0.85" />
              <text x="81" y="130" textAnchor="middle" fill="#8C837A" fontSize="11.5">
                输入图片
              </text>

              <line x1="146" y1="89" x2="172" y2="89" stroke="#78716C" strokeWidth="2" markerEnd="url(#mm-arrow)" />

              {/* Patches */}
              <rect x="176" y="56" width="120" height="66" rx="10" fill="#F5F3FF" stroke="#C4B5FD" strokeWidth="2" />
              <text x="236" y="78" textAnchor="middle" fill="#5B21B6" fontSize="12.5" fontWeight="700">
                Image Patches
              </text>
              <text x="236" y="96" textAnchor="middle" fill="#7C3AED" fontSize="11" fontFamily="Consolas, monospace">
                [P1][P2][P3]...
              </text>
              <text x="236" y="112" textAnchor="middle" fill="#8B5CF6" fontSize="11">
                网格切分
              </text>

              <line x1="296" y1="89" x2="322" y2="89" stroke="#78716C" strokeWidth="2" markerEnd="url(#mm-arrow)" />

              {/* ViT */}
              <rect x="326" y="56" width="120" height="66" rx="10" fill="#EFF6FF" stroke="#93C5FD" strokeWidth="2" />
              <text x="386" y="80" textAnchor="middle" fill="#1E40AF" fontSize="12.5" fontWeight="700">
                ViT
              </text>
              <text x="386" y="98" textAnchor="middle" fill="#3B82F6" fontSize="11">
                视觉编码器
              </text>
              <text x="386" y="113" textAnchor="middle" fill="#60A5FA" fontSize="11">
                提取视觉特征
              </text>

              <line x1="446" y1="89" x2="472" y2="89" stroke="#78716C" strokeWidth="2" markerEnd="url(#mm-arrow)" />

              {/* Projector */}
              <rect x="476" y="56" width="120" height="66" rx="10" fill="#FFFBEB" stroke="#FCD34D" strokeWidth="2" />
              <text x="536" y="80" textAnchor="middle" fill="#92400E" fontSize="12.5" fontWeight="700">
                Projector
              </text>
              <text x="536" y="98" textAnchor="middle" fill="#B45309" fontSize="11">
                模态投影器
              </text>
              <text x="536" y="113" textAnchor="middle" fill="#D97706" fontSize="11">
                空间对齐
              </text>

              <line x1="596" y1="89" x2="622" y2="89" stroke="#78716C" strokeWidth="2" markerEnd="url(#mm-arrow)" />

              {/* Visual Tokens */}
              <rect x="626" y="50" width="250" height="78" rx="12" fill="#F5F3FF" stroke="#C4B5FD" strokeWidth="2" />
              <text x="751" y="72" textAnchor="middle" fill="#5B21B6" fontSize="12.5" fontWeight="700">
                Visual Tokens（视觉词元）
              </text>
              {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
                <rect
                  key={i}
                  x={650 + i * 26}
                  y={86}
                  width="20"
                  height="20"
                  rx="4"
                  fill="#C4B5FD"
                  stroke="#8B5CF6"
                  strokeWidth="1"
                />
              ))}

              <text x="16" y="212" fill="#1E40AF" fontSize="13" fontWeight="700">
                文本通路
              </text>

              {/* 文本 Prompt */}
              <rect x="16" y="228" width="130" height="60" rx="10" fill="#FFFFFF" stroke="#D8D0C5" strokeWidth="2" />
              <text x="81" y="252" textAnchor="middle" fill="#2C2825" fontSize="12.5" fontWeight="700">
                文本 Prompt
              </text>
              <text x="81" y="270" textAnchor="middle" fill="#8C837A" fontSize="11">
                “截图里报错在哪？”
              </text>

              <line x1="146" y1="258" x2="172" y2="258" stroke="#78716C" strokeWidth="2" markerEnd="url(#mm-arrow)" />

              {/* Text Tokens */}
              <rect x="176" y="228" width="200" height="60" rx="10" fill="#EFF6FF" stroke="#93C5FD" strokeWidth="2" />
              <text x="276" y="250" textAnchor="middle" fill="#1E40AF" fontSize="12" fontWeight="700">
                Text Tokens（文本词元）
              </text>
              {['截图', '里', '报错', '在', '哪'].map((token, i) => (
                <g key={token}>
                  <rect x={194 + i * 36} y={258} width="30" height="18" rx="4" fill="#BFDBFE" stroke="#60A5FA" strokeWidth="1" />
                  <text x={209 + i * 36} y={271} textAnchor="middle" fill="#1E40AF" fontSize="11">
                    {token}
                  </text>
                </g>
              ))}

              {/* 汇合箭头 */}
              <path d="M 751 128 L 751 168 Q 751 182 737 182 L 661 182 L 661 196" fill="none" stroke="#78716C" strokeWidth="2" markerEnd="url(#mm-arrow)" />
              <line x1="376" y1="258" x2="516" y2="258" stroke="#78716C" strokeWidth="2" markerEnd="url(#mm-arrow)" />

              {/* LLM */}
              <rect x="520" y="196" width="160" height="112" rx="14" fill="#ECFDF5" stroke="#6EE7B7" strokeWidth="2.2" />
              <text x="600" y="226" textAnchor="middle" fill="#065F46" fontSize="13" fontWeight="700">
                LLM 主干网络
              </text>
              <text x="600" y="246" textAnchor="middle" fill="#059669" fontSize="11.5">
                统一序列 · 自注意力
              </text>
              <text x="600" y="264" textAnchor="middle" fill="#059669" fontSize="11.5">
                自回归生成
              </text>
              <rect x="548" y="278" width="104" height="18" rx="9" fill="#D1FAE5" stroke="#6EE7B7" strokeWidth="1" />
              <text x="600" y="291" textAnchor="middle" fill="#047857" fontSize="11" fontWeight="700">
                跨模态对齐
              </text>

              <line x1="680" y1="252" x2="714" y2="252" stroke="#78716C" strokeWidth="2" markerEnd="url(#mm-arrow)" />

              {/* 输出 */}
              <rect x="718" y="214" width="158" height="76" rx="12" fill="#FFFFFF" stroke="#D8D0C5" strokeWidth="2" />
              <text x="797" y="240" textAnchor="middle" fill="#2C2825" fontSize="12.5" fontWeight="700">
                回答
              </text>
              <text x="797" y="258" textAnchor="middle" fill="#8C837A" fontSize="11">
                报错位于第 42 行
              </text>
              <text x="797" y="274" textAnchor="middle" fill="#8C837A" fontSize="11">
                类型为 string → number
              </text>

              <rect x="520" y="314" width="356" height="18" rx="9" fill="#FFFBEB" stroke="#FCD34D" strokeWidth="1" />
              <text x="698" y="327" textAnchor="middle" fill="#B45309" fontSize="11" fontWeight="700">
                视觉与文本在同一个上下文窗口中融合
              </text>
            </svg>
          </div>
        </div>
      </section>

      {/* 下半部分：图像 Patch 切分与跨模态 Token 融合实验室 */}
      <section className="space-y-4">
        <div className="flex items-center gap-2 border-t border-[#E8E2D9] pt-8">
          <Sparkles className="h-5 w-5 text-amber-700" />
          <h2 className="font-serif-book text-2xl font-bold text-[#2C2825]">
            图像 Patch 切分与跨模态 Token 融合实验室
          </h2>
        </div>
        <MultimodalLab />
      </section>
    </article>
  );
};
