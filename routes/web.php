<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\ProgramController;
use App\Http\Controllers\PortalRecordController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\EnrollmentController;
use App\Http\Controllers\ChatbotController;
use App\Http\Controllers\CertificateController;
use App\Http\Controllers\ClassScheduleController;

Route::get('/api/programs', [ProgramController::class, 'publicIndex']);
Route::get('/api/programs/{program}', [ProgramController::class, 'show']);

// Pendaftaran program oleh Peserta, Member, maupun Alumni
Route::middleware(['auth', 'role:peserta,member,alumni'])->post('/api/enrollments', [EnrollmentController::class, 'store']);

// Endpoint jadwal kelas khusus Member & Alumni yang telah disetujui
Route::middleware(['auth'])->get('/api/member/schedules', [ClassScheduleController::class, 'memberSchedules']);

// Endpoint bersama Mentor & Admin (Program Pelatihan, Jadwal Kelas, Sertifikasi, dan Daftar Mentor Aktif)
Route::middleware(['auth', 'role:mentor,admin,superadmin'])->group(function () {
    Route::prefix('api/admin')->group(function () {
        Route::get('/programs', [ProgramController::class, 'index']);
        Route::post('/programs', [ProgramController::class, 'store']);
        Route::put('/programs/{program}', [ProgramController::class, 'update']);
        Route::delete('/programs/{program}', [ProgramController::class, 'destroy']);

        Route::get('/mentors', [App\Http\Controllers\AdminMentorController::class, 'index']);
        Route::apiResource('schedules', ClassScheduleController::class)->only(['index', 'store', 'update', 'destroy']);
    });

    Route::get('/api/certificates', [CertificateController::class, 'index']);
    Route::post('/api/certificates', [CertificateController::class, 'store']);
    Route::delete('/api/certificates/{certificate}', [CertificateController::class, 'destroy']);
});

// Endpoint eksklusif Admin & Superadmin
Route::middleware(['auth', 'role:admin,superadmin'])->group(function () {
    Route::get('/api/admin/records/{type}', [PortalRecordController::class, 'index']);
    Route::put('/api/admin/settings', [PortalRecordController::class, 'upsertSettings']);
    Route::post('/api/admin/records/{type}', [PortalRecordController::class, 'store']);
    Route::put('/api/admin/records/{record}', [PortalRecordController::class, 'update']);
    Route::delete('/api/admin/records/{record}', [PortalRecordController::class, 'destroy']);
    Route::post('/api/admin/runway/remove-background', [PortalRecordController::class, 'removeRunwayBackground']);
    Route::post('/api/admin/runway/discard-preview', [PortalRecordController::class, 'discardRunwayPreview']);
});

Route::get('/api/public/records/{type}', [PortalRecordController::class, 'publicIndex']);
Route::post('/api/public/records/{type}', [PortalRecordController::class, 'publicStore'])->middleware('throttle:5,1');
Route::get('/api/public/mentors', [App\Http\Controllers\AdminMentorController::class, 'publicIndex']);

Route::get('/', function () {
    try {
        $programs = App\Models\Program::where('status', 'Aktif')->take(4)->get();
        $runwayModels = App\Models\PortalRecord::where('type', 'runway')->where('status', 'Aktif')->latest()->get();
        $newsEvents = App\Models\PortalRecord::where('type', 'news')->where('status', 'Aktif')->latest()->take(6)->get();
    } catch (\Throwable) {
        $programs = collect();
        $runwayModels = collect();
        $newsEvents = collect();
    }
    return view('home', compact('programs', 'runwayModels', 'newsEvents'));
});

Route::get('/women', fn () => view('pages.women'));
Route::get('/men', fn () => view('pages.men'));
Route::get('/kids', fn () => view('pages.kids'));
Route::get('/news-event', fn () => view('pages.news-event'));
Route::get('/highlights', fn () => redirect('/news-event'));
Route::get('/modeling-school', fn () => view('pages.school'));
Route::get('/program', fn () => redirect('/modeling-school'));

// Halaman publik daftar profil Mentor / Instruktur
Route::get('/mentors', fn () => view('pages.mentor'));

Route::get('/about', fn () => view('pages.about'));
Route::get('/aboutus', fn () => redirect('/about'));
Route::get('/contact', fn () => view('pages.contact'));

// ================= AUTHENTICATION ROUTES (DIPISAHKAN BERDASARKAN ROLE) =================

// 1. Login Publik Khusus Calon Member, Member & Alumni
Route::get('/login', fn () => view('pages.login'))->name('login');
Route::post('/login', [App\Http\Controllers\AuthController::class, 'login'])->middleware('guest');

