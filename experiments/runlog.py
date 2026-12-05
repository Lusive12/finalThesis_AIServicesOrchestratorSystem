"""runlog.py — Structured Experiment Runner, Provenance & Markdown Logger.

Creates `results/<YYYYMMDD_HHMMSS>_<name>_<tag>/` with:
- `meta.json` (arguments, SHA-256 of inputs, python/git version, GPU pre/post state, status)
- `run.log` (terminal copy of logged lines)
- `benchmark_log.md` (detailed Markdown report for that specific run)
And appends/updates `results/benchmark_result.md` with chronological run summaries and insights.
"""

from __future__ import annotations

import hashlib
import json
from pathlib import Path
import platform
import subprocess
import sys
import time
from typing import Any, Dict, List, Optional
from urllib.parse import quote

from experiments.gpu_preflight import format_preflight_markdown, inspect_gpu_state


def compute_sha256(filepath: str) -> Optional[str]:
    p = Path(filepath)
    if not p.exists() or not p.is_file():
        return None
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def get_git_commit() -> str:
    try:
        res = subprocess.run(["git", "rev-parse", "HEAD"], capture_output=True, text=True, check=True)
        return res.stdout.strip()
    except Exception:
        return "unknown"


def get_gpu_info() -> str:
    try:
        res = subprocess.run(
            ["nvidia-smi", "--query-gpu=name,driver_version,memory.total", "--format=csv,noheader"],
            capture_output=True,
            text=True,
        )
        return res.stdout.strip()
    except Exception:
        return "no_nvidia_gpu_detected"


