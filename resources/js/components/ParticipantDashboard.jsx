import React, { useEffect, useState } from 'react';
import { authService } from '../services/authService.js';
import { api, apiErrorMessage } from '../services/api.js';
import { RequestStatus } from './RequestStatus.jsx';
import {
    Award,
    BookOpen,
    CheckCircle2,
    Clock,
    XCircle,
    LogOut,
    CreditCard,
    ChevronRight,
    Calendar,
    ShieldCheck,
    Printer,
    X,
} from 'lucide-react';

const statusEnroll = {
    confirmed: { label: 'Disetujui Admin (Member Aktif)', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
    pending: { label: 'Menunggu Persetujuan Admin', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
    cancelled: { label: 'Dibatalkan', cls: 'bg-red-50 text-red-700 border-red-200' },
    completed: { label: 'Lulus Program (Alumni)', cls: 'bg-blue-50 text-blue-700 border-blue-200' },
};

const statusPayment = {
    paid: { label: 'Lunas & Terverifikasi', cls: 'text-emerald-600', icon: <CheckCircle2 className="w-3.5 h-3.5" /> },
    pending: { label: 'Menunggu Pembayaran / Konfirmasi', cls: 'text-amber-600', icon: <Clock className="w-3.5 h-3.5" /> },
    rejected: { label: 'Ditolak', cls: 'text-red-600', icon: <XCircle className="w-3.5 h-3.5" /> },
};

const roleBadgeMeta = {
    alumni: { label: 'Alumni Siluet Model Tala', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
    member: { label: 'Member Resmi', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
    peserta: { label: 'Calon Member (Menunggu Verifikasi)', cls: 'bg-stone-100 text-stone-700 border-stone-200' },
};

export default function ParticipantDashboard() {
    const [data, setData] = useState(null);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(true);
    const [loggingOut, setLoggingOut] = useState(false);
    const [selectedCert, setSelectedCert] = useState(null);

    const hasNoticeBelumMember =
        typeof window !== 'undefined' &&
        new URLSearchParams(window.location.search).get('notice') === 'belum-member';

    const load = () => {
        setLoading(true);
        authService
            .dashboard()
            .then(setData)
            .catch((r) => setError(apiErrorMessage(r)))
            .finally(() => setLoading(false));
    };

    useEffect(() => {
        load();
    }, []);

    const handleLogout = async () => {
        setLoggingOut(true);
        try {
            await api('/api/logout', { method: 'POST' });
        } catch (_) {}
        window.location.assign('/');
    };

    const money = (v) => `Rp ${Number(v || 0).toLocaleString('id-ID')}`;

    const isApprovedMember = Boolean(data?.is_member);
    const currentRole = data?.role || 'peserta';
    const roleMeta = roleBadgeMeta[currentRole] || roleBadgeMeta.peserta;
    const hasEnrollment = (data?.enrollments?.length || 0) > 0;
    const hasPaid = (data?.statistics?.successfulPayments || 0) > 0;

    return (
        <main className="min-h-screen bg-[#f7f5f0] text-[#1c1a17]">
            {/* Top navbar */}
            <nav className="bg-white border-b border-[#ede7dd] sticky top-0 z-20">
                <div className="mx-auto max-w-5xl px-5 py-3.5 flex items-center justify-between">
                    <div className="flex items-center gap-6">
                        <a href="/" className="font-serif text-lg tracking-tight text-[#1c1a17]">
                            Siluet Model Tala
                        </a>
                        {isApprovedMember && (
                            <>
                                <a
                                    href="/jadwal-kelas"
                                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-full hover:bg-emerald-100 transition"
                                >
                                    <Calendar className="w-3.5 h-3.5" />
                                    Jadwal Kelas
                                </a>
                                <a
                                    href="/profil"
                                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1c1a17] bg-[#f7f5f0] border border-[#e6ddd0] px-3 py-1.5 rounded-full hover:bg-[#ede6dc] transition"
                                >
                                    Profil Saya
                                </a>
                            </>
                        )}
                    </div>
                    <button
                        onClick={handleLogout}
                        disabled={loggingOut}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#78716c] hover:text-[#1c1a17] transition disabled:opacity-50 cursor-pointer"
                    >
                        <LogOut className="w-3.5 h-3.5" />
                        {loggingOut ? 'Keluar...' : 'Keluar'}
                    </button>
                </div>
            </nav>

            <div className="mx-auto max-w-5xl px-5 py-10 sm:px-10">
                {/* Header */}
                <div className="mb-7 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
                    <div>
                        <div className="flex flex-wrap items-center gap-2 mb-2">
                            <span className="text-[10px] uppercase tracking-[0.28em] font-semibold text-[#8c827a]">
                                PORTAL KEANGGOTAAN
                            </span>
                            {data && (
                                <span
                                    className={`text-[11px] font-semibold px-3 py-0.5 rounded-full border ${roleMeta.cls}`}
                                >
                                    {roleMeta.label}
                                </span>
                            )}
                        </div>
                        <h1 className="font-serif text-3xl sm:text-4xl font-normal text-[#1c1a17] tracking-tight">
                            {data?.user?.name ? `Halo, ${data.user.name}` : 'Pendaftaran & Keanggotaan'}
                        </h1>
                        <p className="mt-1 text-sm text-[#78716c]">
                            Pantau status keanggotaan, pembayaran program pelatihan, jadwal kelas, serta sertifikat kelulusan Anda.
                        </p>
                    </div>

                    {isApprovedMember && (
                        <a
                            href="/jadwal-kelas"
                            className="inline-flex items-center gap-2 bg-[#1c1a17] hover:bg-black text-white px-5 py-3 rounded-xl text-xs font-semibold shadow-sm transition self-start sm:self-auto"
                        >
                            <Calendar className="w-4 h-4" />
                            Lihat Jadwal Kelas
                        </a>
                    )}
                </div>

                {hasNoticeBelumMember && !isApprovedMember && (
                    <div className="mb-6 bg-amber-50 border border-amber-200 rounded-2xl p-4 text-xs text-amber-900 leading-relaxed">
                        <strong>Akses Jadwal Kelas Belum Terbuka:</strong> Halaman <em>Jadwal Kelas</em> akan otomatis muncul di Navbar dan dapat diakses segera setelah Anda mendaftar kelas, menyelesaikan pembayaran, dan disetujui oleh Admin.
                    </div>
                )}

                {/* 3-Step Membership Lifecycle Stepper */}
                {data && (
                    <div className="mb-8 bg-white rounded-2xl border border-[#ede7dd] p-5 sm:p-6 shadow-2xs">
                        <span className="text-[10.5px] uppercase tracking-[0.22em] font-semibold text-[#8c827a] block mb-4">
                            TAHAPAN AKTIVASI MEMBER RESMI
                        </span>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                            <div className={`rounded-xl p-4 border ${hasEnrollment ? 'bg-emerald-50/50 border-emerald-200' : 'bg-[#faf8f5] border-[#ede7dd]'}`}>
                                <div className="flex items-center gap-2 text-xs font-semibold text-[#1c1a17]">
                                    <CheckCircle2 className={`w-4 h-4 ${hasEnrollment ? 'text-emerald-600' : 'text-stone-400'}`} />
                                    1. Daftar Program Kelas
                                </div>
                                <p className="text-[11px] text-[#78716c] mt-1">
                                    {hasEnrollment ? 'Anda sudah memilih program pelatihan.' : 'Pilih program di halaman Modeling School.'}
                                </p>
                            </div>

                            <div className={`rounded-xl p-4 border ${hasPaid ? 'bg-emerald-50/50 border-emerald-200' : 'bg-[#faf8f5] border-[#ede7dd]'}`}>
                                <div className="flex items-center gap-2 text-xs font-semibold text-[#1c1a17]">
                                    <CheckCircle2 className={`w-4 h-4 ${hasPaid ? 'text-emerald-600' : 'text-stone-400'}`} />
                                    2. Pembayaran Pelatihan
                                </div>
                                <p className="text-[11px] text-[#78716c] mt-1">
                                    {hasPaid ? 'Pembayaran telah lunas terverifikasi.' : 'Transfer sesuai invoice & konfirmasi ke Admin.'}
                                </p>
                            </div>

                            <div className={`rounded-xl p-4 border ${isApprovedMember ? 'bg-emerald-50/50 border-emerald-200' : 'bg-[#faf8f5] border-[#ede7dd]'}`}>
                                <div className="flex items-center gap-2 text-xs font-semibold text-[#1c1a17]">
                                    <ShieldCheck className={`w-4 h-4 ${isApprovedMember ? 'text-emerald-600' : 'text-stone-400'}`} />
                                    3. Disetujui Admin (Member)
                                </div>
                                <p className="text-[11px] text-[#78716c] mt-1">
                                    {isApprovedMember ? 'Resmi Member! Menu Jadwal Kelas aktif di Navbar.' : 'Menunggu verifikasi akhir dari Admin.'}
                                </p>
                            </div>
                        </div>
                    </div>
                )}

                <RequestStatus loading={loading} error={error} empty={!loading && !error && !data?.enrollments?.length}>
                    {data && (
                        <>
                            {/* Stats grid */}
                            <div className="grid gap-4 sm:grid-cols-3 mb-8">
                                {[
                                    { label: 'Total Pendaftaran', value: data.statistics?.enrollments ?? 0, icon: <BookOpen className="w-5 h-5 text-[#bba994]" /> },
                                    { label: 'Pembayaran Lunas', value: data.statistics?.successfulPayments ?? 0, icon: <CheckCircle2 className="w-5 h-5 text-emerald-500" /> },
                                    { label: 'Menunggu Pembayaran', value: data.statistics?.pendingPayments ?? 0, icon: <Clock className="w-5 h-5 text-amber-500" /> },
                                ].map(({ label, value, icon }) => (
                                    <div key={label} className="rounded-2xl border border-[#ede7dd] bg-white p-5 flex items-center gap-4">
                                        <div className="w-10 h-10 rounded-xl bg-[#faf8f5] flex items-center justify-center">{icon}</div>
                                        <div>
                                            <span className="text-xs text-[#78716c]">{label}</span>
                                            <p className="text-2xl font-semibold text-[#1c1a17] mt-0.5">{value}</p>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            {/* Certificates Section (For Alumni / Certified Members) */}
                            {data.certificates?.length > 0 && (
                                <div className="mb-8">
                                    <h2 className="font-serif text-xl font-normal mb-4 text-[#1c1a17] flex items-center gap-2">
                                        <Award className="w-5 h-5 text-amber-600" />
                                        Sertifikat Kompetensi Alumni
                                    </h2>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        {data.certificates.map((cert) => (
                                            <div key={cert.id} className="bg-white rounded-2xl border border-[#e6dccb] p-5 shadow-2xs flex items-center justify-between gap-4">
                                                <div>
                                                    <span className="text-[10.5px] font-mono font-bold text-[#8c827a]">{cert.certNo}</span>
                                                    <h3 className="font-semibold text-sm text-[#1c1a17] mt-0.5">{cert.program}</h3>
                                                    <span className="inline-block mt-1.5 text-[11px] font-semibold bg-amber-50 text-amber-900 border border-amber-200 px-2.5 py-0.5 rounded-md">
                                                        {cert.grade}
                                                    </span>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => setSelectedCert(cert)}
                                                    className="px-3.5 py-2 bg-[#1c1a17] text-white rounded-xl text-xs font-medium hover:bg-black transition cursor-pointer shrink-0"
                                                >
                                                    Lihat Sertifikat
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Enrollment cards */}
                            <h2 className="font-serif text-xl font-normal mb-4 text-[#1c1a17]">Riwayat Program Pelatihan</h2>
                            <div className="space-y-4">
                                {data.enrollments.map((enrollment) => {
                                    const es = statusEnroll[enrollment.status] || { label: enrollment.status, cls: 'bg-gray-50 text-gray-700 border-gray-200' };
                                    const ps = enrollment.payment ? statusPayment[enrollment.payment.status] || { label: enrollment.payment.status, cls: 'text-gray-500', icon: null } : null;
                                    return (
                                        <article key={enrollment.id} className="rounded-2xl border border-[#ede7dd] bg-white p-5 sm:p-6 shadow-xs hover:shadow-md transition">
                                            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                                                <div className="flex-1">
                                                    <div className="flex items-center gap-2 flex-wrap mb-1">
                                                        <h3 className="font-semibold text-base text-[#1c1a17]">
                                                            {enrollment.program?.title || 'Program'}
                                                        </h3>
                                                        <span className={`text-[10px] font-semibold px-2.5 py-0.5 rounded-full border ${es.cls}`}>
                                                            {es.label}
                                                        </span>
                                                    </div>
                                                    {enrollment.program?.category && (
                                                        <p className="text-xs text-[#8c827a]">
                                                            {enrollment.program.category} · {enrollment.program.duration}
                                                        </p>
                                                    )}
                                                </div>
                                                <div className="flex flex-col items-end gap-1">
                                                    {enrollment.enrolled_at && (
                                                        <span className="text-[10px] text-[#8c827a]">
                                                            Daftar: {new Date(enrollment.enrolled_at).toLocaleDateString('id-ID')}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>

                                            {/* Payment info */}
                                            {enrollment.payment && (
                                                <div className="mt-4 pt-4 border-t border-[#f3efe8] flex flex-wrap items-center justify-between gap-3">
                                                    <div className="flex items-center gap-3">
                                                        <CreditCard className="w-4 h-4 text-[#bba994]" />
                                                        <div>
                                                            <span className="text-[10px] text-[#8c827a] block">Invoice: {enrollment.payment.invoice}</span>
                                                            <span className="font-semibold text-sm text-[#1c1a17]">{money(enrollment.payment.amount)}</span>
                                                        </div>
                                                    </div>
                                                    <div className={`flex items-center gap-1.5 text-xs font-medium ${ps?.cls}`}>
                                                        {ps?.icon}
                                                        {ps?.label}
                                                        {enrollment.payment.status === 'paid' && enrollment.payment.paid_at && (
                                                            <span className="text-[#8c827a] font-normal ml-1">
                                                                pada {new Date(enrollment.payment.paid_at).toLocaleDateString('id-ID')}
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            )}

                                            {/* Pending payment instruction */}
                                            {enrollment.payment?.status === 'pending' && (
                                                <div className="mt-3 bg-amber-50 border border-amber-100 rounded-xl p-3.5 text-xs text-amber-800">
                                                    <strong className="block mb-1">Instruksi Pembayaran &amp; Aktivasi Member</strong>
                                                    Transfer sesuai nominal ke rekening resmi akademi, lalu konfirmasi ke Admin via WhatsApp dengan menyertakan bukti transfer dan nomor invoice. Setelah disetujui Admin, akun Anda otomatis aktif sebagai <strong>Member</strong> dan menu <strong>Jadwal Kelas</strong> akan muncul di Navbar.
                                                </div>
                                            )}
                                        </article>
                                    );
                                })}
                            </div>
                        </>
                    )}
                </RequestStatus>

                {/* CTA link */}
                <div className="mt-10 pt-8 border-t border-[#ede7dd] flex flex-wrap gap-3">
                    <a
                        href="/modeling-school"
                        className="inline-flex items-center gap-2 rounded-xl bg-[#1c1a17] px-5 py-3 text-xs font-medium text-white hover:bg-black transition"
                    >
                        <BookOpen className="w-3.5 h-3.5" />
                        Pilih / Daftar Program Kelas
                    </a>
                    <a
                        href="/"
                        className="inline-flex items-center gap-2 rounded-xl bg-white border border-[#ede7dd] px-5 py-3 text-xs font-medium text-[#1c1a17] hover:bg-[#f7f5f0] transition"
                    >
                        <ChevronRight className="w-3.5 h-3.5" />
                        Ke Beranda Website
                    </a>
                </div>
            </div>

            {/* Certificate Preview Modal */}
            {selectedCert && (
                <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white rounded-3xl max-w-2xl w-full p-10 shadow-2xl text-center border-4 border-[#d4af37]/20 relative">
                        <button
                            type="button"
                            onClick={() => setSelectedCert(null)}
                            className="absolute top-4 right-4 p-1.5 text-[#8c827a] hover:text-[#1c1a17] cursor-pointer"
                        >
                            <X className="w-5 h-5" />
                        </button>
                        <Award className="w-12 h-12 text-[#d4af37] mx-auto mb-4" />
                        <p className="text-xs uppercase tracking-widest text-[#8c827a] mb-2">Siluet Model Tala Academy</p>
                        <h2 className="font-serif text-3xl font-normal text-[#1c1a17] mb-1">Sertifikat Kompetensi</h2>
                        <p className="text-xs text-[#8c827a] mb-6">No: {selectedCert.certNo}</p>
                        <p className="text-sm text-[#68625c] mb-2">Dengan bangga diberikan kepada</p>
                        <h3 className="font-serif text-4xl font-normal text-[#1c1a17] mb-2">{selectedCert.studentName}</h3>
                        <p className="text-sm text-[#68625c] mb-1">yang telah menyelesaikan program</p>
                        <p className="font-semibold text-base text-[#1c1a17] mb-1">{selectedCert.program}</p>
                        <span className="inline-block bg-amber-50 text-amber-900 border border-amber-200 px-4 py-1 rounded-full text-sm font-semibold mb-6">
                            {selectedCert.grade}
                        </span>
                        <p className="text-xs text-[#8c827a]">Diterbitkan: {selectedCert.graduationDate}</p>
                        <div className="mt-6 pt-4 border-t border-[#ede7dd]">
                            <button
                                type="button"
                                onClick={() => window.print()}
                                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#1c1a17] text-white rounded-xl text-xs font-medium hover:bg-black transition cursor-pointer"
                            >
                                <Printer className="w-3.5 h-3.5" />
                                Cetak Sertifikat
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </main>
    );
}
