@extends('layouts.app')

@section('title', 'Pembayaran Kelas Member — Siluet Model Tala')

@section('content')
    <div data-react-component="MemberPayment" data-props='@json(["token" => $token])' class="min-h-screen"></div>
@endsection
