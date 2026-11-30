import React, { useEffect, useMemo, useState } from 'react';
import AdminLayout from './AdminLayout.jsx';
import MascotCharacter from '../chatbot/MascotCharacter.jsx';
import {
    Plus,
    Bot,
    Sparkles,
    Search,
    CheckCircle2,
    XCircle,
    Trash2,
    Edit3,
    X,
    Send,
    ShieldCheck,
    BookOpen,
    Tag,
    Zap,
    Play,
    Database,
    Filter,
} from 'lucide-react';
import { api, apiErrorMessage } from '../../services/api.js';

function Toast({ message, type = 'success' }) {
    if (!message) return null;
    return (
        <div
            className={`fixed top-5 right-5 z-50 px-5 py-3 rounded-xl shadow-xl flex items-center gap-3 text-sm animate-bounce ${
                type === 'error' ? 'bg-red-700 text-white' : 'bg-[#1c1a17] text-white'
            }`}
        >
            {type === 'error' ? (
                <XCircle className="w-5 h-5 text-red-300 shrink-0" />
            ) : (
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            )}
            <span>{message}</span>
        </div>
    );
}

const DEFAULT_CATEGORIES = [
    'Program & Kelas',
    'Pendaftaran & Biaya',
    'Jadwal & Studio',
    'Talenta & Booking',
    'Event & Pageant',
    'Profil & Agensi',
    'FAQ Umum',
    'Lainnya',
];