// 2. Login Tersembunyi Khusus Admin (/admin, /admin/login, /login/admin)
Route::get('/admin', function () {
    if (! auth()->check()) {
        return view('pages.admin-login');
    }
    abort_unless(auth()->user()->hasAnyRole(['admin', 'superadmin']), 403, 'Akses khusus Administrator.');
    return view('admin.dashboard');
});
Route::get('/admin/login', fn () => view('pages.admin-login'))->middleware('guest')->name('admin.login');
Route::get('/login/admin', fn () => view('pages.admin-login'))->middleware('guest');
Route::post('/admin/login', [App\Http\Controllers\AuthController::class, 'adminLogin'])->middleware('guest');

// 3. Login Tersembunyi Khusus Mentor (/mentor, /mentor/login, /login/mentor)
Route::get('/mentor', function () {
    if (! auth()->check()) {
        return view('pages.mentor-login');
    }
    if (auth()->user()->hasAnyRole(['admin', 'superadmin'])) {
        return redirect('/admin/dashboard');
    }
    abort_unless(auth()->user()->hasAnyRole(['mentor']), 403, 'Akses khusus Mentor Instruktur.');
    return redirect('/mentor/program');
});
Route::get('/mentor/login', fn () => view('pages.mentor-login'))->middleware('guest')->name('mentor.login');
Route::get('/login/mentor', fn () => view('pages.mentor-login'))->middleware('guest');
Route::post('/mentor/login', [App\Http\Controllers\AuthController::class, 'mentorLogin'])->middleware('guest');

// Registrasi Calon Member
Route::get('/register', fn () => view('pages.register'));
Route::post('/register', [App\Http\Controllers\AuthController::class, 'register'])->middleware('guest');

// Pembayaran Kelas Khusus Pendaftar yang Disetujui Admin (dari link WhatsApp Fonnte / Login)
Route::get('/pembayaran-member/{token}', [App\Http\Controllers\MemberPaymentController::class, 'showPage']);
Route::get('/api/member-payment/{token}', [App\Http\Controllers\MemberPaymentController::class, 'detail']);
Route::post('/api/member-payment/{token}', [App\Http\Controllers\MemberPaymentController::class, 'submitProof']);
Route::post('/api/member-payment/{token}/snap', [App\Http\Controllers\MemberPaymentController::class, 'createSnapToken']);
Route::post('/api/member-payment/{token}/check-status', [App\Http\Controllers\MemberPaymentController::class, 'checkMidtransStatus']);
Route::post('/api/midtrans/notification', [App\Http\Controllers\MemberPaymentController::class, 'midtransNotification']);

// Lupa Password Member via WhatsApp Fonnte OTP
Route::post('/api/forgot-password/request', [App\Http\Controllers\MemberProfileController::class, 'requestForgotPasswordOtp'])->middleware('throttle:6,1');
Route::post('/api/forgot-password/reset', [App\Http\Controllers\MemberProfileController::class, 'resetForgotPassword'])->middleware('throttle:6,1');

// Halaman & API Profil Member
Route::middleware(['auth'])->group(function () {
    Route::get('/profil', [App\Http\Controllers\MemberProfileController::class, 'showPage']);
    Route::get('/api/profile', [App\Http\Controllers\MemberProfileController::class, 'show']);
    Route::post('/api/profile', [App\Http\Controllers\MemberProfileController::class, 'update']);
    Route::post('/api/profile/password/send-otp', [App\Http\Controllers\MemberProfileController::class, 'sendAuthenticatedOtp'])->middleware('throttle:6,1');
    Route::post('/api/profile/password', [App\Http\Controllers\MemberProfileController::class, 'updatePassword']);
});

Route::post('/logout', [App\Http\Controllers\AuthController::class, 'logout'])->middleware('auth');
Route::post('/api/logout', [App\Http\Controllers\AuthController::class, 'logout'])->middleware('auth');

// Halaman Jadwal Kelas Khusus Member & Alumni yang Sudah Login dan Disetujui Admin
Route::middleware(['auth'])->get('/jadwal-kelas', function () {
    $user = auth()->user();
    if ($user->hasAnyRole(['admin', 'superadmin'])) {
        return redirect('/admin/jadwal');
    }
    if ($user->hasAnyRole(['mentor'])) {
        return redirect('/mentor/jadwal');
    }
    if (! $user->isApprovedMember()) {
        return redirect('/portal/dashboard?notice=belum-member');
    }
    return view('pages.member-schedule');
});

Route::middleware(['auth', 'role:peserta,member,alumni,mentor,admin,superadmin'])->prefix('portal')->group(function () {
    Route::get('/dashboard', [DashboardController::class, 'show']);
    Route::get('/', fn () => view('portal.dashboard'));
});

