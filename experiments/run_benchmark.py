"""run_benchmark.py — Automated 3-Strategy Benchmark Harness (ADR-008)."""

import argparse
import asyncio
import sys
import time
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from experiments.gpu_preflight import run_preflight_check
from experiments.runlog import Run
from src.resource_mgmt.gpu_monitor import GPUMonitor
from src.resource_mgmt.metrics_logger import MetricsLogger
from src.resource_mgmt.strategy_a_naive import StrategyNaiveLoadUnload
from src.resource_mgmt.strategy_b_pinned import StrategyPinnedMemorySwap
from src.resource_mgmt.strategy_c_prefetch import StrategyPrefetch


async def run_strategy_benchmark(strategy_obj, rounds: int, logger: MetricsLogger, gpu_monitor: GPUMonitor, run: Run):
    service_seq = ["speech_stt", "speech_llm", "speech_tts"]
    run.log(f"\n--- Testing Strategy: {strategy_obj.name} ({rounds} rounds) ---")

    swap_vals = []
    e2e_vals = []
    peak_vals = []

    for r in range(1, rounds + 1):
        run_id = f"{strategy_obj.strategy_id}_r{r:03d}"
        gpu_monitor.start_sampling()

        t0 = time.perf_counter()
        res = await strategy_obj.execute_turn(service_seq)
        t_e2e_ms = (time.perf_counter() - t0) * 1000.0

        peak_vram = gpu_monitor.stop_sampling()
        swap_ms = res.get("total_swap_ms", 0.0)
        infer_ms = max(0.0, t_e2e_ms - swap_ms)

        logger.log_record(
            run_id=run_id,
            strategy=strategy_obj.name,
            mode="conversation",
            turn_index=r,
            swap_duration_ms=swap_ms,
            infer_duration_ms=infer_ms,
            e2e_latency_ms=t_e2e_ms,
            peak_vram_mb=peak_vram,
            status="SUCCESS",
        )
        swap_vals.append(swap_ms)
        e2e_vals.append(t_e2e_ms)
        peak_vals.append(peak_vram)
        run.log(f"  Round {r}/{rounds} | Swap: {swap_ms:.1f}ms | Latency: {t_e2e_ms:.1f}ms | Peak VRAM: {peak_vram:.1f}MB")

    return {
        "strategy": strategy_obj.name,
        "rounds": rounds,
        "mean_swap_ms": round(sum(swap_vals) / len(swap_vals), 2),
        "mean_e2e_ms": round(sum(e2e_vals) / len(e2e_vals), 2),
        "max_vram_mb": round(max(peak_vals), 2),
    }


def main():
    parser = argparse.ArgumentParser(description="Run GPU Strategy Benchmarks")
    parser.add_argument("--rounds", type=int, default=10, help="Number of repetitions (N>=10)")
    parser.add_argument("--strategy", default="all", choices=["all", "naive", "pinned", "prefetch"])
    parser.add_argument("--strict-gpu-clean", action="store_true", help="Abort if external compute processes use the GPU")
    args = parser.parse_args()

    preflight = run_preflight_check(strict=args.strict_gpu_clean)

    with Run(
        "benchmark_strategies",
        args={"rounds": args.rounds, "strategy": args.strategy, "strict_gpu_clean": args.strict_gpu_clean},
        tag=args.strategy,
        title=f"3-Strategy Benchmark ({args.strategy}, {args.rounds} rounds)",
    ) as run:
        metrics_logger = MetricsLogger(output_dir=str(run.run_dir), filename_prefix="benchmark_data")
        gpu_monitor = GPUMonitor()

        strategies = []
        if args.strategy in ["all", "naive"]:
            strategies.append(StrategyNaiveLoadUnload())
        if args.strategy in ["all", "pinned"]:
            strategies.append(StrategyPinnedMemorySwap())
        if args.strategy in ["all", "prefetch"]:
            strategies.append(StrategyPrefetch())

        summaries = []
        for strat in strategies:
            summaries.append(asyncio.run(run_strategy_benchmark(strat, args.rounds, metrics_logger, gpu_monitor, run)))

        gpu_monitor.close()

        table = [
            "| Strategy | Rounds | Mean Swap (ms) | Mean E2E (ms) | Max NVML VRAM (MB) |",
            "|---|---:|---:|---:|---:|",
        ]
        for s in summaries:
            table.append(f"| {s['strategy']} | {s['rounds']} | {s['mean_swap_ms']} | {s['mean_e2e_ms']} | {s['max_vram_mb']} |")
        run.add_section_md("Strategy Benchmark Summary", "\n".join(table))
        run.add_insight(
            "Current strategy classes in `src/resource_mgmt/` still execute `asyncio.sleep` stubs; "
            "treat these numbers as harness verification only until wired to live model endpoints."
        )
        if preflight["gpu_shared_with_others"]:
            run.add_insight("External GPU processes were present at start; VRAM readings reflect shared GPU baseline.")


if __name__ == "__main__":
    main()
