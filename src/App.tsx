import { useEffect, useMemo, useState } from 'react';
import { HashRouter, Route, Routes, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, BookOpen, Search, Sparkles, X } from 'lucide-react';
import { CATEGORIES, NOTES } from './data/notes';
import { DsAlgoMindMap } from './notes/DsAlgoMindMapNote';
import { OsMindMap } from './notes/OsMindMapNote';
import { CoMindMap } from './notes/CoMindMapNote';
import type { NoteCategory, NoteMeta } from './types/note';

const FEATURED_NOTE_ID = 'ds-algo-mindmap';
const OS_MINDMAP_NOTE_ID = 'os-mindmap';
const CO_MINDMAP_NOTE_ID = 'co-mindmap';
const DISMISSED_NEW_NOTE_KEY = 'dismissed_new_note_id';
const OVERVIEW_NOTE_ID = 'ai-models-agents';
const LLM_ECOSYSTEM = ['Claude', 'GPT / o 系列', 'Gemini', 'DeepSeek', 'Kimi', 'Qwen', 'GLM', 'Grok'];
const AGENT_ECOSYSTEM = [
  'Orca',
  'OpenCode',
  'Claude Code',
  'Codex',
  'Antigravity',
  'Copilot',
  'Cherry Studio',
  'MCP',
];

type Subtopic = { id: string; label: string; noteIds: string[] };

const SUBTOPICS: Subtopic[] = [
  {
    id: 'intro',
    label: '入门与复杂度基础',
    noteIds: ['algorithm-intro'],
  },
  {
    id: 'sort',
    label: '排序算法',
    noteIds: ['insertion-sort', 'shell-sort', 'bubble-sort', 'select-sort', 'quick-sort', 'heap-sort', 'merge-radix-sort'],
  },
  {
    id: 'linear',
    label: '线性表',
    noteIds: ['linked-list', 'doubly-circular-list', 'stack-queue'],
  },
  {
    id: 'tree-graph',
    label: '树与图',
    noteIds: ['binary-tree-preorder', 'graph-traversal'],
  },
  {
    id: 'ai-principle',
    label: 'AI原理',
    noteIds: [
      'ai-models-agents',
      'llm-principle',
      'api-principle',
      'ai-agent',
      'prompt-engineering',
      'rag-principle',
      'finetune-quant',
      'multimodal',
    ],
  },
  {
    id: 'computer-organization',
    label: '计算机组成原理',
    noteIds: ['co-mindmap', 'cs-overview', 'cs-number', 'cs-cache', 'cs-cpu', 'cs-busio'],
  },
];

function getLatestNote() {
  return [...NOTES].sort((a, b) => {
    const byDate = b.updatedAt.localeCompare(a.updatedAt);
    if (byDate !== 0) return byDate;
    return NOTES.indexOf(b) - NOTES.indexOf(a);
  })[0] ?? null;
}

function groupNotes(notes: NoteMeta[]) {
  const noteMap = new Map(notes.map((n) => [n.id, n]));
  const used = new Set<string>();
  const groups: { id: string; label: string; notes: NoteMeta[] }[] = [];

  for (const topic of SUBTOPICS) {
    const items = topic.noteIds.map((id) => noteMap.get(id)).filter((n): n is NoteMeta => !!n);
    if (items.length > 0) {
      items.forEach((n) => used.add(n.id));
      groups.push({ id: topic.id, label: topic.label, notes: items });
    }
  }

  const rest = notes.filter((n) => !used.has(n.id));
  if (rest.length > 0) {
    groups.push({ id: 'other', label: '其他笔记', notes: rest });
  }

  return groups;
}

interface ShelfPageProps {
  selectedCategory: NoteCategory;
  setSelectedCategory: (category: NoteCategory) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  dismissedNewNoteId: string | null;
  onDismissNewNote: (noteId: string) => void;
}

