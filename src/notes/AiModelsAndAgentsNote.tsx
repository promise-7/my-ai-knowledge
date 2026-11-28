import React, { useMemo, useState } from 'react';

type BrandIcon = React.FC<{ className?: string }>;
type Group = 'llm' | 'agent';

const ClaudeIcon: BrandIcon = ({ className = 'h-7 w-7 shrink-0' }) => (
  <svg viewBox="0 0 28 28" className={className} aria-hidden="true">
    <g stroke="#D97757" strokeWidth="2.6" strokeLinecap="round" fill="none">
      <path d="M14 3v22M5 8l18 12M5 20l18-12" />
    </g>
    <circle cx="14" cy="14" r="2.3" fill="#D97757" />
  </svg>
);

const OpenAIIcon: BrandIcon = ({ className = 'h-7 w-7 shrink-0' }) => (
  <svg viewBox="0 0 28 28" className={className} aria-hidden="true">
    <path d="M14 2.5 23.2 7.8v10.4L14 23.5 4.8 18.2V7.8z" fill="none" stroke="#10A37F" strokeWidth="1.8" />
    <path
      d="M10.6 10.2c2-2.3 5.3-2.1 6.7.2 1.4 2.2.4 5-2 6.1M17.4 17.8c-2 2.3-5.3 2.1-6.7-.2-1.4-2.2-.4-5 2-6.1"
      fill="none"
      stroke="#10A37F"
      strokeWidth="2"
      strokeLinecap="round"
    />
  </svg>
);

const GeminiIcon: BrandIcon = ({ className = 'h-7 w-7 shrink-0' }) => (
  <svg viewBox="0 0 28 28" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="gemini-gradient" x1="0" y1="0" x2="1" y2="1">
        <stop stopColor="#4285F4" />
        <stop offset="0.55" stopColor="#8E6FE8" />
        <stop offset="1" stopColor="#C064D8" />
      </linearGradient>
    </defs>
    <path
      d="M14 2c.7 6.9 5.1 11.3 12 12-6.9.7-11.3 5.1-12 12-.7-6.9-5.1-11.3-12-12 6.9-.7 11.3-5.1 12-12Z"
      fill="url(#gemini-gradient)"
    />
  </svg>
);

const DeepSeekIcon: BrandIcon = ({ className = 'h-7 w-7 shrink-0' }) => (
  <svg viewBox="0 0 28 28" className={className} aria-hidden="true">
    <path
      d="M2.8 15c2.6-5.3 8.7-8.3 15-6.2 2.3.8 4.2 2.3 5.4 4.5-2.8-1-5.2-.8-7.2.4-4.1 2.4-8.7 3.2-13.2 1.3Z"
      fill="#4D6BFE"
    />
    <path
      d="M2.8 15c1.5-.4 2.9-.2 4.1.6-1.5 1-2.5 2.2-2.9 3.6 1.4-.5 2.5-.5 3.5 0-1.3.9-2.2 2-2.5 3.3"
      fill="none"
      stroke="#4D6BFE"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <circle cx="18.2" cy="12.7" r="1" fill="#FDFBF7" />
    <path d="M17 5.8c.4-1.5 1.5-2.5 2.9-3" fill="none" stroke="#4D6BFE" strokeWidth="1.4" strokeLinecap="round" />
  </svg>
);

const KimiIcon: BrandIcon = ({ className = 'h-7 w-7 shrink-0' }) => (
  <svg viewBox="0 0 28 28" className={className} aria-hidden="true">
    <g stroke="#141414" strokeWidth="3" strokeLinecap="round" fill="none">
      <path d="M7.5 4v20M7.5 14 19 4.5M9 15l10 9" />
    </g>
    <circle cx="22.5" cy="6" r="1.3" fill="#141414" />
    <circle cx="24" cy="19.5" r="1" fill="#141414" />
  </svg>
);

const QwenIcon: BrandIcon = ({ className = 'h-7 w-7 shrink-0' }) => (
  <svg viewBox="0 0 28 28" className={className} aria-hidden="true">
    <path d="M14 2.5 24 8v12l-10 5.5L4 20V8z" fill="#6B5CE7" />
    <path d="M14 2.5v11L4 8z" fill="#8B7CF3" />
    <path d="M14 13.5v12L4 20V8z" fill="#4F6BEF" />
    <path d="M14 13.5 24 8v12z" fill="#7A63E8" />
    <path d="M14 8.5 19 11l-5 2.5L9 11z" fill="#DAD5FF" opacity="0.9" />
  </svg>
);

const GlmIcon: BrandIcon = ({ className = 'h-7 w-7 shrink-0' }) => (
  <svg viewBox="0 0 28 28" className={className} aria-hidden="true">
    <path d="M14 2.5 25.5 23H2.5z" fill="#3455D6" />
    <path d="M14 2.5v20.5H2.5z" fill="#5B78E8" />
    <path d="M14 2.5 25.5 23H14z" fill="#233F9E" />
    <path d="M14 8.5 19 18H9z" fill="#FDFBF7" opacity="0.9" />
  </svg>
);

const GrokIcon: BrandIcon = ({ className = 'h-7 w-7 shrink-0' }) => (
  <svg viewBox="0 0 28 28" className={className} aria-hidden="true">
    <circle cx="13.5" cy="14.5" r="9.5" fill="none" stroke="#141414" strokeWidth="2" />
    <path d="M7.5 20.5 19.5 8.5" stroke="#141414" strokeWidth="2.4" strokeLinecap="round" />
    <path d="m21.5 15 .6 1.8 1.8.6-1.8.6-.6 1.8-.6-1.8-1.8-.6 1.8-.6z" fill="#141414" />
  </svg>
);

