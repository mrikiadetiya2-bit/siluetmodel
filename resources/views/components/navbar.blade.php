@php
    $authUser = auth()->user();
    $canViewMemberSchedule = $authUser && $authUser->isApprovedMember();
    $memberAvatarUrl = $authUser?->avatar_url;
    $memberInitial = $authUser ? mb_strtoupper(mb_substr($authUser->name, 0, 1)) : 'M';
    $isLearnerPortal = $authUser && ! $authUser->hasAnyRole(['admin', 'superadmin', 'mentor']);
    $portalHref = '/profil';
    $portalLabel = 'Akun Saya';
    if ($authUser) {
        if ($authUser->hasAnyRole(['admin', 'superadmin'])) {
            $portalHref = '/admin/dashboard';
            $portalLabel = 'Panel Admin';
        } elseif ($authUser->hasAnyRole(['mentor'])) {
            $portalHref = '/mentor/program';
            $portalLabel = 'Portal Mentor';
        } elseif ($authUser->role === 'alumni') {
            $portalHref = '/profil';
            $portalLabel = 'Portal Alumni';
        } elseif ($canViewMemberSchedule) {
            $portalHref = '/profil';
            $portalLabel = 'Portal Member';
        } else {
            $portalHref = '/portal/dashboard';
            $portalLabel = 'Status Pendaftaran';
        }
    }
@endphp

