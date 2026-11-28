import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Cloud,
  Cpu,
  Gauge,
  HardDrive,
  Layers,
  Lightbulb,
  Monitor,
  ShieldCheck,
  Sparkles,
  Target,
  XCircle,
  Zap,
} from 'lucide-react';

type PrecisionId = 'fp16' | 'int8' | 'int4';
type NeedId = 'exam' | 'style' | 'offline';
type RouteId = 'rag' | 'lora' | 'int4';

const MODEL_SIZES = [3, 7, 27, 70];

const PRECISIONS: Array<{
  id: PrecisionId;
  label: string;
  short: string;
  bits: number;
  retention: number;
  speed: string;
}> = [
  { id: 'fp16', label: 'FP16 原版', short: 'FP16', bits: 16, retention: 100, speed: '1.0×' },
  { id: 'int8', label: 'INT8', short: 'INT8', bits: 8, retention: 98, speed: '1.8×' },
  { id: 'int4', label: 'INT4 (Q4_K_M)', short: 'INT4', bits: 4, retention: 94, speed: '3.0×' },
];

const BAR_MAX_GB = 100;

function estimateVram(sizeB: number, bits: number) {
  const weightsGB = sizeB * (bits / 8);
  const overheadGB = weightsGB * 0.15 + 0.5;
  return { weightsGB, overheadGB, totalGB: weightsGB + overheadGB };
}

const NEEDS: Array<{
  id: NeedId;
  label: string;
  desc: string;
  route: RouteId;
  reason: string;
}> = [
  {
    id: 'exam',
    label: '导入最新考研大纲问答',
    desc: '事实知识每年更新，且需要可溯源引用',
    route: 'rag',
    reason:
      '大纲内容频繁变化，微调会把旧知识固化进参数。RAG 只需更新知识库即可实时生效，还能在回答中标注引用来源。',
  },
  {
    id: 'style',
    label: '让 AI 模仿特定风格写代码',
    desc: '改变命名习惯、注释语气与输出格式',
    route: 'lora',
    reason:
      '风格与技能属于参数化能力，适合用 LoRA 少量样例做专项特训。训练成本低、参数量不到 1%，还能热插拔切换。',
  },
  {
    id: 'offline',
    label: '在无网环境本地运行',
    desc: '不能联网、显存有限，还要流畅推理',
    route: 'int4',
    reason:
      'INT4 量化把 7B 模型压到约 4GB 显存，配合 Ollama / llama.cpp 即可离线运行，精度损失可控，是本地部署的首选。',
  },
];

const ROUTES: Array<{
  id: RouteId;
  title: string;
  tagline: string;
  points: string;
}> = [
  {
    id: 'rag',
    title: 'RAG 检索增强',
    tagline: '开卷考试 · 知识实时更新',
    points: '更新知识库即可生效 · 可溯源引用 · 不改模型参数',
  },
  {
    id: 'lora',
    title: 'LoRA 微调',
    tagline: '专项特训 · 注入风格技能',
    points: '参数 < 1% · 训练成本低 · 可热插拔',
  },
  {
    id: 'int4',
    title: 'INT4 本地量化',
    tagline: '压缩部署 · 离线可运行',
    points: '显存 ↓ 70%+ · GGUF 格式 · 普通笔记本可跑',
  },
];