Route::middleware(['auth', 'role:admin,superadmin'])->prefix('api/admin')->group(function () {
    Route::get('/reports', [DashboardController::class, 'reports']);
    Route::get('/students', [DashboardController::class, 'students']);
    Route::patch('/students/{participant}/approve', [DashboardController::class, 'approveStudent']);
    Route::patch('/students/{participant}/reject', [DashboardController::class, 'rejectStudent']);
    Route::post('/students/{participant}/resend-wa', [DashboardController::class, 'resendWhatsApp']);
    Route::patch('/students/{participant}/role', [DashboardController::class, 'updateStudentRole']);
    Route::post('/mentors', [App\Http\Controllers\AdminMentorController::class, 'store']);
    Route::put('/mentors/{mentor}', [App\Http\Controllers\AdminMentorController::class, 'update']);
    Route::patch('/mentors/{mentor}/deactivate', [App\Http\Controllers\AdminMentorController::class, 'deactivate']);
    Route::patch('/mentors/{mentor}/activate', [App\Http\Controllers\AdminMentorController::class, 'activate']);
    Route::delete('/mentors/{mentor}', [App\Http\Controllers\AdminMentorController::class, 'destroy']);
    // Payments
    Route::get('/payments', [App\Http\Controllers\AdminPaymentController::class, 'index']);
    Route::patch('/payments/{payment}/confirm', [App\Http\Controllers\AdminPaymentController::class, 'confirm']);
    Route::post('/payments/{payment}/sync-midtrans', [App\Http\Controllers\AdminPaymentController::class, 'syncMidtrans']);
    Route::patch('/payments/{payment}/reject', [App\Http\Controllers\AdminPaymentController::class, 'reject']);
    // Enrollments
    Route::patch('/enrollments/{enrollment}/status', [App\Http\Controllers\AdminEnrollmentController::class, 'updateStatus']);
    // Chatbot AI Knowledge Base
    Route::get('/chatbot-knowledge', [App\Http\Controllers\AdminChatbotKnowledgeController::class, 'index']);
    Route::post('/chatbot-knowledge', [App\Http\Controllers\AdminChatbotKnowledgeController::class, 'store']);
    Route::post('/chatbot-knowledge/seed', [App\Http\Controllers\AdminChatbotKnowledgeController::class, 'seedDefaults']);
    Route::post('/chatbot-knowledge/test', [App\Http\Controllers\AdminChatbotKnowledgeController::class, 'testChat']);
    Route::put('/chatbot-knowledge/{knowledge}', [App\Http\Controllers\AdminChatbotKnowledgeController::class, 'update']);
    Route::patch('/chatbot-knowledge/{knowledge}/toggle', [App\Http\Controllers\AdminChatbotKnowledgeController::class, 'toggleStatus']);
    Route::delete('/chatbot-knowledge/{knowledge}', [App\Http\Controllers\AdminChatbotKnowledgeController::class, 'destroy']);
    // Change password
    Route::post('/change-password', [App\Http\Controllers\AuthController::class, 'changePassword']);
});

Route::middleware(['auth', 'role:mentor,admin,superadmin'])->prefix('api')->group(function () {
    Route::get('/schedules', [ClassScheduleController::class, 'index']);
    Route::get('/schedules/{schedule}/attendance', [App\Http\Controllers\AttendanceController::class, 'index']);
    Route::post('/schedules/{schedule}/attendance', [App\Http\Controllers\AttendanceController::class, 'store']);
});

// Portal Khusus Mentor (Mengelola Program Pelatihan, Jadwal Kelas & Sertifikasi)
Route::prefix('mentor')->middleware(['auth', 'role:mentor'])->group(function () {
    Route::get('/dashboard', fn () => redirect('/mentor/program'));
    Route::get('/program', fn () => view('mentor.programs'));
    Route::get('/jadwal', fn () => view('mentor.schedule'));
    Route::get('/sertifikat', fn () => view('mentor.certificates'));
});

// Admin Routes (Dedicated Blade Views)
Route::prefix('admin')->middleware(['auth', 'role:admin,superadmin'])->group(function () {
    Route::get('/dashboard', fn () => view('admin.dashboard'));
    Route::get('/program', fn () => view('admin.programs'));
    Route::get('/peserta', fn () => view('admin.students'));
    Route::get('/mentor', fn () => view('admin.mentors'));
    Route::get('/jadwal', fn () => view('admin.schedule'));
    Route::get('/pembayaran', fn () => view('admin.payments'));
    Route::get('/sertifikat', fn () => view('admin.certificates'));
    Route::get('/galeri', fn () => view('admin.gallery'));
    Route::get('/news-event', fn () => view('admin.news-event'));
    Route::get('/runway', fn () => view('admin.runway'));
    Route::get('/chatbot-knowledge', fn () => view('admin.chatbot-knowledge'));
    Route::get('/chatbot', fn () => redirect('/admin/chatbot-knowledge'));
    Route::get('/laporan', fn () => view('admin.reports'));
    Route::get('/pengaturan', fn () => view('admin.settings'));
});
