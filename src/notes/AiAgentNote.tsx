import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Brain,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Cpu,
  FilePlus,
  FileText,
  FolderOpen,
  Layers,
  Monitor,
  Pause,
  Pencil,
  Play,
  Plug,
  RefreshCw,
  RotateCcw,
  Search,
  Smartphone,
  Sparkles,
  Terminal,
  Workflow,
  Wrench,
  Zap,
} from 'lucide-react';

const CONTEXT_LIMIT = 32768;
const BASE_TOKENS = 1200;

type FileStatus = 'untouched' | 'read' | 'modified' | 'created' | 'missing' | 'error' | 'built';

interface SimFile {
  path: string;
  hint: string;
  initialStatus: FileStatus;
}

const BASE_FILES: SimFile[] = [
  { path: 'package.json', hint: '依赖与 npm scripts', initialStatus: 'untouched' },
  { path: 'src/pages/Dashboard.tsx', hint: '仪表盘页面组件', initialStatus: 'untouched' },
  { path: 'src/utils/format.ts', hint: '日期格式化工具', initialStatus: 'missing' },
  { path: 'vite.config.ts', hint: 'Vite 构建配置', initialStatus: 'untouched' },
  { path: 'dist/', hint: '构建产物目录', initialStatus: 'untouched' },
];

interface FileEffect {
  path: string;
  status: FileStatus;
  note?: string;
}

interface ReActStep {
  kind: 'react';
  thought: string;
  tool: { name: string; args: string };
  observation: string;
  contextTokens: number;
  files?: FileEffect[];
}

interface CompactStep {
  kind: 'compact';
  summary: string;
  before: number;
  after: number;
  contextTokens: number;
}

interface DoneStep {
  kind: 'done';
  message: string;
  contextTokens: number;
  files?: FileEffect[];
}

type AgentStep = ReActStep | CompactStep | DoneStep;

const FLAGSHIP_STEPS: AgentStep[] = [
  {
    kind: 'react',
    thought: '用户要求修复打包报错并部署。先读取 package.json，确认构建与部署脚本，再决定执行顺序。',
    tool: { name: 'read_file', args: '{ "path": "package.json" }' },
    observation:
      'scripts: { "dev": "vite", "build": "tsc -b && vite build", "deploy": "gh-pages -d dist" }\n依赖：react 19 · vite 6 · typescript 5.8',
    contextTokens: 2200,
    files: [{ path: 'package.json', status: 'read', note: '读取 scripts：build / deploy' }],
  },
  {
    kind: 'react',
    thought: '脚本已明确。直接执行 npm run build，让编译器暴露真实错误，而不是凭猜测改代码。',
    tool: { name: 'run_command', args: '{ "cmd": "npm run build" }' },
    observation:
      "error TS2307: Cannot find module '../utils/format' or its corresponding type declarations.\n构建失败（exit code 2）。",
    contextTokens: 5200,
    files: [{ path: 'src/utils/format.ts', status: 'error', note: 'TS2307 模块不存在' }],
  },
  {
    kind: 'react',
    thought: '报错说明有文件引用了 utils/format。定位具体引用位置，确认缺失的是哪个导出。',
    tool: { name: 'read_file', args: '{ "path": "src/pages/Dashboard.tsx" }' },
    observation:
      "第 8 行：import { formatDate } from '../utils/format';\n该路径下确实没有 format.ts，需要补建。",
    contextTokens: 8600,
    files: [{ path: 'src/pages/Dashboard.tsx', status: 'read', note: '第 8 行 import 缺失模块' }],
  },
  {
    kind: 'react',
    thought: '新建 src/utils/format.ts，按 Dashboard 的调用方式导出 formatDate 函数。',
    tool: { name: 'edit_file', args: '{ "path": "src/utils/format.ts", "mode": "create" }' },
    observation: '已创建 src/utils/format.ts（12 行），导出 formatDate(date: Date): string。',
    contextTokens: 11200,
    files: [{ path: 'src/utils/format.ts', status: 'created', note: '已创建，导出 formatDate' }],
  },
  {
    kind: 'react',
    thought: '缺失模块已补齐，再次构建验证。若仍有报错，继续按错误信息定位。',
    tool: { name: 'run_command', args: '{ "cmd": "npm run build" }' },
    observation:
      "error TS2322: Type 'string' is not assignable to type 'number'.\nsrc/pages/Dashboard.tsx:42 — 缺失模块问题已解决，出现新的类型错误。",
    contextTokens: 16400,
    files: [{ path: 'src/pages/Dashboard.tsx', status: 'error', note: 'TS2322 第 42 行类型错误' }],
  },
  {
    kind: 'react',
    thought: '打开 Dashboard.tsx 第 34–50 行，查看第 42 行前后代码，判断类型不匹配的根源。',
    tool: { name: 'read_file', args: '{ "path": "src/pages/Dashboard.tsx", "range": "34-50" }' },
    observation:
      "第 42 行：<StatCard value={row.count} />\nStatCard 的 value 声明为 number，而 row.count 来自接口，类型是 string。",
    contextTokens: 21500,
    files: [{ path: 'src/pages/Dashboard.tsx', status: 'read', note: '定位第 42 行 StatCard' }],
  },
  {
    kind: 'react',
    thought: '在调用处将 row.count 显式转换为 Number(...) 改动最小，也不会影响接口定义。',
    tool: { name: 'edit_file', args: '{ "path": "src/pages/Dashboard.tsx", "line": 42 }' },
    observation: '已修改 Dashboard.tsx:42：value={Number(row.count)}。',
    contextTokens: 24800,
    files: [{ path: 'src/pages/Dashboard.tsx', status: 'modified', note: 'value 改为 Number(row.count)' }],
  },
  {
    kind: 'react',
    thought: '类型错误已修复，重新构建确认。同时对话历史已接近窗口上限，需要留意上下文压力。',
    tool: { name: 'run_command', args: '{ "cmd": "npm run build" }' },
    observation:
      'vite v6 构建成功！dist/ 已生成（index.html + assets）。\n上下文占用已达 93.7%，即将触发自动压缩。',
    contextTokens: 30700,
    files: [{ path: 'dist/', status: 'built', note: '构建成功，产物已生成' }],
  },
  {
    kind: 'compact',
    summary:
      '将前 8 轮 Thought / Tool / Observation 压缩为摘要：「缺失 utils/format 与 Dashboard 类型错误均已修复，npm run build 通过，待执行 deploy。」',
    before: 30700,
    after: 9800,
    contextTokens: 9800,
  },
  {
    kind: 'react',
    thought: '关键状态已被摘要保留，上下文恢复充裕。现在执行部署脚本，把 dist 发布到 gh-pages。',
    tool: { name: 'run_command', args: '{ "cmd": "npm run deploy" }' },
    observation: 'Published to gh-pages 分支，部署完成。线上产物与本地 dist 一致。',
    contextTokens: 12600,
    files: [{ path: 'dist/', status: 'built', note: '已发布到 gh-pages' }],
  },
  {
    kind: 'done',
    message:
      '任务完成：打包错误已修复，dist 成功部署到 gh-pages。全程无工具报错，构建后自我验证通过，触发 1 次上下文压缩。',
    contextTokens: 13400,
  },
];