export const FineTuneLab: React.FC = () => {
  const [sizeB, setSizeB] = useState<number>(7);
  const [precision, setPrecision] = useState<PrecisionId>('int4');
  const [needId, setNeedId] = useState<NeedId>('exam');

  const precisionCfg = useMemo(
    () => PRECISIONS.find((item) => item.id === precision) ?? PRECISIONS[2],
    [precision]
  );

  const { weightsGB, overheadGB, totalGB } = useMemo(
    () => estimateVram(sizeB, precisionCfg.bits),
    [sizeB, precisionCfg.bits]
  );

  const fits8 = totalGB <= 8;
  const fits24 = totalGB <= 24;
  const verdict = fits8
    ? '普通笔记本 8G 显存即可运行'
    : fits24
      ? '消费级显卡 24G 显存可运行'
      : '需要云端算力集群';
  const barPercent = Math.min(100, (totalGB / BAR_MAX_GB) * 100);
  const barColor = fits8
    ? 'bg-gradient-to-r from-emerald-500 to-teal-500'
    : fits24
      ? 'bg-gradient-to-r from-blue-500 to-cyan-500'
      : 'bg-gradient-to-r from-amber-500 to-rose-500';

  const comparison = useMemo(
    () =>
      PRECISIONS.map((item) => {
        const est = estimateVram(sizeB, item.bits);
        return { ...item, totalGB: est.totalGB, fits8: est.totalGB <= 8 };
      }),
    [sizeB]
  );

  const need = useMemo(() => NEEDS.find((item) => item.id === needId) ?? NEEDS[0], [needId]);

  return (
    <div className="space-y-4">
      {/* 显存计算器 */}
      <div className="rounded-2xl border border-[#E6DFD3] bg-white p-5 shadow-sm">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#EFEAE1] pb-2.5">
          <span className="flex items-center gap-2 text-sm font-bold text-[#2C2825]">
            <HardDrive className="h-4 w-4 text-amber-700" />
            大模型显存占用实时计算器
          </span>
          <span className="rounded bg-[#F3EFE8] px-2 py-0.5 font-mono text-xs text-[#57534E]">
            权重 + KV Cache / 激活开销
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <div className="mb-1.5 text-sm font-bold text-[#57534E]">模型参数规模</div>
            <div className="flex flex-wrap gap-1.5">
              {MODEL_SIZES.map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={() => setSizeB(size)}
                  className={`rounded-lg border px-3 py-1.5 font-mono text-xs font-bold transition ${
                    sizeB === size
                      ? 'border-amber-400 bg-amber-50 text-amber-900 ring-2 ring-amber-300/50'
                      : 'border-[#E2DBD0] bg-white text-[#57534E] hover:bg-[#F8F7F4]'
                  }`}
                >
                  {size}B
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-1.5 text-sm font-bold text-[#57534E]">量化精度</div>
            <div className="flex flex-wrap gap-1.5">
              {PRECISIONS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setPrecision(item.id)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                    precision === item.id
                      ? 'border-blue-400 bg-blue-50 text-blue-900 ring-2 ring-blue-300/50'
                      : 'border-[#E2DBD0] bg-white text-[#57534E] hover:bg-[#F8F7F4]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* 左：显存可视化 */}
          <div className="rounded-xl border border-[#EFEAE1] bg-[#F8F7F4] p-4">
            <div className="flex items-end justify-between">
              <div>
                <span className="font-mono text-3xl font-bold text-[#2C2825]">
                  {totalGB.toFixed(1)}
                </span>
                <span className="ml-1 font-mono text-xs text-[#8C837A]">GB 显存</span>
              </div>
              <span className="rounded bg-white px-2 py-0.5 font-mono text-xs text-[#57534E]">
                {sizeB}B · {precisionCfg.short}
              </span>
            </div>

            <div className="relative mt-3 h-4 w-full overflow-hidden rounded-full bg-[#E8E2D9]">
              <div
                style={{ width: `${Math.max(barPercent, 1.5)}%` }}
                className={`h-full rounded-full transition-all duration-500 ${barColor}`}
              />
              <div className="absolute inset-y-0 left-[8%] w-px bg-[#78716C]/60" />
              <div className="absolute inset-y-0 left-[24%] w-px bg-[#78716C]/60" />
            </div>
            <div className="mt-1 flex justify-between font-mono text-[10px] text-[#A8A29A]">
              <span>0</span>
              <span>8G</span>
              <span>24G</span>
              <span>{BAR_MAX_GB}G</span>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-1.5">
              <div
                className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-sm ${
                  fits8 ? 'border-emerald-300 bg-emerald-50 text-emerald-800' : 'border-[#E2DBD0] bg-white text-[#8C837A]'
                }`}
              >
                {fits8 ? <CheckCircle2 className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5 text-rose-400" />}
                <Monitor className="h-3.5 w-3.5" />
                <span className="font-semibold">普通笔记本 8G 显存</span>
              </div>
              <div
                className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-sm ${
                  fits24 ? 'border-emerald-300 bg-emerald-50 text-emerald-800' : 'border-[#E2DBD0] bg-white text-[#8C837A]'
                }`}
              >
                {fits24 ? <CheckCircle2 className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5 text-rose-400" />}
                <Gauge className="h-3.5 w-3.5" />
                <span className="font-semibold">消费级显卡 24G</span>
              </div>
              <div className="flex items-center gap-2 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-sm text-emerald-800">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <Cloud className="h-3.5 w-3.5" />
                <span className="font-semibold">云端算力集群（多卡）</span>
              </div>
            </div>

            <p className="mt-2 text-sm leading-relaxed text-[#A8A29A]">
              权重 {weightsGB.toFixed(1)}GB + 额外开销 {overheadGB.toFixed(1)}GB（估算值，仅供教学参考）
            </p>
          </div>

          {/* 右：精度 / 速度 / 对比表 */}
          <div className="flex flex-col gap-3">
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-xl border border-[#EFEAE1] bg-white p-3">
                <div className="flex items-center gap-1.5 text-xs text-[#8C837A]">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                  精度保留率
                </div>
                <div className="mt-0.5 font-mono text-xl font-bold text-[#2C2825]">
                  {precisionCfg.retention}%
                </div>
              </div>
              <div className="rounded-xl border border-[#EFEAE1] bg-white p-3">
                <div className="flex items-center gap-1.5 text-xs text-[#8C837A]">
                  <Zap className="h-3.5 w-3.5 text-amber-600" />
                  推理速度
                </div>
                <div className="mt-0.5 font-mono text-xl font-bold text-[#2C2825]">
                  {precisionCfg.speed}
                </div>
              </div>
            </div>

            <div className="overflow-hidden rounded-xl border border-[#EFEAE1]">
              <div className="grid grid-cols-4 bg-[#F3EFE8] px-2.5 py-1.5 text-xs font-bold text-[#57534E]">
                <span>精度</span>
                <span className="text-right">显存</span>
                <span className="text-right">精度率</span>
                <span className="text-right">8G 可跑</span>
              </div>
              {comparison.map((item) => {
                const active = item.id === precision;
                return (
                  <div
                    key={item.id}
                    className={`grid grid-cols-4 items-center px-2.5 py-1.5 font-mono text-xs ${
                      active ? 'bg-amber-50 text-amber-900' : 'bg-white text-[#57534E]'
                    }`}
                  >
                    <span className="font-bold">{item.short}</span>
                    <span className="text-right">{item.totalGB.toFixed(1)}G</span>
                    <span className="text-right">{item.retention}%</span>
                    <span className={`text-right font-bold ${item.fits8 ? 'text-emerald-600' : 'text-rose-400'}`}>
                      {item.fits8 ? '✓' : '✗'}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div
          className={`mt-3 flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-sm font-semibold ${
            fits8
              ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
              : fits24
                ? 'border-blue-300 bg-blue-50 text-blue-800'
                : 'border-rose-300 bg-rose-50 text-rose-700'
          }`}
        >
          <HardDrive className="h-4 w-4 shrink-0" />
          结论：{sizeB}B · {precisionCfg.short} 约需 {totalGB.toFixed(1)}GB —— {verdict}
        </div>
      </div>

      {/* 业务场景选型诊断器 */}
      <div className="rounded-2xl border border-[#E6DFD3] bg-white p-5 shadow-sm">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#EFEAE1] pb-2.5">
          <span className="flex items-center gap-2 text-sm font-bold text-[#2C2825]">
            <Target className="h-4 w-4 text-amber-700" />
            业务场景选型诊断器
          </span>
          <span className="rounded bg-[#F3EFE8] px-2 py-0.5 font-mono text-xs text-[#57534E]">
            RAG · LoRA · INT4
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
          <div className="flex flex-col gap-2 lg:col-span-5">
            <div className="text-sm font-bold text-[#57534E]">选择你的需求</div>
            {NEEDS.map((item) => {
              const active = item.id === needId;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setNeedId(item.id)}
                  className={`rounded-xl border p-3 text-left transition ${
                    active
                      ? 'border-amber-400 bg-amber-50 ring-2 ring-amber-300/50'
                      : 'border-[#E2DBD0] bg-white hover:bg-[#F8F7F4]'
                  }`}
                >
                  <div className="text-sm font-bold text-[#2C2825]">{item.label}</div>
                  <div className="mt-0.5 text-sm leading-snug text-[#8C837A]">{item.desc}</div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col gap-2 lg:col-span-7">
            <div className="text-sm font-bold text-[#57534E]">推荐技术路线</div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {ROUTES.map((route) => {
                const recommended = route.id === need.route;
                return (
                  <div
                    key={route.id}
                    className={`flex flex-col rounded-xl border p-3 transition ${
                      recommended
                        ? 'border-emerald-400 bg-emerald-50 ring-2 ring-emerald-300/60'
                        : 'border-[#E2DBD0] bg-white opacity-70'
                    }`}
                  >
                    <div className="mb-1 flex items-center justify-between gap-1">
                      <span className="flex items-center gap-1.5 text-sm font-bold text-[#2C2825]">
                        {route.id === 'rag' && <BookOpen className="h-3.5 w-3.5 text-emerald-700" />}
                        {route.id === 'lora' && <Layers className="h-3.5 w-3.5 text-emerald-700" />}
                        {route.id === 'int4' && <Cpu className="h-3.5 w-3.5 text-emerald-700" />}
                        {route.title}
                      </span>
                      {recommended && (
                        <span className="rounded bg-emerald-600 px-1.5 py-0.5 text-[9px] font-bold text-white">
                          推荐
                        </span>
                      )}
                    </div>
                    <div className="text-sm font-semibold text-[#78716C]">{route.tagline}</div>
                    <div className="mt-1.5 text-sm leading-relaxed text-[#57534E]">{route.points}</div>
                  </div>
                );
              })}
            </div>

            <div className="rounded-xl border-l-4 border-emerald-500 bg-[#F8F7F4] px-3.5 py-2.5 text-[15px] leading-relaxed text-[#4A443F]">
              <span className="font-bold text-[#2C2825]">诊断结论：</span>
              {need.reason}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const FineTuneQuantNote: React.FC = () => {
  return (
    <article className="space-y-10">
      {/* 笔记头部信息 */}
      <header className="border-b border-[#E8E2D9] pb-6">
        <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-full bg-[#EFEAE1] px-3 py-1 font-medium text-[#57534E]">
            AI.06 · 训练与工程部署
          </span>
          <span className="rounded-full border border-[#E6DFD3] bg-white px-3 py-1 font-medium text-amber-800">
            AI原理
          </span>
          <span className="text-[#8C837A]">交互式笔记 · 约 10 分钟阅读</span>
        </div>
        <h1 className="font-serif-book text-3xl font-bold tracking-tight text-[#2C2825] sm:text-4xl">
          模型微调（LoRA）与量化：如何定制并本地部署大模型
        </h1>
        <p className="mt-3 text-base leading-relaxed text-[#645D57]">
          想让模型更懂你的业务、还能塞进自己的笔记本？<strong>LoRA</strong> 负责用极低成本注入风格与技能，
          <strong>INT4 量化</strong> 负责把庞然大物压缩到可运行，二者组合就是个人定制与本地部署的实用路线。
        </p>
      </header>

      {/* 上半部分：核心概念精讲 */}
      <section className="space-y-6">
        <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
          <div className="mb-3 flex items-center gap-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
            <Lightbulb className="h-4 w-4" />
            01 · RAG vs Fine-Tuning（微调）怎么选
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-3.5">
              <div className="mb-1 flex items-center gap-1.5 text-sm font-bold text-blue-900">
                <BookOpen className="h-3.5 w-3.5" />
                RAG = 开卷考试翻参考书
              </div>
              <p className="text-[15px] leading-relaxed text-[#4A443F]">
                适合<strong>频繁更新的事实知识</strong>。知识放在外部库里，改了立刻生效，还能给出引用来源，
                但不改变模型的表达风格与底层能力。
              </p>
            </div>
            <div className="rounded-xl border border-violet-200 bg-violet-50/60 p-3.5">
              <div className="mb-1 flex items-center gap-1.5 text-sm font-bold text-violet-900">
                <Layers className="h-3.5 w-3.5" />
                Fine-Tuning = 考前专项特训
              </div>
              <p className="text-[15px] leading-relaxed text-[#4A443F]">
                适合<strong>改变说话风格</strong>、<strong>固定输出格式</strong>或
                <strong>强化特定领域技能</strong>。能力被写进参数，推理时无需额外检索。
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
            <div className="mb-2 flex items-center gap-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
              <Layers className="h-4 w-4" />
              02 · LoRA 低秩自适应微调
            </div>
            <p className="text-[15px] leading-relaxed text-[#4A443F]">
              LoRA（Low-Rank Adaptation）<strong>冻结原模型几十亿参数不动</strong>，只在旁边外挂两个极小的低秩矩阵{' '}
              <strong>A × B</strong>，用它们的乘积作为权重增量 <strong>ΔW</strong>。
              可训练参数量<strong>不到原模型的 1%</strong>，训练完像“技能插件”一样
              <strong>随时热插拔</strong>，个人电脑也能完成微调。
            </p>
          </div>

          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
            <div className="mb-2 flex items-center gap-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
              <Cpu className="h-4 w-4" />
              03 · Quantization 模型量化
            </div>
            <p className="text-[15px] leading-relaxed text-[#4A443F]">
              就像把<strong>高清无损图片压缩成高画质 JPG</strong>：把每个参数从
              <strong>16 位浮点数（FP16）</strong>压缩为<strong>4 位整数（INT4 / GGUF 格式）</strong>，
              显存占用直接<strong>砍掉 70% 以上</strong>，让 7B / 8B 模型能在
              <strong>普通笔记本</strong>上流畅运行。
            </p>
          </div>
        </div>

        <div className="rounded-2xl border-l-4 border-amber-500 bg-[#FDFBF7] px-4 py-3 text-[15px] leading-relaxed text-[#4A443F]">
          <strong>组合拳</strong>：用 <strong>RAG</strong> 更新事实知识，用 <strong>LoRA</strong> 定制风格与技能，
          用 <strong>INT4</strong> 压缩后本地部署。三者解决的是不同层面的问题，可以叠加使用。
        </div>

        {/* SVG 原理插画 */}
        <div className="rounded-2xl border border-[#E8E2D9] bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[#2C2825]">LoRA 旁路微调 与 INT4 量化部署</h2>
            <span className="rounded-md bg-[#F3EFE8] px-2.5 py-1 font-mono text-xs text-[#645D57]">
              低秩增量 + 位宽压缩
            </span>
          </div>

          <div className="overflow-x-auto rounded-xl bg-[#FAF8F5] p-3">
            <svg
              viewBox="0 0 900 340"
              className="mx-auto w-full max-w-[900px] min-w-[760px]"
              role="img"
              aria-label="LoRA 低秩旁路微调与 INT4 量化压缩示意图"
            >
              <defs>
                <marker
                  id="ft-arrow"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#78716C" />
                </marker>
                <marker
                  id="ft-dash"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#D97706" />
                </marker>
              </defs>

              {/* 左：LoRA */}
              <rect x="14" y="14" width="430" height="312" rx="16" fill="#FDFBF7" stroke="#E8E2D9" strokeWidth="2" />
              <text x="34" y="42" fill="#5B21B6" fontSize="14" fontWeight="700">
                LoRA：冻结主干 + 训练低秩增量
              </text>

              <rect x="34" y="62" width="170" height="100" rx="12" fill="#F3EFE8" stroke="#C4BDB3" strokeWidth="2" strokeDasharray="6 4" />
              <text x="119" y="102" textAnchor="middle" fill="#57534E" fontSize="13" fontWeight="700">
                原始权重 W
              </text>
              <text x="119" y="122" textAnchor="middle" fill="#8C837A" fontSize="12">
                冻结 · 不参与训练
              </text>
              <text x="119" y="142" textAnchor="middle" fill="#A8A29A" fontSize="11.5" fontFamily="Consolas, monospace">
                d × d（几十亿参数）
              </text>

              <text x="222" y="118" textAnchor="middle" fill="#D97706" fontSize="24" fontWeight="700">
                +
              </text>

              <rect x="246" y="62" width="170" height="100" rx="12" fill="#F5F3FF" stroke="#C4B5FD" strokeWidth="2" />
              <text x="331" y="102" textAnchor="middle" fill="#5B21B6" fontSize="13" fontWeight="700">
                低秩增量 ΔW
              </text>
              <text x="331" y="122" textAnchor="middle" fill="#7C3AED" fontSize="12">
                ΔW = B × A
              </text>
              <text x="331" y="142" textAnchor="middle" fill="#8B5CF6" fontSize="11.5">
                参数量 &lt; 原模型 1%
              </text>

              <rect x="34" y="212" width="52" height="42" rx="8" fill="#FFFFFF" stroke="#D8D0C5" strokeWidth="1.5" />
              <text x="60" y="238" textAnchor="middle" fill="#3F3A36" fontSize="13" fontWeight="700">
                x
              </text>

              <line x1="86" y1="233" x2="106" y2="233" stroke="#78716C" strokeWidth="2" markerEnd="url(#ft-arrow)" />

              <rect x="110" y="212" width="92" height="42" rx="8" fill="#EFF6FF" stroke="#93C5FD" strokeWidth="1.5" />
              <text x="156" y="232" textAnchor="middle" fill="#1E40AF" fontSize="12.5" fontWeight="700">
                A
              </text>
              <text x="156" y="246" textAnchor="middle" fill="#3B82F6" fontSize="11" fontFamily="Consolas, monospace">
                d × r
              </text>

              <line x1="202" y1="233" x2="222" y2="233" stroke="#78716C" strokeWidth="2" markerEnd="url(#ft-arrow)" />

              <rect x="226" y="212" width="92" height="42" rx="8" fill="#EFF6FF" stroke="#93C5FD" strokeWidth="1.5" />
              <text x="272" y="232" textAnchor="middle" fill="#1E40AF" fontSize="12.5" fontWeight="700">
                B
              </text>
              <text x="272" y="246" textAnchor="middle" fill="#3B82F6" fontSize="11" fontFamily="Consolas, monospace">
                r × d
              </text>

              <line x1="318" y1="233" x2="344" y2="233" stroke="#78716C" strokeWidth="2" markerEnd="url(#ft-arrow)" />

              <rect x="348" y="212" width="68" height="42" rx="8" fill="#F5F3FF" stroke="#C4B5FD" strokeWidth="1.5" />
              <text x="382" y="238" textAnchor="middle" fill="#5B21B6" fontSize="12.5" fontWeight="700">
                ΔW
              </text>

              <path d="M 382 212 L 382 186 Q 382 176 372 176 L 331 176 L 331 166" fill="none" stroke="#D97706" strokeWidth="2" strokeDasharray="5 4" markerEnd="url(#ft-dash)" />
              <text x="396" y="196" fill="#B45309" fontSize="11">
                相加
              </text>

              <text x="34" y="292" fill="#8C837A" fontSize="12">
                只训练 A、B 两个小矩阵，显存与算力需求大幅下降，产物可热插拔切换。
              </text>

              {/* 右：量化 */}
              <rect x="456" y="14" width="430" height="312" rx="16" fill="#FDFBF7" stroke="#E8E2D9" strokeWidth="2" />
              <text x="476" y="42" fill="#047857" fontSize="14" fontWeight="700">
                INT4：位宽压缩，轻松装入本地显存
              </text>

              <text x="476" y="66" fill="#9F1239" fontSize="12" fontWeight="700">
                FP16 原版 · 16 bit/参数
              </text>
              <rect x="476" y="74" width="120" height="84" rx="8" fill="#FEF2F2" stroke="#FCA5A5" strokeWidth="1.5" />
              <line x1="506" y1="74" x2="506" y2="158" stroke="#FECACA" strokeWidth="1" />
              <line x1="536" y1="74" x2="536" y2="158" stroke="#FECACA" strokeWidth="1" />
              <line x1="566" y1="74" x2="566" y2="158" stroke="#FECACA" strokeWidth="1" />
              <line x1="476" y1="102" x2="596" y2="102" stroke="#FECACA" strokeWidth="1" />
              <line x1="476" y1="130" x2="596" y2="130" stroke="#FECACA" strokeWidth="1" />

              <line x1="596" y1="116" x2="632" y2="116" stroke="#78716C" strokeWidth="2" markerEnd="url(#ft-arrow)" />

              <text x="646" y="86" fill="#047857" fontSize="12" fontWeight="700">
                INT4 · 4 bit/参数
              </text>
              <rect x="646" y="94" width="68" height="56" rx="8" fill="#D1FAE5" stroke="#6EE7B7" strokeWidth="1.5" />
              <line x1="663" y1="94" x2="663" y2="150" stroke="#A7F3D0" strokeWidth="1" />
              <line x1="680" y1="94" x2="680" y2="150" stroke="#A7F3D0" strokeWidth="1" />
              <line x1="697" y1="94" x2="697" y2="150" stroke="#A7F3D0" strokeWidth="1" />
              <line x1="646" y1="113" x2="714" y2="113" stroke="#A7F3D0" strokeWidth="1" />
              <line x1="646" y1="132" x2="714" y2="132" stroke="#A7F3D0" strokeWidth="1" />

              <line x1="714" y1="122" x2="748" y2="122" stroke="#78716C" strokeWidth="2" markerEnd="url(#ft-arrow)" />

              <rect x="752" y="66" width="112" height="76" rx="6" fill="#EFF6FF" stroke="#93C5FD" strokeWidth="2" />
              <rect x="744" y="142" width="128" height="10" rx="3" fill="#CBD5E1" />
              <text x="808" y="96" textAnchor="middle" fill="#1E40AF" fontSize="12" fontWeight="700">
                笔记本 GPU
              </text>
              <text x="808" y="114" textAnchor="middle" fill="#3B82F6" fontSize="11.5">
                8G 显存
              </text>
              <text x="808" y="130" textAnchor="middle" fill="#059669" fontSize="11.5" fontWeight="700">
                7B INT4 可跑
              </text>

              <text x="476" y="196" fill="#3F3A36" fontSize="12.5" fontWeight="700">
                7B 模型显存：14GB → 3.5GB（↓ 75%）
              </text>

              <text x="476" y="228" fill="#8C837A" fontSize="11.5">
                FP16
              </text>
              <rect x="524" y="217" width="270" height="15" rx="7" fill="#FCA5A5" />
              <text x="804" y="229" fill="#B91C1C" fontSize="11.5" fontWeight="700">
                14GB
              </text>

              <text x="476" y="256" fill="#8C837A" fontSize="11.5">
                INT4
              </text>
              <rect x="524" y="245" width="68" height="15" rx="7" fill="#34D399" />
              <text x="602" y="257" fill="#047857" fontSize="11.5" fontWeight="700">
                3.5GB
              </text>

              <rect x="476" y="282" width="390" height="24" rx="12" fill="#ECFDF5" stroke="#6EE7B7" strokeWidth="1" />
              <text x="671" y="298" textAnchor="middle" fill="#047857" fontSize="11.5" fontWeight="700">
                GGUF 格式 · Ollama / llama.cpp 可直接加载
              </text>
            </svg>
          </div>
        </div>
      </section>

      {/* 下半部分：显存计算器与模型定制方案模拟器 */}
      <section className="space-y-4">
        <div className="flex items-center gap-2 border-t border-[#E8E2D9] pt-8">
          <Sparkles className="h-5 w-5 text-amber-700" />
          <h2 className="font-serif-book text-2xl font-bold text-[#2C2825]">
            显存计算器与模型定制方案模拟器
          </h2>
        </div>
        <FineTuneLab />
      </section>
    </article>
  );
};
