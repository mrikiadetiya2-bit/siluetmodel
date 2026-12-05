import React, { useEffect, useMemo, useState } from 'react';
import { Calendar, MapPin, Newspaper, Search, X, ArrowRight } from 'lucide-react';

export default function NewsEventShowcase() {
    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedCategory, setSelectedCategory] = useState('Semua');
    const [searchQuery, setSearchQuery] = useState('');
    const [activeItem, setActiveItem] = useState(null);

    useEffect(() => {
        fetch('/api/public/records/news')
            .then((res) => (res.ok ? res.json() : []))
            .then((data) => {
                if (Array.isArray(data)) {
                    setItems(
                        data.map((d) => ({
                            id: d.id,
                            title: d.data?.title || 'News & Event Siluet Tala',
                            category: d.data?.category || 'News',
                            event_date: d.data?.event_date || '',
                            location: d.data?.location || '',
                            summary: d.data?.summary || '',
                            content: d.data?.content || '',
                            image: d.data?.image || '/images/site/card_runway.png',
                        }))
                    );
                }
            })
            .catch(() => setItems([]))
            .finally(() => setLoading(false));
    }, []);

    const filteredItems = useMemo(() => {
        const q = searchQuery.toLowerCase();
        return items.filter((item) => {
            const matchesCategory = selectedCategory === 'Semua' || item.category === selectedCategory;
            const matchesSearch =
                item.title.toLowerCase().includes(q) ||
                item.location.toLowerCase().includes(q) ||
                item.summary.toLowerCase().includes(q) ||
                item.content.toLowerCase().includes(q);
            return matchesCategory && matchesSearch;
        });
    }, [items, selectedCategory, searchQuery]);

    return (
        <div className="max-w-[1360px] mx-auto px-6 lg:px-14 py-14">
            {/* Filter & Search Bar */}
            <div className="flex flex-col md:flex-row items-center justify-between gap-4 mb-10 pb-6 border-b border-[#eee7dc]">
                <div className="flex items-center flex-wrap gap-2.5 w-full md:w-auto">
                    {['Semua', 'News', 'Event'].map((cat) => (
                        <button
                            key={cat}
                            onClick={() => setSelectedCategory(cat)}
                            className={`px-5 py-2 rounded-full text-xs font-medium transition-all cursor-pointer ${
                                selectedCategory === cat
                                    ? 'bg-[#171513] text-white shadow-sm'
                                    : 'bg-[#faf8f5] text-[#59524c] hover:bg-[#ede7dd] border border-[#ede7dd]'
                            }`}
                        >
                            {cat}
                        </button>
                    ))}
                </div>

                <div className="relative w-full md:w-72">
                    <Search className="w-4 h-4 text-[#8e857e] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Cari berita atau event..."
                        className="w-full bg-[#faf8f5] border border-[#ded8cf] rounded-full pl-10 pr-8 py-2 text-xs focus:outline-none focus:border-[#171513] transition"
                    />
                    {searchQuery && (
                        <button
                            onClick={() => setSearchQuery('')}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-black text-xs"
                        >
                            <X className="w-3.5 h-3.5" />
                        </button>
                    )}
                </div>
            </div>

            {loading ? (
                <div className="py-16 text-center text-sm text-[#8e857e]">Memuat News &amp; Event...</div>
            ) : filteredItems.length === 0 ? (
                <div className="py-20 text-center bg-[#faf8f5] rounded-3xl border border-[#eee7dc]">
                    <Newspaper className="w-10 h-10 text-[#c5baa8] mx-auto mb-3 stroke-1" />
                    <p className="text-sm text-[#6e6761] font-medium">Belum ada berita atau agenda event saat ini.</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                    {filteredItems.map((item) => (
                        <article
                            key={item.id}
                            onClick={() => setActiveItem(item)}
                            className="group cursor-pointer bg-white rounded-3xl overflow-hidden border border-[#ede7dd] hover:shadow-2xl hover:-translate-y-1.5 transition-all duration-300 flex flex-col justify-between"
                        >
                            <div>
                                <div className="relative aspect-[16/10] overflow-hidden bg-[#f4f0e8]">
                                    <img
                                        src={item.image}
                                        alt={item.title}
                                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                                        onError={(e) => {
                                            e.target.src = '/images/site/card_runway.png';
                                        }}
                                    />
                                    <span className="absolute top-4 left-4 bg-white/90 backdrop-blur-md px-3 py-1 rounded-full text-[10.5px] font-semibold text-[#171513] border border-white/60">
                                        {item.category}
                                    </span>
                                </div>

                                <div className="p-6">
                                    <div className="flex flex-wrap items-center gap-3 text-xs text-[#8e857e] mb-2.5 font-medium">
                                        {item.event_date && (
                                            <span className="inline-flex items-center gap-1.5">
                                                <Calendar className="w-3.5 h-3.5" />
                                                {item.event_date}
                                            </span>
                                        )}
                                        {item.location && (
                                            <span className="inline-flex items-center gap-1.5">
                                                <MapPin className="w-3.5 h-3.5" />
                                                {item.location}
                                            </span>
                                        )}
                                    </div>

                                    <h3 className="font-serif-luxury text-xl font-normal text-[#171513] mb-2.5 group-hover:text-[#8c7860] transition leading-snug">
                                        {item.title}
                                    </h3>
                                    <p className="text-xs text-[#6e6761] leading-relaxed line-clamp-3">
                                        {item.summary || item.content}
                                    </p>
                                </div>
                            </div>

                            <div className="px-6 pb-6 pt-2 flex items-center justify-between text-xs font-medium text-[#171513]">
                                <span>Baca Selengkapnya</span>
                                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                            </div>
                        </article>
                    ))}
                </div>
            )}

            {/* Detail Modal */}
            {activeItem && (
                <div
                    className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 lg:p-8 overflow-y-auto"
                    onClick={() => setActiveItem(null)}
                >
                    <div
                        className="bg-white rounded-3xl max-w-3xl w-full overflow-hidden shadow-2xl my-8 relative"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <button
                            onClick={() => setActiveItem(null)}
                            className="absolute top-4 right-4 z-20 w-10 h-10 rounded-full bg-white/90 hover:bg-[#171513] text-[#171513] hover:text-white flex items-center justify-center transition shadow-md cursor-pointer"
                        >
                            <X className="w-5 h-5" />
                        </button>

                        <div className="h-64 sm:h-80 w-full bg-[#f4f0e8] overflow-hidden">
                            <img
                                src={activeItem.image}
                                alt={activeItem.title}
                                className="w-full h-full object-cover"
                                onError={(e) => {
                                    e.target.src = '/images/site/card_runway.png';
                                }}
                            />
                        </div>

                        <div className="p-6 sm:p-8 space-y-4">
                            <div className="flex flex-wrap items-center gap-3 text-xs text-[#8e857e]">
                                <span className="px-3 py-1 rounded-full bg-[#f4f0e8] text-[#171513] font-semibold">
                                    {activeItem.category}
                                </span>
                                {activeItem.event_date && (
                                    <span className="inline-flex items-center gap-1.5">
                                        <Calendar className="w-3.5 h-3.5" />
                                        {activeItem.event_date}
                                    </span>
                                )}
                                {activeItem.location && (
                                    <span className="inline-flex items-center gap-1.5">
                                        <MapPin className="w-3.5 h-3.5" />
                                        {activeItem.location}
                                    </span>
                                )}
                            </div>

                            <h2 className="font-serif-luxury text-2xl sm:text-3xl text-[#171513] leading-snug">
                                {activeItem.title}
                            </h2>

                            <div className="text-sm text-[#4e4842] leading-relaxed whitespace-pre-line">
                                {activeItem.content || activeItem.summary}
                            </div>

                            <div className="pt-4 border-t border-[#f0ebe3] flex flex-wrap items-center justify-between gap-3">
                                <a
                                    href="/register"
                                    className="inline-flex items-center gap-2 bg-[#171513] hover:bg-[#2c2824] text-white px-5 py-2.5 rounded-full text-xs font-medium transition"
                                >
                                    <span>Daftar Program / Audisi</span>
                                    <ArrowRight className="w-3.5 h-3.5" />
                                </a>
                                <a
                                    href="/contact"
                                    className="inline-flex items-center gap-2 border border-[#ded8cf] hover:border-[#171513] text-[#171513] px-5 py-2.5 rounded-full text-xs font-medium transition"
                                >
                                    Hubungi Admin
                                </a>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