const LITE_STEPS: AgentStep[] = [
  {
    kind: 'react',
    thought: '用户要修复打包报错并部署。时间紧，直接跑构建，先不读配置。',
    tool: { name: 'run_command', args: '{ "cmd": "npm run buid" }' },
    observation: 'error: Missing script: "buid"\nnpm ERR! 命令拼写错误，构建未启动。',
    contextTokens: 2100,
  },
  {
    kind: 'react',
    thought: '命令拼错了，重新执行正确的 npm run build。',
    tool: { name: 'run_command', args: '{ "cmd": "npm run build" }' },
    observation: "error TS2307: Cannot find module '../utils/format'.\n构建失败。",
    contextTokens: 6400,
    files: [{ path: 'src/utils/format.ts', status: 'error', note: 'TS2307 模块不存在' }],
  },
  {
    kind: 'react',
    thought: '需要补建 utils/format。直接写文件，但参数凭记忆拼写，没有核对工具 schema。',
    tool: {
      name: 'edit_file',
      args: '{ "path": "src/utils/format.ts", "mode": "write", "content": "export function formatDate(d) { return d.toISOString()" }',
    },
    observation:
      'ToolError: Invalid arguments — mode 应为 "create" | "edit"；content 缺少闭合括号，JSON 参数校验失败，文件未创建。',
    contextTokens: 10500,
    files: [{ path: 'src/utils/format.ts', status: 'error', note: '参数校验失败，未写入' }],
  },
  {
    kind: 'react',
    thought: '工具报错后有点混乱，忘了刚才的路径。先列目录，确认 utils 是否存在。',
    tool: { name: 'list_dir', args: '{ "path": "src" }' },
    observation: 'src/ 下只有 pages、components、App.tsx，没有 utils/ 目录。需要新建目录与文件。',
    contextTokens: 15000,
  },
  {
    kind: 'react',
    thought: '这次按工具 schema 修正参数：mode 用 create，路径补全。',
    tool: { name: 'edit_file', args: '{ "path": "src/utils/format.ts", "mode": "create" }' },
    observation: '已创建 src/utils/format.ts（12 行），导出 formatDate。',
    contextTokens: 19000,
    files: [{ path: 'src/utils/format.ts', status: 'created', note: '已创建，导出 formatDate' }],
  },
  {
    kind: 'react',
    thought: '重新构建验证。',
    tool: { name: 'run_command', args: '{ "cmd": "npm run build" }' },
    observation:
      "error TS2322: Type 'string' is not assignable to type 'number'.\nsrc/pages/Dashboard.tsx:42",
    contextTokens: 23000,
    files: [{ path: 'src/pages/Dashboard.tsx', status: 'error', note: 'TS2322 第 42 行类型错误' }],
  },
  {
    kind: 'react',
    thought: '看到类型错误，但忘了 StatCard 的 value 到底是什么类型，凭猜测把它改成 String。',
    tool: {
      name: 'edit_file',
      args: '{ "path": "src/pages/Dashboard.tsx", "line": 42, "content": "value={String(row.count)}" }',
    },
    observation:
      "构建仍失败：TS2322 Type 'string' is not assignable to type 'number'。改反了，错误没有消除。",
    contextTokens: 28600,
    files: [{ path: 'src/pages/Dashboard.tsx', status: 'error', note: '类型改反，仍报错' }],
  },
  {
    kind: 'compact',
    summary:
      '上下文接近上限，自动压缩为摘要：「utils/format 已创建；Dashboard.tsx:42 的 StatCard.value 必须是 number，当前改动方向错误；下一步应使用 Number(row.count)。」',
    before: 28600,
    after: 9600,
    contextTokens: 9600,
  },
  {
    kind: 'react',
    thought: '摘要提醒 StatCard.value 必须是 number。把改动改为 Number(row.count)。',
    tool: {
      name: 'edit_file',
      args: '{ "path": "src/pages/Dashboard.tsx", "line": 42, "content": "value={Number(row.count)}" }',
    },
    observation: '已修改 Dashboard.tsx:42：value={Number(row.count)}。',
    contextTokens: 13200,
    files: [{ path: 'src/pages/Dashboard.tsx', status: 'modified', note: 'value 改为 Number(row.count)' }],
  },
  {
    kind: 'react',
    thought: '再次构建，确认类型错误已消除。',
    tool: { name: 'run_command', args: '{ "cmd": "npm run build" }' },
    observation: 'vite v6 构建成功！dist/ 已生成。',
    contextTokens: 17800,
    files: [{ path: 'dist/', status: 'built', note: '构建成功，产物已生成' }],
  },
  {
    kind: 'react',
    thought: '构建通过，执行部署。',
    tool: { name: 'run_command', args: '{ "cmd": "npm run deploy" }' },
    observation: 'Published to gh-pages 分支，部署完成。',
    contextTokens: 20500,
    files: [{ path: 'dist/', status: 'built', note: '已发布到 gh-pages' }],
  },
  {
    kind: 'done',
    message:
      '任务完成，但过程曲折：出现 3 次工具参数 / 命令错误、1 次改反类型，并触发 1 次上下文压缩。轻量模型适合简单任务，复杂任务建议交给强推理底座。',
    contextTokens: 21400,
  },
];

