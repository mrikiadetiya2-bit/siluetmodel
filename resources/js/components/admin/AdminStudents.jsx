import React, { useState, useMemo, useEffect } from 'react';
import AdminLayout from './AdminLayout.jsx';
import {
    CheckCircle2,
    XCircle,
    ChevronDown,
    Search,
    User,
    Clock,
    ThumbsUp,
    ThumbsDown,
    MessageSquare,
    ExternalLink,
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

const approvalBadge = {
    pending: { label: 'Menunggu Persetujuan', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
    approved: { label: 'Disetujui Admin', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
    rejected: { label: 'Ditolak (Free User)', cls: 'bg-red-50 text-red-700 border-red-200' },
};

const enrollStatusLabel = {
    pending: { label: 'Menunggu', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
    confirmed: { label: 'Terkonfirmasi', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
    cancelled: { label: 'Dibatalkan', cls: 'bg-red-50 text-red-700 border-red-200' },
    completed: { label: 'Selesai', cls: 'bg-blue-50 text-blue-700 border-blue-200' },
};

const payStatusLabel = {
    pending: { label: 'Belum Lunas', cls: 'text-amber-600' },
    paid: { label: 'Lunas', cls: 'text-emerald-600' },
    rejected: { label: 'Ditolak', cls: 'text-red-600' },
};

export default function AdminStudents() {
    const [searchVal, setSearchVal] = useState('');
    const [toast, setToast] = useState(null);
    const [students, setStudents] = useState([]);
    const [totalStudents, setTotalStudents] = useState(0);
    const [loading, setLoading] = useState(true);
    const [expandedStudent, setExpandedStudent] = useState(null);
    const [updatingEnrollment, setUpdatingEnrollment] = useState(null);
    const [processingApproval, setProcessingApproval] = useState(null);
    const [programs, setPrograms] = useState([]);
    const [filterProgram, setFilterProgram] = useState('Semua');
    const [filterApproval, setFilterApproval] = useState('Semua');

    // Rejection modal
    const [rejectModalStudent, setRejectModalStudent] = useState(null);
    const [rejectReason, setRejectReason] = useState('');

    const showToast = (msg, type = 'success') => {
        setToast({ msg, type });
        setTimeout(() => setToast(null), 4500);
    };

    const load = async () => {
        try {
            const [studentsData, programData] = await Promise.all([
                api('/api/admin/students?per_page=100'),
                api('/api/admin/programs'),
            ]);
            setTotalStudents(studentsData.total);
            setStudents(
                studentsData.data.map((student) => ({
                    rawId: student.id,
                    id: `SMT-${student.id}`,
                    name: student.user?.name || 'Peserta',
                    email: student.user?.email || '',
                    role: student.user?.role || 'peserta',
                    phone: student.phone || '—',
                    age: student.age,
                    height_cm: student.height_cm,
                    weight_kg: student.weight_kg,
                    gender: student.gender,
                    preferredProgram: student.preferred_program?.title || student.enrollments?.[0]?.program?.title || '—',
                    approvalStatus: student.approval_status || 'pending',
                    rejectionReason: student.rejection_reason || '',
                    enrollments: student.enrollments || [],
                    joinDate: student.created_at,
                }))
            );
            setPrograms(programData.data || []);
        } catch (e) {
            showToast(apiErrorMessage(e), 'error');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        load();
    }, []);

    const handleApproveStudent = async (st) => {
        setProcessingApproval(st.rawId);
        try {
            const res = await api(`/api/admin/students/${st.rawId}/approve`, {
                method: 'PATCH',
                body: JSON.stringify({}),
            });
            if (res?.whatsapp?.sent) {
                showToast(`${st.name} disetujui & notifikasi WhatsApp Fonnte berhasil dikirim!`);
            } else {
                showToast(
                    `${st.name} disetujui, namun WA gagal dikirim: ${res?.whatsapp?.detail || 'Periksa koneksi Fonnte.'}`,
                    'error'
                );
            }
            await load();
        } catch (e) {
            showToast(apiErrorMessage(e), 'error');
        } finally {
            setProcessingApproval(null);
        }
    };

    const handleResendWa = async (st) => {
        setProcessingApproval(st.rawId);
        try {
            const res = await api(`/api/admin/students/${st.rawId}/resend-wa`, {
                method: 'POST',
            });
            showToast(res?.message || `Notifikasi WhatsApp dikirim ulang ke ${st.name}!`);
        } catch (e) {
            showToast(apiErrorMessage(e), 'error');
        } finally {
            setProcessingApproval(null);
        }
    };

    const submitRejectStudent = async (e) => {
        e.preventDefault();
        if (!rejectModalStudent) return;
        setProcessingApproval(rejectModalStudent.rawId);
        try {
            const res = await api(`/api/admin/students/${rejectModalStudent.rawId}/reject`, {
                method: 'PATCH',
                body: JSON.stringify({ reason: rejectReason }),
            });
            if (res?.whatsapp?.sent) {
                showToast(`${rejectModalStudent.name} ditolak & notifikasi WA Fonnte terkirim!`);
            } else {
                showToast(
                    `${rejectModalStudent.name} ditolak, namun WA gagal dikirim: ${res?.whatsapp?.detail || 'Periksa koneksi Fonnte.'}`,
                    'error'
                );
            }
            setRejectModalStudent(null);
            setRejectReason('');
            await load();
        } catch (e) {
            showToast(apiErrorMessage(e), 'error');
        } finally {
            setProcessingApproval(null);
        }
    };

    const updateStudentRole = async (rawId, newRole) => {
        try {
            await api(`/api/admin/students/${rawId}/role`, {
                method: 'PATCH',
                body: JSON.stringify({ role: newRole }),
            });
            showToast(`Role akun berhasil diubah menjadi ${newRole.toUpperCase()}!`);
            await load();
        } catch (e) {
            showToast(apiErrorMessage(e), 'error');
        }
    };

    const updateEnrollmentStatus = async (enrollmentId, newStatus) => {
        setUpdatingEnrollment(enrollmentId);
        try {
            await api(`/api/admin/enrollments/${enrollmentId}/status`, {
                method: 'PATCH',
                body: JSON.stringify({ status: newStatus }),
            });
            showToast('Status pendaftaran diperbarui!');
            await load();
        } catch (e) {
            showToast(apiErrorMessage(e), 'error');
        } finally {
            setUpdatingEnrollment(null);
        }
    };

    const filteredStudents = useMemo(() => {
        return students.filter((s) => {
            const matchApproval = filterApproval === 'Semua' || s.approvalStatus === filterApproval;
            const matchProgram =
                filterProgram === 'Semua' ||
                s.preferredProgram?.includes(filterProgram) ||
                s.enrollments.some((e) => e.program?.title?.includes(filterProgram));
            const term = searchVal.trim().toLowerCase();
            const matchSearch =
                !term ||
                s.name.toLowerCase().includes(term) ||
                s.email.toLowerCase().includes(term) ||
                s.phone.toLowerCase().includes(term) ||
                s.id.toLowerCase().includes(term);
            return matchApproval && matchProgram && matchSearch;
        });
    }, [students, filterApproval, filterProgram, searchVal]);

    const pendingApprovalCount = students.filter((s) => s.approvalStatus === 'pending').length;
    const paidCount = students.reduce((n, s) => n + s.enrollments.filter((e) => e.payment?.status === 'paid').length, 0);
    const memberCount = students.filter((s) => s.role === 'member' || s.role === 'alumni').length;

    return (
        <AdminLayout activeNav="Peserta" breadcrumb="Peserta & Persetujuan Member">
            <Toast message={toast?.msg} type={toast?.type} />

            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <span className="text-[10.5px] tracking-[0.28em] uppercase font-semibold text-[#8c827a] block mb-1">
                        DIREKTORI &amp; VERIFIKASI MEMBER
                    </span>
                    <h1 className="font-serif text-3xl sm:text-4xl text-[#1c1a17] font-normal tracking-tight">
                        Persetujuan &amp; Data Peserta
                    </h1>
                    <p className="text-xs sm:text-sm text-[#78716c] mt-1">
                        Setujui atau tolak pendaftar baru (notifikasi WhatsApp Fonnte dikirim otomatis).
                    </p>
                </div>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white p-4 rounded-2xl border border-[#ede7dd] shadow-xs">
                    <span className="text-xs text-[#78716c]">Total Pendaftar</span>
                    <div className="text-2xl font-bold text-[#1c1a17] mt-1">{totalStudents}</div>
                    <span className="text-[10px] text-[#78716c]">Terdaftar di sistem</span>
                </div>
                <div className="bg-amber-50/70 p-4 rounded-2xl border border-amber-200 shadow-xs">
                    <span className="text-xs text-amber-900 font-medium">Menunggu Persetujuan</span>
                    <div className="text-2xl font-bold text-amber-700 mt-1">{pendingApprovalCount}</div>
                    <span className="text-[10px] text-amber-800">Perlu ditinjau Admin</span>
                </div>
                <div className="bg-white p-4 rounded-2xl border border-[#ede7dd] shadow-xs">
                    <span className="text-xs text-[#78716c]">Pembayaran Lunas</span>
                    <div className="text-2xl font-bold text-emerald-600 mt-1">{paidCount}</div>
                    <span className="text-[10px] text-[#78716c]">Transaksi terkonfirmasi</span>
                </div>
                <div className="bg-white p-4 rounded-2xl border border-[#ede7dd] shadow-xs">
                    <span className="text-xs text-[#78716c]">Member &amp; Alumni Aktif</span>
                    <div className="text-2xl font-bold text-blue-600 mt-1">{memberCount}</div>
                    <span className="text-[10px] text-[#78716c]">Sudah bisa login Member</span>
                </div>
            </div>

            {/* Filter & Search */}
            <div className="bg-white p-3.5 rounded-2xl border border-[#ede7dd] flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-1 bg-[#f7f5f0] p-1 rounded-xl border border-[#ede7dd]">
                    {[
                        { v: 'Semua', l: 'Semua' },
                        { v: 'pending', l: `Pending (${pendingApprovalCount})` },
                        { v: 'approved', l: 'Disetujui' },
                        { v: 'rejected', l: 'Ditolak' },
                    ].map((tab) => (
                        <button
                            key={tab.v}
                            type="button"
                            onClick={() => setFilterApproval(tab.v)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                                filterApproval === tab.v
                                    ? 'bg-[#1c1a17] text-white'
                                    : 'text-[#68625c] hover:text-[#1c1a17]'
                            }`}
                        >
                            {tab.l}
                        </button>
                    ))}
                </div>

                <div className="relative flex-1 min-w-[180px]">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#8c827a]" />
                    <input
                        value={searchVal}
                        onChange={(e) => setSearchVal(e.target.value)}
                        placeholder="Cari nama, email, no HP, atau ID..."
                        className="w-full pl-8 pr-3 py-1.5 text-xs border border-[#ede7dd] rounded-xl bg-[#faf8f5] focus:outline-none"
                    />
                </div>

                <select
                    value={filterProgram}
                    onChange={(e) => setFilterProgram(e.target.value)}
                    className="bg-[#f7f5f0] border border-[#ede7dd] rounded-xl px-3 py-1.5 text-xs text-[#1c1a17] focus:outline-none"
                >
                    <option value="Semua">Semua Kelas</option>
                    {programs.map((p) => (
                        <option key={p.id} value={p.title}>
                            {p.title}
                        </option>
                    ))}
                </select>
                <span className="text-xs text-[#8c827a] ml-auto">{filteredStudents.length} pendaftar</span>
            </div>

            {/* Table */}
            <div className="bg-white rounded-2xl border border-[#ede7dd] overflow-hidden shadow-xs">
                {loading ? (
                    <div className="p-10 text-center text-sm text-[#78716c]">Memuat data peserta...</div>
                ) : !filteredStudents.length ? (
                    <div className="p-10 text-center text-sm text-[#78716c]">Tidak ada pendaftar yang cocok.</div>
                ) : (
                    <div className="divide-y divide-[#f5f1eb]">
                        {filteredStudents.map((st) => {
                            const appBadge = approvalBadge[st.approvalStatus] || approvalBadge.pending;

                            return (
                                <div key={st.id}>
                                    {/* Row */}
                                    <div
                                        className="flex flex-wrap items-center gap-3 px-4 py-3.5 hover:bg-[#fbf9f5] transition cursor-pointer"
                                        onClick={() => setExpandedStudent(expandedStudent === st.id ? null : st.id)}
                                    >
                                        <div className="w-9 h-9 rounded-full bg-[#f7f5f0] border border-[#ede7dd] flex items-center justify-center font-semibold text-sm text-[#1c1a17] shrink-0">
                                            {st.name.charAt(0)}
                                        </div>

                                        <div className="flex-1 min-w-[200px]">
                                            <div className="flex items-center gap-2 flex-wrap">
                                                <span className="font-semibold text-xs text-[#1c1a17]">{st.name}</span>
                                                <span
                                                    className={`text-[9.5px] font-semibold px-2 py-0.5 rounded-full border ${
                                                        st.role === 'alumni'
                                                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                                                            : st.role === 'member'
                                                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                              : 'bg-stone-100 text-stone-600 border-stone-200'
                                                    }`}
                                                >
                                                    {st.role === 'alumni'
                                                        ? 'Alumni'
                                                        : st.role === 'member'
                                                          ? 'Member'
                                                          : 'Free User / Calon Member'}
                                                </span>
                                                <span className={`text-[9.5px] font-semibold px-2 py-0.5 rounded-full border ${appBadge.cls}`}>
                                                    {appBadge.label}
                                                </span>
                                            </div>
                                            <span className="text-[10.5px] text-[#8c827a] block mt-0.5">
                                                {st.id} · {st.email} · WA: {st.phone}
                                            </span>
                                            <span className="text-[10.5px] text-[#635c55] block">
                                                Kelas: <strong>{st.preferredProgram}</strong>
                                                {st.age ? ` · ${st.age} thn` : ''}
                                                {st.height_cm ? ` · TB ${st.height_cm} cm` : ''}
                                                {st.weight_kg ? ` / BB ${st.weight_kg} kg` : ''}
                                                {st.gender ? ` · ${st.gender}` : ''}
                                            </span>
                                        </div>

                                        {/* Quick Approve / Reject Actions */}
                                        <div
                                            className="flex items-center gap-2"
                                            onClick={(e) => e.stopPropagation()}
                                        >
                                            {st.approvalStatus !== 'pending' && (
                                                <button
                                                    type="button"
                                                    disabled={processingApproval === st.rawId}
                                                    onClick={() => handleResendWa(st)}
                                                    title="Kirim ulang notifikasi WhatsApp via Fonnte"
                                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#f7f5f0] hover:bg-[#ede6dc] text-[#1c1a17] border border-[#ded7cb] text-[11px] font-semibold transition disabled:opacity-50 cursor-pointer"
                                                >
                                                    <MessageSquare className="w-3 h-3" />
                                                    Kirim Ulang WA
                                                </button>
                                            )}
                                            {st.approvalStatus !== 'approved' && (
                                                <button
                                                    type="button"
                                                    disabled={processingApproval === st.rawId}
                                                    onClick={() => handleApproveStudent(st)}
                                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold transition disabled:opacity-50 cursor-pointer"
                                                >
                                                    <ThumbsUp className="w-3 h-3" />
                                                    Setujui &amp; Kirim WA
                                                </button>
                                            )}
                                            {st.approvalStatus !== 'rejected' && (
                                                <button
                                                    type="button"
                                                    disabled={processingApproval === st.rawId}
                                                    onClick={() => {
                                                        setRejectModalStudent(st);
                                                        setRejectReason('');
                                                    }}
                                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-[11px] font-semibold transition disabled:opacity-50 cursor-pointer"
                                                >
                                                    <ThumbsDown className="w-3 h-3" />
                                                    Tolak
                                                </button>
                                            )}
                                        </div>

                                        <div className="flex items-center gap-1.5 text-[#8c827a]">
                                            <span className="text-[10px]">
                                                {st.joinDate ? new Date(st.joinDate).toLocaleDateString('id-ID') : '—'}
                                            </span>
                                            <ChevronDown
                                                className={`w-3.5 h-3.5 transition ${expandedStudent === st.id ? 'rotate-180' : ''}`}
                                            />
                                        </div>
                                    </div>

                                    {/* Expanded detail */}
                                    {expandedStudent === st.id && (
                                        <div className="bg-[#faf8f5] border-t border-[#f3efe8] px-4 py-4 space-y-3">
                                            {/* Biodata Card */}
                                            <div className="bg-white rounded-xl border border-[#ede7dd] p-3.5 grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
                                                <div>
                                                    <span className="text-[10px] text-[#8c827a] block">Umur</span>
                                                    <strong className="text-[#1c1a17]">{st.age ? `${st.age} Tahun` : '—'}</strong>
                                                </div>
                                                <div>
                                                    <span className="text-[10px] text-[#8c827a] block">Tinggi / Berat</span>
                                                    <strong className="text-[#1c1a17]">
                                                        {st.height_cm || '—'} cm / {st.weight_kg || '—'} kg
                                                    </strong>
                                                </div>
                                                <div>
                                                    <span className="text-[10px] text-[#8c827a] block">Gender</span>
                                                    <strong className="text-[#1c1a17]">{st.gender || '—'}</strong>
                                                </div>
                                                <div className="col-span-2">
                                                    <span className="text-[10px] text-[#8c827a] block">Jenis Kelas Dipilih</span>
                                                    <strong className="text-[#1c1a17]">{st.preferredProgram}</strong>
                                                </div>
                                            </div>

                                            {st.rejectionReason && (
                                                <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-xs text-red-800">
                                                    <strong>Alasan Penolakan:</strong> {st.rejectionReason}
                                                </div>
                                            )}

                                            <h4 className="text-xs font-semibold text-[#1c1a17] flex items-center gap-1.5">
                                                <User className="w-3.5 h-3.5" />
                                                Detail Pendaftaran &amp; Pembayaran — {st.name}
                                            </h4>

                                            {!st.enrollments.length ? (
                                                <p className="text-xs text-[#78716c]">Belum ada tagihan kelas.</p>
                                            ) : (
                                                <div className="space-y-2.5">
                                                    {st.enrollments.map((enrollment) => {
                                                        const es = enrollStatusLabel[enrollment.status] || {
                                                            label: enrollment.status,
                                                            cls: 'bg-gray-50 text-gray-600 border-gray-200',
                                                        };
                                                        const ps = payStatusLabel[enrollment.payment?.status] || {
                                                            label: enrollment.payment?.status || '—',
                                                            cls: 'text-gray-500',
                                                        };
                                                        return (
                                                            <div
                                                                key={enrollment.id}
                                                                className="bg-white rounded-xl border border-[#ede7dd] p-3.5 flex flex-wrap items-center justify-between gap-3"
                                                            >
                                                                <div className="flex-1 min-w-0">
                                                                    <div className="flex items-center gap-2 flex-wrap">
                                                                        <span className="font-medium text-xs text-[#1c1a17]">
                                                                            {enrollment.program?.title || 'Program'}
                                                                        </span>
                                                                        <span
                                                                            className={`text-[10px] px-2 py-0.5 rounded-full border font-medium ${es.cls}`}
                                                                        >
                                                                            {es.label}
                                                                        </span>
                                                                    </div>
                                                                    <div className="flex flex-wrap items-center gap-3 mt-1 text-[10px] text-[#8c827a]">
                                                                        <span>Invoice: {enrollment.payment?.invoice || '—'}</span>
                                                                        <span className={`font-medium ${ps.cls}`}>{ps.label}</span>
                                                                        {enrollment.payment?.amount && (
                                                                            <span>
                                                                                Rp {Number(enrollment.payment.amount).toLocaleString('id-ID')}
                                                                            </span>
                                                                        )}
                                                                        {enrollment.payment?.payment_token && enrollment.payment?.status !== 'paid' && (
                                                                            <a
                                                                                href={`/pembayaran-member/${enrollment.payment.payment_token}`}
                                                                                target="_blank"
                                                                                rel="noreferrer"
                                                                                className="inline-flex items-center gap-1 text-[#1c1a17] font-semibold underline"
                                                                            >
                                                                                Link Pembayaran <ExternalLink className="w-3 h-3" />
                                                                            </a>
                                                                        )}
                                                                    </div>
                                                                </div>

                                                                <select
                                                                    value={enrollment.status}
                                                                    onChange={(e) => updateEnrollmentStatus(enrollment.id, e.target.value)}
                                                                    disabled={updatingEnrollment === enrollment.id}
                                                                    className="text-[10px] border border-[#ede7dd] bg-white rounded-lg px-2 py-1 focus:outline-none disabled:opacity-50 cursor-pointer"
                                                                >
                                                                    <option value="pending">Menunggu</option>
                                                                    <option value="confirmed">Terkonfirmasi</option>
                                                                    <option value="completed">Selesai</option>
                                                                    <option value="cancelled">Dibatalkan</option>
                                                                </select>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            )}

                                            <div className="pt-2 border-t border-[#ede7dd] text-[10px] text-[#8c827a] flex flex-wrap items-center justify-between gap-2">
                                                <div className="flex items-center gap-2">
                                                    <span>📞 {st.phone}</span>
                                                    <span>·</span>
                                                    <span>✉️ {st.email}</span>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <span className="font-semibold text-[#1c1a17]">Role Keanggotaan:</span>
                                                    <select
                                                        value={st.role}
                                                        onChange={(e) => updateStudentRole(st.rawId, e.target.value)}
                                                        className="text-[10.5px] border border-[#ded7cb] bg-white text-[#1c1a17] font-medium rounded-lg px-2.5 py-1 focus:outline-none cursor-pointer"
                                                    >
                                                        <option value="peserta">Free User / Calon Member</option>
                                                        <option value="member">Member Resmi</option>
                                                        <option value="alumni">Alumni</option>
                                                    </select>
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* Rejection Reason Modal */}
            {rejectModalStudent && (
                <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-[#ede7dd]">
                        <h3 className="font-serif text-xl text-[#1c1a17] mb-1">
                            Tolak Pendaftaran Member?
                        </h3>
                        <p className="text-xs text-[#78716c] mb-4">
                            <strong>{rejectModalStudent.name}</strong> tidak akan bisa login sebagai Member (tetap Free User) dan akan menerima notifikasi WhatsApp otomatis via Fonnte.
                        </p>
                        <form onSubmit={submitRejectStudent} className="space-y-4">
                            <div>
                                <label className="block text-xs font-semibold text-[#1c1a17] mb-1">
                                    Alasan / Catatan Penolakan (Opsional)
                                </label>
                                <textarea
                                    rows={3}
                                    value={rejectReason}
                                    onChange={(e) => setRejectReason(e.target.value)}
                                    placeholder="Misal: Kuota kelas batch ini sudah penuh atau kriteria kelas belum sesuai."
                                    className="w-full bg-[#fbfaf8] border border-[#ded7cb] rounded-xl px-3.5 py-2.5 text-xs focus:outline-none resize-none"
                                />
                            </div>
                            <div className="flex justify-end gap-2">
                                <button
                                    type="button"
                                    onClick={() => setRejectModalStudent(null)}
                                    className="px-4 py-2 text-xs text-[#78716c] cursor-pointer"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={processingApproval === rejectModalStudent.rawId}
                                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-red-700 hover:bg-red-800 text-white rounded-xl text-xs font-semibold disabled:opacity-50 cursor-pointer"
                                >
                                    <MessageSquare className="w-3.5 h-3.5" />
                                    {processingApproval === rejectModalStudent.rawId ? 'Mengirim...' : 'Tolak & Kirim WA'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </AdminLayout>
    );
}
