import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Code2,
  Cpu,
  Flame,
  Layers,
  Lightbulb,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  StepForward,
} from 'lucide-react';

interface CandidateLogit {
  token: string;
  tokenId: number;
  logit: number;
}

interface GenerationStepConfig {
  /** 对前面各词的注意力关注权重 (0 ~ 1)，长度可自动匹配/兜底 */
  attentionFocus: Record<string, number>;
  candidates: CandidateLogit[];
  note: string;
}

interface PresetPrompt {
  id: string;
  label: string;
  initialTokens: Array<{ token: string; tokenId: number }>;
  steps: GenerationStepConfig[];
}

const PRESET_PROMPTS: PresetPrompt[] = [
  {
    id: 'ai-core',
    label: '人工智能的核心在于___',
    initialTokens: [
      { token: '人工', tokenId: 18492 },
      { token: '智能', tokenId: 23015 },
      { token: '的', tokenId: 1024 },
      { token: '核心', tokenId: 45102 },
      { token: '在于', tokenId: 31908 },
    ],
    steps: [
      {
        attentionFocus: { 人工: 0.55, 智能: 0.85, 的: 0.12, 核心: 0.94, 在于: 0.78 },
        candidates: [
          { token: '让', tokenId: 12901, logit: 4.8 },
          { token: '模拟', tokenId: 58320, logit: 3.9 },
          { token: '理解', tokenId: 44219, logit: 3.1 },
          { token: '数据', tokenId: 27411, logit: 2.2 },
        ],
        note: '模型重点关注“核心”“智能”与“在于”，预测接下来的动词引导词。',
      },
      {
        attentionFocus: { 人工: 0.42, 智能: 0.72, 核心: 0.65, 在于: 0.55, 让: 0.91 },
        candidates: [
          { token: '机器', tokenId: 39104, logit: 5.1 },
          { token: '算法', tokenId: 61203, logit: 3.6 },
          { token: '计算机', tokenId: 48290, logit: 3.2 },
          { token: '系统', tokenId: 29841, logit: 2.4 },
        ],
        note: '结合“人工智能”与新生成的“让”，高概率锁定主语“机器”。',
      },
      {
        attentionFocus: { 智能: 0.68, 让: 0.75, 机器: 0.95 },
        candidates: [
          { token: '具备', tokenId: 51209, logit: 4.7 },
          { token: '拥有', tokenId: 33108, logit: 4.1 },
          { token: '学会', tokenId: 28940, logit: 3.4 },
          { token: '实现', tokenId: 19402, logit: 2.5 },
        ],
        note: '注意力集中在“机器”上，预测谓语动词“具备”。',
      },
      {
        attentionFocus: { 人工: 0.45, 智能: 0.88, 机器: 0.74, 具备: 0.92 },
        candidates: [
          { token: '学习', tokenId: 21048, logit: 4.9 },
          { token: '思考', tokenId: 49201, logit: 3.8 },
          { token: '感知', tokenId: 67210, logit: 3.0 },
          { token: '推理', tokenId: 55102, logit: 2.6 },
        ],
        note: '“智能”与“具备”共同激活了“学习”等认知能力词元。',
      },
      {
        attentionFocus: { 具备: 0.62, 学习: 0.93 },
        candidates: [
          { token: '与', tokenId: 1108, logit: 4.5 },
          { token: '和', tokenId: 1092, logit: 4.1 },
          { token: '的', tokenId: 1024, logit: 2.9 },
          { token: '以及', tokenId: 15820, logit: 2.3 },
        ],
        note: '在“学习”之后，模型倾向于用并列连词引出另一项核心能力。',
      },
      {
        attentionFocus: { 智能: 0.76, 学习: 0.89, 与: 0.82 },
        candidates: [
          { token: '推理', tokenId: 55102, logit: 5.0 },
          { token: '决策', tokenId: 41092, logit: 3.9 },
          { token: '泛化', tokenId: 78210, logit: 2.8 },
          { token: '创造', tokenId: 36104, logit: 2.1 },
        ],
        note: '与前文的“学习”形成经典搭配，预测“推理”。',
      },
      {
        attentionFocus: { 具备: 0.85, 学习: 0.74, 推理: 0.91 },
        candidates: [
          { token: '能力', tokenId: 19842, logit: 5.4 },
          { token: '的', tokenId: 1024, logit: 2.8 },
          { token: '机制', tokenId: 44109, logit: 2.2 },
          { token: '潜力', tokenId: 59012, logit: 1.7 },
        ],
        note: '“具备 + 学习与推理”强烈收束到名词“能力”。',
      },
      {
        attentionFocus: { 核心: 0.55, 具备: 0.65, 能力: 0.94 },
        candidates: [
          { token: '。', tokenId: 511, logit: 5.6 },
          { token: '！', tokenId: 512, logit: 2.4 },
          { token: '，', tokenId: 510, logit: 2.1 },
          { token: '的', tokenId: 1024, logit: 1.2 },
        ],
        note: '语义完整，句末标点符号“。”成为压倒性最高概率 Token。',
      },
    ],
  },
  {
    id: 'quicksort-complexity',
    label: '快速排序的时间复杂度是___',
    initialTokens: [
      { token: '快速', tokenId: 34012 },
      { token: '排序', tokenId: 48120 },
      { token: '的', tokenId: 1024 },
      { token: '时间', tokenId: 19044 },
      { token: '复杂度', tokenId: 62019 },
      { token: '是', tokenId: 1031 },
    ],
    steps: [
      {
        attentionFocus: { 快速: 0.88, 排序: 0.86, 时间: 0.79, 复杂度: 0.95, 是: 0.68 },
        candidates: [
          { token: 'O', tokenId: 46, logit: 5.2 },
          { token: '平均', tokenId: 31029, logit: 3.4 },
          { token: '最坏', tokenId: 52910, logit: 2.3 },
          { token: '线性', tokenId: 41902, logit: 1.2 },
        ],
        note: '“时间复杂度”高度激活大 O 记号，模型准备输出复杂度表达式。',
      },
      {
        attentionFocus: { 复杂度: 0.72, 是: 0.45, O: 0.96 },
        candidates: [
          { token: '(', tokenId: 7, logit: 5.8 },
          { token: '（', tokenId: 520, logit: 2.7 },
          { token: '为', tokenId: 1420, logit: 1.5 },
          { token: '[', tokenId: 58, logit: 0.9 },
        ],
        note: '紧跟在大写字母 O 之后，左括号 “(” 几乎独占概率分布。',
      },
      {
        attentionFocus: { 快速: 0.84, 排序: 0.85, O: 0.76, '(': 0.91 },
        candidates: [
          { token: 'n', tokenId: 77, logit: 5.1 },
          { token: 'n²', tokenId: 88210, logit: 2.9 },
          { token: '1', tokenId: 16, logit: 1.4 },
          { token: 'k', tokenId: 74, logit: 1.1 },
        ],
        note: '回溯“快速排序”，平均时间复杂度以规模因子 n 开头。',
      },
      {
        attentionFocus: { 快速: 0.91, 排序: 0.88, O: 0.65, n: 0.94 },
        candidates: [
          { token: 'log', tokenId: 15620, logit: 5.3 },
          { token: ')', tokenId: 8, logit: 2.5 },
          { token: '+', tokenId: 10, logit: 1.3 },
          { token: '*', tokenId: 9, logit: 1.1 },
        ],
        note: '因为是分治递归算法，“快速排序 + n”强关联到“log”。',
      },
      {
        attentionFocus: { n: 0.82, log: 0.96 },
        candidates: [
          { token: 'n', tokenId: 77, logit: 5.5 },
          { token: '2', tokenId: 17, logit: 2.3 },
          { token: 'k', tokenId: 74, logit: 1.2 },
          { token: 'm', tokenId: 76, logit: 0.9 },
        ],
        note: '在“n log”之后，自然补全对数自变量“n”。',
      },
      {
        attentionFocus: { '(': 0.89, n: 0.75, log: 0.78 },
        candidates: [
          { token: ')', tokenId: 8, logit: 5.9 },
          { token: '）', tokenId: 521, logit: 2.1 },
          { token: ']', tokenId: 60, logit: 0.8 },
          { token: ' ', tokenId: 220, logit: 0.7 },
        ],
        note: '括号匹配检测触发，高概率生成右括号 “)”。',
      },
      {
        attentionFocus: { 复杂度: 0.7, ')': 0.92 },
        candidates: [
          { token: '。', tokenId: 511, logit: 5.4 },
          { token: '，', tokenId: 510, logit: 3.1 },
          { token: '！', tokenId: 512, logit: 1.5 },
          { token: ' ', tokenId: 220, logit: 1.2 },
        ],
        note: '表达式 O(n log n) 闭合完成，预测句号 “。” 结束输出。',
      },
    ],
  },
];

