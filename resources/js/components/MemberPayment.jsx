import React, { useEffect, useState } from 'react';
import {
    CheckCircle2,
    Clock,
    CreditCard,
    UploadCloud,
    ArrowRight,
    ShieldCheck,
    XCircle,
    FileText,
    Sparkles,
} from 'lucide-react';
import { apiErrorMessage } from '../services/api.js';

const csrfToken = () => document.querySelector('meta[name="csrf-token"]')?.content || '';

export default function MemberPayment({ token }) {
    const [detail, setDetail] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [provider, setProvider] = useState('Transfer Bank BCA');
    const [reference, setReference] = useState('');
    const [proofFile, setProofFile] = useState(null);
    const [submitting, setSubmitting] = useState(false);
    const [submitSuccess, setSubmitSuccess] = useState('');

    const loadDetail = async () => {
        setLoading(true);
        setError('');
        try {
            const res = await fetch(`/api/member-payment/${encodeURIComponent(token)}`, {
                headers: { Accept: 'application/json' },
            });
            const data = await res.json();
            if (!res.ok) {
                throw new Error(data?.message || 'Data tagihan tidak ditemukan.');
            }
            setDetail(data);
        } catch (err) {
            setError(err.message || 'Gagal memuat detail pembayaran.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadDetail();
    }, [token]);

    const handleSubmitProof = async (e) => {
        e.preventDefault();
        if (!proofFile) {
            setError('Pilih foto atau PDF bukti transfer terlebih dahulu.');
            return;
        }

        setSubmitting(true);
        setError('');
        setSubmitSuccess('');

        try {
            const payload = new FormData();
            payload.append('provider', provider);
            payload.append('provider_reference', reference);
            payload.append('proof', proofFile);

            const res = await fetch(`/api/member-payment/${encodeURIComponent(token)}`, {
                method: 'POST',
                headers: {
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': csrfToken(),
                    'X-Requested-With': 'XMLHttpRequest',
                },
                body: payload,
            });
            const data = await res.json().catch(() => null);
            if (!res.ok) {
                const msg =
                    Object.values(data?.errors || {}).flat().join(' ') ||
                    data?.message ||
                    'Gagal mengunggah bukti pembayaran.';
                throw new Error(msg);
            }

            setSubmitSuccess(data.message);
            setProofFile(null);
            await loadDetail();
        } catch (err) {
            setError(apiErrorMessage(err));
        } finally {
            setSubmitting(false);
        }
    };

    const money = (v) => `Rp ${Number(v || 0).toLocaleString('id-ID')}`;
    const payment = detail?.payment;
    const applicant = detail?.applicant;
    const program = detail?.program;
    const banks = detail?.bank_accounts;

    return (
        <section className="min-h-screen bg-[#ffffff] pt-28 sm:pt-32 pb-20 relative overflow-hidden">
            <div
                className="absolute -top-24 left-0 w-[520px] h-[520px] rounded-full pointer-events-none blur-3xl opacity-70"
                style={{
                    background:
                        'radial-gradient(circle, rgba(246,240,229,0.95) 0%, rgba(250,247,241,0.45) 50%, transparent 75%)',
                }}
            />

            <div className="max-w-3xl mx-auto px-5 sm:px-8 relative z-10">
                <div className="mb-8 text-center">
                    <span className="inline-flex items-center gap-2 bg-[#f8f4ec] border border-[#e8dfd0] rounded-full px-3.5 py-1 text-[10.5px] uppercase tracking-[0.24em] font-semibold text-[#6d645c] mb-3">
                        <Sparkles className="w-3.5 h-3.5 text-[#171513]" />
                        PEMBAYARAN RESMI MEMBER
                    </span>
                    <h1 className="font-serif text-3xl sm:text-4xl text-[#171513] font-normal">
                        Pelunasan Biaya Kelas
                    </h1>
                    <p className="text-xs sm:text-sm text-[#6e6761] mt-1.5">
                        Selesaikan pembayaran kelas agar akun Anda langsung aktif untuk login sebagai Member Siluet Model Tala.
                    </p>
                </div>

                {loading ? (
                    <div className="bg-[#faf7f2] border border-[#ede5d8] rounded-3xl p-12 text-center text-sm text-[#78716c]">
                        Memuat detail tagihan kelas...
                    </div>
                ) : !detail ? (
                    <div className="bg-red-50 border border-red-200 rounded-3xl p-8 text-center text-sm text-red-800">
                        {error || 'Tautan pembayaran tidak ditemukan atau sudah tidak berlaku.'}
                    </div>
                ) : (
                    <div className="space-y-6">
                        {/* Status Banner */}
                        {payment.status === 'paid' ? (
                            <div className="bg-emerald-50 border border-emerald-200 rounded-3xl p-6 text-center space-y-3">
                                <CheckCircle2 className="w-11 h-11 text-emerald-600 mx-auto" />
                                <h2 className="font-serif text-2xl text-emerald-950">
                                    Pembayaran Lunas &amp; Akun Member Aktif!
                                </h2>
                                <p className="text-xs text-emerald-800 max-w-md mx-auto leading-relaxed">
                                    Selamat {applicant.name}! Pembayaran Anda telah diverifikasi. Anda kini dapat langsung login sebagai Member menggunakan email <strong>{applicant.email}</strong> dan password yang Anda daftarkan.
                                </p>
                                <div className="pt-2">
                                    <a
                                        href="/login"
                                        className="inline-flex items-center gap-2 bg-[#171513] hover:bg-black text-white px-6 py-3 rounded-full text-xs font-semibold transition shadow-md"
                                    >
                                        <span>Login Sebagai Member Sekarang</span>
                                        <ArrowRight className="w-4 h-4" />
                                    </a>
                                </div>
                            </div>
                        ) : applicant.approval_status !== 'approved' ? (
                            <div className="bg-amber-50 border border-amber-200 rounded-3xl p-6 text-center text-xs text-amber-900">
                                <XCircle className="w-8 h-8 text-amber-700 mx-auto mb-2" />
                                Pendaftaran Anda belum berstatus disetujui oleh Admin (Status saat ini: <strong>{applicant.approval_status}</strong>).
                            </div>
                        ) : null}

                        {/* Invoice & Biodata Card */}
                        <div className="bg-[#faf7f2] border border-[#ede5d8] rounded-3xl p-6 sm:p-8 shadow-2xs space-y-5">
                            <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-[#e8dfd0]">
                                <div>
                                    <span className="text-[10.5px] uppercase tracking-[0.2em] text-[#8c7f70] font-semibold block">
                                        NOMOR INVOICE
                                    </span>
                                    <p className="font-mono text-base font-bold text-[#171513] mt-0.5">
                                        {payment.invoice}
                                    </p>
                                </div>
                                <div className="text-left sm:text-right">
                                    <span className="text-[10.5px] uppercase tracking-[0.2em] text-[#8c7f70] font-semibold block">
                                        TOTAL TAGIHAN KELAS
                                    </span>
                                    <p className="font-serif text-3xl text-[#171513] mt-0.5">
                                        {money(payment.amount)}
                                    </p>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                                <div className="bg-white border border-[#ede5d8] rounded-2xl p-4 space-y-1.5">
                                    <span className="text-[10px] uppercase tracking-widest text-[#8c7f70] font-semibold">
                                        DATA CALON MEMBER
                                    </span>
                                    <p className="font-semibold text-sm text-[#171513]">{applicant.name}</p>
                                    <p className="text-[#635c55]">{applicant.email} · {applicant.phone}</p>
                                    <p className="text-[#78716c]">
                                        {applicant.gender || '-'} · {applicant.age ? `${applicant.age} thn` : '-'} · TB {applicant.height_cm || '-'} cm / BB {applicant.weight_kg || '-'} kg
                                    </p>
                                </div>

                                <div className="bg-white border border-[#ede5d8] rounded-2xl p-4 space-y-1.5">
                                    <span className="text-[10px] uppercase tracking-widest text-[#8c7f70] font-semibold">
                                        KELAS YANG DIPILIH
                                    </span>
                                    <p className="font-semibold text-sm text-[#171513]">{program.title}</p>
                                    <p className="text-[#635c55]">{program.category} · {program.duration}</p>
                                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full mt-1">
                                        <CheckCircle2 className="w-3 h-3" /> Disetujui Admin
                                    </span>
                                </div>
                            </div>

                            {/* Bank Accounts */}
                            {payment.status !== 'paid' && applicant.approval_status === 'approved' && (
                                <div className="bg-white border border-[#ede5d8] rounded-2xl p-5 space-y-3">
                                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#171513] flex items-center gap-2">
                                        <CreditCard className="w-4 h-4 text-[#8c7f70]" />
                                        Rekening Pembayaran Resmi Siluet Model Tala
                                    </h3>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                                        <div className="bg-[#faf7f2] rounded-xl p-3 border border-[#ede5d8]">
                                            <span className="text-[10.5px] font-semibold text-[#8c7f70] block">Bank BCA</span>
                                            <span className="font-mono font-bold text-[#171513]">{banks.bca}</span>
                                        </div>
                                        <div className="bg-[#faf7f2] rounded-xl p-3 border border-[#ede5d8]">
                                            <span className="text-[10.5px] font-semibold text-[#8c7f70] block">Bank Mandiri</span>
                                            <span className="font-mono font-bold text-[#171513]">{banks.mandiri}</span>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Upload Proof Form */}
                        {payment.status !== 'paid' && applicant.approval_status === 'approved' && (
                            <div className="bg-white border border-[#ede5d8] rounded-3xl p-6 sm:p-8 shadow-xs">
                                {payment.submitted_at && (
                                    <div className="mb-5 bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-start gap-3 text-xs text-amber-900">
                                        <Clock className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                                        <div>
                                            <strong className="block">Bukti Pembayaran Sudah Terkirim</strong>
                                            <span>
                                                Dikirim pada {new Date(payment.submitted_at).toLocaleString('id-ID')} ({payment.provider} · Ref: {payment.provider_reference}). Admin sedang memverifikasi pelunasan Anda dan akan mengirimkan notifikasi WhatsApp jika sudah aktif.
                                            </span>
                                            {payment.proof_url && (
                                                <a
                                                    href={payment.proof_url}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="inline-flex items-center gap-1 mt-2 font-semibold text-[#171513] underline"
                                                >
                                                    <FileText className="w-3.5 h-3.5" /> Lihat Bukti Terunggah
                                                </a>
                                            )}
                                        </div>
                                    </div>
                                )}

                                {submitSuccess && (
                                    <div className="mb-5 bg-emerald-50 border border-emerald-200 rounded-2xl p-4 text-xs text-emerald-900 font-medium">
                                        {submitSuccess}
                                    </div>
                                )}

                                {error && (
                                    <div className="mb-5 bg-red-50 border border-red-200 rounded-2xl p-4 text-xs text-red-800 font-medium">
                                        {error}
                                    </div>
                                )}

                                <form onSubmit={handleSubmitProof} className="space-y-4">
                                    <h3 className="font-serif text-xl text-[#171513]">
                                        {payment.submitted_at ? 'Perbarui Bukti Transfer' : 'Konfirmasi & Unggah Bukti Pembayaran'}
                                    </h3>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-xs font-semibold text-[#171513] mb-1">
                                                Metode Pembayaran *
                                            </label>
                                            <select
                                                value={provider}
                                                onChange={(e) => setProvider(e.target.value)}
                                                className="w-full bg-[#faf8f5] border border-[#ded8cf] rounded-xl px-3.5 py-2.5 text-xs text-[#171513] focus:outline-none focus:border-[#171513]"
                                            >
                                                <option value="Transfer Bank BCA">Transfer Bank BCA</option>
                                                <option value="Transfer Bank Mandiri">Transfer Bank Mandiri</option>
                                                <option value="QRIS Studio">QRIS Studio</option>
                                                <option value="Tunai Studio">Pembayaran Tunai di Studio</option>
                                            </select>
                                        </div>

                                        <div>
                                            <label className="block text-xs font-semibold text-[#171513] mb-1">
                                                Nama Pemilik Rekening / Referensi *
                                            </label>
                                            <input
                                                type="text"
                                                required
                                                value={reference}
                                                onChange={(e) => setReference(e.target.value)}
                                                placeholder="Contoh: a.n. Nadia Putri"
                                                className="w-full bg-[#faf8f5] border border-[#ded8cf] rounded-xl px-3.5 py-2.5 text-xs text-[#171513] focus:outline-none focus:border-[#171513]"
                                            />
                                        </div>
                                    </div>

                                    <div>
                                        <label className="block text-xs font-semibold text-[#171513] mb-1">
                                            Unggah Bukti Transfer (JPG, PNG, WEBP, atau PDF, maks 5 MB) *
                                        </label>
                                        <label className="flex items-center justify-between gap-3 bg-[#faf8f5] border border-dashed border-[#cfc6b8] hover:border-[#171513] rounded-2xl p-4 cursor-pointer transition">
                                            <div className="flex items-center gap-3 min-w-0">
                                                <UploadCloud className="w-5 h-5 text-[#8c7f70] shrink-0" />
                                                <span className="text-xs text-[#4a4540] truncate">
                                                    {proofFile ? proofFile.name : 'Klik untuk memilih file bukti transfer...'}
                                                </span>
                                            </div>
                                            <span className="px-3 py-1.5 rounded-lg bg-[#171513] text-white text-[11px] font-medium shrink-0">
                                                Pilih File
                                            </span>
                                            <input
                                                type="file"
                                                accept="image/jpeg,image/png,image/webp,application/pdf"
                                                onChange={(e) => setProofFile(e.target.files?.[0] || null)}
                                                className="sr-only"
                                            />
                                        </label>
                                    </div>

                                    <button
                                        type="submit"
                                        disabled={submitting}
                                        className="w-full bg-[#171513] hover:bg-black text-white py-3.5 rounded-xl text-xs font-semibold transition shadow-md disabled:opacity-50 cursor-pointer"
                                    >
                                        {submitting ? 'Mengirim Bukti Pembayaran...' : 'Kirim Konfirmasi Pembayaran'}
                                    </button>

                                    <div className="flex items-center justify-center gap-1.5 text-[11px] text-emerald-700 pt-1">
                                        <ShieldCheck className="w-4 h-4" />
                                        Setelah pelunasan diverifikasi Admin, akun Member Anda langsung aktif dan notifikasi WhatsApp otomatis dikirim.
                                    </div>
                                </form>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </section>
    );
}