class Run:
    RESULTS_INDEX_MD = Path("results") / "benchmark_result.md"

    def __init__(
        self,
        name: str,
        args: Optional[Dict[str, Any]] = None,
        inputs: Optional[List[str]] = None,
        tag: str = "exp",
        title: Optional[str] = None,
        check_gpu: bool = True,
    ):
        self.name = name
        self.args = args or {}
        self.inputs = inputs or []
        self.tag = tag
        self.title = title or f"{name} ({tag})"
        self.check_gpu = check_gpu
        self.start_time = time.time()
        self.start_iso = time.strftime("%Y-%m-%d %H:%M:%S %z")
        timestamp_str = time.strftime("%Y%m%d_%H%M%S")
        self.dir_name = f"{timestamp_str}_{self.name}_{self.tag}"
        self.run_dir = Path("results") / self.dir_name
        self.meta_file = self.run_dir / "meta.json"
        self.log_file = self.run_dir / "run.log"
        self.md_log_file = self.run_dir / "benchmark_log.md"
        self._log_lines: List[str] = []
        self._sections_md: List[str] = []
        self._insights: List[str] = []
        self.pre_gpu_state: Optional[Dict[str, Any]] = None
        self.post_gpu_state: Optional[Dict[str, Any]] = None

    def log(self, message: str, also_print: bool = True) -> None:
        self._log_lines.append(message)
        if also_print:
            print(message)
        with open(self.log_file, "a", encoding="utf-8") as f:
            f.write(message + "\n")

    def add_section_md(self, heading: str, body_md: str) -> None:
        self._sections_md.append(f"### {heading}\n\n{body_md.strip()}\n")

    def add_insight(self, insight: str) -> None:
        self._insights.append(insight.strip())

    def __enter__(self):
        self.run_dir.mkdir(parents=True, exist_ok=True)
        input_hashes = {}
        for inp in self.inputs:
            h = compute_sha256(inp)
            if h:
                input_hashes[inp] = h

        if self.check_gpu:
            self.pre_gpu_state = inspect_gpu_state()

        self.meta = {
            "name": self.name,
            "tag": self.tag,
            "title": self.title,
            "status": "running",
            "start_time": self.start_time,
            "start_iso": self.start_iso,
            "command": " ".join(sys.argv),
            "args": self.args,
            "git_commit": get_git_commit(),
            "gpu_info": get_gpu_info(),
            "gpu_preflight_pre": self.pre_gpu_state,
            "python_version": platform.python_version(),
            "os": f"{platform.system()} {platform.release()}",
            "input_hashes": input_hashes,
        }
        with open(self.meta_file, "w", encoding="utf-8") as f:
            json.dump(self.meta, f, indent=2)

        self.log(f"[*] Experiment run started: {self.run_dir}")
        return self

    def _build_run_markdown(self, status_label: str, duration: float, error_msg: Optional[str]) -> str:
        lines = [
            f"# Benchmark Run Log — {self.title}",
            "",
            f"- **Run ID:** `{self.dir_name}`",
            f"- **Timestamp:** `{self.start_iso}`",
            f"- **Status:** `{status_label}` (`{duration:.3f} s`)",
            f"- **Host OS:** `{self.meta['os']}` | **Python:** `{self.meta['python_version']}`",
            f"- **Git Commit:** `{self.meta['git_commit']}`",
            f"- **Command:** `{self.meta['command']}`",
            f"- **Args:** `{json.dumps(self.args)}`",
        ]
        if error_msg:
            lines.append(f"- **Error:** `{error_msg}`")
        lines.append("")

        if self.pre_gpu_state:
            lines.append("### GPU Preflight Check (Before Run)")
            lines.append("")
            lines.append(format_preflight_markdown(self.pre_gpu_state, label="Pre-Run"))
            lines.append("")

        if self._sections_md:
            lines.extend(self._sections_md)

        if self.post_gpu_state:
            lines.append("### GPU Post-Run State (After Run)")
            lines.append("")
            lines.append(format_preflight_markdown(self.post_gpu_state, label="Post-Run"))
            lines.append("")

        if self._insights:
            lines.append("### Insights & Analysis")
            lines.append("")
            for item in self._insights:
                lines.append(f"- {item}")
            lines.append("")

        if self._log_lines:
            lines.append("### Raw Execution Output (`run.log`)")
            lines.append("")
            lines.append("```text")
            lines.extend(self._log_lines)
            lines.append("```")
            lines.append("")

        return "\n".join(lines)

    def _append_master_benchmark_result(self, status_label: str, duration: float, error_msg: Optional[str]) -> None:
        self.RESULTS_INDEX_MD.parent.mkdir(parents=True, exist_ok=True)
        if not self.RESULTS_INDEX_MD.exists():
            header = "\n".join([
                "# Benchmark Results & Shared-GPU Activity Log",
                "",
                "> Cumulative log of every hardware audit, baseline measurement, and orchestration benchmark executed in `results/`.",
                "> Every run includes a pre-benchmark shared-GPU process check so lab teammates can be notified before heavy workloads.",
                "",
                "---",
                "",
            ])
            self.RESULTS_INDEX_MD.write_text(header, encoding="utf-8")

        shared_note = "N/A"
        if self.pre_gpu_state:
            ext = self.pre_gpu_state.get("external_compute_processes", [])
            if ext:
                pids = ", ".join(f"PID {p['pid']} ({p['user']}: {p['vram_mib']} MiB)" for p in ext)
                shared_note = f"SHARED ({pids})"
            else:
                shared_note = "CLEAN (no external compute processes)"

        entry = [
            f"## [{self.start_iso}] `{self.dir_name}` — {self.title}",
            "",
            f"- **Status:** `{status_label}` | **Duration:** `{duration:.3f} s` | **Pre-Run GPU Check:** `{shared_note}`",
            f"- **Run Artifacts:** [`{self.dir_name}/benchmark_log.md`](file://{quote(str(self.md_log_file.resolve()))}) | [`meta.json`](file://{quote(str(self.meta_file.resolve()))})",
        ]
        if error_msg:
            entry.append(f"- **Error:** `{error_msg}`")
        entry.append("")

        if self.pre_gpu_state:
            entry.append(format_preflight_markdown(self.pre_gpu_state, label="Pre-Run"))
            entry.append("")

        if self._sections_md:
            entry.extend(self._sections_md)

        if self._insights:
            entry.append("### Key Insights")
            entry.append("")
            for item in self._insights:
                entry.append(f"- {item}")
            entry.append("")

        entry.append("---")
        entry.append("")

        with open(self.RESULTS_INDEX_MD, "a", encoding="utf-8") as f:
            f.write("\n".join(entry))

    def __exit__(self, exc_type, exc_val, exc_tb):
        duration = time.time() - self.start_time
        self.meta["duration_seconds"] = round(duration, 3)

        if self.check_gpu:
            self.post_gpu_state = inspect_gpu_state()
            self.meta["gpu_preflight_post"] = self.post_gpu_state

        error_msg = str(exc_val) if exc_type is not None else None
        if exc_type is None:
            self.meta["status"] = "ok"
            status_label = "OK"
            self.log(f"[✓] Experiment run completed successfully in {duration:.2f}s")
        else:
            self.meta["status"] = "error"
            self.meta["error_message"] = error_msg
            status_label = "ERROR"
            self.log(f"[✗] Experiment run failed with error: {exc_val}")

        with open(self.meta_file, "w", encoding="utf-8") as f:
            json.dump(self.meta, f, indent=2)

        md_content = self._build_run_markdown(status_label, duration, error_msg)
        self.md_log_file.write_text(md_content, encoding="utf-8")
        self._append_master_benchmark_result(status_label, duration, error_msg)
        return False