function computeSoftmaxProbabilities(
  candidates: CandidateLogit[],
  temperature: number
): Array<CandidateLogit & { prob: number }> {
  if (temperature <= 0.01) {
    let maxIdx = 0;
    for (let i = 1; i < candidates.length; i++) {
      if (candidates[i].logit > candidates[maxIdx].logit) {
        maxIdx = i;
      }
    }
    return candidates.map((c, idx) => ({
      ...c,
      prob: idx === maxIdx ? 1 : 0,
    }));
  }

  const scaled = candidates.map((c) => c.logit / temperature);
  const maxLogit = Math.max(...scaled);
  const exps = scaled.map((v) => Math.exp(v - maxLogit));
  const sum = exps.reduce((acc, v) => acc + v, 0);

  return candidates.map((c, idx) => ({
    ...c,
    prob: exps[idx] / sum,
  }));
}

function sampleFromProbs(
  probs: Array<CandidateLogit & { prob: number }>,
  temperature: number
): CandidateLogit & { prob: number } {
  if (temperature <= 0.01) {
    return probs.reduce((best, cur) => (cur.prob > best.prob ? cur : best), probs[0]);
  }
  const r = Math.random();
  let cumulative = 0;
  for (const item of probs) {
    cumulative += item.prob;
    if (r <= cumulative) {
      return item;
    }
  }
  return probs[probs.length - 1];
}

