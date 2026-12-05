import React, { useEffect, useState } from 'react';
import AdminLayout from './AdminLayout.jsx';
import {
    Plus,
    CheckCircle2,
    XCircle,
    Edit3,
    Trash2,
    X,
    Calendar,
    MapPin,
    Newspaper,
    Eye,
    EyeOff,
    Search,
} from 'lucide-react';
import { api, apiErrorMessage } from '../../services/api.js';

const CATEGORIES = ['News', 'Event'];

function Toast({ message, type = 'success' }) {
    if (!message) return null;
    return (
        <div
            className={`fixed top-5 right-5 z-50 px-5 py-3 rounded-xl shadow-xl flex items-center gap-3 text-sm animate-bounce ${
                type === 'error' ? 'bg-red-700 text-white' : 'bg-[#1c1a17] text-white'
            }`}
        >
            {type === 'error' ? <XCircle className="w-5 h-5 text-red-300" /> : <CheckCircle2 className="w-5 h-5 text-emerald-400" />}
            <span>{message}</span>
        </div>
    );
}

const emptyForm = {
    title: '',
    category: 'News',
    event_date: '',
    location: '',
    summary: '',
    content: '',
    imageFile: null,
    currentImage: '',
    status: 'Aktif',
};

export default function AdminNewsEvent() {
    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(true);
    const [categoryFilter, setCategoryFilter] = useState('Semua');
    const [statusFilter, setStatusFilter] = useState('Semua');
    const [searchQuery, setSearchQuery] = useState('');
    const [toast, setToast] = useState(null);
    const [modalOpen, setModalOpen] = useState(false);
    const [editingItem, setEditingItem] = useState(null);
    const [form, setForm] = useState(emptyForm);
    const [submitting, setSubmitting] = useState(false);

    const showToast = (msg, type = 'success') => {
        setToast({ msg, type });
        setTimeout(() => setToast(null), 3500);
    };

    const load = async () => {
        try {
            setLoading(true);
            const records = await api('/api/admin/records/news');
            setItems(records.map((r) => ({ id: r.id, ...r.data, status: r.status || 'Aktif' })));
        } catch (e) {
            showToast(apiErrorMessage(e), 'error');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        load();
    }, []);

    const openAdd = () => {
        setEditingItem(null);
        setForm({ ...emptyForm });
        setModalOpen(true);
    };

    const openEdit = (item) => {
        setEditingItem(item);
        setForm({
            title: item.title || '',
            category: item.category || 'News',
            event_date: item.event_date || '',
            location: item.location || '',
            summary: item.summary || '',
            content: item.content || '',
            imageFile: null,
            currentImage: item.image || '',
            status: item.status || 'Aktif',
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
        if (!form.title.trim() || !form.content.trim()) {
            showToast('Judul dan isi berita/event wajib diisi.', 'error');
            return;
        }
        setSubmitting(true);
        try {
            const body = new FormData();
            body.append('data[title]', form.title.trim());
            body.append('data[category]', form.category);
            body.append('data[event_date]', form.event_date || '');
            body.append('data[location]', form.location || '');
            body.append('data[summary]', form.summary || '');
            body.append('data[content]', form.content.trim());
            body.append('status', form.status || 'Aktif');
            if (form.imageFile) {
                body.append('image', form.imageFile);
            }

            if (editingItem) {
                body.append('_method', 'PUT');
                await api(`/api/admin/records/${editingItem.id}`, {
                    method: 'POST',
                    body,
                });
                showToast('News & Event berhasil diperbarui!');
            } else {
                await api('/api/admin/records/news', {
                    method: 'POST',
                    body,
                });
                showToast('News & Event berhasil ditambahkan!');
            }
            closeModal();
            await load();
        } catch (e) {
            showToast(apiErrorMessage(e), 'error');
        } finally {
            setSubmitting(false);
        }
    };

    const toggleStatus = async (item) => {
        const nextStatus = item.status === 'Aktif' ? 'Nonaktif' : 'Aktif';
        try {
            await api(`/api/admin/records/${item.id}`, {
                method: 'PUT',
                body: JSON.stringify({ status: nextStatus }),
            });
            showToast(`Status diubah menjadi ${nextStatus}.`);
            await load();
        } catch (e) {
            showToast(apiErrorMessage(e), 'error');
        }
    };

    const deleteItem = async (item) => {
        if (!window.confirm(`Hapus "${item.title}" dari News & Event?`)) return;
        try {
            await api(`/api/admin/records/${item.id}`, { method: 'DELETE' });
            showToast('News & Event berhasil dihapus.');
            await load();
        } catch (e) {
            showToast(apiErrorMessage(e), 'error');
        }
    };

    const filtered = items.filter((item) => {
        const q = searchQuery.toLowerCase();
        const matchesCat = categoryFilter === 'Semua' || item.category === categoryFilter;
        const matchesStatus = statusFilter === 'Semua' || item.status === statusFilter;
        const matchesSearch =
            (item.title || '').toLowerCase().includes(q) ||
            (item.location || '').toLowerCase().includes(q) ||
            (item.summary || '').toLowerCase().includes(q) ||
            (item.content || '').toLowerCase().includes(q);
        return matchesCat && matchesStatus && matchesSearch;
    });

    return (
        <AdminLayout activeNav="News & Event" breadcrumb="News & Event">
            <Toast message={toast?.msg} type={toast?.type} />

            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <span className="text-[10.5px] tracking-[0.28em] uppercase font-semibold text-[#8c827a] block mb-1">
                        PUBLIKASI & AGENDA AKADEMI
                    </span>
                    <h1 className="font-serif text-3xl sm:text-4xl text-[#1c1a17] font-normal tracking-tight">
                        Manajemen News &amp; Event
                    </h1>
                    <p className="text-xs sm:text-sm text-[#78716c] mt-1">
                        Kelola berita terbaru, audisi, workshop, dan agenda event yang tampil di halaman utama dan halaman News &amp; Event publik.
                    </p>
                </div>
                <button
                    onClick={openAdd}
                    className="inline-flex items-center gap-2 bg-[#1c1a17] hover:bg-black text-white px-4 py-2.5 rounded-xl text-xs sm:text-sm font-medium shadow-sm transition cursor-pointer shrink-0"
                >
                    <Plus className="w-4 h-4" />
                    <span>Tambah News / Event</span>
                </button>
            </div>

            {/* Filters & Search */}
            <div className="bg-white p-3.5 rounded-2xl border border-[#ede7dd] flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                    {['Semua', ...CATEGORIES].map((cat) => (
                        <button
                            key={cat}
                            onClick={() => setCategoryFilter(cat)}
                            className={`px-3.5 py-1.5 rounded-xl text-xs font-medium transition cursor-pointer ${
                                categoryFilter === cat ? 'bg-[#1c1a17] text-white shadow-xs' : 'text-[#68625c] hover:bg-[#ede7dd]/50'
                            }`}
                        >
                            {cat}
                        </button>
                    ))}
                </div>

                <div className="flex items-center gap-2.5 flex-wrap">
                    <div className="relative">
                        <Search className="w-3.5 h-3.5 text-[#8c827a] absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Cari judul atau lokasi..."
                            className="pl-8 pr-3 py-1.5 text-xs rounded-xl border border-[#ede7dd] bg-[#faf8f5] focus:outline-none focus:border-[#1c1a17]"
                        />
                    </div>
                    <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        className="px-3 py-1.5 text-xs rounded-xl border border-[#ede7dd] bg-[#faf8f5] text-[#1c1a17] focus:outline-none"
                    >
                        <option value="Semua">Semua Status</option>
                        <option value="Aktif">Aktif</option>
                        <option value="Nonaktif">Nonaktif</option>
                    </select>
                    <span className="text-xs text-[#8c827a]">{filtered.length} item</span>
                </div>
            </div>

            {loading ? (
                <div className="p-10 text-center text-sm text-[#78716c]">Memuat data News &amp; Event...</div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {filtered.map((item) => (
                        <div
                            key={item.id}
                            className={`bg-white rounded-2xl border overflow-hidden shadow-xs hover:shadow-md transition flex flex-col justify-between group ${
                                item.status === 'Aktif' ? 'border-[#ede7dd]' : 'border-zinc-200 opacity-75'
                            }`}
                        >
                            <div>
                                <div className="relative h-48 overflow-hidden bg-[#eee8dd]">
                                    {item.image ? (
                                        <img
                                            src={item.image}
                                            alt={item.title}
                                            className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                                            onError={(e) => {
                                                e.target.style.display = 'none';
                                            }}
                                        />
                                    ) : (
                                        <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 text-[#8c827a]">
                                            <Newspaper className="w-10 h-10 text-[#bba994]" />
                                            <span className="text-[11px]">Tanpa Foto</span>
                                        </div>
                                    )}

                                    <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                                        <span
                                            className={`text-[10px] font-semibold px-2.5 py-0.5 rounded-full backdrop-blur-xs ${
                                                item.status === 'Aktif' ? 'bg-emerald-600/90 text-white' : 'bg-zinc-700/90 text-white'
                                            }`}
                                        >
                                            {item.status || 'Aktif'}
                                        </span>
                                        <span className="text-[10px] font-semibold bg-[#1c1a17]/80 text-white px-2.5 py-0.5 rounded-full backdrop-blur-xs">
                                            {item.category}
                                        </span>
                                    </div>

                                    <div className="absolute top-3 right-3 flex gap-1.5 opacity-0 group-hover:opacity-100 transition">
                                        <button
                                            onClick={() => openEdit(item)}
                                            className="p-1.5 bg-white/90 hover:bg-white rounded-lg text-[#1c1a17] shadow-sm cursor-pointer"
                                            title="Edit"
                                        >
                                            <Edit3 className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                            onClick={() => deleteItem(item)}
                                            className="p-1.5 bg-white/90 hover:bg-red-50 rounded-lg text-red-600 shadow-sm cursor-pointer"
                                            title="Hapus"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                    </div>
                                </div>

                                <div className="p-5 space-y-2.5">
                                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#8c827a]">
                                        {item.event_date && (
                                            <span className="inline-flex items-center gap-1">
                                                <Calendar className="w-3 h-3" />
                                                {item.event_date}
                                            </span>
                                        )}
                                        {item.location && (
                                            <span className="inline-flex items-center gap-1">
                                                <MapPin className="w-3 h-3" />
                                                {item.location}
                                            </span>
                                        )}
                                    </div>
                                    <h3 className="font-serif text-lg text-[#1c1a17] leading-snug line-clamp-2">{item.title}</h3>
                                    <p className="text-xs text-[#6e6761] leading-relaxed line-clamp-3">
                                        {item.summary || item.content}
                                    </p>
                                </div>
                            </div>

                            <div className="px-5 py-3.5 border-t border-[#f3efe8] flex items-center justify-between gap-2">
                                <button
                                    type="button"
                                    onClick={() => toggleStatus(item)}
                                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-medium transition cursor-pointer ${
                                        item.status === 'Aktif'
                                            ? 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
                                            : 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                                    }`}
                                >
                                    {item.status === 'Aktif' ? (
                                        <>
                                            <EyeOff className="w-3.5 h-3.5" /> Nonaktifkan
                                        </>
                                    ) : (
                                        <>
                                            <Eye className="w-3.5 h-3.5" /> Aktifkan
                                        </>
                                    )}
                                </button>
                                <div className="flex items-center gap-1.5">
                                    <button
                                        type="button"
                                        onClick={() => openEdit(item)}
                                        className="px-2.5 py-1.5 rounded-xl text-[11px] font-medium text-[#1c1a17] hover:bg-[#f4f0e8] transition cursor-pointer"
                                    >
                                        Edit
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => deleteItem(item)}
                                        className="px-2.5 py-1.5 rounded-xl text-[11px] font-medium text-red-600 hover:bg-red-50 transition cursor-pointer"
                                    >
                                        Hapus
                                    </button>
                                </div>
                            </div>
                        </div>
                    ))}

                    {!filtered.length && (
                        <div className="col-span-full bg-white rounded-2xl border border-[#ede7dd] p-12 text-center text-sm text-[#78716c]">
                            Belum ada data News &amp; Event yang sesuai filter.
                        </div>
                    )}
                </div>
            )}

            {/* Add / Edit Modal */}
            {modalOpen && (
                <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
                    <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl border border-[#ede7dd] my-8">
                        <div className="flex items-center justify-between pb-4 border-b border-[#ede7dd]">
                            <h3 className="font-serif text-xl font-normal text-[#1c1a17]">
                                {editingItem ? 'Edit News & Event' : 'Tambah News & Event Baru'}
                            </h3>
                            <button onClick={closeModal} className="p-1.5 text-[#8c827a] hover:text-[#1c1a17] cursor-pointer">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit} className="mt-5 space-y-4 max-h-[75vh] overflow-y-auto pr-1">
                            <div>
                                <label className="block text-xs font-semibold text-[#1c1a17] mb-1">Judul News / Event *</label>
                                <input
                                    required
                                    value={form.title}
                                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                                    className="w-full bg-[#fbfaf8] border border-[#ded7cb] rounded-xl px-3.5 py-2.5 text-xs focus:outline-none focus:border-[#1c1a17]"
                                    placeholder="Contoh: Audisi Talent & Runway Showcase 2026"
                                />
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <div>
                                    <label className="block text-xs font-semibold text-[#1c1a17] mb-1">Kategori *</label>
                                    <select
                                        value={form.category}
                                        onChange={(e) => setForm({ ...form, category: e.target.value })}
                                        className="w-full bg-[#fbfaf8] border border-[#ded7cb] rounded-xl px-3.5 py-2.5 text-xs focus:outline-none"
                                    >
                                        {CATEGORIES.map((cat) => (
                                            <option key={cat} value={cat}>
                                                {cat}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-[#1c1a17] mb-1">Tanggal Acara / Rilis</label>
                                    <input
                                        value={form.event_date}
                                        onChange={(e) => setForm({ ...form, event_date: e.target.value })}
                                        className="w-full bg-[#fbfaf8] border border-[#ded7cb] rounded-xl px-3.5 py-2.5 text-xs focus:outline-none"
                                        placeholder="20 Desember 2026"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-[#1c1a17] mb-1">Status Tampil</label>
                                    <select
                                        value={form.status}
                                        onChange={(e) => setForm({ ...form, status: e.target.value })}
                                        className="w-full bg-[#fbfaf8] border border-[#ded7cb] rounded-xl px-3.5 py-2.5 text-xs focus:outline-none"
                                    >
                                        <option value="Aktif">Aktif (Tampil Publik)</option>
                                        <option value="Nonaktif">Nonaktif (Draft)</option>
                                    </select>
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-[#1c1a17] mb-1">Lokasi / Tempat</label>
                                <input
                                    value={form.location}
                                    onChange={(e) => setForm({ ...form, location: e.target.value })}
                                    className="w-full bg-[#fbfaf8] border border-[#ded7cb] rounded-xl px-3.5 py-2.5 text-xs focus:outline-none"
                                    placeholder="Contoh: Studio Utama Pelaihari / Atrium Mall"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-[#1c1a17] mb-1">
                                    Foto Poster / Dokumentasi {editingItem ? '(kosongkan untuk tetap memakai foto lama)' : ''}
                                </label>
                                <input
                                    type="file"
                                    accept="image/jpeg,image/png,image/webp"
                                    onChange={(e) => setForm({ ...form, imageFile: e.target.files?.[0] || null })}
                                    className="w-full bg-[#fbfaf8] border border-[#ded7cb] rounded-xl px-3.5 py-2.5 text-xs focus:outline-none"
                                />
                                {(form.imageFile || form.currentImage) && (
                                    <div className="mt-2">
                                        <img
                                            src={form.imageFile ? URL.createObjectURL(form.imageFile) : form.currentImage}
                                            alt="Preview"
                                            className="h-36 w-full object-cover rounded-xl border border-[#ede7dd]"
                                        />
                                    </div>
                                )}
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-[#1c1a17] mb-1">Ringkasan Singkat</label>
                                <textarea
                                    rows="2"
                                    value={form.summary}
                                    onChange={(e) => setForm({ ...form, summary: e.target.value })}
                                    className="w-full bg-[#fbfaf8] border border-[#ded7cb] rounded-xl px-3.5 py-2.5 text-xs focus:outline-none"
                                    placeholder="Cuplikan singkat untuk kartu halaman depan..."
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-[#1c1a17] mb-1">Isi Lengkap Berita / Detail Event *</label>
                                <textarea
                                    required
                                    rows="4"
                                    value={form.content}
                                    onChange={(e) => setForm({ ...form, content: e.target.value })}
                                    className="w-full bg-[#fbfaf8] border border-[#ded7cb] rounded-xl px-3.5 py-2.5 text-xs focus:outline-none"
                                    placeholder="Tuliskan deskripsi lengkap informasi berita atau detail acara..."
                                />
                            </div>

                            <div className="pt-3 flex items-center justify-end gap-3">
                                <button type="button" onClick={closeModal} className="px-4 py-2 text-xs font-medium text-[#78716c] cursor-pointer">
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={submitting}
                                    className="px-5 py-2 bg-[#1c1a17] text-white rounded-xl text-xs font-medium disabled:opacity-50 cursor-pointer"
                                >
                                    {submitting ? 'Menyimpan...' : 'Simpan'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </AdminLayout>
    );
}
