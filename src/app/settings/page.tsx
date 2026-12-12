"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { Download, RotateCcw, Trash2, Upload } from "lucide-react";
import clsx from "clsx";
import { addDays, isValidIsoDate, today } from "@/lib/dates";
import { getEnglishVoices, isSpeechSupported, speakText } from "@/lib/speech";
import {
  exportBackupJson,
  parseBackupJson,
  replaceStoreState,
  resetStoreState,
  updateStore,
  type BackupParseResult,
} from "@/lib/storage";
import type { ThemeMode } from "@/types/progress";
import { useAppState } from "@/components/useAppState";

let cachedVoicesKey = "";
let cachedVoices: SpeechSynthesisVoice[] = [];
const EMPTY_VOICES: SpeechSynthesisVoice[] = [];

function subscribeVoices(cb: () => void) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return () => {};
  }
  window.speechSynthesis.addEventListener?.("voiceschanged", cb);
  return () => {
    window.speechSynthesis.removeEventListener?.("voiceschanged", cb);
  };
}

function getVoicesSnapshot(): SpeechSynthesisVoice[] {
  const list = getEnglishVoices();
  const key = list.map((v) => v.name).join("|");
  if (key !== cachedVoicesKey) {
    cachedVoicesKey = key;
    cachedVoices = list;
  }
  return cachedVoices;
}

function getServerVoicesSnapshot(): SpeechSynthesisVoice[] {
  return EMPTY_VOICES;
}