const OrcaIcon: BrandIcon = ({ className = 'h-7 w-7 shrink-0' }) => (
  <svg viewBox="0 0 28 28" className={className} aria-hidden="true">
    <path
      d="M2.5 12.5c3.5-3.2 9-4.2 14-2.4 2.3.8 4.3 2.2 6 4.2-2.6-.6-4.8-.4-6.6.6-3.3 1.9-7.2 2.5-11.3 1.6 0-1.5-.6-2.8-2.1-4Z"
      fill="#1F2937"
    />
    <path d="M11 8.7c1.2-2.3 2.3-3.7 3.6-4.4-.2 1.9.1 3.5 1 4.9Z" fill="#1F2937" />
    <path d="M9 14.5c2.6-1.2 5.2-1.3 7.7-.2-1.4 1.8-3.3 2.9-5.6 3.4-1.1.2-1.9.1-2.1-.3Z" fill="#FDFBF7" />
    <circle cx="8" cy="14" r="1" fill="#FDFBF7" />
  </svg>
);

const OpenCodeIcon: BrandIcon = ({ className = 'h-7 w-7 shrink-0' }) => (
  <svg viewBox="0 0 28 28" className={className} aria-hidden="true">
    <rect x="2.5" y="4.5" width="23" height="19" rx="3" fill="#1F1D1A" />
    <path
      d="m7 11 3 3-3 3M13.5 17.5h6"
      fill="none"
      stroke="#8FD3A6"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const ClaudeCodeIcon: BrandIcon = ({ className = 'h-7 w-7 shrink-0' }) => (
  <svg viewBox="0 0 28 28" className={className} aria-hidden="true">
    <rect x="2.5" y="4.5" width="23" height="19" rx="3" fill="#D97757" />
    <path
      d="m7 11 3 3-3 3M13.5 17.5h6"
      fill="none"
      stroke="#FDFBF7"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const CodexIcon: BrandIcon = ({ className = 'h-7 w-7 shrink-0' }) => (
  <svg viewBox="0 0 28 28" className={className} aria-hidden="true">
    <circle cx="14" cy="14" r="10.5" fill="none" stroke="#10A37F" strokeWidth="2" />
    <circle cx="14" cy="14" r="5.8" fill="none" stroke="#10A37F" strokeWidth="1.8" strokeDasharray="3 2.5" />
    <path
      d="m11.8 11-2.8 3 2.8 3M16.2 11l2.8 3-2.8 3"
      fill="none"
      stroke="#10A37F"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const AntigravityIcon: BrandIcon = ({ className = 'h-7 w-7 shrink-0' }) => (
  <svg viewBox="0 0 28 28" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="antigravity-gradient" x1="0" y1="0" x2="1" y2="1">
        <stop stopColor="#4F8DF7" />
        <stop offset="1" stopColor="#9B6BF2" />
      </linearGradient>
    </defs>
    <ellipse
      cx="14"
      cy="14"
      rx="12"
      ry="5"
      transform="rotate(-28 14 14)"
      fill="none"
      stroke="url(#antigravity-gradient)"
      strokeWidth="1.8"
    />
    <path d="M14 5.5 21.5 19H6.5z" fill="url(#antigravity-gradient)" />
    <path d="M14 10 18 17H10z" fill="#FDFBF7" opacity="0.92" />
  </svg>
);

const CopilotIcon: BrandIcon = ({ className = 'h-7 w-7 shrink-0' }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path
      d="M12 .3a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2.1c-3.3.7-4-1.6-4-1.6-.6-1.4-1.4-1.8-1.4-1.8-1.1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1.1 1.8 2.8 1.3 3.5 1 .1-.8.4-1.3.8-1.6-2.7-.3-5.5-1.3-5.5-5.9 0-1.3.5-2.4 1.2-3.2-.1-.3-.5-1.5.1-3.2 0 0 1-.3 3.3 1.2a11.5 11.5 0 0 1 6 0c2.3-1.5 3.3-1.2 3.3-1.2.6 1.7.2 2.9.1 3.2.8.8 1.2 1.9 1.2 3.2 0 4.6-2.8 5.6-5.5 5.9.4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6A12 12 0 0 0 12 .3Z"
      fill="#2C2825"
    />
  </svg>
);

const CherryIcon: BrandIcon = ({ className = 'h-7 w-7 shrink-0' }) => (
  <svg viewBox="0 0 28 28" className={className} aria-hidden="true">
    <path d="M13 9C11.5 5.5 8.5 4 5 4.2M15 9c1.5-3.5 4.5-5 8-4.8" fill="none" stroke="#4E7A4B" strokeWidth="1.8" strokeLinecap="round" />
    <path d="M11 6.6C9.4 4.5 6.8 4.3 5.3 5.8c1.4 1.6 3.8 2.1 5.7.8ZM17 6.6c1.6-2.1 4.2-2.3 5.7-.8-1.4 1.6-3.8 2.1-5.7.8Z" fill="#6B9B63" />
    <circle cx="10.5" cy="17" r="5.5" fill="#D94452" />
    <circle cx="18" cy="18.5" r="5" fill="#E86A5B" />
    <circle cx="23.5" cy="5.5" r="3" fill="#E79A48" />
    <path d="m23.5 3.9.5 1.1 1.1.5-1.1.4-.5 1.1-.4-1.1-1.1-.4 1.1-.5z" fill="#FDFBF7" />
  </svg>
);

const McpIcon: BrandIcon = ({ className = 'h-7 w-7 shrink-0' }) => (
  <svg viewBox="0 0 28 28" className={className} aria-hidden="true">
    <g stroke="#6B8E78" strokeWidth="1.8" fill="none" strokeLinecap="round">
      <path d="M7 14h4M17 14h4M14 10V7M14 18v3" />
      <path d="m9 12 2 2-2 2M19 12l2 2-2 2M12 9l2-2 2 2M12 19l2 2 2-2" />
    </g>
    <circle cx="14" cy="14" r="3.2" fill="#6B8E78" />
    <circle cx="5" cy="14" r="2.1" fill="#C4925A" />
    <circle cx="23" cy="14" r="2.1" fill="#C4925A" />
    <circle cx="14" cy="5" r="2.1" fill="#7FA38D" />
    <circle cx="14" cy="23" r="2.1" fill="#7FA38D" />
  </svg>
);

interface Entry {
  id: string;
  name: string;
  badge: string;
  subtitle: string;
  sceneTags: string[];
  scenes: string[];
  review: string;
  versions?: string;
  scenarios: string[];
  limits: string[];
  tech: string[];
  icon: BrandIcon;
}

const LLM_ENTRIES: Entry[] = [
  {
    id: 'claude',
    name: 'Claude 系列（Opus / Sonnet）',
    badge: '主力首选',
    subtitle: '综合第一 · 全能主 Agent 规划',
    sceneTags: ['主 Agent 沟通规划', '全栈前端审美'],
    scenes: ['主 Agent 沟通规划', '全栈前端审美'],
    review:
      '我把它当作整条工作流里的“大脑”：架构怎么分层、需求哪里自相矛盾、界面审美怎么收口，先让它把方案讲透，再交给执行型伙伴落地。长链路重构与疑难 Bug 排查时，它给出的取舍理由往往比结论更有价值。',
    versions:
      'Opus 是深度架构与复杂规划的天花板，适合关键决策；Sonnet 在编码质量、响应速度与成本之间更平衡，是我日常编码的主力。',
    scenarios: [
      '复杂项目的模块边界、状态流转与架构设计',
      '前端页面高审美还原与视觉细节逐轮打磨',
      '跨数十个文件的长链路重构与回归梳理',
      '疑难 Bug 根因排查及多种修复方案的权衡',
    ],
    limits: [
      '使用门槛较高，API 计费较贵，长时间高频调用成本明显。',
      '更适合作为“大脑”做规划，细碎执行建议搭配高性价比模型。',
      '国内直连与账号环境需要额外配置，网络稳定性需留意。',
    ],
    tech: ['强推理规划', '工具调用 Function Calling', '超长上下文'],
    icon: ClaudeIcon,
  },
  {
    id: 'gpt-o',
    name: 'GPT 与 o 系列（GPT / OpenAI Reasoning）',
    badge: '工程化标杆',
    subtitle: '指令执行稳健 · 工程化标杆',
    sceneTags: ['高性价比执行', '终端编码 Agent'],
    scenes: ['高性价比执行', '终端编码 Agent'],
    review:
      '我更愿意把这类模型用于“边界写死”的工程任务：输入格式明确、验收标准清晰，它就稳定输出可运行代码和结构化结果。搭配 Codex 订阅做高频小任务，出错率与返工次数都比较好控制。',
    versions:
      '旗舰通用多模态模型负责图文理解与日常任务；原生思维链推理的 o 系列专攻数学、算法推导与多步约束求解。',
    scenarios: [
      '标准后端接口与业务逻辑的稳健编写',
      '算法题推导、复杂度分析与边界反例构造',
      '结构化 JSON 输出与字段校验脚本生成',
      'Codex 订阅内高频、规则明确的工程任务执行',
    ],
    limits: [
      '直接做开放式产品策划时偏“太听话”，主动发散与设问较少。',
      '界面审美相对保守，视觉创意通常还需要专门把关。',
    ],
    tech: ['原生思维链推理', '结构化 JSON 输出', '多模态理解'],
    icon: OpenAIIcon,
  },
  {
    id: 'gemini',
    name: 'Gemini 系列（Pro / Flash）',
    badge: '多模态推理',
    subtitle: '原生百万级长上下文 · 多模态全能',
    sceneTags: ['高性价比执行', '主 Agent 沟通规划'],
    scenes: ['高性价比执行', '主 Agent 沟通规划'],
    review:
      '遇到“材料太多读不完”的任务我会先想到它：整本教材、几十个源码文件一次性丢进去，再做跨文档归纳。Flash 版本承担日常高频问答，Pro 版本负责需要图文视频一起理解的深分析。',
    versions:
      'Pro 面向多模态理解与长文档综合分析；Flash 主打高并发与极速响应，适合批量、轻量、实时场景。',
    scenarios: [
      '一次性喂入整本教材或几十个源码文件做全局分析',
      '音视频、截图与图表的识图解析和要点提取',
      '日常高频快速问答与批量内容归类',
      '跨文档信息汇总、冲突比对与索引生成',
    ],
    limits: [
      '极复杂前端视觉细节打磨偶有波动，需要二次人工校准。',
      '长上下文下指令必须结构化，否则关键信息容易被淹没。',
    ],
    tech: ['百万级上下文', '多模态理解', '高并发低延迟'],
    icon: GeminiIcon,
  },
  {
    id: 'deepseek',
    name: 'DeepSeek 系列（V3 / V4-Flash / R1）',
    badge: '极低成本',
    subtitle: '国产性价比之王 · 深度推理标杆',
    sceneTags: ['高性价比执行', '终端编码 Agent'],
    scenes: ['高性价比执行', '终端编码 Agent'],
    review:
      '这是我挂载量最大的“执行引擎”：代码补全、脚本生成、算法推导都能稳定交付，成本却极低。做课程学习与数据结构题时，R1 会把思考过程完整摊开，很适合拿来对照自己的解题路径。',
    versions:
      'V 系列通用基座成本极低、代码能力强；R1 是深度强化学习推理模型，专攻数学与多步逻辑。',
    scenarios: [
      '日常高频编程辅助与重复代码生成',
      'API 自动化脚本挂载与批处理任务',
      '数学证明、数据结构与算法推导演练',
      '轻量网页开发与快速原型搭建',
    ],
    limits: [
      'R1 思考链较长、首字延迟相对高，不适合即时对话。',
      '简单问答优先选 V 系列或 Flash 版，避免为推理付费。',
    ],
    tech: ['极低成本 API', '强化学习推理', '代码能力扎实'],
    icon: DeepSeekIcon,
  },
  {
    id: 'kimi',
    name: 'Kimi 系列（K2 / K2.5 / Moonshot）',
    badge: '主 Agent 搭档',
    subtitle: '国产最佳中文交流感 · 主 Agent 搭档',
    sceneTags: ['主 Agent 沟通规划', '高性价比执行'],
    scenes: ['主 Agent 沟通规划', '高性价比执行'],
    review:
      '中文沟通感是我把它放在主 Agent 位的核心原因：需求说得模糊它也会追问对齐，长文资料提炼和项目拆解的语气自然，适合先和用户把“想做什么”聊清楚，再把结论交给执行方。',
    versions: 'K2 / K2.5 与 Moonshot 系列持续强化中文长文本理解、工具调用与任务拆解能力。',
    scenarios: [
      '作为主 Agent 进行自然语言需求对齐与追问',
      '长篇资料、会议纪要与论文要点提炼',
      '项目需求拆解为可执行的子任务清单',
      '中文文案润色、改写与语气统一',
    ],
    limits: [
      '复杂前端 UI 视觉设计能力弱于 Claude，不宜直接终审界面。',
      '适合负责“想清楚”，落地细节建议交给执行类 Agent。',
    ],
    tech: ['中文长文本', '需求对齐', '主 Agent 规划'],
    icon: KimiIcon,
  },
  {
    id: 'qwen',
    name: 'Qwen 通义千问系列（Max / Coder / VL）',
    badge: '本地部署主力',
    subtitle: '全尺寸开源生态 · 代码与本地部署主力',
    sceneTags: ['高性价比执行', '多模型客户端'],
    scenes: ['高性价比执行', '多模型客户端'],
    review:
      '通义系列最吸引我的是“全尺寸可选”：高校模型广场能免费调用 API，本地也能量化部署小尺寸版本。日常刷题与代码补全我会直接切 Qwen-Coder，涉及截图理解就换 VL 版本。',
    versions:
      'Qwen-Max 走闭源旗舰路线；Qwen-Coder 专精代码；Qwen-VL 负责视觉理解；7B / 27B / 72B 等开源尺寸适合本地部署。',
    scenarios: [
      'Qwen-Coder 代码补全、算法刷题与单元测试生成',
      'Qwen-VL 截图、图表与界面视觉理解',
      '高校模型广场 API 免费调用与教学实验',
      '本地量化部署与离线推理流水线',
    ],
    limits: [
      '7B / 27B / 72B / Max 能力差距明显，小尺寸易漏掉复杂约束。',
      '复杂逻辑务必选用大尺寸或 Coder 专精版，并做好结果复核。',
    ],
    tech: ['开源全尺寸', '代码专精', '视觉理解 VL'],
    icon: QwenIcon,
  },
  {
    id: 'glm',
    name: 'GLM 智谱清言系列（GLM-4 / GLM-Plus）',
    badge: '工具调用好手',
    subtitle: '国产工程执行与工具调用好手',
    sceneTags: ['高性价比执行', '主 Agent 沟通规划'],
    scenes: ['高性价比执行', '主 Agent 沟通规划'],
    review:
      '我常把边界清晰的子任务交给它：查文档、总结长文、按固定格式调用工具返回结果。多轮 Function Calling 的稳定性不错，作为“主 Agent 拆完之后的执行位”性价比很高。',
    versions: 'GLM-4 系列与 GLM-Plus 持续增强中文理解、长文本处理与函数调用稳定性。',
    scenarios: [
      '承接主 Agent 拆解后的独立子任务执行',
      '中文长文档总结、摘要与结构化抽取',
      '多轮 Function Calling 与外部工具编排',
      '格式明确的批量文本处理任务',
    ],
    limits: [
      '创意发散与复杂界面审美不如一线海外旗舰。',
      '更适合边界清晰的任务，模糊需求需要先由主 Agent 拆解。',
    ],
    tech: ['Function Calling', '中文长文档', '工程执行'],
    icon: GlmIcon,
  },
  {
    id: 'grok',
    name: 'Grok 系列（Grok / xAI）',
    badge: '实时推理',
    subtitle: '实时信息流与硬核推理',
    sceneTags: ['主 Agent 沟通规划'],
    scenes: ['主 Agent 沟通规划'],
    review:
      '需要确认“海外最新发生了什么”时我会用它抓实时信息流，顺手做一轮锐评与逻辑压力测试。它的表达风格比较直接，适合当审查者，而不是日常编码流水线里的常驻模型。',
    versions: 'Grok 系列与 xAI 平台强调实时联网检索、长上下文与硬核推理能力。',
    scenarios: [
      '检索最新海外技术动态与论文讨论',
      '对方案做锐评式审查与风险挑刺',
      '逻辑推理测试与反例构造',
      '结合社交平台信息做趋势梳理',
    ],
    limits: [
      '国内访问与生态插件适配相对小众，网络配置成本较高。',
      '日常编程工作流中的使用频率明显低于 Claude / GPT。',
    ],
    tech: ['实时信息检索', '硬核推理', '海外动态追踪'],
    icon: GrokIcon,
  },
];

const AGENT_ENTRIES: Entry[] = [
  {
    id: 'orca',
    name: 'Orca',
    badge: '多 Agent 编排工作台',
    subtitle: '多工作区隔离 · 调度 OpenCode 等多终端 Agent 协同指挥中心',
    sceneTags: ['并行工作区调度', '终端编码 Agent'],
    scenes: ['并行工作区调度', '终端编码 Agent'],
    review:
      '把多个独立终端 Agent 装进同一个可视化工作台的指挥中枢。通过 Git Worktree 创建互不干扰的并行工作区（如同时开 feat-core 写算法核心、feat-ui 改前端界面），并在不同窗口里分别挂载 OpenCode 搭配不同模型（如 DeepSeek、Qwen）同时开工，大幅减少反复切窗口和代码冲突。',
    scenarios: [
      '多开 OpenCode 并行推进不同功能模块（核心算法与前端 UI 分线开发）',
      '为不同子任务分配不同模型后端（规划用强推理模型、批量改代码用高性价比模型）',
      '统一管理多个本地项目目录（如知识库与独立 Web 项目）的终端会话与 Git 分支状态',
    ],
    limits: [
      '本身是 Agent 调度与工作区编排外壳，不自带模型算力。',
      '需搭配 OpenCode 等 CLI Agent 与外部 API 密钥；同时开启多个并行分支时留意 Git 分支同步与合并冲突。',
    ],
    tech: ['Git Worktree 隔离', '多 Agent 并发编排', '多模型自由切换'],
    icon: OrcaIcon,
  },
  {
    id: 'opencode',
    name: 'OpenCode',
    badge: '开源终端',
    subtitle: '开源终端全自动编程 Agent',
    sceneTags: ['终端编码 Agent', '高性价比执行'],
    scenes: ['终端编码 Agent', '高性价比执行'],
    review:
      '我直接在项目目录里把它当“能动手的同事”：读文件、改文件、跑构建、看报错、再修一轮，整套闭环都在终端完成。配一个便宜底座模型时，日常小改动几乎不用我亲自打开文件。',
    scenarios: [
      '在项目目录中批量读写多个文件并完成功能改造',
      '执行 npm run build 后自动定位并修复报错',
      '按指令完成 Git 提交、分支整理与部署脚本执行',
      '批量重命名、迁移目录与清理无效引用',
    ],
    limits: [
      '权限极高，可直接改文件和执行命令，误操作代价大。',
      '提示词必须明确边界，并配合 Git 版本管理随时回退。',
    ],
    tech: ['本地文件读写', '终端命令执行', 'Git 自动化'],
    icon: OpenCodeIcon,
  },
  {
    id: 'claude-code',
    name: 'Claude Code',
    badge: '代码库理解',
    subtitle: '命令行深度代码库理解天花板',
    sceneTags: ['终端编码 Agent', '主 Agent 沟通规划'],
    scenes: ['终端编码 Agent', '主 Agent 沟通规划'],
    review:
      '接手陌生大仓库时我最先用它做全局检索：先画调用链，再定位根因，最后跨几十个文件同步改接口。它对“为什么这里要这样写”的解释，常常比注释更完整。',
    scenarios: [
      '大型仓库的全局检索、符号追踪与架构梳理',
      '跨数十个文件的接口级重构与依赖迁移',
      '复杂 Bug 的根因定位与修复路径对比',
      '为新成员生成代码库导览与模块说明',
    ],
    limits: [
      'Token 消耗速度极快，长会话成本上升明显。',
      '日常小改动建议搭配轻量模型，或精准限定修改文件名。',
    ],
    tech: ['全局代码检索', '跨文件重构', '根因定位'],
    icon: ClaudeCodeIcon,
  },
  {
    id: 'codex',
    name: 'OpenAI Codex（CLI / 云端沙盒 Agent）',
    badge: '沙盒并行',
    subtitle: '异步沙盒并行执行 Agent',
    sceneTags: ['终端编码 Agent', '高性价比执行'],
    scenes: ['终端编码 Agent', '高性价比执行'],
    review:
      '我会把彼此独立的功能模块或测试用例拆开丢进云端沙盒，让它们并行写、并行跑，回来只看 diff 和单测结果。它更像“异步外包团队”，而不是陪我逐步讨论的结对伙伴。',
    scenarios: [
      '独立功能模块在云端沙盒中并行编写',
      '自动跑通单元测试并回传失败堆栈',
      '批量生成补丁与 Pull Request 描述',
      '重复劳动型任务排队执行与结果汇总',
    ],
    limits: [
      '需要充分的上下文环境配置，否则容易误解仓库约定。',
      '交互即时感不如本地终端 Agent，不适合边聊边改。',
    ],
    tech: ['云端沙盒', '并行任务', '自动生成 PR'],
    icon: CodexIcon,
  },
  {
    id: 'antigravity',
    name: 'Antigravity / Cursor 类 AI 原生 IDE Agent',
    badge: '多 Agent 工作台',
    subtitle: '多 Agent 协同可视化工作台',
    sceneTags: ['全栈前端审美', '多模型客户端'],
    scenes: ['全栈前端审美', '多模型客户端'],
    review:
      '做全栈原型时我喜欢这种可视化工作台：编辑器里补全，侧边看多文件 Diff，内置浏览器直接预览，再切换不同模型各管一段。它把“审改”这件事做得比纯终端更直观。',
    scenarios: [
      '结合编辑器补全与多文件 Diff 预览做全栈搭建',
      '内置浏览器预览下逐轮调整前端视觉',
      '多个 Agent 分工处理页面、接口与测试',
      '在同一工作台切换模型对比实现方案',
    ],
    limits: [
      '多模型切换时需留意 API 配额消耗速度。',
      '代理网络连通性需提前验证，部分国内 API 要配置直连白名单。',
    ],
    tech: ['多模型切换', '多文件 Diff', '内置浏览器预览'],
    icon: AntigravityIcon,
  },
  {
    id: 'copilot',
    name: 'GitHub Copilot（Agent Mode）',
    badge: 'IDE 原生',
    subtitle: 'IDE 原生行级补全与仓库协作',
    sceneTags: ['IDE 原生补全', '全栈前端审美'],
    scenes: ['IDE 原生补全', '全栈前端审美'],
    review:
      '它最舒服的地方是“不出编辑器”：VS Code 里写代码时行级补全顺手接上，顺带生成注释、关联 Issue 和 PR。适合做持续的小步改进，而不是一次交付整个系统。',
    scenarios: [
      'VS Code / PyCharm 内实时行级代码联想',
      '快速生成函数注释、文档字符串与测试用例',
      'GitHub Issue 与 Pull Request 的联动整理',
      'IDE 内的小型补丁与格式统一',
    ],
    limits: [
      '在超大型自主跨文件任务规划上略逊于专精型终端 Agent。',
      '复杂架构决策仍需要人工或其他强推理模型先行把关。',
    ],
    tech: ['行级补全', '仓库协作', 'Issue / PR 联动'],
    icon: CopilotIcon,
  },
  {
    id: 'cherry-workbuddy',
    name: 'Cherry Studio / WorkBuddy（多模型聚合与桌面工作流客户端）',
    badge: '多模型聚合',
    subtitle: '多 API 统一调度与本地知识库助手',
    sceneTags: ['多模型客户端', '高性价比执行'],
    scenes: ['多模型客户端', '高性价比执行'],
    review:
      '我把这类客户端当“调度外壳”：一边接高校免费 API 和云端模型，一边挂本地文档库与 MCP 工具。同一条问题可以在不同底座间快速切换对比，特别适合做模型选型实验。',
    scenarios: [
      '同时接入 DeepSeek、Qwen 等高校免费 API 与云端模型',
      '挂载本地文档检索（RAG）做资料问答',
      '接入 MCP 工具链完成桌面级自动化流程',
      '统一管理提示词模板与多模型对比测试',
    ],
    limits: [
      '客户端本身是“调度外壳”，不负责提升模型智力。',
      '实际回答质量取决于背后底座与提示词模板配置。',
    ],
    tech: ['多 API 统一调度', '本地 RAG', 'MCP 工具链'],
    icon: CherryIcon,
  },
  {
    id: 'mcp',
    name: 'MCP（Model Context Protocol）与多 Agent 协同模式',
    badge: '协议标准',
    subtitle: '智能体连接外部世界的标准协议',
    sceneTags: ['多模型客户端', '主 Agent 沟通规划'],
    scenes: ['多模型客户端', '主 Agent 沟通规划'],
    review:
      'MCP 解决的是“Agent 怎么安全拿到外部能力”的统一接口问题：数据库、浏览器调试器、GitHub 都按同一套协议挂载。配合“主 Agent 规划 + 子 Agent 并发执行”，复杂任务才真正跑得起来。',
    scenarios: [
      '标准化连接本地数据库、浏览器调试器与 GitHub 仓库',
      '主 Agent 规划、子 Agent 并发执行的流水线搭建',
      '把私有工具封装为可被多客户端复用的能力',
      '在 IDE、终端与桌面客户端之间共享同一套工具',
    ],
    limits: [
      '挂载过多 MCP 工具会占用大量系统提示词上下文。',
      '按需启用最稳定，工具描述冗长时容易挤占推理空间。',
    ],
    tech: ['MCP 协议', '多 Agent 协同', '外部工具接入'],
    icon: McpIcon,
  },
];

const TABS: { id: 'all' | Group; label: string }[] = [
  { id: 'all', label: '全部展示' },
  { id: 'llm', label: '01 大模型（LLM）' },
  { id: 'agent', label: '02 AI Agent（编程与执行体）' },
];

const SCENES = [
  '主 Agent 沟通规划',
  '高性价比执行',
  '全栈前端审美',
  '终端编码 Agent',
  '多模型客户端',
  'IDE 原生补全',
];

const FORMULAS = [
  {
    title: '日常写网页 / 做项目',
    lead: 'Kimi / Claude 做需求规划与审美把关',
    body: '先把需求聊透、把视觉基调定下来，再让 DeepSeek / Qwen-Coder 接手高频代码落地与修 Bug。规划与执行分离，返工最少；多线并行时用 Orca 开多工作区并行指挥 + OpenCode 挂载模型执行落地。',
    accent: '#6B8E78',
  },
  {
    title: '算法刷题与课程学习',
    lead: 'DeepSeek-R1 / o 系列推导思路与边界反例',
    body: '让推理模型完整展示思考链，再用本地交互知识库把复杂度、边界条件和可视化结果逐条验证，形成“推导—验证”闭环。',
    accent: '#C4925A',
  },
  {
    title: '使用编程 Agent 铁律',
    lead: '每次大改前先 git commit 存档',
    body: '提示词里明确写清目标文件名、视觉规范和验证命令，效率最高。改完立刻跑构建与测试，出错就基于存档回退，不在脏工作区里硬修。',
    accent: '#7F8FA6',
  },
];

const EntryCard: React.FC<{ entry: Entry }> = ({ entry }) => {
  const Icon = entry.icon;
  return (
    <article className="rounded-2xl border border-[#E6DFD3] bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#E6DFD3] bg-[#FAF8F5]">
            <Icon />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-serif-book text-xl font-bold text-[#2C2825]">{entry.name}</h3>
              <span className="rounded-full bg-[#F3EFE8] px-2.5 py-0.5 text-sm font-bold text-amber-800">
                {entry.badge}
              </span>
            </div>
            <p className="mt-1 text-[15px] leading-relaxed text-[#645D57]">{entry.subtitle}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {entry.sceneTags.map((tag) => (
            <span
              key={tag}
              className="rounded-full border border-[#E6DFD3] bg-[#FDFBF7] px-2.5 py-0.5 text-sm text-[#6B645D]"
            >
              {tag}
            </span>
          ))}
        </div>
      </div>

      <div className="mt-4 rounded-r-xl border-l-4 border-[#6B8E78] bg-[#FAF8F5] p-4">
        <p className="text-[15px] leading-relaxed text-[#4A443F]">“{entry.review}”</p>
        {entry.versions && (
          <p className="mt-2 text-[15px] leading-relaxed text-[#57534E]">
            <span className="font-bold text-amber-800">版本要点：</span>
            {entry.versions}
          </p>
        )}
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <div>
          <div className="text-sm font-bold tracking-wider text-amber-800 uppercase">典型场景</div>
          <ul className="mt-2 space-y-1.5">
            {entry.scenarios.map((item) => (
              <li key={item} className="flex gap-2 text-[15px] leading-relaxed text-[#4A443F]">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#7FA38D]" aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <div className="text-sm font-bold tracking-wider text-amber-800 uppercase">注意点与局限</div>
          <ul className="mt-2 space-y-1.5">
            {entry.limits.map((item) => (
              <li key={item} className="flex gap-2 text-[15px] leading-relaxed text-[#4A443F]">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#C4925A]" aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#EFEAE1] pt-4">
        <span className="text-sm font-bold text-[#8C837A]">底层能力</span>
        {entry.tech.map((tag) => (
          <span key={tag} className="rounded-lg bg-[#F3EFE8] px-2.5 py-1 text-[15px] font-medium text-[#57534E]">
            {tag}
          </span>
        ))}
      </div>
    </article>
  );
};

export const AiModelsAndAgentsNote: React.FC = () => {
  const [group, setGroup] = useState<'all' | Group>('all');
  const [scene, setScene] = useState<string | null>(null);

  const llmEntries = useMemo(
    () => LLM_ENTRIES.filter((entry) => !scene || entry.scenes.includes(scene)),
    [scene]
  );
  const agentEntries = useMemo(
    () => AGENT_ENTRIES.filter((entry) => !scene || entry.scenes.includes(scene)),
    [scene]
  );

  const showLlm = group !== 'agent' && llmEntries.length > 0;
  const showAgent = group !== 'llm' && agentEntries.length > 0;

  return (
    <article className="mx-auto w-[94vw] max-w-[1440px] space-y-10">
      <header>
        <p className="text-sm text-amber-800">AI.08 · 模型与生态图鉴</p>
        <h1 className="mt-2 font-serif-book text-3xl font-bold sm:text-4xl">
          主流大模型（LLM）与 AI Agent 全景图鉴与实战指南
        </h1>
        <p className="mt-3 text-[15px] leading-relaxed text-[#4A443F]">
          以第一人称实测视角整理常用模型与编程 Agent 的手感、强项和局限：先看底座能力，再看执行形态，最后用选型公式把两者拼成一条顺手的工作流。
        </p>
      </header>

      <section className="rounded-2xl border border-[#E6DFD3] bg-[#FDFBF7] p-5 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-sm font-bold tracking-wider text-amber-800 uppercase">分类导航</span>
          {TABS.map((tab) => {
            const active = group === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setGroup(tab.id)}
                className={`rounded-full px-4 py-1.5 text-[15px] font-medium transition ${
                  active
                    ? 'bg-[#2C2825] text-[#FAF8F5] shadow-xs'
                    : 'border border-[#E6DFD3] bg-white text-[#645D57] hover:border-[#D5CCC0] hover:text-[#2C2825]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#EFEAE1] pt-4">
          <span className="mr-1 text-sm font-bold tracking-wider text-amber-800 uppercase">场景过滤</span>
          <button
            type="button"
            onClick={() => setScene(null)}
            className={`rounded-full px-3.5 py-1.5 text-[15px] transition ${
              scene === null
                ? 'bg-[#6B8E78] text-white'
                : 'border border-[#E6DFD3] bg-white text-[#645D57] hover:bg-[#F3EFE8]'
            }`}
          >
            全部场景
          </button>
          {SCENES.map((item) => {
            const active = scene === item;
            return (
              <button
                key={item}
                type="button"
                onClick={() => setScene(active ? null : item)}
                className={`rounded-full px-3.5 py-1.5 text-[15px] transition ${
                  active
                    ? 'bg-[#6B8E78] text-white'
                    : 'border border-[#E6DFD3] bg-white text-[#645D57] hover:bg-[#F3EFE8]'
                }`}
              >
                {item}
              </button>
            );
          })}
        </div>
      </section>

      {showLlm && (
        <section className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#E8E2D9] pb-3">
            <div>
              <p className="text-sm font-bold tracking-wider text-amber-800 uppercase">Section 01</p>
              <h2 className="mt-1 font-serif-book text-2xl font-bold text-[#2C2825]">大模型（LLM · 大语言与推理基座）</h2>
            </div>
            <p className="text-[15px] leading-relaxed text-[#645D57]">共 {llmEntries.length} 款 · 决定“想得多深”</p>
          </div>
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            {llmEntries.map((entry) => (
              <EntryCard key={entry.id} entry={entry} />
            ))}
          </div>
        </section>
      )}

      {showAgent && (
        <section className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#E8E2D9] pb-3">
            <div>
              <p className="text-sm font-bold tracking-wider text-amber-800 uppercase">Section 02</p>
              <h2 className="mt-1 font-serif-book text-2xl font-bold text-[#2C2825]">
                AI Agent（智能体架构与核心编程客户端）
              </h2>
            </div>
            <p className="text-[15px] leading-relaxed text-[#645D57]">共 {agentEntries.length} 款 · 决定“能做多少”</p>
          </div>

          <div className="rounded-2xl border border-[#E6DFD3] bg-[#FDFBF7] p-5 shadow-sm">
            <div className="text-sm font-bold tracking-wider text-amber-800 uppercase">图解：LLM 大模型 vs AI Agent</div>
            <p className="mt-2 text-[15px] leading-relaxed text-[#4A443F]">
              LLM 只负责“预测下一个字”，本身不会动手；Agent 则把模型接入记忆、规划与工具，形成可以感知—决策—执行—复盘闭环的执行体。
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-[15px] font-semibold text-[#3F3A36]">
              <span className="rounded-xl border border-[#E3C6A4] bg-[#FAF1E6] px-4 py-3">LLM 大脑</span>
              <span className="text-amber-700">+</span>
              <span className="rounded-xl border border-[#B8D0C1] bg-[#EFF5F1] px-4 py-3">记忆 Memory</span>
              <span className="text-amber-700">+</span>
              <span className="rounded-xl border border-[#D8D0C5] bg-white px-4 py-3">规划 Planning</span>
              <span className="text-amber-700">+</span>
              <span className="rounded-xl border border-[#C9D6E6] bg-[#F2F6FA] px-4 py-3">工具调用 Tools</span>
              <span className="text-amber-700">=</span>
              <span className="rounded-xl bg-[#2C2825] px-4 py-3 text-[#FAF8F5]">AI Agent</span>
            </div>
            <p className="mt-3 text-[15px] leading-relaxed text-[#57534E]">
              工具调用通常包含读写文件、执行终端命令与浏览器操控；没有工具闭环的对话窗口，仍只是“会说话的底座”。
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            {agentEntries.map((entry) => (
              <EntryCard key={entry.id} entry={entry} />
            ))}
          </div>
        </section>
      )}

      {!showLlm && !showAgent && (
        <div className="rounded-2xl border border-[#E6DFD3] bg-white p-6 text-[15px] leading-relaxed text-[#645D57]">
          当前筛选条件下没有匹配的条目，试试其他场景标签或切回“全部展示”。
        </div>
      )}

      <section className="border-t border-[#E8E2D9] pt-8">
        <div className="text-sm font-bold tracking-wider text-amber-800 uppercase">Golden Rules</div>
        <h2 className="mt-1 font-serif-book text-2xl font-bold text-[#2C2825]">《选型搭配黄金公式（避坑速查）》</h2>
        <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-3">
          {FORMULAS.map((formula) => (
            <div
              key={formula.title}
              className="rounded-2xl border border-[#E6DFD3] bg-white p-6 shadow-sm"
              style={{ borderTop: `4px solid ${formula.accent}` }}
            >
              <h3 className="font-serif-book text-lg font-bold text-[#2C2825]">{formula.title}</h3>
              <p className="mt-3 text-[15px] font-bold leading-relaxed text-[#3F3A36]">{formula.lead}</p>
              <p className="mt-2 text-[15px] leading-relaxed text-[#57534E]">{formula.body}</p>
            </div>
          ))}
        </div>
      </section>
    </article>
  );
};