function ShelfPage({
  selectedCategory,
  setSelectedCategory,
  searchQuery,
  setSearchQuery,
  dismissedNewNoteId,
  onDismissNewNote,
}: ShelfPageProps) {
  const navigate = useNavigate();
  const latestNote = useMemo(() => getLatestNote(), []);

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return NOTES.filter((note) => {
      const matchCat = selectedCategory === '全部' || note.category === selectedCategory;
      if (!matchCat) return false;
      if (!q) return true;
      return (
        note.title.toLowerCase().includes(q) ||
        note.summary.toLowerCase().includes(q) ||
        note.chapter.toLowerCase().includes(q) ||
        note.category.toLowerCase().includes(q)
      );
    });
  }, [selectedCategory, searchQuery]);

  const showFeatured =
    !searchQuery.trim() && selectedCategory === '数据结构与算法';
  const showOsMindMap =
    !searchQuery.trim() && selectedCategory === '操作系统';
  const showCoMindMap =
    !searchQuery.trim() && selectedCategory === '计算机组成原理';

  const visibleNotes = useMemo(() => {
    let notes = filteredNotes;
    if (selectedCategory === '全部' && !searchQuery.trim()) {
      notes = notes.filter(
        (note) =>
          note.id !== FEATURED_NOTE_ID &&
          note.id !== OS_MINDMAP_NOTE_ID &&
          note.id !== CO_MINDMAP_NOTE_ID
      );
    }
    if (showFeatured) {
      notes = notes.filter((note) => note.id !== FEATURED_NOTE_ID);
    }
    if (showOsMindMap) {
      notes = notes.filter((note) => note.id !== OS_MINDMAP_NOTE_ID);
    }
    if (showCoMindMap) {
      notes = notes.filter((note) => note.id !== CO_MINDMAP_NOTE_ID);
    }
    return notes;
  }, [filteredNotes, showFeatured, showOsMindMap, showCoMindMap, selectedCategory, searchQuery]);

  const groupedNotes = useMemo(() => groupNotes(visibleNotes), [visibleNotes]);

  const showNewNoteBanner =
    !!latestNote &&
    dismissedNewNoteId !== latestNote.id &&
    !searchQuery.trim() &&
    (selectedCategory === '全部' || selectedCategory === latestNote.category);

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#2C2825]">
      <div className="mx-auto w-[94vw] max-w-[1440px] px-5 py-12 sm:px-8 sm:py-16">
        <header className="mb-10 border-b border-[#E8E2D9] pb-8">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#E6DFD3] bg-[#FDFBF7] px-3 py-1 text-sm font-medium text-[#78716C]">
                <BookOpen className="h-4 w-4 text-amber-700" />
                Personal Interactive Knowledge Base
              </div>
              <h1 className="font-serif-book text-3xl font-bold tracking-tight text-[#2C2825] sm:text-4xl">
                hao的交互知识库
              </h1>
              <p className="mt-2 text-[15px] leading-relaxed text-[#78716C]">
                把抽象的算法与底层原理，装订成可动手推演的纸质书页。
              </p>
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#9C948B]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="搜索笔记、章节或关键词..."
                className="w-full rounded-full border border-[#E2DBD0] bg-[#FDFBF7] py-2 pr-9 pl-10 text-sm text-[#2C2825] placeholder-[#A8A096] outline-none transition focus:border-amber-700/60 focus:bg-white focus:ring-4 focus:ring-amber-700/10"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="清空搜索"
                  className="absolute top-1/2 right-3 -translate-y-1/2 rounded-full p-0.5 text-[#9C948B] hover:bg-[#EFEAE1] hover:text-[#2C2825]"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          <nav className="mt-7 flex flex-wrap items-center gap-2" aria-label="知识库分类筛选">
            {CATEGORIES.map((category) => {
              const isActive = selectedCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => setSelectedCategory(category)}
                  className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
                    isActive
                      ? 'bg-[#2C2825] text-[#FAF8F5] shadow-xs'
                      : 'border border-[#E6DFD3] bg-[#FDFBF7] text-[#645D57] hover:border-[#D5CCC0] hover:bg-white hover:text-[#2C2825]'
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </nav>
        </header>

        {showNewNoteBanner && latestNote && (
          <div className="mb-6 flex items-start gap-3 rounded-2xl border border-[#E6DFD3] bg-[#FDFBF7] px-4 py-3.5 sm:items-center sm:px-5">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-sm font-bold tracking-wide text-amber-800">
                  NEW
                </span>
                <p className="min-w-0 truncate text-sm font-medium text-[#3F3A36] sm:text-[15px]">
                  {latestNote.title}
                </p>
              </div>
              <p className="mt-1 text-[15px] leading-relaxed text-[#78716C]">
                {latestNote.summary}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onDismissNewNote(latestNote.id);
                  navigate(`/note/${latestNote.id}`);
                }}
                className="rounded-full border border-[#E6DFD3] bg-white px-3 py-1.5 text-sm font-medium text-amber-800 transition hover:border-[#D4CBBF] hover:bg-amber-50"
              >
                翻开阅读 →
              </button>
              <button
                type="button"
                aria-label="关闭新笔记提示"
                onClick={() => onDismissNewNote(latestNote.id)}
                className="rounded-full p-1.5 text-[#9C948B] transition hover:bg-[#EFEAE1] hover:text-[#2C2825]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {visibleNotes.length > 0 || showFeatured || showOsMindMap || showCoMindMap ? (
          <main className="space-y-10">
            {showFeatured && <DsAlgoMindMap />}
            {showOsMindMap && <OsMindMap />}
            {showCoMindMap && <CoMindMap />}

            {groupedNotes.map((group) => (
              <section key={group.id} className="space-y-4">
                <div className="flex items-center gap-3">
                  <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#7FA38D]" aria-hidden="true" />
                  <span className="shrink-0 text-[15px] font-semibold tracking-wide text-[#5F6F65]">
                    {group.label} · {group.notes.length} 篇
                  </span>
                  <span className="h-px flex-1 border-t border-dashed border-[#DCD4C8]" aria-hidden="true" />
                </div>

                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {group.notes.map((note) => {
                    if (note.id === OVERVIEW_NOTE_ID && group.id === 'ai-principle') {
                      return (
                        <button
                          key={note.id}
                          type="button"
                          aria-label={`打开笔记：${note.title}`}
                          onClick={() => navigate(`/note/${note.id}`)}
                          className="group relative col-span-full rounded-2xl border border-[#D8E4DB] bg-white px-7 py-6 text-left shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-[#AFC9B6] hover:shadow-[0_14px_30px_-10px_rgba(44,40,37,0.12)] lg:-mx-4 lg:px-7 lg:py-6"
                        >
                          <div className="grid gap-5 lg:grid-cols-[42fr_38fr_20fr] lg:gap-6">
                            <div>
                              <div className="mb-4 flex flex-wrap items-center gap-2">
                                <span className="rounded-full border border-[#B8D0C1] bg-[#EFF5F1] px-2.5 py-0.5 text-[15px] font-bold text-[#5F7F6A]">
                                  AI.00 · 全景图鉴
                                </span>
                                <span className="rounded-full bg-[#F3EFE8] px-2.5 py-0.5 text-[15px] font-medium text-[#57534E]">
                                  {note.category}
                                </span>
                              </div>

                              <h2 className="font-serif-book text-2xl font-bold text-[#2C2825] transition-colors group-hover:text-amber-800">
                                {note.title}
                              </h2>

                              <p className="mt-2.5 text-[15px] leading-relaxed text-[#645D57]">{note.summary}</p>
                              <p className="mt-1.5 text-[15px] leading-relaxed text-[#645D57]">
                                以第一人称实测视角逐项对比各大基座与智能体的定位、强项和局限，帮你把“谁来想、谁来做”的分工理清。
                              </p>
                            </div>

                            <div className="rounded-xl border border-[#EAE3D7] bg-[#FAF8F5] p-4">
                              <div className="text-[15px] font-bold tracking-wide text-[#5F6F65]">01 大模型基座</div>
                              <div className="mt-2 flex flex-wrap gap-1.5">
                                {LLM_ECOSYSTEM.map((brand, index) => (
                                  <span
                                    key={brand}
                                    className="inline-flex items-center gap-1.5 rounded-full border border-[#E6DFD3] bg-white px-2.5 py-1 text-[15px] font-medium text-[#4A443F]"
                                  >
                                    <span
                                      className="h-1.5 w-1.5 rounded-full"
                                      style={{ backgroundColor: index % 2 === 0 ? '#7FA38D' : '#C4925A' }}
                                      aria-hidden="true"
                                    />
                                    {brand}
                                  </span>
                                ))}
                              </div>

                              <div className="mt-3 border-t border-dashed border-[#DFD8CE] pt-3">
                                <div className="text-[15px] font-bold tracking-wide text-[#7A633F]">02 AI Agent</div>
                                <div className="mt-2 flex flex-wrap gap-1.5">
                                  {AGENT_ECOSYSTEM.map((brand, index) => (
                                    <span
                                      key={brand}
                                      className="inline-flex items-center gap-1.5 rounded-full border border-[#E6DFD3] bg-white px-2.5 py-1 text-[15px] font-medium text-[#4A443F]"
                                    >
                                      <span
                                        className="h-1.5 w-1.5 rounded-full"
                                        style={{ backgroundColor: index % 2 === 0 ? '#6B8E78' : '#9B6BF2' }}
                                        aria-hidden="true"
                                      />
                                      {brand}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            </div>

                            <div className="flex flex-col items-start justify-center gap-3 lg:items-end lg:text-right">
                              <p className="text-[15px] leading-relaxed text-[#645D57]">
                                16 款实测对比 · 附选型公式
                              </p>
                              <span className="inline-flex items-center gap-1 rounded-xl bg-[#6B8E78] px-4 py-2.5 text-[15px] font-bold text-white shadow-sm transition group-hover:bg-[#5B7D68]">
                                翻阅全景图鉴 →
                              </span>
                            </div>
                          </div>
                        </button>
                      );
                    }

                    return (
                      <button
                        key={note.id}
                        type="button"
                        aria-label={`打开笔记：${note.title}`}
                        onClick={() => navigate(`/note/${note.id}`)}
                        className="group relative flex flex-col justify-between rounded-2xl border border-[#E6DFD3] bg-[#FDFBF7] p-6 text-left transition-all duration-200 hover:-translate-y-1 hover:border-[#D4CBBF] hover:bg-white hover:shadow-[0_14px_30px_-10px_rgba(44,40,37,0.12)]"
                      >
                        <div>
                          <div className="mb-4 flex items-center justify-between gap-2">
                            <span className="font-mono text-sm font-medium text-[#8C837A]">
                              {note.chapter}
                            </span>
                            <span className="rounded-full bg-[#F3EFE8] px-2.5 py-0.5 text-sm font-medium text-[#57534E]">
                              {note.category}
                            </span>
                          </div>

                          <h2 className="font-serif-book text-xl font-bold text-[#2C2825] transition-colors group-hover:text-amber-800">
                            {note.title}
                          </h2>

                          <p className="mt-2.5 text-[15px] leading-relaxed text-[#645D57]">{note.summary}</p>
                        </div>

                        <div className="mt-6 flex items-center justify-between border-t border-[#EFEAE1] pt-4 text-sm text-[#8C837A]">
                          <span className="inline-flex items-center gap-1 font-medium text-amber-800/90">
                            <Sparkles className="h-4 w-4" />
                            交互演示
                          </span>
                          <span className="transition-transform duration-200 group-hover:translate-x-0.5">
                            翻开阅读 →
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            ))}
          </main>
        ) : (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#DFD8CE] bg-[#FDFBF7]/70 px-6 py-16 text-center">
            <BookOpen className="mb-3 h-8 w-8 text-[#B8AFA4]" />
            <p className="font-serif-book text-lg font-medium text-[#4A443F]">
              书架上暂时还没有匹配的笔记
            </p>
            <p className="mt-1 text-[15px] leading-relaxed text-[#8C837A]">
              可以切换其他分类，或清空关键词重新检索。
            </p>
            {(selectedCategory !== '全部' || searchQuery) && (
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('全部');
                  setSearchQuery('');
                }}
                className="mt-4 rounded-full border border-[#DFD8CE] bg-white px-4 py-1.5 text-sm font-medium text-[#3F3A36] transition hover:bg-[#F3EFE8]"
              >
                显示全部笔记
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function NotePage({ onOpenNote }: { onOpenNote: (noteId: string) => void }) {
  const { noteId } = useParams<{ noteId: string }>();
  const navigate = useNavigate();

  const activeNote = useMemo(
    () => NOTES.find((note) => note.id === noteId) ?? null,
    [noteId]
  );

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [noteId]);

  useEffect(() => {
    if (noteId) onOpenNote(noteId);
  }, [noteId, onOpenNote]);

  if (!activeNote) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#FAF8F5] px-6 text-center text-[#2C2825]">
        <BookOpen className="mb-4 h-10 w-10 text-[#B8AFA4]" />
        <h1 className="font-serif-book text-2xl font-bold">这篇笔记还没有收录</h1>
        <p className="mt-2 text-[15px] leading-relaxed text-[#78716C]">请返回书架选择其他章节。</p>
        <button
          type="button"
          onClick={() => navigate('/')}
          className="mt-5 rounded-full border border-[#E6DFD3] bg-white px-4 py-2 text-sm font-medium text-[#3F3A36] transition hover:bg-[#FDFBF7]"
        >
          返回书架
        </button>
      </div>
    );
  }

  const NoteComponent = activeNote.component;

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#2C2825]">
      <header className="sticky top-0 z-30 border-b border-[#E8E2D9] bg-[#FAF8F5]/90 backdrop-blur-md">
        <div className="mx-auto flex w-[94vw] max-w-[1440px] items-center justify-between px-4 py-3.5 sm:px-6">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#DFD8CE] bg-white px-4 py-1.5 text-sm font-medium text-[#3F3A36] shadow-2xs transition hover:-translate-x-0.5 hover:border-[#C8BFB2] hover:bg-[#FDFBF7]"
          >
            <ArrowLeft className="h-4 w-4" />
            返回书架
          </button>

          <div className="hidden items-center gap-2 text-sm text-[#78716C] sm:flex">
            <span>{activeNote.chapter}</span>
            <span>·</span>
            <span className="font-medium text-[#2C2825]">{activeNote.title}</span>
          </div>
        </div>
      </header>

      <main className="mx-auto w-[94vw] max-w-[1440px] px-4 py-8 sm:px-6 sm:py-12">
        <NoteComponent />
      </main>
    </div>
  );
}

export function App() {
  const [selectedCategory, setSelectedCategory] = useState<NoteCategory>('全部');
  const [searchQuery, setSearchQuery] = useState('');
  const [dismissedNewNoteId, setDismissedNewNoteId] = useState<string | null>(() => {
    try {
      return localStorage.getItem(DISMISSED_NEW_NOTE_KEY);
    } catch {
      return null;
    }
  });

  const dismissNewNote = (noteId: string) => {
    setDismissedNewNoteId(noteId);
    try {
      localStorage.setItem(DISMISSED_NEW_NOTE_KEY, noteId);
    } catch {
      // ignore storage errors
    }
  };

  const handleOpenNote = (noteId: string) => {
    const latestNote = getLatestNote();
    if (latestNote && noteId === latestNote.id) {
      dismissNewNote(noteId);
    }
  };

  return (
    <HashRouter>
      <Routes>
        <Route
          path="/"
          element={
            <ShelfPage
              selectedCategory={selectedCategory}
              setSelectedCategory={setSelectedCategory}
              searchQuery={searchQuery}
              setSearchQuery={setSearchQuery}
              dismissedNewNoteId={dismissedNewNoteId}
              onDismissNewNote={dismissNewNote}
            />
          }
        />
        <Route path="/note/:noteId" element={<NotePage onOpenNote={handleOpenNote} />} />
      </Routes>
    </HashRouter>
  );
}

export default App;