export default function SettingsPage() {
  const { state, hydrated, todayIso } = useAppState();
  const voices = useSyncExternalStore(
    subscribeVoices,
    getVoicesSnapshot,
    getServerVoicesSnapshot
  );
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [pendingImport, setPendingImport] = useState<BackupParseResult | null>(
    null
  );
  const [confirmReset, setConfirmReset] = useState(false);

  const speechAvailable = hydrated && isSpeechSupported();

  function handleExport() {
    const json = exportBackupJson(state);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `toeic14-backup-${todayIso}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMessage("Đã lưu bản sao dữ liệu.");
  }

  function handleImportFile(file: File | null) {
    if (!file) return;
    setImportError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === "string" ? reader.result : "";
      const parsed = parseBackupJson(text);
      if (!parsed.ok) {
        setImportError(parsed.error);
        setPendingImport(null);
      } else {
        setPendingImport(parsed);
      }
    };
    reader.onerror = () => {
      setImportError(
        "Không đọc được tệp. Chọn tệp .json đã xuất từ TOEIC 14."
      );
    };
    reader.readAsText(file);
  }

  function confirmApplyImport() {
    if (!pendingImport) return;
    replaceStoreState(pendingImport.state);
    setPendingImport(null);
    setStatusMessage("Đã nhập bản sao dữ liệu.");
  }

  function handleConfirmReset() {
    resetStoreState();
    setConfirmReset(false);
    setStatusMessage("Đã xoá toàn bộ dữ liệu học tập.");
  }

  return (
    <div className="max-w-[720px] space-y-6">
      <header className="space-y-1">
        <h1 className="text-[28px] font-bold tracking-tight text-ink">
          Cài đặt
        </h1>
        <p className="text-[14px] text-ink-2">
          Điều chỉnh lộ trình 14 ngày, giọng đọc, giao diện và sao lưu dữ liệu
          cục bộ.
        </p>
      </header>

      {statusMessage && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-[6px] border border-approved bg-[var(--approved-soft)] px-4 py-3 text-[14px] font-medium text-ink"
        >
          {statusMessage}
        </div>
      )}

      {/* Schedule & Study preferences */}
      <section className="sheet-surface divide-y divide-rule">
        <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <label htmlFor="start-date-input" className="text-[15px] font-semibold text-ink">
              Ngày bắt đầu lộ trình 14 ngày
            </label>
            <p className="text-[13px] text-ink-2">
              Đổi ngày bắt đầu để dời lịch 14 ngày và hạn chót ngày 14.
            </p>
          </div>
          <input
            id="start-date-input"
            type="date"
            value={state.startDate}
            onChange={(e) => {
              const val = e.target.value;
              if (!isValidIsoDate(val)) return;
              updateStore((prev) => ({ ...prev, startDate: val }));
              setStatusMessage("Đã cập nhật ngày bắt đầu.");
            }}
            className="min-h-11 rounded-[6px] border border-rule bg-paper px-3 text-[15px] text-ink tabular-nums"
          />
        </div>

        <label className="flex min-h-16 cursor-pointer items-center justify-between gap-4 p-5">
          <div>
            <p className="text-[15px] font-semibold text-ink">
              Đánh giá nhanh trước khi học mới
            </p>
            <p className="text-[13px] text-ink-2">
              Cho phép đánh dấu Biết rõ / Mơ hồ / Chưa biết trước mỗi lô ngày
              mới.
            </p>
          </div>
          <input
            type="checkbox"
            checked={state.settings.quickAssessEnabled}
            onChange={(e) =>
              updateStore((prev) => ({
                ...prev,
                settings: {
                  ...prev.settings,
                  quickAssessEnabled: e.target.checked,
                },
              }))
            }
            className="h-5 w-5 shrink-0 accent-[var(--biro)]"
          />
        </label>

        {/* Theme */}
        <div className="space-y-3 p-5">
          <p className="text-[15px] font-semibold text-ink">Giao diện</p>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { key: "system", label: "Theo hệ thống" },
                { key: "light", label: "Sáng" },
                { key: "dark", label: "Tối" },
              ] as { key: ThemeMode; label: string }[]
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() =>
                  updateStore((prev) => ({
                    ...prev,
                    settings: { ...prev.settings, theme: opt.key },
                  }))
                }
                className={clsx(
                  "min-h-11 rounded-[6px] border text-[14px] font-medium transition-colors",
                  state.settings.theme === opt.key
                    ? "border-biro bg-biro text-biro-ink font-semibold"
                    : "border-rule bg-sheet text-ink hover:border-biro"
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Speech settings */}
      {speechAvailable && (
        <section className="sheet-surface space-y-4 p-5">
          <h2 className="text-[16px] font-semibold text-ink">Phát âm (en-US)</h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="voice-select" className="text-[13px] font-medium text-ink-2">
                Giọng đọc
              </label>
              <select
                id="voice-select"
                value={state.settings.speechVoice}
                onChange={(e) =>
                  updateStore((prev) => ({
                    ...prev,
                    settings: { ...prev.settings, speechVoice: e.target.value },
                  }))
                }
                className="min-h-11 w-full rounded-[6px] border border-rule bg-paper px-3 text-[14px] text-ink"
              >
                <option value="">Mặc định trình duyệt (en-US)</option>
                {voices.map((v) => (
                  <option key={v.name} value={v.name}>
                    {v.name} ({v.lang})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="rate-range" className="flex justify-between text-[13px] font-medium text-ink-2 tabular-nums">
                <span>Tốc độ đọc</span>
                <span>{state.settings.speechRate.toFixed(1)}x</span>
              </label>
              <input
                id="rate-range"
                type="range"
                min="0.7"
                max="1.4"
                step="0.1"
                value={state.settings.speechRate}
                onChange={(e) =>
                  updateStore((prev) => ({
                    ...prev,
                    settings: {
                      ...prev.settings,
                      speechRate: Number(e.target.value),
                    },
                  }))
                }
                className="mt-2 w-full accent-[var(--biro)]"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              speakText("Please submit the finalized invoice before Friday.", {
                voiceName: state.settings.speechVoice,
                rate: state.settings.speechRate,
              })
            }
            className="inline-flex min-h-11 items-center rounded-[6px] border border-rule bg-sheet px-4 text-[14px] font-medium text-ink hover:border-biro"
          >
            Nghe thử câu mẫu
          </button>
        </section>
      )}

      {/* Data Backup / Import / Reset */}
      <section className="sheet-surface space-y-4 p-5">
        <h2 className="text-[16px] font-semibold text-ink">
          Sao lưu và quản lý dữ liệu
        </h2>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex min-h-11 items-center gap-2 rounded-[6px] bg-biro px-4 text-[14px] font-semibold text-biro-ink"
          >
            <Download className="h-4 w-4" strokeWidth={1.75} />
            <span>Lưu bản sao dữ liệu</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-11 items-center gap-2 rounded-[6px] border border-rule bg-sheet px-4 text-[14px] font-medium text-ink hover:border-biro"
          >
            <Upload className="h-4 w-4" strokeWidth={1.75} />
            <span>Nhập bản sao dữ liệu</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              handleImportFile(e.target.files?.[0] ?? null);
              e.target.value = "";
            }}
          />

          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="inline-flex min-h-11 items-center gap-2 rounded-[6px] border border-stamp bg-[var(--stamp-soft)] px-4 text-[14px] font-semibold text-stamp"
          >
            <Trash2 className="h-4 w-4" strokeWidth={1.75} />
            <span>Xoá toàn bộ dữ liệu</span>
          </button>
        </div>

        {importError && (
          <div
            role="alert"
            className="rounded-[6px] border border-stamp bg-[var(--stamp-soft)] px-4 py-3 text-[14px] text-ink"
          >
            {importError}
          </div>
        )}

        {pendingImport && (
          <div
            role="dialog"
            aria-label="Xác nhận nhập bản sao dữ liệu"
            className="space-y-3 rounded-[8px] border border-biro bg-paper p-4"
          >
            <p className="text-[15px] font-semibold text-ink">
              Xác nhận ghi đè bằng bản sao này?
            </p>
            <ul className="space-y-1 text-[14px] text-ink-2 tabular-nums">
              <li>Ngày bắt đầu: {pendingImport.summary.startDate}</li>
              <li>Số mục đã học: {pendingImport.summary.learnedCount}</li>
              <li>
                Số ngày đã hoàn thành: {pendingImport.summary.batchesCompleted}
              </li>
              <li>Số phiên đã ghi nhận: {pendingImport.summary.sessionsCount}</li>
            </ul>
            <div className="flex flex-wrap gap-2.5 pt-1">
              <button
                type="button"
                onClick={confirmApplyImport}
                className="inline-flex min-h-11 items-center rounded-[6px] bg-biro px-4 text-[14px] font-semibold text-biro-ink"
              >
                Ghi đè dữ liệu hiện tại
              </button>
              <button
                type="button"
                onClick={() => setPendingImport(null)}
                className="inline-flex min-h-11 items-center rounded-[6px] border border-rule bg-sheet px-4 text-[14px] font-medium text-ink"
              >
                Huỷ
              </button>
            </div>
          </div>
        )}

        {confirmReset && (
          <div
            role="dialog"
            aria-label="Xác nhận xoá toàn bộ dữ liệu"
            className="space-y-3 rounded-[8px] border border-stamp bg-[var(--stamp-soft)] p-4"
          >
            <p className="text-[15px] font-semibold text-ink">
              Xoá toàn bộ tiến độ học tập trên trình duyệt này?
            </p>
            <p className="text-[14px] text-ink-2">
              Hành động này không thể hoàn tác nếu bạn chưa lưu bản sao dữ liệu.
            </p>
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={handleConfirmReset}
                className="inline-flex min-h-11 items-center rounded-[6px] bg-stamp px-4 text-[14px] font-semibold text-[var(--stamp-ink)]"
              >
                Xác nhận xoá dữ liệu
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="inline-flex min-h-11 items-center rounded-[6px] border border-rule bg-sheet px-4 text-[14px] font-medium text-ink"
              >
                Huỷ
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Test Mode (hidden behind toggle) */}
      <section className="sheet-surface space-y-4 p-5">
        <label className="flex cursor-pointer items-center justify-between gap-4">
          <div>
            <p className="text-[15px] font-semibold text-ink">Chế độ thử</p>
            <p className="text-[13px] text-ink-2">
              Bật để giả lập ngày hiện tại và kiểm thử lịch ôn tập qua nhiều
              ngày.
            </p>
          </div>
          <input
            type="checkbox"
            checked={state.settings.testModeEnabled}
            onChange={(e) =>
              updateStore((prev) => ({
                ...prev,
                settings: {
                  ...prev.settings,
                  testModeEnabled: e.target.checked,
                  mockToday: e.target.checked
                    ? prev.settings.mockToday ?? today()
                    : null,
                },
              }))
            }
            className="h-5 w-5 shrink-0 accent-[var(--biro)]"
          />
        </label>

        {state.settings.testModeEnabled && (
          <div className="space-y-3 border-t border-rule pt-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <input
                type="date"
                aria-label="Ngày giả lập"
                value={state.settings.mockToday ?? today()}
                onChange={(e) => {
                  const val = e.target.value;
                  if (!isValidIsoDate(val)) return;
                  updateStore((prev) => ({
                    ...prev,
                    settings: { ...prev.settings, mockToday: val },
                  }));
                }}
                className="min-h-11 rounded-[6px] border border-rule bg-paper px-3 text-[15px] text-ink tabular-nums"
              />
              <button
                type="button"
                onClick={() =>
                  updateStore((prev) => ({
                    ...prev,
                    settings: {
                      ...prev.settings,
                      mockToday: addDays(
                        prev.settings.mockToday ?? today(),
                        1
                      ),
                    },
                  }))
                }
                className="inline-flex min-h-11 items-center rounded-[6px] border border-biro bg-[var(--biro-soft)] px-4 text-[14px] font-semibold text-biro"
              >
                +1 ngày
              </button>
              <button
                type="button"
                onClick={() =>
                  updateStore((prev) => ({
                    ...prev,
                    settings: {
                      ...prev.settings,
                      mockToday: today(),
                    },
                  }))
                }
                className="inline-flex min-h-11 items-center gap-1.5 rounded-[6px] border border-rule bg-sheet px-3.5 text-[14px] font-medium text-ink-2"
              >
                <RotateCcw className="h-4 w-4" strokeWidth={1.75} />
                <span>Về hôm nay thật</span>
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