const EMOTION_OPTIONS = [
    { value: 'happy', label: 'Ceria & Ramah (Happy)', badge: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
    { value: 'thinking', label: 'Analitis & Informatif (Thinking)', badge: 'bg-sky-50 text-sky-700 border-sky-200' },
    { value: 'surprised', label: 'Antusias & Kagum (Surprised)', badge: 'bg-amber-50 text-amber-700 border-amber-200' },
    { value: 'idle', label: 'Tenang & Netral (Idle)', badge: 'bg-stone-100 text-stone-700 border-stone-200' },
    { value: 'sad', label: 'Simpati / Permohonan Maaf (Sad)', badge: 'bg-rose-50 text-rose-700 border-rose-200' },
];

const PRIORITY_OPTIONS = [
    { value: 9, label: 'Utama (Prioritas Tertinggi)' },
    { value: 7, label: 'Tinggi' },
    { value: 5, label: 'Normal (Standar)' },
    { value: 3, label: 'Tambahan' },
];

const emptyForm = {
    title: '',
    category: 'Program & Kelas',
    keywordsInput: '',
    content: '',
    emotion: 'happy',
    priority: 5,
    isActive: true,
};

export default function AdminChatbotKnowledge() {
    const [items, setItems] = useState([]);
    const [meta, setMeta] = useState({
        total: 0,
        active: 0,
        draft: 0,
        categories: DEFAULT_CATEGORIES,
    });
    const [loading, setLoading] = useState(true);
    const [toast, setToast] = useState(null);

    // Filter & Search states
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedCategory, setSelectedCategory] = useState('Semua');
    const [statusFilter, setStatusFilter] = useState('Semua');

    // Modal states
    const [modalOpen, setModalOpen] = useState(false);
    const [editingItem, setEditingItem] = useState(null);
    const [form, setForm] = useState(emptyForm);
    const [submitting, setSubmitting] = useState(false);
    const [seeding, setSeeding] = useState(false);

    // Live Simulator states
    const [simulatorOpen, setSimulatorOpen] = useState(true);
    const [simInput, setSimInput] = useState('');
    const [simLoading, setSimLoading] = useState(false);
    const [simEmotion, setSimEmotion] = useState('happy');
    const [simResult, setSimResult] = useState({
        question: '',
        reply: 'Halo Admin! ✨ Tambahkan atau pilih salah satu knowledge di bawah, lalu uji pertanyaannya di sini untuk melihat respons langsung dari Robot Kijang AI! 🦌',
        emotion: 'happy',
        matched_knowledge: null,
    });

    const showToast = (msg, type = 'success') => {
        setToast({ msg, type });
        setTimeout(() => setToast(null), 3500);
    };

    const loadKnowledge = async () => {
        try {
            const response = await api('/api/admin/chatbot-knowledge');
            setItems(response.items || []);
            if (response.meta) {
                setMeta(response.meta);
            }
        } catch (e) {
            showToast(apiErrorMessage(e), 'error');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadKnowledge();
    }, []);

    const categoriesList = useMemo(() => {
        return meta.categories?.length ? meta.categories : DEFAULT_CATEGORIES;
    }, [meta.categories]);

    const filteredItems = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return items.filter((item) => {
            if (selectedCategory !== 'Semua' && item.category !== selectedCategory) {
                return false;
            }
            if (statusFilter !== 'Semua' && item.status !== statusFilter) {
                return false;
            }
            if (!q) return true;

            const inTitle = item.title?.toLowerCase().includes(q);
            const inContent = item.content?.toLowerCase().includes(q);
            const inCategory = item.category?.toLowerCase().includes(q);
            const inKeywords = (item.keywords || []).some((kw) => kw.toLowerCase().includes(q));
            return inTitle || inContent || inCategory || inKeywords;
        });
    }, [items, searchQuery, selectedCategory, statusFilter]);

    const parsedPreviewKeywords = useMemo(() => {
        if (!form.keywordsInput.trim()) return [];
        return form.keywordsInput
            .split(/[,;\n]+/)
            .map((k) => k.trim().toLowerCase())
            .filter((k, idx, arr) => k.length > 0 && arr.indexOf(k) === idx)
            .slice(0, 25);
    }, [form.keywordsInput]);

    const openAdd = () => {
        setEditingItem(null);
        setForm(emptyForm);
        setModalOpen(true);
    };

    const openEdit = (item) => {
        setEditingItem(item);
        setForm({
            title: item.title || '',
            category: item.category || 'Program & Kelas',
            keywordsInput: (item.keywords || []).join(', '),
            content: item.content || '',
            emotion: item.emotion || 'happy',
            priority: item.priority || 5,
            isActive: item.status === 'Aktif',
        });
        setModalOpen(true);
    };

    const closeModal = () => {
        setModalOpen(false);
        setEditingItem(null);
        setForm(emptyForm);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSubmitting(true);

        const payload = {
            title: form.title,
            category: form.category,
            keywords: parsedPreviewKeywords,
            content: form.content,
            emotion: form.emotion,
            priority: Number(form.priority),
            status: form.isActive ? 'Aktif' : 'Draft',
        };

        try {
            if (editingItem) {
                await api(`/api/admin/chatbot-knowledge/${editingItem.id}`, {
                    method: 'PUT',
                    body: JSON.stringify(payload),
                });
                showToast('Knowledge chatbot berhasil diperbarui & disinkronkan!');
            } else {
                await api('/api/admin/chatbot-knowledge', {
                    method: 'POST',
                    body: JSON.stringify(payload),
                });
                showToast('Knowledge baru berhasil ditambahkan ke AI Chatbot!');
            }
            closeModal();
            await loadKnowledge();
        } catch (err) {
            showToast(apiErrorMessage(err), 'error');
        } finally {
            setSubmitting(false);
        }
    };

    const handleToggleStatus = async (item) => {
        try {
            const updated = await api(`/api/admin/chatbot-knowledge/${item.id}/toggle`, {
                method: 'PATCH',
            });
            showToast(
                updated.status === 'Aktif'
                    ? `"${item.title}" diaktifkan pada Chatbot AI.`
                    : `"${item.title}" disimpan sebagai Draft (nonaktif).`
            );
            await loadKnowledge();
        } catch (err) {
            showToast(apiErrorMessage(err), 'error');
        }
    };

    const handleDelete = async (item) => {
        if (!window.confirm(`Hapus knowledge "${item.title}" dari memori Chatbot AI?`)) return;
        try {
            await api(`/api/admin/chatbot-knowledge/${item.id}`, {
                method: 'DELETE',
            });
            showToast('Knowledge chatbot berhasil dihapus.');
            await loadKnowledge();
        } catch (err) {
            showToast(apiErrorMessage(err), 'error');
        }
    };

    const handleSeedDefaults = async () => {
        setSeeding(true);
        try {
            const res = await api('/api/admin/chatbot-knowledge/seed', {
                method: 'POST',
            });
            showToast(res.message || 'Template knowledge berhasil dimuat!');
            await loadKnowledge();
        } catch (err) {
            showToast(apiErrorMessage(err), 'error');
        } finally {
            setSeeding(false);
        }
    };

    const runSimulation = async (customQuestion = null) => {
        const questionToAsk = (customQuestion ?? simInput).trim();
        if (!questionToAsk || simLoading) return;

        if (customQuestion) {
            setSimInput(customQuestion);
            setSimulatorOpen(true);
        }

        setSimLoading(true);
        setSimEmotion('thinking');

        try {
            const res = await api('/api/admin/chatbot-knowledge/test', {
                method: 'POST',
                body: JSON.stringify({ message: questionToAsk }),
            });
            setSimEmotion(res.emotion || 'happy');
            setSimResult({
                question: questionToAsk,
                reply: res.reply,
                emotion: res.emotion || 'happy',
                matched_knowledge: res.matched_knowledge || null,
                provider: res.provider || 'local_fallback',
            });
        } catch (err) {
            setSimEmotion('sad');
            showToast(apiErrorMessage(err), 'error');
        } finally {
            setSimLoading(false);
        }
    };

    const getEmotionMeta = (emotionKey) => {
        return EMOTION_OPTIONS.find((e) => e.value === emotionKey) || EMOTION_OPTIONS[0];
    };

    const getPriorityLabel = (p) => {
        if (p >= 8) return { text: 'Prioritas Utama', cls: 'bg-[#1c1a17] text-white' };
        if (p >= 6) return { text: 'Prioritas Tinggi', cls: 'bg-[#ede6dc] text-[#1c1a17]' };
        if (p >= 4) return { text: 'Standar', cls: 'bg-[#f7f5f0] text-[#635c55]' };
        return { text: 'Tambahan', cls: 'bg-gray-100 text-gray-600' };
    };

    const activeCategoriesCount = useMemo(() => {
        const set = new Set(items.filter((i) => i.status === 'Aktif').map((i) => i.category));
        return set.size;
    }, [items]);

    return (
        <AdminLayout
            activeNav="Knowledge Chatbot AI"
            breadcrumb="Knowledge Chatbot AI"
            onSearch={(val) => setSearchQuery(val)}
        >
            <Toast message={toast?.msg} type={toast?.type} />

            {/* ================= PAGE HEADER ================= */}
            <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
                <div>
                    <span className="text-[10.5px] tracking-[0.28em] uppercase font-semibold text-[#8c827a] block mb-1">
                        KECERDASAN BUATAN & BASIS PENGETAHUAN
                    </span>
                    <h1 className="font-serif text-3xl sm:text-4xl text-[#1c1a17] font-normal tracking-tight">
                        Knowledge Chatbot AI
                    </h1>
                    <p className="text-xs sm:text-sm text-[#78716c] mt-1 max-w-2xl">
                        Tambahkan materi pengetahuan umum, FAQ terbaru, info kelas, atau prosedur agensi agar Robot Kijang AI semakin cerdas menjawab pertanyaan pengunjung.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                    <button
                        type="button"
                        onClick={() => setSimulatorOpen((prev) => !prev)}
                        className="inline-flex items-center gap-2 bg-white hover:bg-[#f0ebe3] text-[#1c1a17] border border-[#ded7cb] px-3.5 py-2.5 rounded-xl text-xs font-medium shadow-2xs transition cursor-pointer"
                    >
                        <Bot className="w-4 h-4 text-[#7d756d]" />
                        {simulatorOpen ? 'Sembunyikan Simulator' : 'Uji Coba Chatbot'}
                    </button>

                    <button
                        type="button"
                        disabled={seeding}
                        onClick={handleSeedDefaults}
                        className="inline-flex items-center gap-2 bg-white hover:bg-[#f0ebe3] text-[#1c1a17] border border-[#ded7cb] px-3.5 py-2.5 rounded-xl text-xs font-medium shadow-2xs transition disabled:opacity-50 cursor-pointer"
                    >
                        <Database className="w-4 h-4 text-[#7d756d]" />
                        {seeding ? 'Memuat...' : 'Muat Template Awal'}
                    </button>

                    <button
                        type="button"
                        onClick={openAdd}
                        className="inline-flex items-center gap-2 bg-[#1c1a17] hover:bg-black text-white px-4 py-2.5 rounded-xl text-xs sm:text-sm font-medium shadow-sm transition cursor-pointer"
                    >
                        <Plus className="w-4 h-4" />
                        Tambah Knowledge
                    </button>
                </div>
            </div>

            {/* ================= SUMMARY KPI CARDS ================= */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white rounded-2xl border border-[#ede7dd] p-5 shadow-2xs">
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-xs text-[#8c827a] font-medium">Total Materi Knowledge</span>
                        <div className="w-8 h-8 rounded-xl bg-[#f7f5f0] flex items-center justify-center text-[#1c1a17]">
                            <BookOpen className="w-4 h-4" />
                        </div>
                    </div>
                    <p className="font-serif text-3xl text-[#1c1a17]">{items.length}</p>
                    <span className="text-[11px] text-[#8c827a] mt-1 block">
                        Tersimpan di database utama
                    </span>
                </div>

                <div className="bg-white rounded-2xl border border-[#ede7dd] p-5 shadow-2xs">
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-xs text-[#8c827a] font-medium">Aktif Dipelajari AI</span>
                        <div className="w-8 h-8 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-700">
                            <Zap className="w-4 h-4" />
                        </div>
                    </div>
                    <p className="font-serif text-3xl text-[#1c1a17]">
                        {items.filter((i) => i.status === 'Aktif').length}
                    </p>
                    <span className="text-[11px] text-emerald-700 font-medium mt-1 block">
                        {items.filter((i) => i.status !== 'Aktif').length} tersimpan sebagai Draft
                    </span>
                </div>

                <div className="bg-white rounded-2xl border border-[#ede7dd] p-5 shadow-2xs">
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-xs text-[#8c827a] font-medium">Cakupan Topik Aktif</span>
                        <div className="w-8 h-8 rounded-xl bg-[#f7f5f0] flex items-center justify-center text-[#1c1a17]">
                            <Sparkles className="w-4 h-4" />
                        </div>
                    </div>
                    <p className="font-serif text-3xl text-[#1c1a17]">{activeCategoriesCount}</p>
                    <span className="text-[11px] text-[#8c827a] mt-1 block">
                        Dari {categoriesList.length} kategori publik tersedia
                    </span>
                </div>

                <div className="bg-white rounded-2xl border border-[#ede7dd] p-5 shadow-2xs">
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-xs text-[#8c827a] font-medium">Proteksi Data Rahasia</span>
                        <div className="w-8 h-8 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-700">
                            <ShieldCheck className="w-4 h-4" />
                        </div>
                    </div>
                    <p className="text-base font-semibold text-[#1c1a17] mt-1.5">Zero-Leak Guardrail</p>
                    <span className="text-[11px] text-[#8c827a] mt-1 block">
                        Data siswa & keuangan tetap terkunci aman
                    </span>
                </div>
            </div>

            {/* ================= LIVE SIMULATOR PANEL ================= */}
            {simulatorOpen && (
                <div className="bg-white rounded-2xl border border-[#e3dacd] p-5 sm:p-6 shadow-xs">
                    <div className="flex flex-col lg:flex-row items-center gap-6">
                        {/* Mascot Live Reaction Preview */}
                        <div className="flex flex-col items-center justify-center bg-gradient-to-b from-[#fbf9f5] to-[#f2ece2] rounded-2xl border border-[#ede7dd] px-6 py-4 shrink-0 w-full lg:w-52">
                            <MascotCharacter
                                emotion={simEmotion}
                                isTalking={simLoading}
                                isWaving={simEmotion === 'happy'}
                                size="sm"
                                interactive={true}
                            />
                            <span className="mt-2 text-[11px] font-semibold text-[#1c1a17]">
                                Robot Kijang AI
                            </span>
                            <span className="text-[10px] text-[#8c827a] uppercase tracking-wider">
                                Ekspresi: {simEmotion}
                            </span>
                        </div>

                        {/* Simulator Input & Response */}
                        <div className="flex-1 w-full space-y-3.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                    <h3 className="text-sm font-semibold text-[#1c1a17] flex items-center gap-2">
                                        <Sparkles className="w-4 h-4 text-amber-600" />
                                        Simulator Uji Coba Knowledge Langsung
                                    </h3>
                                    <p className="text-xs text-[#78716c]">
                                        Ketik pertanyaan layaknya pengunjung website untuk memverifikasi apakah knowledge baru sudah dipahami oleh AI.
                                    </p>
                                </div>
                                {simResult.matched_knowledge && (
                                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-800 border border-emerald-200">
                                        <CheckCircle2 className="w-3.5 h-3.5" />
                                        Cocok dengan: {simResult.matched_knowledge.title}
                                    </span>
                                )}
                            </div>

                            {/* Response Bubble */}
                            <div className="bg-[#fbf9f5] border border-[#ede7dd] rounded-xl p-4 text-xs sm:text-sm text-[#1c1a17] leading-relaxed">
                                {simResult.question && (
                                    <div className="mb-2 pb-2 border-b border-[#ede7dd]/70 flex items-center gap-2 text-xs text-[#78716c]">
                                        <span className="font-semibold text-[#1c1a17]">Pertanyaan Uji:</span>
                                        <span>"{simResult.question}"</span>
                                    </div>
                                )}
                                <p className="whitespace-pre-line">
                                    {simLoading ? 'Robot Kijang AI sedang membaca basis pengetahuan...' : simResult.reply}
                                </p>
                            </div>

                            {/* Test Form */}
                            <form
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    runSimulation();
                                }}
                                className="flex flex-col sm:flex-row gap-2.5"
                            >
                                <input
                                    type="text"
                                    value={simInput}
                                    onChange={(e) => setSimInput(e.target.value)}
                                    placeholder="Contoh: Bagaimana prosedur booking model atau jadwal latihan studio?"
                                    className="flex-1 bg-[#fbfaf8] border border-[#ded7cb] rounded-xl px-4 py-2.5 text-xs sm:text-sm text-[#1c1a17] focus:outline-none focus:border-[#1c1a17]"
                                />
                                <button
                                    type="submit"
                                    disabled={simLoading || !simInput.trim()}
                                    className="inline-flex items-center justify-center gap-2 bg-[#1c1a17] hover:bg-black text-white px-5 py-2.5 rounded-xl text-xs font-medium transition disabled:opacity-50 cursor-pointer shrink-0"
                                >
                                    <Send className="w-3.5 h-3.5" />
                                    {simLoading ? 'Menguji...' : 'Tes Pertanyaan'}
                                </button>
                            </form>
                        </div>
                    </div>
                </div>
            )}

            {/* ================= SEARCH & FILTER BAR ================= */}
            <div className="bg-white rounded-2xl border border-[#ede7dd] p-4 shadow-2xs space-y-3">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    {/* Search Input */}
                    <div className="relative flex-1">
                        <Search className="w-4 h-4 text-[#8c827a] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Cari berdasarkan judul topik, kata kunci (keyword), atau isi jawaban..."
                            className="w-full pl-10 pr-4 py-2 bg-[#fbfaf8] border border-[#e5ded4] rounded-xl text-xs text-[#1c1a17] focus:outline-none focus:border-[#1c1a17]"
                        />
                    </div>

                    {/* Status Filter */}
                    <div className="flex items-center gap-1.5 bg-[#f7f5f0] p-1 rounded-xl border border-[#ede7dd] shrink-0">
                        {['Semua', 'Aktif', 'Draft'].map((st) => (
                            <button
                                key={st}
                                type="button"
                                onClick={() => setStatusFilter(st)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                                    statusFilter === st
                                        ? 'bg-[#1c1a17] text-white shadow-2xs'
                                        : 'text-[#635c55] hover:text-[#1c1a17]'
                                }`}
                            >
                                {st}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Category Filter Pills */}
                <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
                    <span className="inline-flex items-center gap-1 text-[11px] text-[#8c827a] font-medium shrink-0 mr-1">
                        <Filter className="w-3.5 h-3.5" />
                        Kategori:
                    </span>
                    {['Semua', ...categoriesList].map((cat) => (
                        <button
                            key={cat}
                            type="button"
                            onClick={() => setSelectedCategory(cat)}
                            className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                                selectedCategory === cat
                                    ? 'bg-[#1c1a17] text-white'
                                    : 'bg-[#f7f5f0] text-[#635c55] hover:bg-[#ede6dc]'
                            }`}
                        >
                            {cat}
                        </button>
                    ))}
                </div>
            </div>

            {/* ================= KNOWLEDGE CARDS LIST ================= */}
            {loading ? (
                <div className="p-12 text-center text-sm text-[#78716c]">
                    Memuat basis pengetahuan Chatbot AI...
                </div>
            ) : filteredItems.length === 0 ? (
                <div className="bg-white rounded-2xl border border-[#ede7dd] p-12 text-center space-y-4">
                    <div className="w-14 h-14 rounded-2xl bg-[#f7f5f0] border border-[#ede7dd] flex items-center justify-center mx-auto text-[#8c827a]">
                        <Bot className="w-7 h-7" />
                    </div>
                    <div>
                        <h3 className="font-serif text-xl text-[#1c1a17]">
                            {items.length === 0
                                ? 'Belum Ada Knowledge Kustom'
                                : 'Tidak Ada Knowledge yang Sesuai Filter'}
                        </h3>
                        <p className="text-xs text-[#78716c] max-w-md mx-auto mt-1">
                            {items.length === 0
                                ? 'Mulai tambahkan pengetahuan seputar jadwal, kelas, prosedur booking, atau klik "Muat Template Awal" untuk mengisi contoh materi siap pakai.'
                                : 'Coba ubah kata kunci pencarian atau pilih kategori lainnya.'}
                        </p>
                    </div>
                    {items.length === 0 && (
                        <div className="flex items-center justify-center gap-3 pt-2">
                            <button
                                type="button"
                                onClick={handleSeedDefaults}
                                disabled={seeding}
                                className="inline-flex items-center gap-2 bg-white hover:bg-[#f0ebe3] text-[#1c1a17] border border-[#ded7cb] px-4 py-2.5 rounded-xl text-xs font-medium transition cursor-pointer"
                            >
                                <Database className="w-4 h-4" />
                                Muat 5 Template Awal
                            </button>
                            <button
                                type="button"
                                onClick={openAdd}
                                className="inline-flex items-center gap-2 bg-[#1c1a17] hover:bg-black text-white px-4 py-2.5 rounded-xl text-xs font-medium transition cursor-pointer"
                            >
                                <Plus className="w-4 h-4" />
                                Tambah Knowledge Pertama
                            </button>
                        </div>
                    )}
                </div>
            ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                    {filteredItems.map((item) => {
                        const isActive = item.status === 'Aktif';
                        const emotionMeta = getEmotionMeta(item.emotion);
                        const prioMeta = getPriorityLabel(item.priority);
                        const sampleQuestion =
                            item.keywords && item.keywords.length > 0
                                ? `Info tentang ${item.keywords[0]}`
                                : item.title;

                        return (
                            <div
                                key={item.id}
                                className={`bg-white rounded-2xl border p-6 shadow-2xs flex flex-col justify-between transition ${
                                    isActive ? 'border-[#ede7dd]' : 'border-gray-200 opacity-75'
                                }`}
                            >
                                <div>
                                    {/* Top Badges */}
                                    <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                                        <div className="flex flex-wrap items-center gap-1.5">
                                            <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#f4efe6] text-[#5c534a] border border-[#e6dfd3]">
                                                {item.category}
                                            </span>
                                            <span className={`px-2.5 py-1 rounded-full text-[10.5px] font-medium ${prioMeta.cls}`}>
                                                {prioMeta.text}
                                            </span>
                                        </div>

                                        <span
                                            className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-medium border ${emotionMeta.badge}`}
                                        >
                                            Ekspresi: {item.emotion}
                                        </span>
                                    </div>

                                    {/* Title */}
                                    <h4 className="font-semibold text-base text-[#1c1a17] mb-2.5 leading-snug">
                                        {item.title}
                                    </h4>

                                    {/* Content Answer Box */}
                                    <div className="text-xs text-[#4a4540] leading-relaxed bg-[#fbf9f5] p-4 rounded-xl border border-[#ede7dd]/70 mb-3.5 whitespace-pre-line">
                                        {item.content}
                                    </div>

                                    {/* Trigger Keywords */}
                                    {item.keywords && item.keywords.length > 0 && (
                                        <div className="flex flex-wrap items-center gap-1.5 mb-4">
                                            <Tag className="w-3.5 h-3.5 text-[#8c827a] mr-0.5 shrink-0" />
                                            {item.keywords.map((kw, idx) => (
                                                <span
                                                    key={idx}
                                                    className="px-2 py-0.5 rounded-md text-[11px] bg-[#f7f5f0] text-[#635c55] border border-[#e5ded4]"
                                                >
                                                    {kw}
                                                </span>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                {/* Card Footer Actions */}
                                <div className="pt-3 border-t border-[#f3efe8] flex flex-wrap items-center justify-between gap-2 text-xs">
                                    <div className="flex items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={() => runSimulation(sampleQuestion)}
                                            title="Uji pertanyaan ini di Simulator AI"
                                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium text-[#1c1a17] bg-[#f7f5f0] hover:bg-[#ede6dc] transition cursor-pointer"
                                        >
                                            <Play className="w-3 h-3 fill-current" />
                                            Coba Tanya AI
                                        </button>
                                        <span className="text-[11px] text-[#9e968f] hidden sm:inline">
                                            {item.updated_human}
                                        </span>
                                    </div>

                                    <div className="flex items-center gap-2">
                                        <span className="text-[#68625c] text-[11px]">
                                            {isActive ? 'Aktif:' : 'Draft:'}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => handleToggleStatus(item)}
                                            title="Ubah status aktif knowledge"
                                            className={`w-9 h-5 flex items-center rounded-full p-0.5 transition cursor-pointer ${
                                                isActive ? 'bg-[#1c1a17] justify-end' : 'bg-gray-300 justify-start'
                                            }`}
                                        >
                                            <span className="w-4 h-4 rounded-full bg-white block shadow-xs" />
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => openEdit(item)}
                                            title="Edit Knowledge"
                                            className="p-1.5 text-[#78716c] hover:text-[#1c1a17] hover:bg-[#f7f5f0] rounded-lg transition cursor-pointer"
                                        >
                                            <Edit3 className="w-3.5 h-3.5" />
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => handleDelete(item)}
                                            title="Hapus Knowledge"
                                            className="p-1.5 text-[#78716c] hover:text-red-600 hover:bg-red-50 rounded-lg transition cursor-pointer"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* ================= ADD / EDIT KNOWLEDGE MODAL ================= */}
            {modalOpen && (
                <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl border border-[#ede7dd] max-h-[92vh] overflow-y-auto">
                        <div className="flex items-center justify-between pb-4 border-b border-[#ede7dd]">
                            <div>
                                <h3 className="font-serif text-xl font-normal text-[#1c1a17]">
                                    {editingItem ? 'Edit Knowledge Chatbot AI' : 'Tambah Knowledge Chatbot Baru'}
                                </h3>
                                <p className="text-[11px] text-[#8c827a] mt-0.5">
                                    Pengetahuan yang aktif langsung dipelajari oleh Robot Kijang AI secara real-time.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={closeModal}
                                className="p-1.5 text-[#8c827a] hover:text-[#1c1a17] cursor-pointer"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                            {/* Security Reminder */}
                            <div className="bg-emerald-50/70 border border-emerald-200/80 rounded-xl p-3 flex items-start gap-2.5 text-[11px] text-emerald-900">
                                <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                                <span>
                                    <strong>Panduan Keamanan:</strong> Masukkan hanya informasi yang bersifat umum/publik. Jangan mencantumkan password, nomor pribadi murid, atau mutasi keuangan internal.
                                </span>
                            </div>

                            {/* Judul Topik */}
                            <div>
                                <label className="block text-xs font-semibold text-[#1c1a17] mb-1">
                                    Judul Topik / Pertanyaan Umum *
                                </label>
                                <input
                                    required
                                    maxLength={200}
                                    value={form.title}
                                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                                    placeholder="Contoh: Informasi Kelas Privat (1-on-1 Coaching) atau Diskon Pendaftaran"
                                    className="w-full bg-[#fbfaf8] border border-[#ded7cb] rounded-xl px-3.5 py-2.5 text-xs text-[#1c1a17] focus:outline-none focus:border-[#1c1a17]"
                                />
                            </div>

                            {/* Kategori & Prioritas */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-semibold text-[#1c1a17] mb-1">
                                        Kategori Topik *
                                    </label>
                                    <select
                                        value={form.category}
                                        onChange={(e) => setForm({ ...form, category: e.target.value })}
                                        className="w-full bg-[#fbfaf8] border border-[#ded7cb] rounded-xl px-3.5 py-2.5 text-xs text-[#1c1a17] focus:outline-none focus:border-[#1c1a17]"
                                    >
                                        {categoriesList.map((cat) => (
                                            <option key={cat} value={cat}>
                                                {cat}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-[#1c1a17] mb-1">
                                        Tingkat Prioritas Jawaban
                                    </label>
                                    <select
                                        value={form.priority}
                                        onChange={(e) => setForm({ ...form, priority: Number(e.target.value) })}
                                        className="w-full bg-[#fbfaf8] border border-[#ded7cb] rounded-xl px-3.5 py-2.5 text-xs text-[#1c1a17] focus:outline-none focus:border-[#1c1a17]"
                                    >
                                        {PRIORITY_OPTIONS.map((opt) => (
                                            <option key={opt.value} value={opt.value}>
                                                {opt.label}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            {/* Kata Kunci / Trigger Keywords */}
                            <div>
                                <label className="block text-xs font-semibold text-[#1c1a17] mb-1">
                                    Kata Kunci Pencocokan (Keywords)
                                </label>
                                <input
                                    value={form.keywordsInput}
                                    onChange={(e) => setForm({ ...form, keywordsInput: e.target.value })}
                                    placeholder="Pisahkan dengan koma, misal: beasiswa, diskon, promo kelas, potongan biaya"
                                    className="w-full bg-[#fbfaf8] border border-[#ded7cb] rounded-xl px-3.5 py-2.5 text-xs text-[#1c1a17] focus:outline-none focus:border-[#1c1a17]"
                                />
                                <p className="text-[11px] text-[#8c827a] mt-1">
                                    Membantu AI mengenali maksud pertanyaan pengunjung dengan cepat walaupun kalimatnya berbeda-beda.
                                </p>
                                {parsedPreviewKeywords.length > 0 && (
                                    <div className="flex flex-wrap gap-1.5 mt-2">
                                        {parsedPreviewKeywords.map((kw, idx) => (
                                            <span
                                                key={idx}
                                                className="px-2 py-0.5 rounded-md text-[10.5px] bg-[#f4efe6] text-[#1c1a17] border border-[#ded7cb]"
                                            >
                                                #{kw}
                                            </span>
                                        ))}
                                    </div>
                                )}
                            </div>

                            {/* Isi Jawaban / Materi Knowledge */}
                            <div>
                                <div className="flex items-center justify-between mb-1">
                                    <label className="block text-xs font-semibold text-[#1c1a17]">
                                        Isi Jawaban / Materi Pengetahuan AI *
                                    </label>
                                    <span className="text-[10.5px] text-[#8c827a]">
                                        {form.content.length}/3000 karakter
                                    </span>
                                </div>
                                <textarea
                                    required
                                    rows={5}
                                    maxLength={3000}
                                    value={form.content}
                                    onChange={(e) => setForm({ ...form, content: e.target.value })}
                                    placeholder="Tuliskan penjelasan resmi yang lengkap, ramah, dan akurat untuk disampaikan oleh Robot Kijang AI kepada pengunjung..."
                                    className="w-full bg-[#fbfaf8] border border-[#ded7cb] rounded-xl px-3.5 py-2.5 text-xs text-[#1c1a17] leading-relaxed focus:outline-none focus:border-[#1c1a17] resize-y"
                                />
                            </div>

                            {/* Ekspresi Maskot */}
                            <div>
                                <label className="block text-xs font-semibold text-[#1c1a17] mb-1">
                                    Ekspresi Wajah Maskot Saat Menjawab
                                </label>
                                <select
                                    value={form.emotion}
                                    onChange={(e) => setForm({ ...form, emotion: e.target.value })}
                                    className="w-full bg-[#fbfaf8] border border-[#ded7cb] rounded-xl px-3.5 py-2.5 text-xs text-[#1c1a17] focus:outline-none focus:border-[#1c1a17]"
                                >
                                    {EMOTION_OPTIONS.map((em) => (
                                        <option key={em.value} value={em.value}>
                                            {em.label}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {/* Status Aktif Checkbox */}
                            <div className="flex items-center gap-3 pt-1">
                                <input
                                    type="checkbox"
                                    id="knowledge-active"
                                    checked={form.isActive}
                                    onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                                    className="w-4 h-4 accent-[#1c1a17]"
                                />
                                <label htmlFor="knowledge-active" className="text-xs font-semibold text-[#1c1a17] cursor-pointer">
                                    Aktifkan langsung agar digunakan oleh Chatbot AI di seluruh halaman publik
                                </label>
                            </div>

                            {/* Modal Footer */}
                            <div className="pt-4 border-t border-[#ede7dd] flex items-center justify-end gap-3">
                                <button
                                    type="button"
                                    onClick={closeModal}
                                    className="px-4 py-2 text-xs font-medium text-[#78716c] hover:text-[#1c1a17] cursor-pointer"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={submitting}
                                    className="px-5 py-2.5 bg-[#1c1a17] hover:bg-black text-white rounded-xl text-xs font-medium disabled:opacity-50 transition cursor-pointer"
                                >
                                    {submitting
                                        ? 'Menyimpan...'
                                        : editingItem
                                          ? 'Simpan Perubahan'
                                          : 'Simpan Knowledge'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </AdminLayout>
    );
}
