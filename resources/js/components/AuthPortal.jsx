import React, { useState } from 'react';
import { authService } from '../services/authService.js';
import { apiErrorMessage } from '../services/api.js';
import { Eye, EyeOff, Lock, Mail, User, Phone, CheckCircle2, ArrowRight, ShieldCheck, XCircle, Award } from 'lucide-react';

export default function AuthPortal({ initialMode = 'login', adminOnly = false, portalType = 'member' }) {
    const resolvedPortal = adminOnly ? 'admin' : portalType; // 'member' | 'mentor' | 'admin'
    const isRestrictedPortal = resolvedPortal === 'admin' || resolvedPortal === 'mentor';

    const [mode, setMode] = useState(isRestrictedPortal ? 'login' : initialMode); // 'login' | 'register'
    const [showPassword, setShowPassword] = useState(false);
    const [statusBox, setStatusBox] = useState(null); // { type: 'success' | 'error', text: string }
    const [submitting, setSubmitting] = useState(false);
    const [formData, setFormData] = useState({
        name: '',
        email: '',
        phone: '',
        password: '',
        remember: true,
    });

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSubmitting(true);
        setStatusBox(null);

        try {
            let response;
            if (mode === 'login') {
                const loginFn =
                    resolvedPortal === 'admin'
                        ? authService.adminLogin
                        : resolvedPortal === 'mentor'
                          ? authService.mentorLogin
                          : authService.login;

                response = await loginFn({
                    email: formData.email,
                    password: formData.password,
                    remember: formData.remember,
                });
            } else {
                response = await authService.register({
                    name: formData.name,
                    email: formData.email,
                    phone: formData.phone,
                    password: formData.password,
                    password_confirmation: formData.password,
                });
            }

            const defaultRedirect =
                resolvedPortal === 'admin'
                    ? '/admin/dashboard'
                    : resolvedPortal === 'mentor'
                      ? '/mentor/program'
                      : '/portal/dashboard';

            setStatusBox({
                type: 'success',
                text:
                    resolvedPortal === 'admin'
                        ? 'Login Administrator berhasil. Mengalihkan ke Dashboard Admin...'
                        : resolvedPortal === 'mentor'
                          ? 'Login Mentor berhasil. Mengalihkan ke Portal Instruktur...'
                          : mode === 'login'
                            ? 'Selamat datang kembali di Siluet Model Tala!'
                            : 'Pendaftaran akun berhasil! Silakan pilih program kelas dan selesaikan pembayaran.',
            });

            window.location.assign(response?.redirect || defaultRedirect);
        } catch (error) {
            setStatusBox({
                type: 'error',
                text: apiErrorMessage(error),
            });
            setSubmitting(false);
        }
    };

    return (
        <div className="py-12 max-w-xl mx-auto">
            <div className="bg-white/85 backdrop-blur-2xl rounded-3xl p-8 lg:p-10 border border-white/80 shadow-2xl relative overflow-hidden">
                {/* Glow subtle highlight */}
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
                    <div className="flex items-center gap-2 mb-7 p-1.5 bg-[#faf8f5] rounded-2xl border border-[#ede7dd]">
                        <button
                            type="button"
                            onClick={() => {
                                setMode('login');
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
                                setStatusBox(null);
                            }}
                            className={`flex-1 py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                                mode === 'register'
                                    ? 'bg-[#171513] text-white shadow-xs'
                                    : 'text-[#59524c] hover:text-[#171513]'
                            }`}
                        >
                            Daftar Calon Member
                        </button>
                    </div>
                )}

                {/* Membership Flow Note on Registration */}
                {!isRestrictedPortal && mode === 'register' && (
                    <div className="mb-5 rounded-2xl bg-[#faf7f2] border border-[#ebe3d5] p-3.5 text-[11.5px] text-[#5f5852] leading-relaxed">
                        <strong className="text-[#171513] block mb-0.5">Alur Keanggotaan Member:</strong>
                        1. Buat akun &amp; pilih program kelas &rarr; 2. Selesaikan pembayaran &rarr; 3. Disetujui Admin &rarr; <strong>Resmi menjadi Member (Akses Jadwal Kelas Aktif)</strong>.
                    </div>
                )}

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
                        <div className="font-medium leading-relaxed">{statusBox.text}</div>
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                    {mode === 'register' && !isRestrictedPortal && (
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
                    )}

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

                    {mode === 'register' && !isRestrictedPortal && (
                        <div>
                            <label className="text-[11px] font-semibold text-[#8e857e] uppercase tracking-wider block mb-1">
                                Nomor WhatsApp Aktif *
                            </label>
                            <div className="relative">
                                <Phone className="w-4 h-4 text-[#8e857e] absolute left-3.5 top-1/2 -translate-y-1/2" />
                                <input
                                    type="tel"
                                    required
                                    value={formData.phone}
                                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                                    placeholder="0812xxxxxxxx"
                                    className="w-full bg-[#faf8f5] border border-[#ded8cf] rounded-xl pl-10 pr-4 py-2.5 text-xs text-[#171513] focus:outline-none focus:border-[#171513]"
                                />
                            </div>
                        </div>
                    )}

                    <div>
                        <div className="flex items-center justify-between mb-1">
                            <label className="text-[11px] font-semibold text-[#8e857e] uppercase tracking-wider">
                                Kata Sandi (Password) *
                            </label>
                        </div>
                        <div className="relative">
                            <Lock className="w-4 h-4 text-[#8e857e] absolute left-3.5 top-1/2 -translate-y-1/2" />
                            <input
                                type={showPassword ? 'text' : 'password'}
                                required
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
                                      ? 'Masuk ke Akun Member'
                                      : 'Daftarkan Akun Calon Member'}
                        </span>
                        <ArrowRight className="w-4 h-4" />
                    </button>
                </form>

                <div className="mt-8 pt-6 border-t border-[#f0ebe3] text-center text-xs text-[#8e857e]">
                    <div className="flex items-center justify-center gap-1.5 text-emerald-700 mb-2 font-medium">
                        <ShieldCheck className="w-4 h-4" /> Sesi terenkripsi &amp; terlindungi per-role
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
