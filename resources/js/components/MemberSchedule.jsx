import React, { useEffect, useMemo, useState } from 'react';
import {
    Calendar,
    Clock,
    MapPin,
    UserCheck,
    BookOpen,
    CheckCircle2,
    Sparkles,
    Award,
    ArrowRight,
    Filter,
} from 'lucide-react';
import { api, apiErrorMessage } from '../services/api.js';

const attendanceMeta = {
    present: { label: 'Hadir', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
    hadir: { label: 'Hadir', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
    late: { label: 'Terlambat', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
    excused: { label: 'Izin', cls: 'bg-sky-50 text-sky-700 border-sky-200' },
    absent: { label: 'Tidak Hadir', cls: 'bg-red-50 text-red-700 border-red-200' },
};

const scheduleStatusMeta = {
    scheduled: { label: 'Terjadwal', cls: 'bg-[#f8f4ec] text-[#171513] border-[#e6ddd0]' },
    completed: { label: 'Sesi Selesai', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
    cancelled: { label: 'Dibatalkan', cls: 'bg-red-50 text-red-700 border-red-200' },
};

export default function MemberSchedule() {
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [selectedProgram, setSelectedProgram] = useState('all');
    const [timeFilter, setTimeFilter] = useState('all'); // 'all' | 'upcoming' | 'completed'

    useEffect(() => {
        api('/api/member/schedules')
            .then(setData)
            .catch((err) => setError(apiErrorMessage(err)))
            .finally(() => setLoading(false));
    }, []);

    const schedules = data?.schedules || [];
    const programs = data?.programs || [];
    const user = data?.user || null;

    const now = new Date();

    const nextSession = useMemo(() => {
        return (
            schedules.find(
                (s) => s.status === 'scheduled' && s.starts_at && new Date(s.starts_at) >= now
            ) || schedules.find((s) => s.status === 'scheduled') || null
        );
    }, [schedules]);

    const filteredSchedules = useMemo(() => {
        return schedules.filter((s) => {
            if (selectedProgram !== 'all' && String(s.program_id) !== String(selectedProgram)) {
                return false;
            }
            if (timeFilter === 'upcoming') {
                return s.status === 'scheduled';
            }
            if (timeFilter === 'completed') {
                return s.status === 'completed';
            }
            return true;
        });
    }, [schedules, selectedProgram, timeFilter]);

    const formatFullDate = (iso) => {
        if (!iso) return '—';
        return new Date(iso).toLocaleDateString('id-ID', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
            year: 'numeric',
        });
    };

    const formatTime = (iso) => {
        if (!iso) return '—';
        return new Date(iso).toLocaleTimeString('id-ID', {
            hour: '2-digit',
            minute: '2-digit',
        });
    };

    return (
        <section className="min-h-screen bg-[#ffffff] pt-28 sm:pt-32 pb-20 relative overflow-hidden">
            {/* Soft Cream Studio Aura */}
            <div
                className="absolute -top-24 left-0 w-[560px] h-[560px] rounded-full pointer-events-none blur-3xl opacity-70"
                style={{
                    background:
                        'radial-gradient(circle, rgba(246,240,229,0.95) 0%, rgba(250,247,241,0.4) 50%, transparent 75%)',
                }}
            />

            <div className="max-w-[1280px] mx-auto px-5 sm:px-8 lg:px-14 relative z-10">
                {/* Header */}
                <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-5 pb-8 border-b border-[#eee7db]">
                    <div>
                        <div className="flex flex-wrap items-center gap-2.5 mb-3">
                            <span className="inline-flex items-center gap-2 bg-[#f8f4ec] border border-[#e8dfd0] rounded-full px-3.5 py-1 text-[10.5px] uppercase tracking-[0.24em] font-semibold text-[#6d645c]">
                                <Sparkles className="w-3.5 h-3.5 text-[#171513]" />
                                EKSKLUSIF MEMBER &amp; ALUMNI
                            </span>
                            {user && (
                                <span
                                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold border ${
                                        user.role === 'alumni'
                                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                                            : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                    }`}
                                >
                                    {user.role === 'alumni' ? (
                                        <>
                                            <Award className="w-3.5 h-3.5" /> Alumni Resmi
                                        </>
                                    ) : (
                                        <>
                                            <CheckCircle2 className="w-3.5 h-3.5" /> Member Aktif
                                        </>
                                    )}
                                </span>
                            )}
                        </div>
                        <h1 className="font-serif text-4xl sm:text-5xl text-[#171513] font-normal tracking-tight">
                            Jadwal Kelas Saya
                        </h1>
                        <p className="text-sm text-[#6e6761] mt-2 max-w-2xl">
                            {user?.name ? `Halo ${user.name}! ` : ''}
                            Pantau jadwal pertemuan studio, lokasi latihan, mentor pengampu, serta rekap kehadiran kelas Anda.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                        <a
                            href="/portal/dashboard"
                            className="inline-flex items-center gap-2 bg-[#f8f4ec] hover:bg-[#efe8da] border border-[#e6ddd0] text-[#171513] px-5 py-2.5 rounded-full text-xs font-semibold transition"
                        >
                            <span>Portal Keanggotaan</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                        </a>
                    </div>
                </div>

                {loading ? (
                    <div className="py-20 text-center text-sm text-[#78716c]">
                        Memuat jadwal kelas member...
                    </div>
                ) : error ? (
                    <div className="mt-8 bg-red-50 border border-red-200 text-red-800 rounded-2xl p-6 text-sm">
                        {error}
                    </div>
                ) : (
                    <>
                        {/* Summary & Next Session Highlight */}
                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mt-8">
                            {/* Left: Next Session Spotlight */}
                            <div className="lg:col-span-7 bg-gradient-to-br from-[#faf7f1] via-[#f6f0e5] to-[#ffffff] border border-[#e8dfd0] rounded-3xl p-6 sm:p-7 shadow-xs flex flex-col justify-between">
                                <div>
                                    <span className="text-[10.5px] uppercase tracking-[0.24em] font-semibold text-[#8c7f70] block mb-2">
                                        SESI TERDEKAT BERIKUTNYA
                                    </span>
                                    {nextSession ? (
                                        <>
                                            <h2 className="font-serif text-2xl sm:text-3xl text-[#171513] leading-snug">
                                                {nextSession.program?.title || 'Kelas Modeling'}
                                            </h2>
                                            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-[#4a4540]">
                                                <div className="flex items-center gap-2.5 bg-white/85 border border-[#ede5d8] rounded-xl px-3.5 py-2.5">
                                                    <Calendar className="w-4 h-4 text-[#171513] shrink-0" />
                                                    <span>{formatFullDate(nextSession.starts_at)}</span>
                                                </div>
                                                <div className="flex items-center gap-2.5 bg-white/85 border border-[#ede5d8] rounded-xl px-3.5 py-2.5">
                                                    <Clock className="w-4 h-4 text-[#171513] shrink-0" />
                                                    <span>
                                                        {formatTime(nextSession.starts_at)} – {formatTime(nextSession.ends_at)} WITA
                                                    </span>
                                                </div>
                                                <div className="flex items-center gap-2.5 bg-white/85 border border-[#ede5d8] rounded-xl px-3.5 py-2.5">
                                                    <MapPin className="w-4 h-4 text-[#171513] shrink-0" />
                                                    <span className="truncate">{nextSession.location}</span>
                                                </div>
                                                <div className="flex items-center gap-2.5 bg-white/85 border border-[#ede5d8] rounded-xl px-3.5 py-2.5">
                                                    <UserCheck className="w-4 h-4 text-[#171513] shrink-0" />
                                                    <span className="truncate">
                                                        {nextSession.mentor?.name || 'Instruktur Siluet Tala'}
                                                    </span>
                                                </div>
                                            </div>
                                        </>
                                    ) : (
                                        <p className="text-sm text-[#6e6761] mt-2">
                                            Saat ini belum ada sesi terjadwal berikutnya untuk kelas Anda. Jadwal baru dari Mentor atau Admin akan tampil otomatis di sini.
                                        </p>
                                    )}
                                </div>

                                <div className="mt-5 pt-4 border-t border-[#e8dfd0]/80 flex items-center justify-between text-xs text-[#78716c]">
                                    <span>Dresscode Studio: All Black Fitted Attire &amp; Heels / Pantofel</span>
                                </div>
                            </div>

                            {/* Right: Quick Stats */}
                            <div className="lg:col-span-5 grid grid-cols-2 gap-4">
                                <div className="bg-[#faf7f2] border border-[#ede5d8] rounded-3xl p-5 flex flex-col justify-between">
                                    <span className="text-xs text-[#78716c]">Program Diikuti</span>
                                    <div className="font-serif text-4xl text-[#171513] mt-3">{programs.length}</div>
                                    <span className="text-[11px] text-emerald-700 font-medium mt-2">
                                        Terverifikasi Lunas
                                    </span>
                                </div>

                                <div className="bg-[#faf7f2] border border-[#ede5d8] rounded-3xl p-5 flex flex-col justify-between">
                                    <span className="text-xs text-[#78716c]">Sesi Terjadwal</span>
                                    <div className="font-serif text-4xl text-[#171513] mt-3">
                                        {schedules.filter((s) => s.status === 'scheduled').length}
                                    </div>
                                    <span className="text-[11px] text-[#847a70] mt-2">Pertemuan aktif</span>
                                </div>

                                <div className="bg-[#faf7f2] border border-[#ede5d8] rounded-3xl p-5 flex flex-col justify-between">
                                    <span className="text-xs text-[#78716c]">Sesi Selesai</span>
                                    <div className="font-serif text-4xl text-[#171513] mt-3">
                                        {schedules.filter((s) => s.status === 'completed').length}
                                    </div>
                                    <span className="text-[11px] text-[#847a70] mt-2">Riwayat kelas</span>
                                </div>

                                <div className="bg-[#faf7f2] border border-[#ede5d8] rounded-3xl p-5 flex flex-col justify-between">
                                    <span className="text-xs text-[#78716c]">Kehadiran Tercatat</span>
                                    <div className="font-serif text-4xl text-[#171513] mt-3">
                                        {
                                            schedules.filter((s) =>
                                                ['present', 'hadir', 'late'].includes(s.my_attendance)
                                            ).length
                                        }
                                    </div>
                                    <span className="text-[11px] text-[#847a70] mt-2">Sesi hadir</span>
                                </div>
                            </div>
                        </div>

                        {/* Filter Bar */}
                        <div className="mt-8 bg-[#faf7f2] border border-[#ede5d8] rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6d645c] mr-1">
                                    <Filter className="w-3.5 h-3.5" /> Program:
                                </span>
                                <button
                                    type="button"
                                    onClick={() => setSelectedProgram('all')}
                                    className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition cursor-pointer ${
                                        selectedProgram === 'all'
                                            ? 'bg-[#171513] text-white'
                                            : 'bg-white text-[#5f5852] border border-[#e6ddd0] hover:text-[#171513]'
                                    }`}
                                >
                                    Semua Kelas
                                </button>
                                {programs.map((prog) => (
                                    <button
                                        key={prog.program_id}
                                        type="button"
                                        onClick={() => setSelectedProgram(String(prog.program_id))}
                                        className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition cursor-pointer ${
                                            String(selectedProgram) === String(prog.program_id)
                                                ? 'bg-[#171513] text-white'
                                                : 'bg-white text-[#5f5852] border border-[#e6ddd0] hover:text-[#171513]'
                                        }`}
                                    >
                                        {prog.title}
                                    </button>
                                ))}
                            </div>

                            <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-[#e6ddd0] self-start sm:self-auto">
                                {[
                                    { k: 'all', l: 'Semua' },
                                    { k: 'upcoming', l: 'Terjadwal' },
                                    { k: 'completed', l: 'Selesai' },
                                ].map((tab) => (
                                    <button
                                        key={tab.k}
                                        type="button"
                                        onClick={() => setTimeFilter(tab.k)}
                                        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                                            timeFilter === tab.k
                                                ? 'bg-[#171513] text-white'
                                                : 'text-[#6e6761] hover:text-[#171513]'
                                        }`}
                                    >
                                        {tab.l}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Schedule Timeline Cards */}
                        <div className="mt-6 space-y-4">
                            {filteredSchedules.length === 0 ? (
                                <div className="bg-white border border-[#ede5d8] rounded-3xl p-12 text-center">
                                    <BookOpen className="w-8 h-8 text-[#bba994] mx-auto mb-3" />
                                    <h3 className="font-serif text-xl text-[#171513]">Belum Ada Jadwal pada Filter Ini</h3>
                                    <p className="text-xs text-[#78716c] mt-1">
                                        Jadwal pertemuan untuk program Anda akan muncul di halaman ini begitu dijadwalkan oleh Mentor atau Admin.
                                    </p>
                                </div>
                            ) : (
                                filteredSchedules.map((item, idx) => {
                                    const st = scheduleStatusMeta[item.status] || {
                                        label: item.status,
                                        cls: 'bg-gray-50 text-gray-600 border-gray-200',
                                    };
                                    const att = item.my_attendance ? attendanceMeta[item.my_attendance] : null;

                                    return (
                                        <div
                                            key={item.id}
                                            className="bg-white hover:bg-[#fcfaf7] border border-[#ece4d7] rounded-2xl p-5 sm:p-6 shadow-2xs transition flex flex-col md:flex-row md:items-center justify-between gap-4"
                                        >
                                            <div className="flex items-start gap-4">
                                                <div className="w-12 h-12 rounded-2xl bg-[#f8f4ec] border border-[#e7dfd0] flex flex-col items-center justify-center shrink-0">
                                                    <span className="text-[10px] font-semibold uppercase text-[#8c7f70]">
                                                        Sesi
                                                    </span>
                                                    <span className="font-serif text-lg font-semibold text-[#171513] leading-none">
                                                        {String(idx + 1).padStart(2, '0')}
                                                    </span>
                                                </div>

                                                <div>
                                                    <div className="flex flex-wrap items-center gap-2 mb-1">
                                                        <h3 className="font-semibold text-base text-[#171513]">
                                                            {item.program?.title || 'Program Pelatihan'}
                                                        </h3>
                                                        <span
                                                            className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold border ${st.cls}`}
                                                        >
                                                            {st.label}
                                                        </span>
                                                        {att && (
                                                            <span
                                                                className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold border ${att.cls}`}
                                                            >
                                                                Absensi: {att.label}
                                                            </span>
                                                        )}
                                                    </div>

                                                    <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-[#635c55] mt-2">
                                                        <span className="inline-flex items-center gap-1.5">
                                                            <Calendar className="w-3.5 h-3.5 text-[#8c7f70]" />
                                                            {formatFullDate(item.starts_at)}
                                                        </span>
                                                        <span className="inline-flex items-center gap-1.5">
                                                            <Clock className="w-3.5 h-3.5 text-[#8c7f70]" />
                                                            {formatTime(item.starts_at)} – {formatTime(item.ends_at)} WITA
                                                        </span>
                                                        <span className="inline-flex items-center gap-1.5">
                                                            <MapPin className="w-3.5 h-3.5 text-[#8c7f70]" />
                                                            {item.location}
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="md:text-right pt-3 md:pt-0 border-t md:border-t-0 border-[#f2ece2] flex md:flex-col items-center md:items-end justify-between gap-1 shrink-0">
                                                <span className="text-[10.5px] uppercase tracking-wider text-[#8c7f70] font-medium">
                                                    Mentor Pengampu
                                                </span>
                                                <span className="text-xs font-semibold text-[#171513]">
                                                    {item.mentor?.name || 'Tim Mentor Siluet'}
                                                </span>
                                            </div>
                                        </div>
                                    );
                                })
                            )}
                        </div>
                    </>
                )}
            </div>
        </section>
    );
}
