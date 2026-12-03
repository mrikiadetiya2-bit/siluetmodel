import React, { useEffect, useState } from 'react';
import {
    Camera,
    CheckCircle2,
    XCircle,
    Mail,
    Phone,
    User,
    Lock,
    Eye,
    EyeOff,
    KeyRound,
    MessageSquare,
    Trash2,
    Sparkles,
    LogOut,
    Award,
    Ruler,
    Scale,
    Calendar,
    BookOpen,
    Clock,
    CreditCard,
    ShieldCheck,
    Printer,
    X,
    ChevronRight,
    ExternalLink,
} from 'lucide-react';
import { api, apiErrorMessage } from '../services/api.js';
import { authService } from '../services/authService.js';

const statusEnroll = {
    confirmed: { label: 'Disetujui Admin (Member Aktif)', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
    pending: { label: 'Menunggu Persetujuan Admin', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
    cancelled: { label: 'Dibatalkan', cls: 'bg-red-50 text-red-700 border-red-200' },
    completed: { label: 'Lulus Program (Alumni)', cls: 'bg-blue-50 text-blue-700 border-blue-200' },
};

const statusPayment = {
    paid: { label: 'Lunas & Terverifikasi', cls: 'text-emerald-600' },
    pending: { label: 'Menunggu Pembayaran / Konfirmasi', cls: 'text-amber-600' },
    rejected: { label: 'Ditolak', cls: 'text-red-600' },
};

const roleBadgeMeta = {
    alumni: { label: 'Alumni Resmi Siluet Model Tala', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
    member: { label: 'Member Resmi', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
    peserta: { label: 'Calon Member (Menunggu Verifikasi)', cls: 'bg-stone-100 text-stone-700 border-stone-200' },
};

export default function MemberProfile() {
    const [loading, setLoading] = useState(true);
    const [activeSection, setActiveSection] = useState('all'); // 'all' | 'portal' | 'profile' | 'security'
    const [portalData, setPortalData] = useState(null);
    const [selectedCert, setSelectedCert] = useState(null);

    const [profileForm, setProfileForm] = useState({
        name: '',
        email: '',
        phone: '',
        age: '',
        height_cm: '',
        weight_kg: '',
        gender: 'Perempuan',
        role: 'member',
        is_member: true,
    });
    const [avatarUrl, setAvatarUrl] = useState(null);
    const [avatarFile, setAvatarFile] = useState(null);
    const [avatarPreview, setAvatarPreview] = useState('');
    const [removeAvatar, setRemoveAvatar] = useState(false);

    const [savingProfile, setSavingProfile] = useState(false);
    const [profileAlert, setProfileAlert] = useState(null);

    // Password change state ('current' | 'otp')
    const [pwdMode, setPwdMode] = useState('current');
    const [pwdForm, setPwdForm] = useState({
        current_password: '',
        otp: '',
        password: '',
        password_confirmation: '',
    });
    const [showPwd, setShowPwd] = useState({ cur: false, next: false, conf: false });
    const [sendingOtp, setSendingOtp] = useState(false);
    const [otpSentHint, setOtpSentHint] = useState('');
    const [savingPwd, setSavingPwd] = useState(false);
    const [pwdAlert, setPwdAlert] = useState(null);

    const hasNoticeBelumMember =
        typeof window !== 'undefined' &&
        new URLSearchParams(window.location.search).get('notice') === 'belum-member';

    useEffect(() => {
        if (!avatarFile) {
            setAvatarPreview('');
            return;
        }
        const url = URL.createObjectURL(avatarFile);
        setAvatarPreview(url);
        return () => URL.revokeObjectURL(url);
    }, [avatarFile]);

    const loadAll = async () => {
        setLoading(true);
        try {
            const [profileRes, dashRes] = await Promise.all([
                api('/api/profile'),
                authService.dashboard().catch(() => null),
            ]);

            setProfileForm({
                name: profileRes.user?.name || '',
                email: profileRes.user?.email || '',
                phone: profileRes.participant?.phone || '',
                age: profileRes.participant?.age ?? '',
                height_cm: profileRes.participant?.height_cm ?? '',
                weight_kg: profileRes.participant?.weight_kg ?? '',
                gender: profileRes.participant?.gender || 'Perempuan',
                role: profileRes.user?.role || 'member',
                is_member: Boolean(profileRes.user?.is_member),
            });
            setAvatarUrl(profileRes.user?.avatar_url || null);
            setAvatarFile(null);
            setRemoveAvatar(false);
            if (dashRes) {
                setPortalData(dashRes);
            }
        } catch (err) {
            setProfileAlert({ type: 'error', text: apiErrorMessage(err) });
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadAll();
    }, []);

    const handleSaveProfile = async (e) => {
        e.preventDefault();
        setSavingProfile(true);
        setProfileAlert(null);

        try {
            const body = new FormData();
            body.append('name', profileForm.name);
            body.append('email', profileForm.email);
            body.append('phone', profileForm.phone);
            if (profileForm.age !== '') body.append('age', String(profileForm.age));
            if (profileForm.height_cm !== '') body.append('height_cm', String(profileForm.height_cm));
            if (profileForm.weight_kg !== '') body.append('weight_kg', String(profileForm.weight_kg));
            if (profileForm.gender) body.append('gender', profileForm.gender);
            if (removeAvatar) body.append('remove_avatar', '1');
            if (avatarFile) body.append('avatar', avatarFile);

            const res = await api('/api/profile', {
                method: 'POST',
                body,
            });

            setAvatarUrl(res.user?.avatar_url || null);
            setAvatarFile(null);
            setRemoveAvatar(false);
            setProfileAlert({
                type: 'success',
                text: res.message || 'Profil berhasil diperbarui!',
            });
        } catch (err) {
            setProfileAlert({ type: 'error', text: apiErrorMessage(err) });
        } finally {
            setSavingProfile(false);
        }
    };

    const handleSendOtp = async () => {
        setSendingOtp(true);
        setPwdAlert(null);
        try {
            const res = await api('/api/profile/password/send-otp', {
                method: 'POST',
            });
            setOtpSentHint(res.masked_phone || profileForm.phone);
            setPwdAlert({ type: 'success', text: res.message });
        } catch (err) {
            setPwdAlert({ type: 'error', text: apiErrorMessage(err) });
        } finally {
            setSendingOtp(false);
        }
    };

    const handleSavePassword = async (e) => {
        e.preventDefault();
        setSavingPwd(true);
        setPwdAlert(null);

        try {
            const payload = {
                mode: pwdMode,
                password: pwdForm.password,
                password_confirmation: pwdForm.password_confirmation,
            };
            if (pwdMode === 'otp') {
                payload.otp = pwdForm.otp;
            } else {
                payload.current_password = pwdForm.current_password;
            }

            const res = await api('/api/profile/password', {
                method: 'POST',
                body: JSON.stringify(payload),
            });

            setPwdAlert({ type: 'success', text: res.message || 'Kata sandi berhasil diperbarui!' });
            setPwdForm({ current_password: '', otp: '', password: '', password_confirmation: '' });
            setOtpSentHint('');
        } catch (err) {
            setPwdAlert({ type: 'error', text: apiErrorMessage(err) });
        } finally {
            setSavingPwd(false);
        }
    };

    const handleLogout = async () => {
        try {
            await api('/api/logout', { method: 'POST' });
        } catch (_) {}
        window.location.assign('/');
    };

    const money = (v) => `Rp ${Number(v || 0).toLocaleString('id-ID')}`;
    const effectiveAvatar = !removeAvatar ? avatarPreview || avatarUrl : '';
    const currentRole = portalData?.role || profileForm.role || 'member';
    const roleMeta = roleBadgeMeta[currentRole] || roleBadgeMeta.member;
    const isApprovedMember = Boolean(portalData?.is_member ?? profileForm.is_member);
    const hasEnrollment = (portalData?.enrollments?.length || 0) > 0;
    const hasPaid = (portalData?.statistics?.successfulPayments || 0) > 0;

    return (
        <section className="min-h-screen bg-[#ffffff] pt-28 sm:pt-32 pb-20 relative overflow-hidden">
            <div
                className="absolute -top-24 right-0 w-[540px] h-[540px] rounded-full pointer-events-none blur-3xl opacity-70"
                style={{
                    background:
                        'radial-gradient(circle, rgba(246,240,229,0.95) 0%, rgba(250,247,241,0.45) 50%, transparent 75%)',
                }}
            />

            <div className="max-w-5xl mx-auto px-5 sm:px-8 relative z-10">
                {/* ================= UNIFIED PORTAL & PROFILE HEADER ================= */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-5 pb-8 border-b border-[#eee7db]">
                    <div className="flex items-center gap-4">
                        <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full overflow-hidden border-2 border-[#e6ddd0] bg-[#171513] text-white flex items-center justify-center font-serif text-2xl shrink-0 shadow-sm">
                            {effectiveAvatar ? (
                                <img src={effectiveAvatar} alt={profileForm.name} className="w-full h-full object-cover" />
                            ) : (
                                (profileForm.name || 'M').charAt(0).toUpperCase()
                            )}
                        </div>
                        <div>
                            <div className="flex flex-wrap items-center gap-2 mb-1.5">
                                <span className="inline-flex items-center gap-1.5 bg-[#f8f4ec] border border-[#e8dfd0] rounded-full px-3 py-0.5 text-[10px] uppercase tracking-[0.22em] font-semibold text-[#6d645c]">
                                    <Sparkles className="w-3 h-3 text-[#171513]" />
                                    PORTAL &amp; PROFIL {currentRole === 'alumni' ? 'ALUMNI' : 'MEMBER'}
                                </span>
                                <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${roleMeta.cls}`}>
                                    {currentRole === 'alumni' ? (
                                        <>
                                            <Award className="w-3 h-3" /> {roleMeta.label}
                                        </>
                                    ) : (
                                        <>
                                            <CheckCircle2 className="w-3 h-3" /> {roleMeta.label}
                                        </>
                                    )}
                                </span>
                            </div>
                            <h1 className="font-serif text-3xl sm:text-4xl text-[#171513] font-normal tracking-tight">
                                {profileForm.name || 'Profil Member'}
                            </h1>
                            <p className="text-xs text-[#6e6761] mt-0.5">
                                {profileForm.email} {profileForm.phone ? `· ${profileForm.phone}` : ''}
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                        {isApprovedMember && (
                            <a
                                href="/jadwal-kelas"
                                className="inline-flex items-center gap-2 bg-[#171513] hover:bg-black text-white px-5 py-2.5 rounded-full text-xs font-semibold shadow-sm transition"
                            >
                                <Calendar className="w-3.5 h-3.5" />
                                <span>Jadwal Kelas</span>
                            </a>
                        )}
                        <button
                            type="button"
                            onClick={handleLogout}
                            className="inline-flex items-center gap-1.5 bg-[#faf7f2] hover:bg-red-50 border border-[#e6ddd0] hover:border-red-200 text-[#635c55] hover:text-red-700 px-4 py-2.5 rounded-full text-xs font-semibold transition cursor-pointer"
                        >
                            <LogOut className="w-3.5 h-3.5" />
                            <span>Keluar</span>
                        </button>
                    </div>
                </div>

                {/* Section Navigation Tabs */}
                <div className="mt-6 flex flex-wrap items-center gap-2 bg-[#faf7f2] p-1.5 rounded-2xl border border-[#ede5d8] w-fit">
                    {[
                        { id: 'all', label: 'Semua' },
                        { id: 'portal', label: 'Keanggotaan, Kelas & Sertifikat' },
                        { id: 'profile', label: 'Foto & Data Profil' },
                        { id: 'security', label: 'Password & Keamanan' },
                    ].map((tab) => (
                        <button
                            key={tab.id}
                            type="button"
                            onClick={() => setActiveSection(tab.id)}
                            className={`px-4 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                                activeSection === tab.id
                                    ? 'bg-[#171513] text-white shadow-2xs'
                                    : 'text-[#6e6761] hover:text-[#171513]'
                            }`}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>

                {hasNoticeBelumMember && !isApprovedMember && (
                    <div className="mt-6 bg-amber-50 border border-amber-200 rounded-2xl p-4 text-xs text-amber-900 leading-relaxed">
                        <strong>Akses Jadwal Kelas Belum Terbuka:</strong> Menu <em>Jadwal Kelas</em> akan otomatis muncul di Navbar segera setelah Anda disetujui Admin dan menyelesaikan pembayaran kelas.
                    </div>
                )}

                {loading ? (
                    <div className="py-16 text-center text-sm text-[#78716c]">Memuat portal &amp; profil Anda...</div>
                ) : (
                    <div className="mt-7 space-y-8">
                        {/* ================= SECTION A: EDIT FOTO PROFIL & KONTAK ================= */}
                        {(activeSection === 'all' || activeSection === 'profile') && (
                            <form
                                onSubmit={handleSaveProfile}
                                className="bg-[#faf7f2] border border-[#ede5d8] rounded-3xl p-6 sm:p-8 shadow-2xs space-y-6"
                            >
                                <div className="flex flex-col sm:flex-row sm:items-center gap-6 pb-6 border-b border-[#e8dfd0]">
                                    <div className="relative w-24 h-24 shrink-0">
                                        {effectiveAvatar ? (
                                            <img
                                                src={effectiveAvatar}
                                                alt={profileForm.name}
                                                className="w-24 h-24 rounded-full object-cover border-2 border-white shadow-md"
                                            />
                                        ) : (
                                            <div className="w-24 h-24 rounded-full bg-[#171513] text-white flex items-center justify-center font-serif text-3xl border-2 border-white shadow-md">
                                                {(profileForm.name || 'M').charAt(0).toUpperCase()}
                                            </div>
                                        )}
                                        <label
                                            title="Ganti Foto Profil"
                                            className="absolute bottom-0 right-0 w-8 h-8 rounded-full bg-white border border-[#ded5c6] shadow-md flex items-center justify-center text-[#171513] hover:bg-[#171513] hover:text-white transition cursor-pointer"
                                        >
                                            <Camera className="w-4 h-4" />
                                            <input
                                                type="file"
                                                accept="image/jpeg,image/png,image/webp"
                                                onChange={(e) => {
                                                    const file = e.target.files?.[0];
                                                    if (file) {
                                                        setAvatarFile(file);
                                                        setRemoveAvatar(false);
                                                    }
                                                }}
                                                className="sr-only"
                                            />
                                        </label>
                                    </div>

                                    <div className="space-y-2">
                                        <h2 className="font-serif text-xl text-[#171513]">Foto Profil &amp; Biodata Akun</h2>
                                        <p className="text-xs text-[#6e6761]">
                                            Kelola foto profil, nomor telepon WhatsApp aktif, email, serta biodata model Anda.
                                        </p>
                                        <div className="flex flex-wrap items-center gap-2 pt-1">
                                            <label className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#171513] hover:bg-black text-white text-xs font-medium transition cursor-pointer">
                                                <Camera className="w-3.5 h-3.5" />
                                                <span>{effectiveAvatar ? 'Ganti Foto' : 'Unggah Foto'}</span>
                                                <input
                                                    type="file"
                                                    accept="image/jpeg,image/png,image/webp"
                                                    onChange={(e) => {
                                                        const file = e.target.files?.[0];
                                                        if (file) {
                                                            setAvatarFile(file);
                                                            setRemoveAvatar(false);
                                                        }
                                                    }}
                                                    className="sr-only"
                                                />
                                            </label>
                                            {effectiveAvatar && (
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setAvatarFile(null);
                                                        setRemoveAvatar(true);
                                                    }}
                                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-[#ded5c6] hover:bg-red-50 hover:border-red-200 text-xs font-medium text-[#635c55] hover:text-red-700 transition cursor-pointer"
                                                >
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                    <span>Hapus Foto</span>
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                {profileAlert && (
                                    <div
                                        className={`rounded-2xl p-4 flex items-center gap-3 text-xs font-medium ${
                                            profileAlert.type === 'error'
                                                ? 'bg-red-50 border border-red-200 text-red-800'
                                                : 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                                        }`}
                                    >
                                        {profileAlert.type === 'error' ? (
                                            <XCircle className="w-5 h-5 text-red-600 shrink-0" />
                                        ) : (
                                            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                                        )}
                                        <span>{profileAlert.text}</span>
                                    </div>
                                )}

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div className="sm:col-span-2">
                                        <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#8e857e] mb-1">
                                            Nama Lengkap *
                                        </label>
                                        <div className="relative">
                                            <User className="w-4 h-4 text-[#8e857e] absolute left-3.5 top-1/2 -translate-y-1/2" />
                                            <input
                                                type="text"
                                                required
                                                value={profileForm.name}
                                                onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                                                className="w-full bg-white border border-[#ded7cb] rounded-xl pl-10 pr-4 py-2.5 text-xs text-[#171513] focus:outline-none focus:border-[#171513]"
                                            />
                                        </div>
                                    </div>

                                    <div>
                                        <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#8e857e] mb-1">
                                            Nomor Telepon / WhatsApp *
                                        </label>
                                        <div className="relative">
                                            <Phone className="w-4 h-4 text-[#8e857e] absolute left-3.5 top-1/2 -translate-y-1/2" />
                                            <input
                                                type="tel"
                                                required
                                                value={profileForm.phone}
                                                onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                                                placeholder="0812xxxxxxxx"
                                                className="w-full bg-white border border-[#ded7cb] rounded-xl pl-10 pr-4 py-2.5 text-xs text-[#171513] focus:outline-none focus:border-[#171513]"
                                            />
                                        </div>
                                    </div>

                                    <div>
                                        <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#8e857e] mb-1">
                                            Alamat Email *
                                        </label>
                                        <div className="relative">
                                            <Mail className="w-4 h-4 text-[#8e857e] absolute left-3.5 top-1/2 -translate-y-1/2" />
                                            <input
                                                type="email"
                                                required
                                                value={profileForm.email}
                                                onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
                                                className="w-full bg-white border border-[#ded7cb] rounded-xl pl-10 pr-4 py-2.5 text-xs text-[#171513] focus:outline-none focus:border-[#171513]"
                                            />
                                        </div>
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                                    <div>
                                        <label className="block text-[10.5px] font-semibold uppercase tracking-wider text-[#8e857e] mb-1">
                                            Umur (Thn)
                                        </label>
                                        <div className="relative">
                                            <Calendar className="w-3.5 h-3.5 text-[#8e857e] absolute left-3 top-1/2 -translate-y-1/2" />
                                            <input
                                                type="number"
                                                min={4}
                                                max={80}
                                                value={profileForm.age}
                                                onChange={(e) => setProfileForm({ ...profileForm, age: e.target.value })}
                                                className="w-full bg-white border border-[#ded7cb] rounded-xl pl-8 pr-2.5 py-2.5 text-xs text-[#171513] focus:outline-none focus:border-[#171513]"
                                            />
                                        </div>
                                    </div>

                                    <div>
                                        <label className="block text-[10.5px] font-semibold uppercase tracking-wider text-[#8e857e] mb-1">
                                            Tinggi (cm)
                                        </label>
                                        <div className="relative">
                                            <Ruler className="w-3.5 h-3.5 text-[#8e857e] absolute left-3 top-1/2 -translate-y-1/2" />
                                            <input
                                                type="number"
                                                min={80}
                                                max={250}
                                                value={profileForm.height_cm}
                                                onChange={(e) => setProfileForm({ ...profileForm, height_cm: e.target.value })}
                                                className="w-full bg-white border border-[#ded7cb] rounded-xl pl-8 pr-2.5 py-2.5 text-xs text-[#171513] focus:outline-none focus:border-[#171513]"
                                            />
                                        </div>
                                    </div>

                                    <div>
                                        <label className="block text-[10.5px] font-semibold uppercase tracking-wider text-[#8e857e] mb-1">
                                            Berat (kg)
                                        </label>
                                        <div className="relative">
                                            <Scale className="w-3.5 h-3.5 text-[#8e857e] absolute left-3 top-1/2 -translate-y-1/2" />
                                            <input
                                                type="number"
                                                min={12}
                                                max={250}
                                                value={profileForm.weight_kg}
                                                onChange={(e) => setProfileForm({ ...profileForm, weight_kg: e.target.value })}
                                                className="w-full bg-white border border-[#ded7cb] rounded-xl pl-8 pr-2.5 py-2.5 text-xs text-[#171513] focus:outline-none focus:border-[#171513]"
                                            />
                                        </div>
                                    </div>

                                    <div>
                                        <label className="block text-[10.5px] font-semibold uppercase tracking-wider text-[#8e857e] mb-1">
                                            Gender
                                        </label>
                                        <select
                                            value={profileForm.gender}
                                            onChange={(e) => setProfileForm({ ...profileForm, gender: e.target.value })}
                                            className="w-full bg-white border border-[#ded7cb] rounded-xl px-3 py-2.5 text-xs text-[#171513] focus:outline-none focus:border-[#171513]"
                                        >
                                            <option value="Perempuan">Perempuan</option>
                                            <option value="Laki-laki">Laki-laki</option>
                                        </select>
                                    </div>
                                </div>

                                <div className="flex justify-end pt-2">
                                    <button
                                        type="submit"
                                        disabled={savingProfile}
                                        className="px-6 py-3 bg-[#171513] hover:bg-black text-white rounded-xl text-xs font-semibold transition shadow-sm disabled:opacity-50 cursor-pointer"
                                    >
                                        {savingProfile ? 'Menyimpan...' : 'Simpan Perubahan Profil'}
                                    </button>
                                </div>
                            </form>
                        )}

                        {/* ================= SECTION B: KEANGGOTAAN PORTAL, PROGRAM & SERTIFIKAT ================= */}
                        {(activeSection === 'all' || activeSection === 'portal') && portalData && (
                            <div className="space-y-6">
                                {/* 3-Step Membership Stepper */}
                                <div className="bg-white rounded-3xl border border-[#ede5d8] p-6 shadow-2xs">
                                    <span className="text-[10.5px] uppercase tracking-[0.22em] font-semibold text-[#8c827a] block mb-4">
                                        STATUS KEANGGOTAAN PORTAL
                                    </span>
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                        <div className={`rounded-2xl p-4 border ${hasEnrollment ? 'bg-emerald-50/50 border-emerald-200' : 'bg-[#faf8f5] border-[#ede7dd]'}`}>
                                            <div className="flex items-center gap-2 text-xs font-semibold text-[#1c1a17]">
                                                <CheckCircle2 className={`w-4 h-4 ${hasEnrollment ? 'text-emerald-600' : 'text-stone-400'}`} />
                                                1. Daftar Program Kelas
                                            </div>
                                            <p className="text-[11px] text-[#78716c] mt-1">
                                                {hasEnrollment ? 'Program pelatihan sudah terdaftar.' : 'Pilih kelas di Modeling School.'}
                                            </p>
                                        </div>

                                        <div className={`rounded-2xl p-4 border ${hasPaid ? 'bg-emerald-50/50 border-emerald-200' : 'bg-[#faf8f5] border-[#ede7dd]'}`}>
                                            <div className="flex items-center gap-2 text-xs font-semibold text-[#1c1a17]">
                                                <CheckCircle2 className={`w-4 h-4 ${hasPaid ? 'text-emerald-600' : 'text-stone-400'}`} />
                                                2. Pembayaran Lunas
                                            </div>
                                            <p className="text-[11px] text-[#78716c] mt-1">
                                                {hasPaid ? 'Pembayaran kelas telah terverifikasi.' : 'Menunggu pelunasan tagihan kelas.'}
                                            </p>
                                        </div>

                                        <div className={`rounded-2xl p-4 border ${isApprovedMember ? 'bg-emerald-50/50 border-emerald-200' : 'bg-[#faf8f5] border-[#ede7dd]'}`}>
                                            <div className="flex items-center gap-2 text-xs font-semibold text-[#1c1a17]">
                                                <ShieldCheck className={`w-4 h-4 ${isApprovedMember ? 'text-emerald-600' : 'text-stone-400'}`} />
                                                3. Member / Alumni Aktif
                                            </div>
                                            <p className="text-[11px] text-[#78716c] mt-1">
                                                {isApprovedMember ? 'Akses penuh Jadwal Kelas & Sertifikat.' : 'Menunggu verifikasi Admin.'}
                                            </p>
                                        </div>
                                    </div>
                                </div>

                                {/* Stats Grid */}
                                <div className="grid gap-4 sm:grid-cols-3">
                                    {[
                                        { label: 'Total Pendaftaran', value: portalData.statistics?.enrollments ?? 0, icon: <BookOpen className="w-5 h-5 text-[#bba994]" /> },
                                        { label: 'Pembayaran Lunas', value: portalData.statistics?.successfulPayments ?? 0, icon: <CheckCircle2 className="w-5 h-5 text-emerald-500" /> },
                                        { label: 'Menunggu Pembayaran', value: portalData.statistics?.pendingPayments ?? 0, icon: <Clock className="w-5 h-5 text-amber-500" /> },
                                    ].map(({ label, value, icon }) => (
                                        <div key={label} className="rounded-2xl border border-[#ede5d8] bg-white p-5 flex items-center gap-4">
                                            <div className="w-10 h-10 rounded-xl bg-[#faf8f5] flex items-center justify-center">{icon}</div>
                                            <div>
                                                <span className="text-xs text-[#78716c]">{label}</span>
                                                <p className="text-2xl font-semibold text-[#1c1a17] mt-0.5">{value}</p>
                                            </div>
                                        </div>
                                    ))}
                                </div>

                                {/* Alumni Certificates */}
                                {portalData.certificates?.length > 0 && (
                                    <div className="bg-[#faf7f2] border border-[#ede5d8] rounded-3xl p-6 space-y-4">
                                        <h2 className="font-serif text-xl font-normal text-[#1c1a17] flex items-center gap-2">
                                            <Award className="w-5 h-5 text-amber-600" />
                                            Sertifikat Kompetensi Alumni
                                        </h2>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                            {portalData.certificates.map((cert) => (
                                                <div key={cert.id} className="bg-white rounded-2xl border border-[#e6dccb] p-5 flex items-center justify-between gap-4">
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

                                {/* Program Enrollment & Payment History */}
                                <div className="bg-white border border-[#ede5d8] rounded-3xl p-6 space-y-4">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <h2 className="font-serif text-xl font-normal text-[#1c1a17]">
                                            Riwayat Program &amp; Pembayaran
                                        </h2>
                                        <a
                                            href="/modeling-school"
                                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#171513] hover:underline"
                                        >
                                            <span>Lihat Program Lain</span>
                                            <ChevronRight className="w-3.5 h-3.5" />
                                        </a>
                                    </div>

                                    {!portalData.enrollments?.length ? (
                                        <p className="text-xs text-[#78716c]">Belum ada riwayat program pelatihan.</p>
                                    ) : (
                                        <div className="space-y-3">
                                            {portalData.enrollments.map((enrollment) => {
                                                const es = statusEnroll[enrollment.status] || {
                                                    label: enrollment.status,
                                                    cls: 'bg-gray-50 text-gray-700 border-gray-200',
                                                };
                                                const ps = enrollment.payment
                                                    ? statusPayment[enrollment.payment.status] || {
                                                          label: enrollment.payment.status,
                                                          cls: 'text-gray-500',
                                                      }
                                                    : null;

                                                return (
                                                    <article
                                                        key={enrollment.id}
                                                        className="rounded-2xl border border-[#ede7dd] bg-[#fcfaf7] p-5 space-y-3"
                                                    >
                                                        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                                                            <div>
                                                                <div className="flex items-center gap-2 flex-wrap">
                                                                    <h3 className="font-semibold text-base text-[#1c1a17]">
                                                                        {enrollment.program?.title || 'Program'}
                                                                    </h3>
                                                                    <span className={`text-[10px] font-semibold px-2.5 py-0.5 rounded-full border ${es.cls}`}>
                                                                        {es.label}
                                                                    </span>
                                                                </div>
                                                                {enrollment.program?.category && (
                                                                    <p className="text-xs text-[#8c827a] mt-0.5">
                                                                        {enrollment.program.category} · {enrollment.program.duration}
                                                                    </p>
                                                                )}
                                                            </div>
                                                            {enrollment.enrolled_at && (
                                                                <span className="text-[10.5px] text-[#8c827a]">
                                                                    Daftar: {new Date(enrollment.enrolled_at).toLocaleDateString('id-ID')}
                                                                </span>
                                                            )}
                                                        </div>

                                                        {enrollment.payment && (
                                                            <div className="pt-3 border-t border-[#eee7db] flex flex-wrap items-center justify-between gap-3">
                                                                <div className="flex items-center gap-3">
                                                                    <CreditCard className="w-4 h-4 text-[#bba994]" />
                                                                    <div>
                                                                        <span className="text-[10px] text-[#8c827a] block">
                                                                            Invoice: {enrollment.payment.invoice}
                                                                        </span>
                                                                        <span className="font-semibold text-sm text-[#1c1a17]">
                                                                            {money(enrollment.payment.amount)}
                                                                        </span>
                                                                    </div>
                                                                </div>
                                                                <div className="flex items-center gap-3">
                                                                    <span className={`text-xs font-semibold ${ps?.cls}`}>
                                                                        {ps?.label}
                                                                    </span>
                                                                    {enrollment.payment.status === 'pending' &&
                                                                        enrollment.payment.payment_token && (
                                                                            <a
                                                                                href={`/pembayaran-member/${enrollment.payment.payment_token}`}
                                                                                className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#171513] text-white rounded-xl text-[11px] font-semibold hover:bg-black transition"
                                                                            >
                                                                                <span>Bayar Sekarang</span>
                                                                                <ExternalLink className="w-3 h-3" />
                                                                            </a>
                                                                        )}
                                                                </div>
                                                            </div>
                                                        )}
                                                    </article>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}

                        {/* ================= SECTION C: KEAMANAN & GANTI / RESET KATA SANDI ================= */}
                        {(activeSection === 'all' || activeSection === 'security') && (
                            <div className="bg-white border border-[#ede5d8] rounded-3xl p-6 sm:p-8 shadow-2xs space-y-5">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#f0eae0]">
                                    <div>
                                        <h2 className="font-serif text-xl text-[#171513] flex items-center gap-2">
                                            <KeyRound className="w-5 h-5 text-[#8c7f70]" />
                                            Keamanan &amp; Kata Sandi
                                        </h2>
                                        <p className="text-xs text-[#6e6761] mt-0.5">
                                            Ganti kata sandi secara reguler atau gunakan verifikasi OTP WhatsApp jika lupa kata sandi lama.
                                        </p>
                                    </div>

                                    <div className="flex items-center gap-1 bg-[#f7f3eb] p-1 rounded-xl border border-[#e6ddd0] self-start sm:self-auto">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setPwdMode('current');
                                                setPwdAlert(null);
                                            }}
                                            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                                                pwdMode === 'current'
                                                    ? 'bg-[#171513] text-white'
                                                    : 'text-[#6e6761] hover:text-[#171513]'
                                            }`}
                                        >
                                            Pakai Password Lama
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setPwdMode('otp');
                                                setPwdAlert(null);
                                            }}
                                            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                                                pwdMode === 'otp'
                                                    ? 'bg-[#171513] text-white'
                                                    : 'text-[#6e6761] hover:text-[#171513]'
                                            }`}
                                        >
                                            Lupa Password Lama?
                                        </button>
                                    </div>
                                </div>

                                {pwdAlert && (
                                    <div
                                        className={`rounded-2xl p-4 flex items-center gap-3 text-xs font-medium ${
                                            pwdAlert.type === 'error'
                                                ? 'bg-red-50 border border-red-200 text-red-800'
                                                : 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                                        }`}
                                    >
                                        {pwdAlert.type === 'error' ? (
                                            <XCircle className="w-5 h-5 text-red-600 shrink-0" />
                                        ) : (
                                            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                                        )}
                                        <span>{pwdAlert.text}</span>
                                    </div>
                                )}

                                <form onSubmit={handleSavePassword} className="space-y-4">
                                    {pwdMode === 'current' ? (
                                        <div>
                                            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#8e857e] mb-1">
                                                Kata Sandi Lama *
                                            </label>
                                            <div className="relative">
                                                <Lock className="w-4 h-4 text-[#8e857e] absolute left-3.5 top-1/2 -translate-y-1/2" />
                                                <input
                                                    type={showPwd.cur ? 'text' : 'password'}
                                                    required
                                                    value={pwdForm.current_password}
                                                    onChange={(e) =>
                                                        setPwdForm({ ...pwdForm, current_password: e.target.value })
                                                    }
                                                    placeholder="Masukkan kata sandi saat ini"
                                                    className="w-full bg-[#faf8f5] border border-[#ded7cb] rounded-xl pl-10 pr-10 py-2.5 text-xs text-[#171513] focus:outline-none focus:border-[#171513]"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => setShowPwd({ ...showPwd, cur: !showPwd.cur })}
                                                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#8e857e] cursor-pointer"
                                                >
                                                    {showPwd.cur ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                                </button>
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="bg-[#faf7f2] border border-[#e6ddd0] rounded-2xl p-4 space-y-3">
                                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                                <div className="text-xs text-[#4a4540]">
                                                    <strong className="text-[#171513] block">Verifikasi via WhatsApp Fonnte</strong>
                                                    <span>
                                                        Kirim kode OTP 6 digit ke nomor WhatsApp Anda ({profileForm.phone || 'belum diisi'}) untuk membuat kata sandi baru tanpa memasukkan kata sandi lama.
                                                    </span>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={handleSendOtp}
                                                    disabled={sendingOtp}
                                                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#171513] hover:bg-black text-white text-xs font-semibold transition shrink-0 disabled:opacity-50 cursor-pointer"
                                                >
                                                    <MessageSquare className="w-3.5 h-3.5" />
                                                    {sendingOtp ? 'Mengirim OTP...' : otpSentHint ? 'Kirim Ulang OTP' : 'Kirim Kode OTP WA'}
                                                </button>
                                            </div>

                                            <div>
                                                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#8e857e] mb-1">
                                                    Kode OTP 6 Digit *
                                                </label>
                                                <input
                                                    type="text"
                                                    required
                                                    maxLength={6}
                                                    value={pwdForm.otp}
                                                    onChange={(e) =>
                                                        setPwdForm({ ...pwdForm, otp: e.target.value.replace(/\D/g, '') })
                                                    }
                                                    placeholder="Contoh: 123456"
                                                    className="w-full bg-white border border-[#ded7cb] rounded-xl px-4 py-2.5 text-xs font-mono tracking-widest text-[#171513] focus:outline-none focus:border-[#171513]"
                                                />
                                            </div>
                                        </div>
                                    )}

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#8e857e] mb-1">
                                                Kata Sandi Baru *
                                            </label>
                                            <div className="relative">
                                                <Lock className="w-4 h-4 text-[#8e857e] absolute left-3.5 top-1/2 -translate-y-1/2" />
                                                <input
                                                    type={showPwd.next ? 'text' : 'password'}
                                                    required
                                                    minLength={8}
                                                    value={pwdForm.password}
                                                    onChange={(e) => setPwdForm({ ...pwdForm, password: e.target.value })}
                                                    placeholder="Minimal 8 karakter"
                                                    className="w-full bg-[#faf8f5] border border-[#ded7cb] rounded-xl pl-10 pr-10 py-2.5 text-xs text-[#171513] focus:outline-none focus:border-[#171513]"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => setShowPwd({ ...showPwd, next: !showPwd.next })}
                                                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#8e857e] cursor-pointer"
                                                >
                                                    {showPwd.next ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                                </button>
                                            </div>
                                        </div>

                                        <div>
                                            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#8e857e] mb-1">
                                                Konfirmasi Kata Sandi Baru *
                                            </label>
                                            <div className="relative">
                                                <Lock className="w-4 h-4 text-[#8e857e] absolute left-3.5 top-1/2 -translate-y-1/2" />
                                                <input
                                                    type={showPwd.conf ? 'text' : 'password'}
                                                    required
                                                    minLength={8}
                                                    value={pwdForm.password_confirmation}
                                                    onChange={(e) =>
                                                        setPwdForm({ ...pwdForm, password_confirmation: e.target.value })
                                                    }
                                                    placeholder="Ulangi kata sandi baru"
                                                    className="w-full bg-[#faf8f5] border border-[#ded7cb] rounded-xl pl-10 pr-10 py-2.5 text-xs text-[#171513] focus:outline-none focus:border-[#171513]"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => setShowPwd({ ...showPwd, conf: !showPwd.conf })}
                                                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#8e857e] cursor-pointer"
                                                >
                                                    {showPwd.conf ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                                </button>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="flex justify-end pt-1">
                                        <button
                                            type="submit"
                                            disabled={savingPwd}
                                            className="px-6 py-3 bg-[#171513] hover:bg-black text-white rounded-xl text-xs font-semibold transition shadow-sm disabled:opacity-50 cursor-pointer"
                                        >
                                            {savingPwd ? 'Memperbarui...' : 'Simpan Kata Sandi Baru'}
                                        </button>
                                    </div>
                                </form>
                            </div>
                        )}
                    </div>
                )}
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
        </section>
    );
}
