import React, { useEffect, useState } from 'react';
import { authService } from '../services/authService.js';
import { api, apiErrorMessage } from '../services/api.js';
import { programService } from '../services/programService.js';
import {
    Eye,
    EyeOff,
    Lock,
    Mail,
    User,
    Phone,
    CheckCircle2,
    ArrowRight,
    ShieldCheck,
    XCircle,
    Award,
    Ruler,
    Scale,
    Calendar,
    BookOpen,
    MessageSquare,
} from 'lucide-react';

export default function AuthPortal({ initialMode = 'login', adminOnly = false, portalType = 'member' }) {
    const resolvedPortal = adminOnly ? 'admin' : portalType; // 'member' | 'mentor' | 'admin'
    const isRestrictedPortal = resolvedPortal === 'admin' || resolvedPortal === 'mentor';

    const [mode, setMode] = useState(isRestrictedPortal ? 'login' : initialMode); // 'login' | 'register' | 'forgot'
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [statusBox, setStatusBox] = useState(null); // { type: 'success' | 'error', text: string, paymentUrl?: string }
    const [registeredDone, setRegisteredDone] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [programs, setPrograms] = useState([]);
    const [forgotStep, setForgotStep] = useState(1); // 1 = enter email/phone, 2 = enter OTP + new password
    const [forgotForm, setForgotForm] = useState({
        identifier: '',
        otp: '',
        password: '',
        password_confirmation: '',
    });

    const [formData, setFormData] = useState({
        name: '',
        age: '',
        height_cm: '',
        weight_kg: '',
        gender: 'Perempuan',
        program_id: '',
        phone: '',
        email: '',
        password: '',
        password_confirmation: '',
        remember: true,
    });

    useEffect(() => {
        if (isRestrictedPortal) return;
        programService
            .publicList()
            .then((list) => {
                const activePrograms = Array.isArray(list) ? list : [];
                setPrograms(activePrograms);
                if (activePrograms.length > 0) {
                    setFormData((prev) => ({
                        ...prev,
                        program_id: prev.program_id || String(activePrograms[0].id),
                    }));
                }
            })
            .catch(() => {});
    }, [isRestrictedPortal]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSubmitting(true);
        setStatusBox(null);

        try {
            if (mode === 'login') {
                const loginFn =
                    resolvedPortal === 'admin'
                        ? authService.adminLogin
                        : resolvedPortal === 'mentor'
                          ? authService.mentorLogin
                          : authService.login;

                const response = await loginFn({
                    email: formData.email,
                    password: formData.password,
                    remember: formData.remember,
                });

                const defaultRedirect =
                    resolvedPortal === 'admin'
                        ? '/admin/dashboard'
                        : resolvedPortal === 'mentor'
                          ? '/mentor/program'
                          : '/jadwal-kelas';

                setStatusBox({
                    type: 'success',
                    text:
                        resolvedPortal === 'admin'
                            ? 'Login Administrator berhasil. Mengalihkan ke Dashboard Admin...'
                            : resolvedPortal === 'mentor'
                              ? 'Login Mentor berhasil. Mengalihkan ke Portal Instruktur...'
                              : 'Selamat datang kembali di Portal Member Siluet Model Tala!',
                });

                window.location.assign(response?.redirect || defaultRedirect);
                return;
            }

            if (formData.password !== formData.password_confirmation) {
                setStatusBox({
                    type: 'error',
                    text: 'Konfirmasi kata sandi tidak cocok dengan kata sandi.',
                });
                setSubmitting(false);
                return;
            }

            const response = await authService.register({
                name: formData.name,
                age: Number(formData.age),
                height_cm: Number(formData.height_cm),
                weight_kg: Number(formData.weight_kg),
                gender: formData.gender,
                program_id: Number(formData.program_id),
                phone: formData.phone,
                email: formData.email,
                password: formData.password,
                password_confirmation: formData.password_confirmation,
            });

            setRegisteredDone(true);
            setStatusBox({
                type: 'success',
                text:
                    response?.message ||
                    'Pendaftaran berhasil dikirim! Menunggu persetujuan Admin sebelum melanjutkan pembayaran kelas.',
            });
            setSubmitting(false);
        } catch (error) {
            setStatusBox({
                type: 'error',
                text: apiErrorMessage(error),
                paymentUrl: error?.data?.payment_url || null,
            });
            setSubmitting(false);
        }
    };

    const handleForgotRequest = async (e) => {
        e.preventDefault();
        setSubmitting(true);
        setStatusBox(null);
        try {
            const res = await api('/api/forgot-password/request', {
                method: 'POST',
                body: JSON.stringify({ identifier: forgotForm.identifier }),
            });
            setForgotStep(2);
            setStatusBox({ type: 'success', text: res.message });
        } catch (err) {
            setStatusBox({ type: 'error', text: apiErrorMessage(err) });
        } finally {
            setSubmitting(false);
        }
    };

    const handleForgotReset = async (e) => {
        e.preventDefault();
        setSubmitting(true);
        setStatusBox(null);
        try {
            const res = await api('/api/forgot-password/reset', {
                method: 'POST',
                body: JSON.stringify(forgotForm),
            });
            setMode('login');
            setForgotStep(1);
            setForgotForm({ identifier: '', otp: '', password: '', password_confirmation: '' });
            setStatusBox({ type: 'success', text: res.message });
        } catch (err) {
            setStatusBox({ type: 'error', text: apiErrorMessage(err) });
        } finally {
            setSubmitting(false);
        }
    };

    const money = (v) => `Rp ${Number(v || 0).toLocaleString('id-ID')}`;

    return (
        <div className="py-10 max-w-xl mx-auto">
            <div className="bg-white/90 backdrop-blur-2xl rounded-3xl p-7 sm:p-9 border border-white/80 shadow-2xl relative overflow-hidden">
                <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-transparent via-[#bba994] to-transparent"></div>

                {/* Restricted Portal Header (Admin / Mentor) */}
                {resolvedPortal === 'admin' && (
                    <div className="text-center mb-7">
                        <span className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.26em] font-semibold text-[#8c827a] bg-[#f7f4ee] border border-[#e6dfd3] px-3 py-1 rounded-full mb-3">
                            <ShieldCheck className="w-3.5 h-3.5 text-[#171513]" />
                            RESTRICTED ACCESS
                        </span>
                        <h1 className="font-serif-luxury text-2xl sm:text-3xl text-[#171513]">
                            Login Administrator
                        </h1>
                        <p className="text-xs text-[#6e6761] mt-1">
                            Portal manajemen pusat Siluet Model Tala.
                        </p>
                    </div>
                )}

                {resolvedPortal === 'mentor' && (
                    <div className="text-center mb-7">
                        <span className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.26em] font-semibold text-[#8c827a] bg-[#f7f4ee] border border-[#e6dfd3] px-3 py-1 rounded-full mb-3">
                            <Award className="w-3.5 h-3.5 text-[#171513]" />
                            PORTAL INSTRUKTUR
                        </span>
                        <h1 className="font-serif-luxury text-2xl sm:text-3xl text-[#171513]">
                            Login Mentor
                        </h1>
                        <p className="text-xs text-[#6e6761] mt-1">
                            Kelola program pelatihan, jadwal kelas, kehadiran, dan sertifikasi kelulusan.
                        </p>
                    </div>
                )}

                {/* Member Mode Tabs (Only on Public Member Login/Register) */}
                {!isRestrictedPortal && (
                    <div className="flex items-center gap-2 mb-6 p-1.5 bg-[#faf8f5] rounded-2xl border border-[#ede7dd]">
                        <button
                            type="button"
                            onClick={() => {
                                setMode('login');
                                setRegisteredDone(false);
                                setStatusBox(null);
                            }}
                            className={`flex-1 py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                                mode === 'login'
                                    ? 'bg-[#171513] text-white shadow-xs'
                                    : 'text-[#59524c] hover:text-[#171513]'
                            }`}
                        >
                            Member &amp; Alumni Login
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                setMode('register');
                                setRegisteredDone(false);
                                setStatusBox(null);
                            }}
                            className={`flex-1 py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                                mode === 'register'
                                    ? 'bg-[#171513] text-white shadow-xs'
                                    : 'text-[#59524c] hover:text-[#171513]'
                            }`}
                        >
                            Daftar Member Baru
                        </button>
                    </div>
                )}

                {/* Membership Flow Explanation on Registration */}
                {!isRestrictedPortal && mode === 'register' && !registeredDone && (
                    <div className="mb-5 rounded-2xl bg-[#faf7f2] border border-[#ebe3d5] p-3.5 text-[11px] text-[#5f5852] leading-relaxed">
                        <strong className="text-[#171513] block mb-0.5">Alur Pendaftaran Member Siluet Model Tala:</strong>
                        1. Isi formulir data diri &amp; pilih kelas &rarr; 2. Tunggu persetujuan Admin via <strong>WhatsApp</strong> &rarr; 3. Jika disetujui, lunasi pembayaran kelas &rarr; 4. Login sebagai <strong>Member</strong>!
                    </div>
                )}

                {/* Registration Completed Confirmation Screen (NO auto-login) */}
                {mode === 'forgot' && !isRestrictedPortal ? (
                    <div className="space-y-4">
                        <div className="text-center mb-2">
                            <h2 className="font-serif-luxury text-2xl text-[#171513]">Reset Kata Sandi Member</h2>
                            <p className="text-xs text-[#6e6761] mt-1">
                                Kode verifikasi OTP akan dikirim langsung ke WhatsApp Anda via Fonnte.
                            </p>
                        </div>

                        {statusBox && (
                            <div
                                className={`rounded-2xl p-4 flex items-start gap-3 text-xs ${
                                    statusBox.type === 'error'
                                        ? 'bg-red-50 border border-red-200 text-red-800'
                                        : 'bg-[#eef8f1] border border-[#c4e8cf] text-[#196332]'
                                }`}
                            >
                                {statusBox.type === 'error' ? (
                                    <XCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                                ) : (
                                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                                )}
                                <span className="font-medium leading-relaxed">{statusBox.text}</span>
                            </div>
                        )}

                        {forgotStep === 1 ? (
                            <form onSubmit={handleForgotRequest} className="space-y-4">
                                <div>
                                    <label className="text-[11px] font-semibold text-[#8e857e] uppercase tracking-wider block mb-1">
                                        Email atau Nomor WhatsApp Terdaftar *
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={forgotForm.identifier}
                                        onChange={(e) => setForgotForm({ ...forgotForm, identifier: e.target.value })}
                                        placeholder="nama@email.com atau 0812xxxxxxxx"
                                        className="w-full bg-[#faf8f5] border border-[#ded8cf] rounded-xl px-4 py-2.5 text-xs text-[#171513] focus:outline-none focus:border-[#171513]"
                                    />
                                </div>
                                <button
                                    type="submit"
                                    disabled={submitting}
                                    className="w-full bg-[#171513] hover:bg-[#2b2723] text-white py-3.5 rounded-xl text-xs font-semibold transition shadow-md disabled:opacity-60 cursor-pointer"
                                >
                                    {submitting ? 'Mengirim OTP...' : 'Kirim Kode OTP ke WhatsApp'}
                                </button>
                            </form>
                        ) : (
                            <form onSubmit={handleForgotReset} className="space-y-3.5">
                                <div>
                                    <label className="text-[11px] font-semibold text-[#8e857e] uppercase tracking-wider block mb-1">
                                        Kode OTP 6 Digit *
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        maxLength={6}
                                        value={forgotForm.otp}
                                        onChange={(e) =>
                                            setForgotForm({ ...forgotForm, otp: e.target.value.replace(/\D/g, '') })
                                        }
                                        placeholder="123456"
                                        className="w-full bg-[#faf8f5] border border-[#ded8cf] rounded-xl px-4 py-2.5 text-xs font-mono tracking-widest text-[#171513] focus:outline-none focus:border-[#171513]"
                                    />
                                </div>
                                <div>
                                    <label className="text-[11px] font-semibold text-[#8e857e] uppercase tracking-wider block mb-1">
                                        Kata Sandi Baru *
                                    </label>
                                    <input
                                        type="password"
                                        required
                                        minLength={8}
                                        value={forgotForm.password}
                                        onChange={(e) => setForgotForm({ ...forgotForm, password: e.target.value })}
                                        placeholder="Minimal 8 karakter"
                                        className="w-full bg-[#faf8f5] border border-[#ded8cf] rounded-xl px-4 py-2.5 text-xs text-[#171513] focus:outline-none focus:border-[#171513]"
                                    />
                                </div>
                                <div>
                                    <label className="text-[11px] font-semibold text-[#8e857e] uppercase tracking-wider block mb-1">
                                        Konfirmasi Kata Sandi Baru *
                                    </label>
                                    <input
                                        type="password"
                                        required
                                        minLength={8}
                                        value={forgotForm.password_confirmation}
                                        onChange={(e) =>
                                            setForgotForm({ ...forgotForm, password_confirmation: e.target.value })
                                        }
                                        placeholder="Ulangi kata sandi baru"
                                        className="w-full bg-[#faf8f5] border border-[#ded8cf] rounded-xl px-4 py-2.5 text-xs text-[#171513] focus:outline-none focus:border-[#171513]"
                                    />
                                </div>
                                <button
                                    type="submit"
                                    disabled={submitting}
                                    className="w-full bg-[#171513] hover:bg-[#2b2723] text-white py-3.5 rounded-xl text-xs font-semibold transition shadow-md disabled:opacity-60 cursor-pointer"
                                >
                                    {submitting ? 'Menyimpan...' : 'Reset Kata Sandi Sekarang'}
                                </button>
                            </form>
                        )}

                        <button
                            type="button"
                            onClick={() => {
                                setMode('login');
                                setForgotStep(1);
                                setStatusBox(null);
                            }}
                            className="w-full text-center text-xs font-medium text-[#6e6761] hover:text-[#171513] pt-2 cursor-pointer"
                        >
                            &larr; Kembali ke Member Login
                        </button>
                    </div>
                ) : registeredDone ? (
                    <div className="bg-[#eef8f1] border border-[#c4e8cf] rounded-2xl p-6 text-center space-y-3">
                        <CheckCircle2 className="w-11 h-11 text-emerald-600 mx-auto" />
                        <h3 className="font-serif-luxury text-2xl text-[#171513]">
                            Pendaftaran Berhasil Dikirim!
                        </h3>
                        <p className="text-xs text-[#2d5a3c] leading-relaxed">
                            {statusBox?.text}
                        </p>
                        <div className="bg-white/90 border border-[#c4e8cf] rounded-xl p-3.5 text-[11.5px] text-[#4a4540] text-left space-y-1">
                            <p className="flex items-center gap-1.5 font-semibold text-[#171513]">
                                <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
                                Langkah Selanjutnya:
                            </p>
                            <p>1. Admin akan meninjau data diri Anda (<strong>{formData.name}</strong>).</p>
                            <p>2. Notifikasi <strong>Disetujui / Tidak</strong> akan dikirim otomatis ke WhatsApp <strong>{formData.phone}</strong>.</p>
                            <p>3. Jika disetujui, Anda dapat melanjutkan pembayaran kelas melalui link pada WhatsApp atau halaman login untuk mengaktifkan akun Member.</p>
                        </div>
                        <div className="pt-2 flex flex-wrap justify-center gap-2.5">
                            <a
                                href="/"
                                className="px-5 py-2.5 rounded-xl bg-[#171513] text-white text-xs font-semibold hover:bg-black transition"
                            >
                                Kembali ke Beranda
                            </a>
                            <button
                                type="button"
                                onClick={() => {
                                    setRegisteredDone(false);
                                    setMode('login');
                                    setStatusBox(null);
                                }}
                                className="px-5 py-2.5 rounded-xl bg-white border border-[#ded8cf] text-[#171513] text-xs font-semibold hover:bg-[#faf8f5] transition cursor-pointer"
                            >
                                Ke Halaman Login
                            </button>
                        </div>
                    </div>
                ) : (
                    <>
                        {/* Status Alert */}
                        {statusBox && (
                            <div
                                className={`rounded-2xl p-4 mb-5 flex items-start gap-3 text-xs ${
                                    statusBox.type === 'error'
                                        ? 'bg-red-50 border border-red-200 text-red-800'
                                        : 'bg-[#eef8f1] border border-[#c4e8cf] text-[#196332]'
                                }`}
                            >
                                {statusBox.type === 'error' ? (
                                    <XCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                                ) : (
                                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                                )}
                                <div className="flex-1 space-y-2.5">
                                    <div className="font-medium leading-relaxed">{statusBox.text}</div>
                                    {statusBox.paymentUrl && (
                                        <a
                                            href={statusBox.paymentUrl}
                                            className="inline-flex items-center gap-1.5 bg-[#171513] hover:bg-black text-white px-4 py-2 rounded-xl text-[11px] font-semibold transition"
                                        >
                                            <span>Lanjutkan Pembayaran Kelas</span>
                                            <ArrowRight className="w-3.5 h-3.5" />
                                        </a>
                                    )}
                                </div>
                            </div>
                        )}

                        <form onSubmit={handleSubmit} className="space-y-3.5">
                            {mode === 'register' && !isRestrictedPortal && (
                                <>
                                    {/* Nama Lengkap */}
                                    <div>
                                        <label className="text-[11px] font-semibold text-[#8e857e] uppercase tracking-wider block mb-1">
                                            Nama Lengkap *
                                        </label>
                                        <div className="relative">
                                            <User className="w-4 h-4 text-[#8e857e] absolute left-3.5 top-1/2 -translate-y-1/2" />
                                            <input
                                                type="text"
                                                required
                                                value={formData.name}
                                                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                                placeholder="Nama Lengkap Sesuai Identitas"
                                                className="w-full bg-[#faf8f5] border border-[#ded8cf] rounded-xl pl-10 pr-4 py-2.5 text-xs text-[#171513] focus:outline-none focus:border-[#171513]"
                                            />
                                        </div>
                                    </div>

                                    {/* Umur, TB, BB */}
                                    <div className="grid grid-cols-3 gap-2.5">
                                        <div>
                                            <label className="text-[10.5px] font-semibold text-[#8e857e] uppercase tracking-wider block mb-1">
                                                Umur (Thn) *
                                            </label>
                                            <div className="relative">
                                                <Calendar className="w-3.5 h-3.5 text-[#8e857e] absolute left-3 top-1/2 -translate-y-1/2" />
                                                <input
                                                    type="number"
                                                    required
                                                    min={4}
                                                    max={80}
                                                    value={formData.age}
                                                    onChange={(e) => setFormData({ ...formData, age: e.target.value })}
                                                    placeholder="19"
                                                    className="w-full bg-[#faf8f5] border border-[#ded8cf] rounded-xl pl-8 pr-2.5 py-2.5 text-xs text-[#171513] focus:outline-none focus:border-[#171513]"
                                                />
                                            </div>
                                        </div>

                                        <div>
                                            <label className="text-[10.5px] font-semibold text-[#8e857e] uppercase tracking-wider block mb-1">
                                                Tinggi (cm) *
                                            </label>
                                            <div className="relative">
                                                <Ruler className="w-3.5 h-3.5 text-[#8e857e] absolute left-3 top-1/2 -translate-y-1/2" />
                                                <input
                                                    type="number"
                                                    required
                                                    min={80}
                                                    max={250}
                                                    value={formData.height_cm}
                                                    onChange={(e) => setFormData({ ...formData, height_cm: e.target.value })}
                                                    placeholder="170"
                                                    className="w-full bg-[#faf8f5] border border-[#ded8cf] rounded-xl pl-8 pr-2.5 py-2.5 text-xs text-[#171513] focus:outline-none focus:border-[#171513]"
                                                />
                                            </div>
                                        </div>

                                        <div>
                                            <label className="text-[10.5px] font-semibold text-[#8e857e] uppercase tracking-wider block mb-1">
                                                Berat (kg) *
                                            </label>
                                            <div className="relative">
                                                <Scale className="w-3.5 h-3.5 text-[#8e857e] absolute left-3 top-1/2 -translate-y-1/2" />
                                                <input
                                                    type="number"
                                                    required
                                                    min={12}
                                                    max={250}
                                                    value={formData.weight_kg}
                                                    onChange={(e) => setFormData({ ...formData, weight_kg: e.target.value })}
                                                    placeholder="54"
                                                    className="w-full bg-[#faf8f5] border border-[#ded8cf] rounded-xl pl-8 pr-2.5 py-2.5 text-xs text-[#171513] focus:outline-none focus:border-[#171513]"
                                                />
                                            </div>
                                        </div>
                                    </div>

                                    {/* Gender & No HP */}
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <div>
                                            <label className="text-[11px] font-semibold text-[#8e857e] uppercase tracking-wider block mb-1">
                                                Gender *
                                            </label>
                                            <div className="grid grid-cols-2 gap-2">
                                                {['Perempuan', 'Laki-laki'].map((g) => (
                                                    <button
                                                        key={g}
                                                        type="button"
                                                        onClick={() => setFormData({ ...formData, gender: g })}
                                                        className={`py-2.5 rounded-xl text-xs font-medium border transition cursor-pointer ${
                                                            formData.gender === g
                                                                ? 'bg-[#171513] text-white border-[#171513]'
                                                                : 'bg-[#faf8f5] text-[#59524c] border-[#ded8cf] hover:border-[#171513]'
                                                        }`}
                                                    >
                                                        {g}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>

                                        <div>
                                            <label className="text-[11px] font-semibold text-[#8e857e] uppercase tracking-wider block mb-1">
                                                Nomor HP / WhatsApp *
                                            </label>
                                            <div className="relative">
                                                <Phone className="w-4 h-4 text-[#8e857e] absolute left-3.5 top-1/2 -translate-y-1/2" />
                                                <input
                                                    type="tel"
                                                    required
                                                    value={formData.phone}
                                                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                                                    placeholder="0812xxxxxxxx"
                                                    className="w-full bg-[#faf8f5] border border-[#ded8cf] rounded-xl pl-10 pr-3.5 py-2.5 text-xs text-[#171513] focus:outline-none focus:border-[#171513]"
                                                />
                                            </div>
                                        </div>
                                    </div>

                                    {/* Jenis Kelas */}
                                    <div>
                                        <label className="text-[11px] font-semibold text-[#8e857e] uppercase tracking-wider block mb-1">
                                            Jenis Kelas yang Dipilih *
                                        </label>
                                        <div className="relative">
                                            <BookOpen className="w-4 h-4 text-[#8e857e] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                            <select
                                                required
                                                value={formData.program_id}
                                                onChange={(e) => setFormData({ ...formData, program_id: e.target.value })}
                                                className="w-full bg-[#faf8f5] border border-[#ded8cf] rounded-xl pl-10 pr-4 py-2.5 text-xs text-[#171513] focus:outline-none focus:border-[#171513]"
                                            >
                                                {programs.length === 0 ? (
                                                    <option value="">Memuat daftar kelas aktif...</option>
                                                ) : (
                                                    programs.map((prog) => (
                                                        <option key={prog.id} value={prog.id}>
                                                            {prog.title} ({prog.category}) — {money(prog.price)}
                                                        </option>
                                                    ))
                                                )}
                                            </select>
                                        </div>
                                    </div>
                                </>
                            )}

                            {/* Email */}
                            <div>
                                <label className="text-[11px] font-semibold text-[#8e857e] uppercase tracking-wider block mb-1">
                                    Alamat Email *
                                </label>
                                <div className="relative">
                                    <Mail className="w-4 h-4 text-[#8e857e] absolute left-3.5 top-1/2 -translate-y-1/2" />
                                    <input
                                        type="email"
                                        required
                                        value={formData.email}
                                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                        placeholder={
                                            resolvedPortal === 'admin'
                                                ? 'admin@siluetmodel.com'
                                                : resolvedPortal === 'mentor'
                                                  ? 'mentor@siluetmodeltala.com'
                                                  : 'nama@email.com'
                                        }
                                        className="w-full bg-[#faf8f5] border border-[#ded8cf] rounded-xl pl-10 pr-4 py-2.5 text-xs text-[#171513] focus:outline-none focus:border-[#171513]"
                                    />
                                </div>
                            </div>

                            {/* Password */}
                            <div>
                                <div className="flex items-center justify-between mb-1">
                                    <label className="text-[11px] font-semibold text-[#8e857e] uppercase tracking-wider">
                                        Kata Sandi (Password) *
                                    </label>
                                    {mode === 'login' && !isRestrictedPortal && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setMode('forgot');
                                                setForgotStep(1);
                                                setStatusBox(null);
                                            }}
                                            className="text-[11px] font-medium text-[#6e6761] hover:text-[#171513] underline cursor-pointer"
                                        >
                                            Lupa Password?
                                        </button>
                                    )}
                                </div>
                                <div className="relative">
                                    <Lock className="w-4 h-4 text-[#8e857e] absolute left-3.5 top-1/2 -translate-y-1/2" />
                                    <input
                                        type={showPassword ? 'text' : 'password'}
                                        required
                                        minLength={mode === 'register' ? 8 : undefined}
                                        value={formData.password}
                                        onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                                        placeholder="Minimal 8 karakter"
                                        className="w-full bg-[#faf8f5] border border-[#ded8cf] rounded-xl pl-10 pr-10 py-2.5 text-xs text-[#171513] focus:outline-none focus:border-[#171513]"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword(!showPassword)}
                                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#8e857e] hover:text-[#171513] cursor-pointer"
                                    >
                                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                    </button>
                                </div>
                            </div>

                            {/* Confirm Password (Registration only) */}
                            {mode === 'register' && !isRestrictedPortal && (
                                <div>
                                    <label className="text-[11px] font-semibold text-[#8e857e] uppercase tracking-wider block mb-1">
                                        Konfirmasi Kata Sandi *
                                    </label>
                                    <div className="relative">
                                        <Lock className="w-4 h-4 text-[#8e857e] absolute left-3.5 top-1/2 -translate-y-1/2" />
                                        <input
                                            type={showConfirmPassword ? 'text' : 'password'}
                                            required
                                            minLength={8}
                                            value={formData.password_confirmation}
                                            onChange={(e) =>
                                                setFormData({ ...formData, password_confirmation: e.target.value })
                                            }
                                            placeholder="Ulangi kata sandi di atas"
                                            className="w-full bg-[#faf8f5] border border-[#ded8cf] rounded-xl pl-10 pr-10 py-2.5 text-xs text-[#171513] focus:outline-none focus:border-[#171513]"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#8e857e] hover:text-[#171513] cursor-pointer"
                                        >
                                            {showConfirmPassword ? (
                                                <EyeOff className="w-4 h-4" />
                                            ) : (
                                                <Eye className="w-4 h-4" />
                                            )}
                                        </button>
                                    </div>
                                </div>
                            )}

                            <button
                                type="submit"
                                disabled={submitting}
                                className="w-full bg-[#171513] hover:bg-[#2b2723] text-white py-3.5 rounded-xl text-xs font-semibold transition shadow-md flex items-center justify-center gap-2 mt-4 disabled:opacity-60 cursor-pointer"
                            >
                                <span>
                                    {submitting
                                        ? 'Memproses...'
                                        : resolvedPortal === 'admin'
                                          ? 'Masuk ke Panel Admin'
                                          : resolvedPortal === 'mentor'
                                            ? 'Masuk ke Portal Mentor'
                                            : mode === 'login'
                                              ? 'Masuk sebagai Member'
                                              : 'Kirim Pendaftaran Member'}
                                </span>
                                <ArrowRight className="w-4 h-4" />
                            </button>
                        </form>
                    </>
                )}

                <div className="mt-7 pt-5 border-t border-[#f0ebe3] text-center text-xs text-[#8e857e]">
                    <div className="flex items-center justify-center gap-1.5 text-emerald-700 mb-2 font-medium">
                        <ShieldCheck className="w-4 h-4" /> Sesi terenkripsi &amp; notifikasi WhatsApp otomatis
                    </div>
                    <p>
                        Dengan melanjutkan, Anda menyetujui{' '}
                        <a href="/about" className="text-[#171513] underline">
                            Ketentuan Layanan
                        </a>{' '}
                        Siluet Model Tala.
                    </p>
                </div>
            </div>
        </div>
    );
}