type BrainId = 'flagship' | 'lite';

interface BrainPreset {
  id: BrainId;
  label: string;
  tagline: string;
  detail: string;
  badge: string;
  selectedClass: string;
  steps: AgentStep[];
}

const BRAIN_PRESETS: BrainPreset[] = [
  {
    id: 'flagship',
    label: '推理旗舰模型（强规划）',
    tagline: 'DeepSeek-R1 / Claude / o3',
    detail: '长思维链 · 多步工具调用稳定 · 报错自我反思',
    badge: 'bg-violet-100 text-violet-800',
    selectedClass: 'border-violet-400 bg-violet-50 ring-2 ring-violet-300/60',
    steps: FLAGSHIP_STEPS,
  },
  {
    id: 'lite',
    label: '轻量小模型（易幻觉 / 参数错误）',
    tagline: '7B ~ 8B 端侧模型',
    detail: '响应快 · 易遗忘目标 · 常写错 JSON 参数',
    badge: 'bg-rose-100 text-rose-700',
    selectedClass: 'border-rose-400 bg-rose-50 ring-2 ring-rose-300/60',
    steps: LITE_STEPS,
  },
];

const STATUS_META: Record<FileStatus, { label: string; badge: string; card: string }> = {
  untouched: { label: '未操作', badge: 'bg-[#F3EFE8] text-[#78716C]', card: 'border-[#E2DBD0] bg-white' },
  read: { label: '已读取', badge: 'bg-blue-100 text-blue-700', card: 'border-blue-300 bg-blue-50/60' },
  modified: { label: '已修改', badge: 'bg-amber-100 text-amber-800', card: 'border-amber-400 bg-amber-50/70' },
  created: { label: '已创建', badge: 'bg-emerald-100 text-emerald-800', card: 'border-emerald-400 bg-emerald-50/70' },
  missing: { label: '缺失', badge: 'bg-rose-100 text-rose-700', card: 'border-rose-300 bg-rose-50/60' },
  error: { label: '报错', badge: 'bg-rose-100 text-rose-700', card: 'border-rose-400 bg-rose-50/70' },
  built: { label: '构建产物', badge: 'bg-emerald-100 text-emerald-800', card: 'border-emerald-400 bg-emerald-50/70' },
};

function FileStatusIcon({ status }: { status: FileStatus }) {
  const cls = 'h-4 w-4 shrink-0';
  switch (status) {
    case 'read':
      return <Search className={`${cls} text-blue-600`} />;
    case 'modified':
      return <Pencil className={`${cls} text-amber-600`} />;
    case 'created':
      return <FilePlus className={`${cls} text-emerald-600`} />;
    case 'missing':
    case 'error':
      return <AlertTriangle className={`${cls} text-rose-600`} />;
    case 'built':
      return <CheckCircle2 className={`${cls} text-emerald-600`} />;
    default:
      return <FileText className={`${cls} text-[#A8A29A]`} />;
  }
}