export const NextTokenLab: React.FC = () => {
  const [presetId, setPresetId] = useState<string>(PRESET_PROMPTS[0].id);
  const preset = useMemo(
    () => PRESET_PROMPTS.find((p) => p.id === presetId) ?? PRESET_PROMPTS[0],
    [presetId]
  );

  const [temperature, setTemperature] = useState<number>(0.6);
  const [generatedTokens, setGeneratedTokens] = useState<Array<{ token: string; tokenId: number }>>(
    []
  );
  const [lastSampled, setLastSampled] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);

  const currentStepIdx = generatedTokens.length;
  const isFinished = currentStepIdx >= preset.steps.length;
  const activeStepConfig = !isFinished ? preset.steps[currentStepIdx] : null;

  const allTokens = useMemo(
    () => [...preset.initialTokens, ...generatedTokens],
    [preset.initialTokens, generatedTokens]
  );

  const candidateProbs = useMemo(() => {
    if (!activeStepConfig) return [];
    return computeSoftmaxProbabilities(activeStepConfig.candidates, temperature);
  }, [activeStepConfig, temperature]);

  const handleSelectPreset = (id: string) => {
    setIsPlaying(false);
    setPresetId(id);
    setGeneratedTokens([]);
    setLastSampled(null);
  };

  const handleReset = useCallback(() => {
    setIsPlaying(false);
    setGeneratedTokens([]);
    setLastSampled(null);
  }, []);

  const handleStep = useCallback(() => {
    if (currentStepIdx >= preset.steps.length) {
      setIsPlaying(false);
      return;
    }
    const stepCfg = preset.steps[currentStepIdx];
    const probs = computeSoftmaxProbabilities(stepCfg.candidates, temperature);
    const chosen = sampleFromProbs(probs, temperature);

    setLastSampled(chosen.token);
    setGeneratedTokens((prev) => [...prev, { token: chosen.token, tokenId: chosen.tokenId }]);

    if (currentStepIdx + 1 >= preset.steps.length) {
      setIsPlaying(false);
    }
  }, [currentStepIdx, preset.steps, temperature]);

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      handleStep();
    }, 1050);
    return () => window.clearInterval(timer);
  }, [isPlaying, handleStep]);

  const togglePlay = () => {
    if (isFinished) {
      setGeneratedTokens([]);
      setLastSampled(null);
      setIsPlaying(true);
    } else {
      setIsPlaying((prev) => !prev);
    }
  };

  // 计算注意力连线坐标（基于当前所有 Token 数量均匀排布在 SVG 视口中）
  const svgWidth = 520;
  const tokenCount = allTokens.length;
  const targetX = svgWidth - 44;

  return (
    <div className="space-y-4">
      {/* 顶部控制栏：预设句选择 + Temperature 滑块 + 步进按钮 */}
      <div className="flex flex-col gap-4 rounded-2xl border border-[#E6DFD3] bg-[#FDFBF7] p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-[#78716C]">预设输入句：</span>
            {PRESET_PROMPTS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectPreset(item.id)}
                className={`rounded-full px-3.5 py-1 text-xs font-semibold transition ${
                  presetId === item.id
                    ? 'bg-[#2C2825] text-[#FAF8F5] shadow-2xs'
                    : 'border border-[#D8D0C5] bg-white text-[#57534E] hover:bg-[#F3EFE8]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleStep}
              disabled={isFinished}
              className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <StepForward className="h-3.5 w-3.5" />
              单步生成下一个 Token
            </button>
            <button
              type="button"
              onClick={togglePlay}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700"
            >
              {isPlaying ? (
                <>
                  <Pause className="h-3.5 w-3.5" />
                  暂停接龙
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" />
                  {isFinished ? '重新接龙' : '自动接龙'}
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1 rounded-lg bg-[#F3EFE8] px-2.5 py-1.5 text-xs font-semibold text-[#3F3A36] transition hover:bg-[#E7E0D5]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              重置
            </button>
          </div>
        </div>

        {/* Temperature 滑块 */}
        <div className="flex flex-col gap-2 border-t border-[#EFEAE1] pt-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Flame className="h-4 w-4 text-amber-600" />
            <span className="text-sm font-bold text-[#2C2825]">
              Temperature（温度参数）:
            </span>
            <span className="rounded-md bg-amber-100 px-2 py-0.5 font-mono text-xs font-bold text-amber-900">
              {temperature.toFixed(1)}
            </span>
            <span className="text-sm text-[#78716C]">
              {temperature <= 0.1
                ? '（极度确定：每次只选最高概率词）'
                : temperature <= 0.7
                  ? '（均衡采样：兼顾准确与自然）'
                  : '（高创造性：小概率词也有机会被选中）'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="font-mono text-xs text-[#8C837A]">0.0</span>
            <input
              type="range"
              min="0"
              max="1.2"
              step="0.1"
              value={temperature}
              onChange={(e) => setTemperature(parseFloat(e.target.value))}
              className="h-1.5 w-44 cursor-pointer accent-amber-700"
            />
            <span className="font-mono text-xs text-[#8C837A]">1.2</span>
          </div>
        </div>
      </div>

      {/* 主体两栏：左侧输入序列与注意力连线 + 右侧候选词概率柱状图 */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* 左侧：输入序列 + 注意力连线 */}
        <div className="flex flex-col gap-4 rounded-2xl border border-[#E6DFD3] bg-white p-5 shadow-sm lg:col-span-7">
          <div className="flex items-center justify-between border-b border-[#EFEAE1] pb-2.5">
            <span className="text-sm font-bold text-[#2C2825]">
              1. 当前上下文序列 & Self-Attention 注意力权重
            </span>
            <span className="rounded bg-[#F3EFE8] px-2 py-0.5 font-mono text-xs text-[#57534E]">
              步数: {currentStepIdx} / {preset.steps.length}
            </span>
          </div>

          {/* 完整拼接句预览 */}
          <div className="rounded-xl bg-[#F8F7F4] px-4 py-3 text-base font-medium tracking-wide text-[#2C2825]">
            <span>{preset.initialTokens.map((t) => t.token).join('')}</span>
            <span className="font-bold text-amber-700">
              {generatedTokens.map((t) => t.token).join('')}
            </span>
            {!isFinished && (
              <span className="ml-1 inline-block animate-pulse rounded bg-amber-200/80 px-1.5 py-0.5 font-mono text-xs font-bold text-amber-900">
                [预测中 ?]
              </span>
            )}
          </div>

          {/* 注意力弧线 SVG + Token 卡片 */}
          <div className="rounded-xl border border-[#EFEAE1] bg-[#FDFBF7] p-3">
            <div className="mb-1 flex items-center justify-between text-xs text-[#78716C]">
              <span>注意力弧线越粗、越亮，代表预测下一个词时对前面该词的关注度越高</span>
              {lastSampled && (
                <span className="rounded bg-emerald-100 px-2 py-0.5 font-mono font-semibold text-emerald-800">
                  上一步采样: "{lastSampled}"
                </span>
              )}
            </div>

            {/* 注意力弧线图 */}
            <svg viewBox={`0 0 ${svgWidth} 96`} className="w-full overflow-visible">
              {!isFinished &&
                activeStepConfig &&
                allTokens.map((t, idx) => {
                  const weight = activeStepConfig.attentionFocus[t.token] ?? 0.25;
                  const startX =
                    tokenCount === 1
                      ? 40
                      : 28 + (idx / Math.max(tokenCount, 1)) * (svgWidth - 110);
                  const midX = (startX + targetX) / 2;
                  const curveHeight = 82 - Math.min(idx * 3, 24);
                  return (
                    <path
                      key={`${idx}-${t.token}`}
                      d={`M ${startX} 86 Q ${midX} ${Math.max(10, 86 - curveHeight)} ${targetX} 86`}
                      fill="none"
                      stroke={weight >= 0.75 ? '#d97706' : '#3b82f6'}
                      strokeWidth={Math.max(1, weight * 4.5)}
                      strokeOpacity={Math.max(0.15, weight * 0.9)}
                      strokeLinecap="round"
                    />
                  );
                })}
              {!isFinished && (
                <circle cx={targetX} cy={86} r={5} fill="#d97706" />
              )}
            </svg>

            {/* Token ID 序列卡片 */}
            <div className="mt-1 flex flex-wrap items-center gap-2">
              {allTokens.map((t, idx) => {
                const isGenerated = idx >= preset.initialTokens.length;
                const weight = activeStepConfig?.attentionFocus[t.token] ?? 0.2;
                const isHighAttention = !isFinished && weight >= 0.75;

                return (
                  <div
                    key={`${idx}-${t.token}`}
                    className={`flex flex-col items-center rounded-xl border px-2.5 py-1.5 transition-all ${
                      isHighAttention
                        ? 'border-amber-400 bg-amber-50 shadow-xs ring-2 ring-amber-300/60'
                        : isGenerated
                          ? 'border-emerald-300 bg-emerald-50'
                          : 'border-[#E2DBD0] bg-white'
                    }`}
                  >
                    <span className="text-sm font-bold text-[#2C2825]">{t.token}</span>
                    <span className="font-mono text-[10px] text-[#8C837A]">#{t.tokenId}</span>
                    {!isFinished && (
                      <span
                        className={`mt-0.5 font-mono text-[10px] font-semibold ${
                          isHighAttention ? 'text-amber-700' : 'text-slate-400'
                        }`}
                      >
                        attn {(weight * 100).toFixed(0)}%
                      </span>
                    )}
                  </div>
                );
              })}

              {!isFinished && (
                <div className="flex flex-col items-center rounded-xl border-2 border-dashed border-amber-500 bg-amber-50/70 px-3 py-1.5">
                  <span className="font-mono text-sm font-bold text-amber-800">?</span>
                  <span className="font-mono text-[10px] text-amber-700">待预测</span>
                </div>
              )}
            </div>
          </div>

          {/* 步骤解释 */}
          <div className="flex min-h-[46px] items-center rounded-lg border-l-4 border-amber-600 bg-[#F8F7F4] px-3.5 py-2 text-sm leading-relaxed text-[#3F3A36] sm:text-sm">
            {isFinished
              ? '自回归接龙完成！模型已经根据前文逐个预测并拼接出了完整语句。你可以调整 Temperature 后点击“重新接龙”观察不同采样结果。'
              : activeStepConfig?.note}
          </div>
        </div>

        {/* 右侧：Softmax 候选词概率分布柱状图 */}
        <div className="flex flex-col gap-3 rounded-2xl border border-[#E6DFD3] bg-white p-5 shadow-sm lg:col-span-5">
          <div className="flex items-center justify-between border-b border-[#EFEAE1] pb-2.5">
            <span className="text-sm font-bold text-[#2C2825]">
              2. 词表概率分布 (Softmax)
            </span>
            <span className="font-mono text-xs text-amber-800">
              T = {temperature.toFixed(1)}
            </span>
          </div>

          {isFinished ? (
            <div className="flex flex-1 flex-col items-center justify-center rounded-xl bg-[#F8F7F4] p-6 text-center">
              <Sparkles className="mb-2 h-7 w-7 text-emerald-600" />
              <p className="text-sm font-bold text-[#2C2825]">本轮序列生成已完成</p>
              <p className="mt-1 text-sm text-[#78716C]">
                点击上方“重置”或“重新接龙”可再次体验不同 Temperature 下的概率采样。
              </p>
            </div>
          ) : (
            <div className="flex flex-1 flex-col justify-center gap-3.5 rounded-xl bg-[#F8F7F4] p-4">
              {candidateProbs.map((item, idx) => {
                const pct = Math.round(item.prob * 1000) / 10;
                const isTop = idx === 0;
                return (
                  <div key={item.token} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex min-w-[44px] items-center justify-center rounded-md border border-[#DFD8CE] bg-white px-2 py-0.5 font-mono font-bold text-[#2C2825]">
                          {item.token === ' ' ? '␣' : item.token}
                        </span>
                        <span className="font-mono text-xs text-[#8C837A]">
                          ID: {item.tokenId} · logit {item.logit.toFixed(1)}
                        </span>
                      </div>
                      <span
                        className={`font-mono font-bold ${
                          isTop ? 'text-amber-700' : 'text-[#57534E]'
                        }`}
                      >
                        {pct.toFixed(1)}%
                      </span>
                    </div>

                    <div className="h-3.5 w-full overflow-hidden rounded-full bg-[#E8E2D9]">
                      <div
                        style={{ width: `${Math.max(pct, 1.5)}%` }}
                        className={`h-full rounded-full transition-all duration-300 ${
                          isTop ? 'bg-amber-600' : 'bg-blue-500'
                        }`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="rounded-xl bg-[#F8F7F4] p-3 text-sm leading-relaxed text-[#57534E]">
            <div className="mb-1 flex items-center gap-1.5 font-semibold text-[#2C2825]">
              <Lightbulb className="h-3.5 w-3.5 text-amber-600" />
              试着拖动 Temperature 滑块
            </div>
            当 <strong>T = 0.0</strong> 时，最高概率候选词直接占据 <strong>100%</strong>；调高至{' '}
            <strong>1.0 ~ 1.2</strong> 时，概率分布变得平缓，原本排在后面的小概率词也有机会被采样选中。
          </div>
        </div>
      </div>
    </div>
  );
};

export const LlmPrincipleNote: React.FC = () => {
  return (
    <article className="space-y-10">
      {/* 笔记头部信息 */}
      <header className="border-b border-[#E8E2D9] pb-6">
        <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-full bg-[#EFEAE1] px-3 py-1 font-medium text-[#57534E]">
            AI.01 · 模型底层原理
          </span>
          <span className="rounded-full border border-[#E6DFD3] bg-white px-3 py-1 font-medium text-amber-800">
            AI原理
          </span>
          <span className="text-[#8C837A]">交互式笔记 · 约 10 分钟阅读</span>
        </div>
        <h1 className="font-serif-book text-3xl font-bold tracking-tight text-[#2C2825] sm:text-4xl">
          LLM 大语言模型：机器如何“理解”并接龙文字
        </h1>
        <p className="mt-3 text-base leading-relaxed text-[#645D57]">
          大语言模型（Large Language Model）看似能与人类流畅对话，但它的底层既没有人类意识，也不直接认识汉字。它本质上是一个基于{' '}
          <strong>Next-Token Prediction（自回归逐字预测）</strong> 的超大规模概率计算引擎。
        </p>
      </header>

      {/* 上半部分：核心概念精讲 + 扁平矢量 SVG 架构插画 */}
      <section className="space-y-6">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
            <div className="mb-2 flex items-center gap-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
              <Code2 className="h-4 w-4" />
              01 · 一切皆 Token（词元切分）
            </div>
            <p className="text-[15px] leading-relaxed text-[#4A443F]">
              神经网络只能做数学运算，不直接认识汉字或英文单词。输入文本必须先经过{' '}
              <strong>Tokenizer（分词器）</strong> 切分为高频片段并映射成数字编号（
              <strong>Token ID</strong>），再查表转化为高维空间中的{' '}
              <strong>Embedding（词向量）</strong>——语义相近的词在向量空间里距离也更近。
            </p>
          </div>

          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
            <div className="mb-2 flex items-center gap-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
              <Layers className="h-4 w-4" />
              02 · Transformer 与自注意力机制（Self-Attention）
            </div>
            <p className="text-[15px] leading-relaxed text-[#4A443F]">
              模型如何理解“苹果手机”和“吃苹果”的区别？核心在于{' '}
              <strong>Self-Attention（自注意力机制）</strong>，即{' '}
              <strong>Attention(Q, K, V) = softmax(QKᵀ / √d) · V</strong>。它动态计算句中任意两个词之间的{' '}
              <strong>关联权重</strong>，让每个词都能吸收上下文语义，从而解决{' '}
              <strong>一词多义</strong> 与 <strong>长距离依赖</strong> 问题。
            </p>
          </div>

          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
            <div className="mb-2 flex items-center gap-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
              <Cpu className="h-4 w-4" />
              03 · Next-Token Prediction（自回归逐字预测）
            </div>
            <p className="text-[15px] leading-relaxed text-[#4A443F]">
              大模型回答问题的本质是“文字接龙”：根据当前前文，通过 <strong>Softmax</strong>{' '}
              计算出整个词表中每个词的 <strong>概率分布</strong>，每次只挑出{' '}
              <strong>下一个最可能的 Token</strong>，将其 <strong>拼回输入序列末尾</strong>{' '}
              后再预测下一个，如此循环往复直到输出结束符。
            </p>
          </div>

          <div className="rounded-2xl border border-[#E8E2D9] bg-[#FDFBF7] p-5">
            <div className="mb-2 flex items-center gap-2 text-sm font-bold tracking-wider text-amber-800 uppercase">
              <Sparkles className="h-4 w-4" />
              04 · 训练三阶段简述
            </div>
            <p className="text-[15px] leading-relaxed text-[#4A443F]">
              一个好用的大模型通常经历三步进化：
              <strong>预训练（Pre-training，海量语料学知识）</strong> →{' '}
              <strong>指令微调（SFT，学会听懂人话与对话格式）</strong> →{' '}
              <strong>人类反馈强化学习（RLHF，对齐价值观与安全性）</strong>。
            </p>
          </div>
        </div>

        {/* 扁平矢量 SVG 架构插画 */}
        <div className="rounded-2xl border border-[#E8E2D9] bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[#2C2825]">
              LLM 自回归推理全流程架构图
            </h2>
            <span className="rounded-md bg-[#F3EFE8] px-2.5 py-1 font-mono text-xs text-[#645D57]">
              输入文本 → Token ID → Embedding → Attention → Softmax → 采样循环
            </span>
          </div>

          <div className="overflow-x-auto rounded-xl bg-[#FAF8F5] p-3">
            <svg
              viewBox="0 0 920 230"
              className="w-full min-w-[720px]"
              role="img"
              aria-label="LLM 神经网络自回归推理流程图"
            >
              <defs>
                <marker
                  id="llm-arrow"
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
                  id="llm-loop-arrow"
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

              {/* 1. 输入文本 */}
              <rect x="16" y="42" width="116" height="72" rx="12" fill="#FFFFFF" stroke="#D8D0C5" strokeWidth="2" />
              <text x="74" y="70" textAnchor="middle" fill="#2C2825" fontSize="14" fontWeight="700">
                输入文本
              </text>
              <text x="74" y="92" textAnchor="middle" fill="#78716C" fontSize="12.5">
                “人工智能...”
              </text>

              <line x1="132" y1="78" x2="158" y2="78" stroke="#78716C" strokeWidth="2" markerEnd="url(#llm-arrow)" />

              {/* 2. Tokenizer */}
              <rect x="162" y="42" width="128" height="72" rx="12" fill="#EFF6FF" stroke="#93C5FD" strokeWidth="2" />
              <text x="226" y="68" textAnchor="middle" fill="#1E40AF" fontSize="14" fontWeight="700">
                Tokenizer
              </text>
              <text x="226" y="88" textAnchor="middle" fill="#3B82F6" fontSize="12.5" fontFamily="Consolas, monospace">
                [18492, 23015]
              </text>
              <text x="226" y="103" textAnchor="middle" fill="#64748B" fontSize="12">
                切分为 Token ID
              </text>

              <line x1="290" y1="78" x2="316" y2="78" stroke="#78716C" strokeWidth="2" markerEnd="url(#llm-arrow)" />

              {/* 3. Embedding */}
              <rect x="320" y="42" width="128" height="72" rx="12" fill="#F5F3FF" stroke="#C4B5FD" strokeWidth="2" />
              <text x="384" y="68" textAnchor="middle" fill="#5B21B6" fontSize="14" fontWeight="700">
                Embedding
              </text>
              <text x="384" y="88" textAnchor="middle" fill="#7C3AED" fontSize="12.5" fontFamily="Consolas, monospace">
                [0.12, -0.84...]
              </text>
              <text x="384" y="103" textAnchor="middle" fill="#64748B" fontSize="12">
                高维词向量化
              </text>

              <line x1="448" y1="78" x2="474" y2="78" stroke="#78716C" strokeWidth="2" markerEnd="url(#llm-arrow)" />

              {/* 4. 多层 Transformer Attention */}
              <rect x="478" y="34" width="146" height="88" rx="12" fill="#FFFBEB" stroke="#FCD34D" strokeWidth="2" />
              <text x="551" y="62" textAnchor="middle" fill="#92400E" fontSize="14" fontWeight="700">
                Transformer 层
              </text>
              <text x="551" y="82" textAnchor="middle" fill="#B45309" fontSize="12.5">
                Self-Attention 计算
              </text>
              <text x="551" y="100" textAnchor="middle" fill="#78716C" fontSize="12">
                捕捉上下文关联权重
              </text>

              <line x1="624" y1="78" x2="650" y2="78" stroke="#78716C" strokeWidth="2" markerEnd="url(#llm-arrow)" />

              {/* 5. Softmax 概率分布 */}
              <rect x="654" y="42" width="120" height="72" rx="12" fill="#ECFDF5" stroke="#6EE7B7" strokeWidth="2" />
              <text x="714" y="68" textAnchor="middle" fill="#065F46" fontSize="14" fontWeight="700">
                Softmax
              </text>
              <text x="714" y="88" textAnchor="middle" fill="#059669" fontSize="12.5">
                输出词表概率分布
              </text>

              <line x1="774" y1="78" x2="800" y2="78" stroke="#78716C" strokeWidth="2" markerEnd="url(#llm-arrow)" />

              {/* 6. 采样出下一个 Token */}
              <rect x="804" y="42" width="102" height="72" rx="12" fill="#FEF3C7" stroke="#F59E0B" strokeWidth="2.2" />
              <text x="855" y="68" textAnchor="middle" fill="#92400E" fontSize="13.5" fontWeight="700">
                采样新 Token
              </text>
              <text x="855" y="90" textAnchor="middle" fill="#B45309" fontSize="12.5" fontFamily="Consolas, monospace">
                “让”
              </text>

              {/* 自回归反馈回路 */}
              <path
                d="M 855 114 L 855 178 Q 855 192 840 192 L 88 192 Q 74 192 74 178 L 74 120"
                fill="none"
                stroke="#D97706"
                strokeWidth="2.5"
                strokeDasharray="6 4"
                markerEnd="url(#llm-loop-arrow)"
              />
              <rect x="330" y="177" width="268" height="28" rx="14" fill="#FFFBEB" stroke="#F59E0B" strokeWidth="1.5" />
              <text x="464" y="195" textAnchor="middle" fill="#B45309" fontSize="13" fontWeight="700">
                自回归循环：将新 Token 拼回输入末尾，预测下一词
              </text>
            </svg>
          </div>
        </div>
      </section>

      {/* 下半部分：Next-Token 自回归接龙实验室 */}
      <section className="space-y-4">
        <div className="flex items-center gap-2 border-t border-[#E8E2D9] pt-8">
          <Sparkles className="h-5 w-5 text-amber-700" />
          <h2 className="font-serif-book text-2xl font-bold text-[#2C2825]">
            Next-Token 自回归接龙实验室
          </h2>
        </div>
        <NextTokenLab />
      </section>
    </article>
  );
};
