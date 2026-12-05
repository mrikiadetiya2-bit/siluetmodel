@extends('layouts.app')

@section('title', 'News & Event — Siluet Model Tala')

@section('content')
<!-- Page Hero Banner -->
<section class="relative overflow-hidden pt-28 sm:pt-32 pb-16" style="background: #0e0c0a;">
    <div class="absolute inset-0 pointer-events-none" style="background: radial-gradient(ellipse 80% 60% at 50% 0%, rgba(197,186,168,0.12) 0%, transparent 70%);"></div>
    <div class="absolute inset-0 opacity-[0.04] pointer-events-none" style="background-image: repeating-linear-gradient(0deg, transparent, transparent 39px, rgba(255,255,255,0.3) 40px);"></div>

    <div class="max-w-[1360px] mx-auto px-6 lg:px-14 relative z-10">
        <div class="flex flex-col lg:flex-row lg:items-end justify-between gap-8">
            <div class="flex flex-col gap-4">
                <nav class="flex items-center gap-2 text-xs font-sans-luxury text-[#4a4540] uppercase tracking-widest">
                    <a href="{{ url('/') }}" class="hover:text-[#c5baa8] transition">Home</a>
                    <span class="text-[#2a2520]">/</span>
                    <span class="text-[#c5baa8]">News &amp; Event</span>
                </nav>

                <div>
                    <p class="text-xs font-sans-luxury uppercase tracking-[0.35em] text-[#6b6560] mb-3">Updates, Auditions &amp; Showcases</p>
                    <h1 class="font-serif-luxury text-5xl sm:text-6xl lg:text-7xl text-white leading-none tracking-tight">
                        News &amp; Event
                    </h1>
                    <p class="font-serif-luxury italic text-2xl sm:text-3xl text-[#8e857e] mt-2">Siluet Model Tala</p>
                </div>

                <p class="font-sans-luxury text-sm text-[#8e857e] max-w-xl leading-relaxed">
                    Ikuti perkembangan berita terbaru, kolaborasi fashion editorial, audisi terbuka, serta jadwal event dan workshop resmi dari Siluet Model Tala.
                </p>
            </div>
        </div>
    </div>
</section>

<!-- News & Event berisi data yang dikelola melalui panel admin -->
<div data-react-component="NewsEventShowcase"></div>
@endsection