export const ReActAgentLab: React.FC = () => {
  const [brainId, setBrainId] = useState<BrainId>('flagship');
  const [cursor, setCursor] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const traceRef = useRef<HTMLDivElement>(null);

  const activeBrain = BRAIN_PRESETS.find((brain) => brain.id === brainId) ?? BRAIN_PRESETS[0];
  const steps = activeBrain.steps;
  const total = steps.length;

  const currentStep = cursor > 0 ? steps[cursor - 1] : null;
  const visibleSteps = steps.slice(0, cursor);

  const contextTokens = cursor === 0 ? BASE_TOKENS : steps[cursor - 1].contextTokens;
  const percent = Math.min(100, Math.round((contextTokens / CONTEXT_LIMIT) * 1000) / 10);
  const nearLimit = percent >= 85;

  const files = useMemo(() => {
    const map = new Map<string, { status: FileStatus; note: string }>();
    BASE_FILES.forEach((file) => map.set(file.path, { status: file.initialStatus, note: file.hint }));
    for (let i = 0; i < cursor; i += 1) {
      const step = steps[i];
      if ('files' in step && step.files) {
        step.files.forEach((effect) => {
          const prev = map.get(effect.path);
          map.set(effect.path, {
            status: effect.status,
            note: effect.note ?? prev?.note ?? '',
          });
        });
      }
    }
    return BASE_FILES.map((file) => {
      const state = map.get(file.path)!;
      return { ...file, status: state.status, note: state.note };
    });
  }, [cursor, steps]);

  const touchedPaths = useMemo(() => {
    if (!currentStep || !('files' in currentStep) || !currentStep.files) return new Set<string>();
    return new Set(currentStep.files.map((file) => file.path));
  }, [currentStep]);

  const step = useCallback(() => {
    setCursor((prev) => {
      if (prev >= total) {
        setIsPlaying(false);
        return prev;
      }
      const next = prev + 1;
      if (next >= total) setIsPlaying(false);
      return next;
    });
  }, [total]);

  const prevStep = useCallback(() => {
    setIsPlaying(false);
    setCursor((prev) => (prev > 0 ? prev - 1 : 0));
  }, []);

  const reset = useCallback(() => {
    setIsPlaying(false);
    setCursor(0);
  }, []);

  const handleBrainChange = (id: BrainId) => {
    setIsPlaying(false);
    setBrainId(id);
    setCursor(0);
  };

  const togglePlay = () => {
    setIsPlaying((prev) => {
      if (prev) return false;
      if (cursor >= total) {
        setCursor(0);
      }
      return true;
    });
  };

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      step();
    }, 1700);
    return () => window.clearInterval(timer);
  }, [isPlaying, step]);

  useEffect(() => {
    if (traceRef.current) {
      traceRef.current.scrollTop = traceRef.current.scrollHeight;
    }
  }, [cursor]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        step();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        prevStep();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [step, prevStep]);

  return (
    <div className="space-y-4">
      {/* LLM 大脑底座切换器 */}
      <div className="rounded-2xl border border-[#E6DFD3] bg-[#FDFBF7] p-4 shadow-sm">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-2 text-sm font-bold text-[#2C2825]">
            <Cpu className="h-4 w-4 text-amber-700" />
            LLM 大脑底座切换器
          </span>
          <span className="text-sm text-[#8C837A]">同一个任务，换一个大脑，执行轨迹完全不同</span>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {BRAIN_PRESETS.map((brain) => {
            const active = brain.id === brainId;
            return (
              <button
                key={brain.id}
                type="button"
                onClick={() => handleBrainChange(brain.id)}
                className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition ${
                  active ? brain.selectedClass : 'border-[#E2DBD0] bg-white hover:bg-[#F8F7F4]'
                }`}
              >
                <span className="mt-0.5 shrink-0">
                  {brain.id === 'flagship' ? (
                    <Brain className={`h-5 w-5 ${active ? 'text-violet-700' : 'text-[#A8A29A]'}`} />
                  ) : (
                    <Zap className={`h-5 w-5 ${active ? 'text-rose-600' : 'text-[#A8A29A]'}`} />
                  )}
                </span>
                <span className="min-w-0">
                  <span className="flex flex-wrap items-center gap-1.5">
                    <span className="text-sm font-bold text-[#2C2825]">{brain.label}</span>
                    <span className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${brain.badge}`}>
                      {brain.id === 'flagship' ? '强规划' : '易出错'}
                    </span>
                  </span>
                  <span className="mt-0.5 block font-mono text-[10px] text-[#8C837A]">{brain.tagline}</span>
                  <span className="mt-0.5 block text-sm leading-snug text-[#57534E]">{brain.detail}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 顶部控制栏 */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#E6DFD3] bg-[#FDFBF7] p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-base font-bold text-[#2C2825]">任务：修复项目里的打包报错并部署</h3>
          <p className="text-sm text-[#78716C]">
            单步观察 Thought → Tool Call → Observation，联动文件状态与上下文窗口
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="rounded-md bg-[#F3EFE8] px-2.5 py-1 font-mono text-xs font-semibold text-[#57534E]">
            步骤 {cursor} / {total}
          </span>
          <button
            type="button"
            onClick={prevStep}
            disabled={cursor === 0}
            className="inline-flex items-center gap-1 rounded-lg bg-[#F3EFE8] px-3 py-1.5 text-xs font-semibold text-[#3F3A36] transition hover:bg-[#E7E0D5] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            上一步
          </button>
          <button
            type="button"
            onClick={step}
            disabled={cursor >= total}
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
                暂停演示
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" />
                {cursor >= total ? '重新演示' : '自动演示'}
              </>
            )}
          </button>
          <button
            type="button"
            onClick={reset}
            className="inline-flex items-center gap-1 rounded-lg bg-[#F3EFE8] px-2.5 py-1.5 text-xs font-semibold text-[#3F3A36] transition hover:bg-[#E7E0D5]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            重置
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* 左：ReAct 轨迹 */}
        <div className="flex flex-col gap-3 rounded-2xl border border-[#E6DFD3] bg-white p-5 shadow-sm lg:col-span-5">
          <div className="flex items-center justify-between border-b border-[#EFEAE1] pb-2.5">
            <span className="flex items-center gap-2 text-sm font-bold text-[#2C2825]">
              <Brain className="h-4 w-4 text-amber-700" />
              ReAct 思维链与工具调用轨迹
            </span>
            <span className="rounded bg-[#F3EFE8] px-2 py-0.5 font-mono text-xs text-[#57534E]">
              Reason · Act · Observe
            </span>
          </div>

          <div ref={traceRef} className="max-h-[560px] space-y-3 overflow-y-auto pr-1">
            {cursor === 0 && (
              <div className="rounded-xl border border-dashed border-[#D8D0C5] bg-[#F8F7F4] p-6 text-center text-sm text-[#8C837A]">
                点击「单步推进」开始，观察 Agent 如何思考并调用工具。
              </div>
            )}

            {visibleSteps.map((item, index) => {
              const prevTokens = index === 0 ? BASE_TOKENS : steps[index - 1].contextTokens;
              const delta = item.contextTokens - prevTokens;
              const isNewest = index === visibleSteps.length - 1;

              if (item.kind === 'compact') {
                return (
                  <div
                    key={index}
                    className={`rounded-xl border-2 border-violet-300 bg-violet-50/70 p-3 transition ${
                      isNewest ? 'ring-2 ring-violet-300/70' : ''
                    }`}
                  >
                    <div className="mb-1.5 flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-sm font-bold text-violet-800">
                        <Archive className="h-3.5 w-3.5" />
                        上下文自动压缩摘要
                      </span>
                      <span className="rounded bg-violet-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-violet-700">
                        {delta < 0 ? '' : '+'}
                        {delta.toLocaleString()} tok
                      </span>
                    </div>
                    <p className="text-sm leading-relaxed text-violet-900">{item.summary}</p>
                    <div className="mt-2 flex items-center gap-2 font-mono text-xs">
                      <span className="rounded bg-white px-1.5 py-0.5 text-[#8C837A] line-through">
                        {item.before.toLocaleString()}
                      </span>
                      <ChevronRight className="h-3 w-3 text-violet-500" />
                      <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-bold text-emerald-700">
                        {item.after.toLocaleString()}
                      </span>
                      <span className="text-violet-600">释放上下文空间</span>
                    </div>
                  </div>
                );
              }

              if (item.kind === 'done') {
                return (
                  <div
                    key={index}
                    className={`rounded-xl border-2 border-emerald-300 bg-emerald-50/80 p-3 transition ${
                      isNewest ? 'ring-2 ring-emerald-300/70' : ''
                    }`}
                  >
                    <div className="mb-1.5 flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-sm font-bold text-emerald-800">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        任务完成
                      </span>
                      <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-700">
                        +{delta.toLocaleString()} tok
                      </span>
                    </div>
                    <p className="text-sm leading-relaxed text-emerald-900">{item.message}</p>
                  </div>
                );
              }

              const isErrorObs = /error|Error|失败|Invalid|拼写错误/.test(item.observation);

              return (
                <div
                  key={index}
                  className={`space-y-2 rounded-xl border border-[#E6DFD3] bg-[#FDFBF7] p-3 transition ${
                    isNewest ? 'ring-2 ring-amber-300/60' : ''
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="rounded bg-[#F3EFE8] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#78716C]">
                      Round {index + 1}
                    </span>
                    <span className="font-mono text-[10px] text-[#A8A29A]">
                      +{delta.toLocaleString()} tok
                    </span>
                  </div>

                  <div className="rounded-lg border-l-4 border-amber-400 bg-amber-50/70 px-3 py-2">
                    <div className="mb-0.5 flex items-center gap-1.5 text-sm font-bold text-amber-800">
                      <Brain className="h-3.5 w-3.5" />
                      Thought · 思考
                    </div>
                    <p className="text-[15px] leading-relaxed text-[#4A443F]">{item.thought}</p>
                  </div>

                  <div className="rounded-lg border border-blue-200 bg-blue-50/70 px-3 py-2">
                    <div className="mb-0.5 flex items-center gap-1.5 text-sm font-bold text-blue-800">
                      <Wrench className="h-3.5 w-3.5" />
                      Tool Call · {item.tool.name}
                    </div>
                    <pre className="overflow-x-auto font-mono text-sm leading-relaxed text-blue-900">
                      {item.tool.args}
                    </pre>
                  </div>

                  <div
                    className={`rounded-lg px-3 py-2 ${
                      isErrorObs ? 'border border-rose-400/60 bg-[#2A1418]' : 'bg-[#0F172A]'
                    }`}
                  >
                    <div
                      className={`mb-0.5 flex items-center gap-1.5 text-sm font-bold ${
                        isErrorObs ? 'text-rose-300' : 'text-emerald-300'
                      }`}
                    >
                      <Terminal className="h-3.5 w-3.5" />
                      Observation · 观察
                      {isErrorObs && (
                        <span className="ml-auto rounded bg-rose-500/20 px-1.5 py-0.5 font-mono text-[9px] text-rose-300">
                          工具报错
                        </span>
                      )}
                    </div>
                    <pre
                      className={`whitespace-pre-wrap break-all font-mono text-sm leading-relaxed ${
                        isErrorObs ? 'text-rose-200' : 'text-slate-300'
                      }`}
                    >
                      {item.observation}
                    </pre>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* 中：模拟文件系统 */}
        <div className="flex flex-col gap-3 rounded-2xl border border-[#E6DFD3] bg-white p-5 shadow-sm lg:col-span-3">
          <div className="flex items-center justify-between border-b border-[#EFEAE1] pb-2.5">
            <span className="flex items-center gap-2 text-sm font-bold text-[#2C2825]">
              <FolderOpen className="h-4 w-4 text-amber-700" />
              本地文件系统
            </span>
            <span className="rounded bg-[#F3EFE8] px-2 py-0.5 font-mono text-xs text-[#57534E]">
              workspace
            </span>
          </div>

          <div className="space-y-2">
            {files.map((file) => {
              const meta = STATUS_META[file.status];
              const isTouched = touchedPaths.has(file.path);
              return (
                <div
                  key={file.path}
                  className={`rounded-xl border p-2.5 transition-all duration-300 ${meta.card} ${
                    isTouched ? 'scale-[1.02] ring-2 ring-amber-300/70' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-start gap-1.5">
                      <FileStatusIcon status={file.status} />
                      <span className="break-all font-mono text-xs font-semibold leading-tight text-[#2C2825]">
                        {file.path}
                      </span>
                    </div>
                    <span className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold ${meta.badge}`}>
                      {meta.label}
                    </span>
                  </div>
                  <p className="mt-1 text-sm leading-snug text-[#8C837A]">{file.note}</p>
                </div>
              );
            })}
          </div>

          <div className="mt-auto rounded-xl bg-[#F8F7F4] p-3 text-sm leading-relaxed text-[#57534E]">
            <div className="mb-1 flex items-center gap-1.5 font-semibold text-[#2C2825]">
              <Wrench className="h-3.5 w-3.5 text-amber-600" />
              工具能力
            </div>
            <strong>read_file</strong> 读取 · <strong>edit_file</strong> 修改 ·{' '}
            <strong>run_command</strong> 执行。模型只生成调用指令，真正动手的是本地宿主机代理。
          </div>
        </div>

        {/* 右：上下文窗口 */}
        <div className="flex flex-col gap-3 rounded-2xl border border-[#E6DFD3] bg-white p-5 shadow-sm lg:col-span-4">
          <div className="flex items-center justify-between border-b border-[#EFEAE1] pb-2.5">
            <span className="flex items-center gap-2 text-sm font-bold text-[#2C2825]">
              <Cpu className="h-4 w-4 text-amber-700" />
              实时上下文窗口
            </span>
            <span
              className={`rounded px-2 py-0.5 font-mono text-xs font-bold ${
                nearLimit ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'
              }`}
            >
              {percent.toFixed(1)}%
            </span>
          </div>

          <div className="space-y-2">
            <div className="flex items-end justify-between">
              <span className="font-mono text-2xl font-bold text-[#2C2825]">
                {contextTokens.toLocaleString()}
              </span>
              <span className="font-mono text-sm text-[#8C837A]">
                / {CONTEXT_LIMIT.toLocaleString()} tokens
              </span>
            </div>

            <div className="relative h-4 w-full overflow-hidden rounded-full bg-[#E8E2D9]">
              <div
                style={{ width: `${Math.max(percent, 1)}%` }}
                className={`h-full rounded-full transition-all duration-700 ${
                  nearLimit
                    ? 'bg-gradient-to-r from-amber-500 to-rose-500'
                    : 'bg-gradient-to-r from-emerald-500 to-teal-500'
                }`}
              />
              <div className="absolute inset-y-0 left-[80%] w-px bg-[#78716C]/50" />
            </div>
            <div className="flex justify-between text-[10px] text-[#A8A29A]">
              <span>0</span>
              <span>80% 压缩阈值</span>
              <span>{CONTEXT_LIMIT.toLocaleString()}</span>
            </div>
          </div>

          {nearLimit && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-300 bg-rose-50 p-2.5 text-sm leading-relaxed text-rose-700">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              接近窗口上限！继续推进将触发 <strong>Context Compaction</strong>，把旧轮次压缩成摘要。
            </div>
          )}

          <div className="rounded-xl border border-[#EFEAE1] bg-[#F8F7F4] p-3 text-sm leading-relaxed text-[#57534E]">
            <div className="mb-1 flex items-center gap-1.5 font-semibold text-[#2C2825]">
              <Archive className="h-3.5 w-3.5 text-violet-600" />
              上下文窗口构成
            </div>
            系统提示词 + 对话历史 + 工具调用结果都占用窗口。工具返回的大段日志最容易撑爆上下文，因此需要
            <strong>压缩摘要</strong> 只保留关键结论。
          </div>

          {currentStep?.kind === 'compact' && (
            <div className="animate-pulse rounded-xl border-2 border-violet-300 bg-violet-50 p-3 text-sm leading-relaxed text-violet-800">
              <div className="mb-1 flex items-center gap-1.5 font-bold">
                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                正在压缩历史上下文…
              </div>
              {currentStep.before.toLocaleString()} → {currentStep.after.toLocaleString()} tokens，
              旧对话已替换为结构化摘要，Agent 得以继续工作。
            </div>
          )}

          {cursor === total && (
            <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-sm leading-relaxed text-emerald-800">
              <div className="mb-1 flex items-center gap-1.5 font-bold">
                <CheckCircle2 className="h-3.5 w-3.5" />
                演示结束
              </div>
              Agent 通过多轮 ReAct 循环完成任务。点击「重置」或「重新演示」可再次观察。
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const AiAgentNote: React.FC = () => {
  return (
    <article className="space-y-10">
      {/* 笔记头部信息 */}
      <header className="border-b border-[#E8E2D9] pb-6">
        <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-full bg-[#EFEAE1] px-3 py-1 font-medium text-[#57534E]">
            AI.03 · 智能体架构
          </span>
          <span className="rounded-full border border-[#E6DFD3] bg-white px-3 py-1 font-medium text-amber-800">
            AI原理
          </span>
          <span className="text-[#8C837A]">交互式笔记 · 约 12 分钟阅读</span>
        </div>
        <h1 className="font-serif-book text-3xl font-bold tracking-tight text-[#2C2825] sm:text-4xl">
          AI Agent：智能体架构、主流生态与大模型底座选型
        </h1>
        <p className="mt-3 text-base leading-relaxed text-[#645D57]">
          大模型本身只能输出文字，它<strong>不能直接读写本地文件或运行终端</strong>。工程型 Agent 通过
          <strong>工具调用</strong> 把“想”变成“做”，而不同的 <strong>LLM 底座</strong> 决定了它究竟是一个可靠的
          架构师，还是一个会频繁出错的执行者。
        </p>
      </header>

      {/* 上半部分：核心概念精讲 */}
      <section className="space-y-6">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
            <div className="mb-2 flex items-center gap-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
              <Cpu className="h-4 w-4" />
              01 · 经典公式
            </div>
            <p className="text-[15px] leading-relaxed text-[#4A443F]">
              <strong>
                Agent = LLM（推理大脑） + Memory（短期/长期记忆） + Planning（任务规划与反思） + Tools（工具执行与
                MCP 协议）
              </strong>
              。LLM 负责理解与决策，Memory 保存历史与状态，Planning 把目标拆成步骤并自我纠错，Tools 则让 Agent
              真正改变外部世界。
            </p>
          </div>

          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
            <div className="mb-2 flex items-center gap-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
              <Wrench className="h-4 w-4" />
              02 · 纯聊天 LLM vs 工程型 Agent
            </div>
            <p className="text-[15px] leading-relaxed text-[#4A443F]">
              纯聊天 LLM 只能生成文字，<strong>不能直接读写本地文件或运行终端</strong>。工程型 Agent（如{' '}
              <strong>OpenCode / Antigravity</strong>）则输出结构化的{' '}
              <strong>Function Calling / Tool Use（工具调用指令）</strong>，由
              <strong>本地宿主机代理</strong>代为执行，再把执行结果喂回上下文。
            </p>
          </div>

          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
            <div className="mb-2 flex items-center gap-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
              <RefreshCw className="h-4 w-4" />
              03 · ReAct 自主闭环
            </div>
            <p className="text-[15px] leading-relaxed text-[#4A443F]">
              <strong>ReAct（Reason 思考 → Act 行动 → Observe 观察）</strong>：模型先推理当前该做什么，
              再发起一次工具调用，读取返回结果后继续推理，如此循环，直到收集到足够信息并完成任务。
              它把“一次性回答”变成了<strong>可迭代、可反思的问题求解过程</strong>。
            </p>
          </div>

          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
            <div className="mb-2 flex items-center gap-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
              <Archive className="h-4 w-4" />
              04 · 上下文窗口压缩
            </div>
            <p className="text-[15px] leading-relaxed text-[#4A443F]">
              多轮工具结果会迅速占满 <strong>Context Window</strong>。当接近上限时，系统触发{' '}
              <strong>Context Compaction（上下文压缩）</strong>：把早期对话与冗长日志压缩成
              <strong>结构化摘要</strong>，只保留关键结论，从而让 Agent 能够继续长任务而不“失忆”。
            </p>
          </div>
        </div>

        {/* LLM 底座对比 */}
        <div className="rounded-2xl border border-[#E8E2D9] bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-lg font-bold text-[#2C2825]">
              <Cpu className="h-5 w-5 text-amber-700" />
              不同 LLM 底座对 Agent 的决定性影响
            </h2>
            <span className="rounded-md bg-[#F3EFE8] px-2.5 py-1 font-mono text-xs text-[#645D57]">
              选型 = 能力 × 延迟 × 成本
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div className="flex flex-col rounded-2xl border border-violet-200 bg-violet-50/50 p-4">
              <div className="mb-1 flex items-center gap-2">
                <Brain className="h-4 w-4 text-violet-700" />
                <span className="text-sm font-bold text-violet-900">强推理模型</span>
              </div>
              <span className="mb-2 w-fit rounded-full bg-violet-100 px-2 py-0.5 font-mono text-[10px] font-bold text-violet-700">
                顶层架构师 Planner
              </span>
              <p className="mb-2 font-mono text-sm text-violet-700">DeepSeek-R1 / Claude / o3</p>
              <p className="text-[15px] leading-relaxed text-[#4A443F]">
                <strong>长思维链规划极强</strong>、<strong>多步工具调用零失误</strong>、
                <strong>报错会自我反思重构</strong>，适合拆解复杂任务与制定全局方案。
              </p>
              <p className="mt-2 text-sm leading-relaxed text-rose-700">
                代价：<strong>响应延迟较高</strong>，推理成本更高。
              </p>
            </div>

            <div className="flex flex-col rounded-2xl border border-blue-200 bg-blue-50/50 p-4">
              <div className="mb-1 flex items-center gap-2">
                <Zap className="h-4 w-4 text-blue-700" />
                <span className="text-sm font-bold text-blue-900">高速指令模型</span>
              </div>
              <span className="mb-2 w-fit rounded-full bg-blue-100 px-2 py-0.5 font-mono text-[10px] font-bold text-blue-700">
                高频执行者 Executor
              </span>
              <p className="mb-2 font-mono text-sm text-blue-700">DeepSeek V4 Flash / Qwen3.8-27B</p>
              <p className="text-[15px] leading-relaxed text-[#4A443F]">
                <strong>响应极快</strong>、<strong>工具调用稳定</strong>、
                <strong>成本极低</strong>，适合承担批量执行、循环迭代与子任务落地。
              </p>
              <p className="mt-2 text-sm leading-relaxed text-emerald-700">
                优势：<strong>高吞吐、低延迟、性价比高</strong>。
              </p>
            </div>

            <div className="flex flex-col rounded-2xl border border-rose-200 bg-rose-50/50 p-4">
              <div className="mb-1 flex items-center gap-2">
                <Smartphone className="h-4 w-4 text-rose-700" />
                <span className="text-sm font-bold text-rose-900">端侧轻量小模型</span>
              </div>
              <span className="mb-2 w-fit rounded-full bg-rose-100 px-2 py-0.5 font-mono text-[10px] font-bold text-rose-700">
                简单路由 Router
              </span>
              <p className="mb-2 font-mono text-sm text-rose-700">7B ~ 8B 本地模型</p>
              <p className="text-[15px] leading-relaxed text-[#4A443F]">
                容易在<strong>超过 3 步后遗忘目标</strong>或<strong>写错 JSON 参数</strong>，
                仅适合简单的<strong>意图识别与路由分类</strong>。
              </p>
              <p className="mt-2 text-sm leading-relaxed text-rose-700">
                局限：<strong>长任务可靠性不足</strong>，需人工兜底。
              </p>
            </div>
          </div>

          <div className="mt-3 rounded-xl border-l-4 border-amber-500 bg-[#F8F7F4] px-4 py-2.5 text-[15px] leading-relaxed text-[#4A443F]">
            <strong>选型结论</strong>：复杂任务采用
            <strong>分层协作</strong>——<strong>强推理模型做 Planner</strong>，
            <strong>高速指令模型做 Executor</strong>，<strong>端侧小模型做 Router</strong>，
            在能力、延迟与成本之间取得平衡。
          </div>
        </div>

        {/* 2026 Agent 生态图谱 */}
        <div className="rounded-2xl border border-[#E8E2D9] bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-lg font-bold text-[#2C2825]">
              <Layers className="h-5 w-5 text-amber-700" />
              2026 主流 Agent 生态图谱
            </h2>
            <span className="rounded-md bg-[#F3EFE8] px-2.5 py-1 font-mono text-xs text-[#645D57]">
              终端 · 桌面 · 编排 · 协议
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-4">
              <div className="mb-1.5 flex items-center gap-2 text-sm font-bold text-[#2C2825]">
                <Terminal className="h-4 w-4 text-amber-700" />
                编码终端型
              </div>
              <p className="mb-1 font-mono text-sm text-amber-800">OpenCode · Antigravity · Claude Code</p>
              <p className="text-[15px] leading-relaxed text-[#4A443F]">
                直接<strong>读写代码仓库</strong>、<strong>运行命令与测试</strong>，在终端里完成从定位到修复的闭环，
                是当前最成熟的 Agent 形态。
              </p>
            </div>

            <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-4">
              <div className="mb-1.5 flex items-center gap-2 text-sm font-bold text-[#2C2825]">
                <Monitor className="h-4 w-4 text-amber-700" />
                桌面 GUI 操作型
              </div>
              <p className="mb-1 font-mono text-sm text-amber-800">WorkBuddy · OpenClaw</p>
              <p className="text-[15px] leading-relaxed text-[#4A443F]">
                通过<strong>截图理解</strong>与<strong>鼠标键盘操作</strong>控制桌面应用，
                把 Agent 的能力扩展到没有开放 API 的软件界面。
              </p>
            </div>

            <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-4">
              <div className="mb-1.5 flex items-center gap-2 text-sm font-bold text-[#2C2825]">
                <Workflow className="h-4 w-4 text-amber-700" />
                多智能体编排框架
              </div>
              <p className="mb-1 font-mono text-sm text-amber-800">LangGraph 状态图 · CrewAI 角色协作</p>
              <p className="text-[15px] leading-relaxed text-[#4A443F]">
                用<strong>状态图</strong>或<strong>角色分工</strong>编排多个 Agent，
                让规划、执行、审查各自独立，适合复杂业务流程。
              </p>
            </div>

            <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-4">
              <div className="mb-1.5 flex items-center gap-2 text-sm font-bold text-[#2C2825]">
                <Plug className="h-4 w-4 text-amber-700" />
                通用扩展标准
              </div>
              <p className="mb-1 font-mono text-sm text-amber-800">MCP（模型上下文协议）</p>
              <p className="text-[15px] leading-relaxed text-[#4A443F]">
                <strong>统一工具与数据源的接入方式</strong>，让不同 Agent 跨应用复用同一套能力，
                是生态互联的关键基础设施。
              </p>
            </div>
          </div>
        </div>

        {/* SVG 环形闭环插画 */}
        <div className="rounded-2xl border border-[#E8E2D9] bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[#2C2825]">ReAct 智能体闭环架构</h2>
            <span className="rounded-md bg-[#F3EFE8] px-2.5 py-1 font-mono text-xs text-[#645D57]">
              目标 → 思考 → 工具 → 执行 → 观察 → 循环
            </span>
          </div>

          <div className="overflow-x-auto rounded-xl bg-[#FAF8F5] p-3">
            <svg
              viewBox="0 0 760 460"
              className="mx-auto w-full max-w-[760px] min-w-[620px]"
              role="img"
              aria-label="ReAct 智能体闭环流程图"
            >
              <defs>
                <marker
                  id="agent-arrow"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6.5"
                  markerHeight="6.5"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#B45309" />
                </marker>
              </defs>

              <circle cx="380" cy="225" r="132" fill="none" stroke="#EFEAE1" strokeWidth="1.5" strokeDasharray="5 6" />

              {/* 中心 */}
              <circle cx="380" cy="225" r="62" fill="#FFFBEB" stroke="#FCD34D" strokeWidth="2" />
              <text x="380" y="220" textAnchor="middle" fill="#92400E" fontSize="16" fontWeight="700">
                ReAct
              </text>
              <text x="380" y="240" textAnchor="middle" fill="#B45309" fontSize="12">
                闭环循环
              </text>

              {/* 连接箭头 */}
              <path d="M 462 72 Q 540 95 600 142" fill="none" stroke="#D97706" strokeWidth="2.2" markerEnd="url(#agent-arrow)" />
              <path d="M 676 216 Q 720 290 660 352" fill="none" stroke="#D97706" strokeWidth="2.2" markerEnd="url(#agent-arrow)" />
              <path d="M 518 389 Q 414 440 310 389" fill="none" stroke="#D97706" strokeWidth="2.2" markerEnd="url(#agent-arrow)" />
              <path d="M 150 354 Q 90 290 100 216" fill="none" stroke="#D97706" strokeWidth="2.2" markerEnd="url(#agent-arrow)" />
              <path d="M 128 148 Q 200 85 292 70" fill="none" stroke="#D97706" strokeWidth="2.2" markerEnd="url(#agent-arrow)" />

              {/* 1. 用户目标 */}
              <rect x="292" y="22" width="176" height="60" rx="12" fill="#FFFFFF" stroke="#D8D0C5" strokeWidth="2" />
              <text x="380" y="47" textAnchor="middle" fill="#2C2825" fontSize="14" fontWeight="700">
                用户目标
              </text>
              <text x="380" y="66" textAnchor="middle" fill="#8C837A" fontSize="12">
                “修复报错并部署”
              </text>

              {/* 2. LLM 思考规划 */}
              <rect x="566" y="150" width="176" height="64" rx="12" fill="#FFFBEB" stroke="#FCD34D" strokeWidth="2" />
              <text x="654" y="176" textAnchor="middle" fill="#92400E" fontSize="14" fontWeight="700">
                LLM 思考规划
              </text>
              <text x="654" y="195" textAnchor="middle" fill="#B45309" fontSize="12">
                Reason · 拆解下一步
              </text>

              {/* 3. Tool Call */}
              <rect x="520" y="356" width="204" height="66" rx="12" fill="#EFF6FF" stroke="#93C5FD" strokeWidth="2" />
              <text x="622" y="381" textAnchor="middle" fill="#1E40AF" fontSize="14" fontWeight="700">
                生成 Tool Call
              </text>
              <text x="622" y="401" textAnchor="middle" fill="#3B82F6" fontSize="12" fontFamily="Consolas, monospace">
                读文件 / 改代码 / 跑命令
              </text>

              {/* 4. 本地执行 */}
              <rect x="118" y="356" width="192" height="66" rx="12" fill="#F5F3FF" stroke="#C4B5FD" strokeWidth="2" />
              <text x="214" y="381" textAnchor="middle" fill="#5B21B6" fontSize="14" fontWeight="700">
                本地环境执行
              </text>
              <text x="214" y="401" textAnchor="middle" fill="#7C3AED" fontSize="12">
                宿主机代理 Act
              </text>

              {/* 5. Observation */}
              <rect x="18" y="150" width="182" height="64" rx="12" fill="#ECFDF5" stroke="#6EE7B7" strokeWidth="2" />
              <text x="109" y="176" textAnchor="middle" fill="#065F46" fontSize="14" fontWeight="700">
                返回 Observation
              </text>
              <text x="109" y="195" textAnchor="middle" fill="#059669" fontSize="12">
                结果喂回上下文
              </text>

              {/* 循环说明 */}
              <rect x="250" y="300" width="260" height="30" rx="15" fill="#FFFBEB" stroke="#F59E0B" strokeWidth="1.5" />
              <text x="380" y="319" textAnchor="middle" fill="#B45309" fontSize="12.5" fontWeight="700">
                循环直至任务完成
              </text>
            </svg>
          </div>
        </div>
      </section>

      {/* 下半部分：ReAct 智能体工作台模拟器 */}
      <section className="space-y-4">
        <div className="flex items-center gap-2 border-t border-[#E8E2D9] pt-8">
          <Sparkles className="h-5 w-5 text-amber-700" />
          <h2 className="font-serif-book text-2xl font-bold text-[#2C2825]">
            ReAct 智能体工作台模拟器
          </h2>
        </div>
        <ReActAgentLab />
      </section>
    </article>
  );
};