<!-- ================= NAVBAR (Premium Liquid Glass) ================= -->
<header id="main-navbar" class="fixed top-0 left-0 right-0 z-50 pointer-events-none pt-4 sm:pt-5 lg:pt-6 px-3 sm:px-6 lg:px-8 transition-all duration-300">
    <div class="liquid-glass-wrapper pointer-events-auto max-w-[1440px] w-[94%] sm:w-[92%] mx-auto relative">
        <div id="liquid-nav" class="liquid-glass-nav px-4 sm:px-6 lg:px-8 py-2.5 sm:py-3 flex items-center justify-between">
            
            <!-- 1. Left: Logo / Brand Wordmark -->
            <a href="{{ url('/') }}" class="flex flex-col items-center justify-center group cursor-pointer text-center relative z-10 shrink-0 select-none">
                <span class="font-serif-luxury text-[20px] sm:text-[23px] lg:text-[25px] tracking-[0.28em] font-medium text-[#171513] uppercase leading-none transition group-hover:opacity-80">
                    SILUET
                </span>
                <span class="text-[7.5px] sm:text-[8px] tracking-[0.34em] text-[#8e857e] font-sans-luxury uppercase mt-0.5 sm:mt-1 font-semibold">
                    MODEL TALA
                </span>
            </a>

            <!-- 2. Middle: Desktop Nav Links -->
            <nav class="hidden lg:flex min-w-0 flex-1 items-center justify-center space-x-0.5 font-sans-luxury relative z-10 bg-black/[0.025] p-1 rounded-full border border-black/[0.03] mx-2">
                <a href="{{ url('/women') }}" class="nav-pill-item {{ request()->is('women*') ? 'active' : '' }}" data-nav-target="women">Women</a>
                <a href="{{ url('/men') }}" class="nav-pill-item {{ request()->is('men*') ? 'active' : '' }}" data-nav-target="men">Men</a>
                <a href="{{ url('/kids') }}" class="nav-pill-item {{ request()->is('kids*') ? 'active' : '' }}" data-nav-target="kids">Kids</a>
                <a href="{{ url('/') }}" class="nav-pill-item {{ (request()->is('/') || request()->is('home*')) ? 'active' : '' }}" data-nav-target="beranda">Home</a>
                <a href="{{ url('/news-event') }}" class="nav-pill-item {{ (request()->is('news-event*') || request()->is('highlights*')) ? 'active' : '' }}" data-nav-target="news-event">News &amp; Event</a>
                <a href="{{ url('/modeling-school') }}" class="nav-pill-item {{ (request()->is('modeling*') || request()->is('program*')) ? 'active' : '' }}" data-nav-target="modeling">Modeling School</a>
                <a href="{{ url('/mentors') }}" class="nav-pill-item {{ request()->is('mentors*') ? 'active' : '' }}" data-nav-target="mentor">Mentor</a>
                @if($canViewMemberSchedule)
                    <a href="{{ url('/jadwal-kelas') }}" class="nav-pill-item {{ request()->is('jadwal-kelas*') ? 'active' : '' }}" data-nav-target="jadwal-kelas">
                        <span class="w-1.5 h-1.5 rounded-full bg-emerald-600 mr-1.5 shrink-0"></span>
                        Jadwal Kelas
                    </a>
                @else
                    <a href="{{ url('/about') }}" class="nav-pill-item {{ request()->is('about*') ? 'active' : '' }}" data-nav-target="aboutus">About Us</a>
                    <a href="{{ url('/contact') }}" class="nav-pill-item {{ request()->is('contact*') ? 'active' : '' }}" data-nav-target="contact">Contact</a>
                @endif
            </nav>

            <!-- 3. Right: Actions -->
            <div class="flex items-center space-x-2 sm:space-x-3 relative z-10 shrink-0">
                @guest
                    <!-- Masuk (Desktop - Khusus Member) -->
                    <a href="{{ url('/login') }}" class="hidden 2xl:inline-flex items-center justify-center text-[13.5px] font-medium font-sans-luxury text-[#171513] hover:text-[#6e6761] px-3.5 py-1.5 rounded-full hover:bg-white/50 transition duration-200 {{ request()->is('login') ? 'bg-white/70 font-semibold' : '' }}">
                        Member Login
                    </a>

                    <!-- Daftar Sekarang -->
                    <a href="{{ url('/register') }}" class="hidden 2xl:inline-flex glass-cta-btn font-sans-luxury text-center">
                        <span>Join Academy</span>
                    </a>
                @else
                    <a href="{{ url($portalHref) }}" class="hidden 2xl:inline-flex glass-cta-btn font-sans-luxury text-center gap-2">
                        @if($isLearnerPortal)
                            @if($memberAvatarUrl)
                                <img src="{{ $memberAvatarUrl }}" alt="Profil" class="w-5 h-5 rounded-full object-cover border border-white/40 shrink-0" />
                            @else
                                <span class="w-5 h-5 rounded-full bg-white/20 text-white text-[10px] font-bold flex items-center justify-center shrink-0">{{ $memberInitial }}</span>
                            @endif
                        @endif
                        <span>{{ $portalLabel }}</span>
                    </a>
                @endguest

                <!-- Mobile Hamburger Toggle -->
                <button type="button" id="mobile-toggle" class="2xl:hidden glass-icon-btn focus:outline-none">
                    <svg id="hamburger-icon" class="w-5 h-5 transition-transform duration-300" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M4 6h16M4 12h16m-7 6h7"/>
                    </svg>
                    <svg id="close-icon" class="w-5 h-5 hidden transition-transform duration-300" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12"/>
                    </svg>
                </button>
            </div>

        </div>

        <!-- Mobile Liquid Glass Dropdown Menu -->
        <div id="mobile-menu" class="hidden 2xl:hidden mt-2.5 mobile-liquid-panel p-5 font-sans-luxury transform transition-all duration-300 opacity-0 -translate-y-3">
            <nav class="flex lg:hidden flex-col space-y-1.5 pb-4 border-b border-[#171513]/10">
                <a href="{{ url('/women') }}" class="mobile-nav-link flex items-center justify-between px-4 py-2.5 rounded-xl text-sm font-medium {{ request()->is('women*') ? 'text-[#171513] bg-white/70 font-semibold shadow-xs' : 'text-[#59524c] hover:text-[#171513] hover:bg-white/40' }} transition">
                    <span>Women</span>
                </a>
                <a href="{{ url('/men') }}" class="mobile-nav-link flex items-center justify-between px-4 py-2.5 rounded-xl text-sm font-medium {{ request()->is('men*') ? 'text-[#171513] bg-white/70 font-semibold shadow-xs' : 'text-[#59524c] hover:text-[#171513] hover:bg-white/40' }} transition">
                    <span>Men</span>
                </a>
                <a href="{{ url('/kids') }}" class="mobile-nav-link flex items-center justify-between px-4 py-2.5 rounded-xl text-sm font-medium {{ request()->is('kids*') ? 'text-[#171513] bg-white/70 font-semibold shadow-xs' : 'text-[#59524c] hover:text-[#171513] hover:bg-white/40' }} transition">
                    <span>Kids</span>
                </a>
                <a href="{{ url('/') }}" class="mobile-nav-link flex items-center justify-between px-4 py-2.5 rounded-xl text-sm font-medium {{ (request()->is('/') || request()->is('home*')) ? 'text-[#171513] bg-white/70 font-semibold shadow-xs' : 'text-[#59524c] hover:text-[#171513] hover:bg-white/40' }} transition">
                    <span>Home</span>
                    @if(request()->is('/') || request()->is('home*'))
                    <span class="w-1.5 h-1.5 rounded-full bg-[#171513]"></span>
                    @endif
                </a>
                <a href="{{ url('/news-event') }}" class="mobile-nav-link flex items-center justify-between px-4 py-2.5 rounded-xl text-sm font-medium {{ (request()->is('news-event*') || request()->is('highlights*')) ? 'text-[#171513] bg-white/70 font-semibold shadow-xs' : 'text-[#59524c] hover:text-[#171513] hover:bg-white/40' }} transition">
                    <span>News &amp; Event</span>
                </a>
                <a href="{{ url('/modeling-school') }}" class="mobile-nav-link flex items-center justify-between px-4 py-2.5 rounded-xl text-sm font-medium {{ (request()->is('modeling*') || request()->is('program*')) ? 'text-[#171513] bg-white/70 font-semibold shadow-xs' : 'text-[#59524c] hover:text-[#171513] hover:bg-white/40' }} transition">
                    <span>Modeling School</span>
                </a>
                <a href="{{ url('/mentors') }}" class="mobile-nav-link flex items-center justify-between px-4 py-2.5 rounded-xl text-sm font-medium {{ request()->is('mentors*') ? 'text-[#171513] bg-white/70 font-semibold shadow-xs' : 'text-[#59524c] hover:text-[#171513] hover:bg-white/40' }} transition">
                    <span>Mentor</span>
                </a>
                @if($canViewMemberSchedule)
                <a href="{{ url('/jadwal-kelas') }}" class="mobile-nav-link flex items-center justify-between px-4 py-2.5 rounded-xl text-sm font-medium {{ request()->is('jadwal-kelas*') ? 'text-[#171513] bg-white/70 font-semibold shadow-xs' : 'text-[#59524c] hover:text-[#171513] hover:bg-white/40' }} transition">
                    <span class="flex items-center gap-2">
                        <span class="w-2 h-2 rounded-full bg-emerald-600"></span>
                        Jadwal Kelas
                    </span>
                </a>
                @else
                <a href="{{ url('/about') }}" class="mobile-nav-link flex items-center justify-between px-4 py-2.5 rounded-xl text-sm font-medium {{ request()->is('about*') ? 'text-[#171513] bg-white/70 font-semibold shadow-xs' : 'text-[#59524c] hover:text-[#171513] hover:bg-white/40' }} transition">
                    <span>About Us</span>
                </a>
                <a href="{{ url('/contact') }}" class="mobile-nav-link flex items-center justify-between px-4 py-2.5 rounded-xl text-sm font-medium {{ request()->is('contact*') ? 'text-[#171513] bg-white/70 font-semibold shadow-xs' : 'text-[#59524c] hover:text-[#171513] hover:bg-white/40' }} transition">
                    <span>Contact</span>
                </a>
                @endif
            </nav>
            <div class="flex 2xl:hidden items-center justify-between gap-3 pt-4">
                @guest
                    <a href="{{ url('/login') }}" class="mobile-nav-link flex-1 text-center text-sm font-medium text-[#171513] py-2.5 px-4 rounded-xl border border-white/60 bg-white/50 hover:bg-white/80 transition shadow-xs">
                        Member Login
                    </a>
                    <a href="{{ url('/register') }}" class="mobile-nav-link flex-1 text-center text-sm font-medium text-white py-2.5 px-4 rounded-xl bg-[#171513] hover:bg-[#2b2723] transition shadow-md">
                        Join Academy
                    </a>
                @else
                    @if($canViewMemberSchedule)
                        <a href="{{ url('/jadwal-kelas') }}" class="mobile-nav-link flex-1 text-center text-sm font-medium text-[#171513] py-2.5 px-4 rounded-xl border border-[#ded7cb] bg-white/80 hover:bg-white transition shadow-xs">
                            Jadwal Kelas
                        </a>
                    @endif
                    <a href="{{ url($portalHref) }}" class="mobile-nav-link flex-1 inline-flex items-center justify-center gap-2 text-center text-sm font-medium text-white py-2.5 px-4 rounded-xl bg-[#171513] hover:bg-[#2b2723] transition shadow-md">
                        @if($isLearnerPortal)
                            @if($memberAvatarUrl)
                                <img src="{{ $memberAvatarUrl }}" alt="Profil" class="w-5 h-5 rounded-full object-cover border border-white/40 shrink-0" />
                            @else
                                <span class="w-5 h-5 rounded-full bg-white/20 text-white text-[10px] font-bold flex items-center justify-center shrink-0">{{ $memberInitial }}</span>
                            @endif
                        @endif
                        <span>{{ $portalLabel }}</span>
                    </a>
                @endguest
            </div>
        </div>
    </div>
</header>
