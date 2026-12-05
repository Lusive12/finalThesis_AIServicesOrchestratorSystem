#!/usr/bin/env python3
"""run.py — Unified CLI runner for Smart Kiosk Thesis Project.

Usage:
    python run.py gpu-check        # Check shared GPU processes & baseline before benchmarking
    python run.py audit-hardware   # Run M0 Hardware audit & non-AI baseline benchmark
    python run.py server           # Run FastAPI Orchestrator & Gateway
    python run.py kiosk            # Launch Chromium Kiosk (Linux)
    python run.py benchmark        # Run 3-strategy benchmark
"""

import argparse
import os
import subprocess
import sys


def cmd_server(args):
    print(f"[*] Menjalankan Orchestrator Gateway di {args.host}:{args.port}...")
    try:
        import uvicorn
        uvicorn.run("src.orchestrator.main:app", host=args.host, port=args.port, reload=args.reload)
    except ImportError:
        print("[!] Error: uvicorn belum terpasang. Jalankan: pip install -r requirements.txt")
        sys.exit(1)


def cmd_kiosk(args):
    kiosk_url = f"http://{args.host}:{args.port}/ui/index.html"
    print(f"[*] Meluncurkan Chromium Kiosk Mode menuju: {kiosk_url}")
    cmd = [
        "chromium-browser",
        "--kiosk",
        "--noerrdialogs",
        "--disable-infobars",
        "--check-for-update-interval=31536000",
        kiosk_url,
    ]
    try:
        subprocess.run(cmd)
    except FileNotFoundError:
        print(f"[!] Error: chromium-browser tidak ditemukan di PATH. Buka manual di browser: {kiosk_url}")


def cmd_gpu_check(args):
    script = os.path.join("experiments", "gpu_preflight.py")
    cmd = [sys.executable, script]
    if args.strict:
        cmd.append("--strict")
    res = subprocess.run(cmd)
    sys.exit(res.returncode)


def cmd_benchmark(args):
    print(f"[*] Menjalankan Automated Benchmark Harness (Rounds: {args.rounds}, Strategy: {args.strategy})...")
    benchmark_script = os.path.join("experiments", "run_benchmark.py")
    if os.path.exists(benchmark_script):
        cmd = [sys.executable, benchmark_script, "--rounds", str(args.rounds), "--strategy", args.strategy]
        if args.strict_gpu_clean:
            cmd.append("--strict-gpu-clean")
        res = subprocess.run(cmd)
        sys.exit(res.returncode)
    else:
        print(f"[!] File benchmark {benchmark_script} belum siap.")


def cmd_audit(args):
    print("[*] Melakukan Audit Fisik Hardware Mini PC & Baseline Non-AI (M0)...")
    audit_script = os.path.join("experiments", "m0_hardware_audit.py")
    cmd = [sys.executable, audit_script, "--tag", args.tag]
    if args.strict_gpu_clean:
        cmd.append("--strict-gpu-clean")
    if args.skip_ssd:
        cmd.append("--skip-ssd")
    res = subprocess.run(cmd)
    sys.exit(res.returncode)


def main():
    parser = argparse.ArgumentParser(
        description="Smart Kiosk AI Service Orchestration — Unified CLI",
        formatter_class=argparse.ArgumentDefaultsHelpFormatter,
    )
    subparsers = parser.add_subparsers(dest="command", help="Sub-perintah yang tersedia")

    # gpu-check
    p_gpu = subparsers.add_parser("gpu-check", help="Periksa proses GPU bersama & baseline sebelum benchmark")
    p_gpu.add_argument("--strict", action="store_true", help="Gagal (exit != 0) jika ada proses komputasi eksternal di GPU")

    # server
    p_server = subparsers.add_parser("server", help="Jalankan FastAPI Backend Orchestrator")
    p_server.add_argument("--host", default="[IP_ADDRESS]", help="Host binding")
    p_server.add_argument("--port", type=int, default=8800, help="Port binding")
    p_server.add_argument("--reload", action="store_true", help="Enable hot reload")

    # kiosk
    p_kiosk = subparsers.add_parser("kiosk", help="Luncurkan Chromium Kiosk Mode")
    p_kiosk.add_argument("--host", default="[IP_ADDRESS]")
    p_kiosk.add_argument("--port", type=int, default=8000)

    # benchmark
    p_bench = subparsers.add_parser("benchmark", help="Jalankan benchmark komparasi 3 strategi")
    p_bench.add_argument("--rounds", type=int, default=10, help="Jumlah putaran pengulangan")
    p_bench.add_argument("--strategy", default="all", choices=["all", "naive", "pinned", "prefetch"])
    p_bench.add_argument("--strict-gpu-clean", action="store_true", help="Batalkan jika GPU sedang dipakai proses eksternal")

    # audit-hardware
    p_audit = subparsers.add_parser("audit-hardware", help="Audit hardware dan baseline performa non-AI (M0)")
    p_audit.add_argument("--strict-gpu-clean", action="store_true", help="Batalkan jika GPU sedang dipakai proses eksternal")
    p_audit.add_argument("--skip-ssd", action="store_true", help="Lewati uji direct I/O SSD 1 GiB")
    p_audit.add_argument("--tag", default="m0", help="Tag direktori hasil")

    args = parser.parse_args()

    if args.command == "gpu-check":
        cmd_gpu_check(args)
    elif args.command == "server":
        cmd_server(args)
    elif args.command == "kiosk":
        cmd_kiosk(args)
    elif args.command == "benchmark":
        cmd_benchmark(args)
    elif args.command == "audit-hardware":
        cmd_audit(args)
    else:
        parser.print_help()


if __name__ == "__main__":
    main()
