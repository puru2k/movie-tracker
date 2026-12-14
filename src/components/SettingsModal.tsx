import { useRef, useState } from "react";
import { useAppStore } from "../store/useAppStore";
import { validateApiKey } from "../lib/tmdb";
import { exportJsonBackup, exportLibrary, importLibrary, type ImportProgress } from "../lib/porting";
import { WATCH_REGIONS } from "../lib/settings";
import type { GridSize, LibraryLayout } from "../types";
import { CloseIcon, LayoutGridIcon, ListIcon } from "./Icons";

type Status = "idle" | "checking" | "ok" | "error";

export function SettingsModal() {
  const open = useAppStore((s) => s.settingsOpen);
  const close = useAppStore((s) => s.closeSettings);
  const apiKey = useAppStore((s) => s.apiKey);
  const hasCustomApiKey = useAppStore((s) => s.hasCustomApiKey);
  const saveApiKey = useAppStore((s) => s.saveApiKey);
  const clearCustomApiKey = useAppStore((s) => s.clearCustomApiKey);
  const clearGuestLibrary = useAppStore((s) => s.clearGuestLibrary);
  const movies = useAppStore((s) => s.movies);
  const refresh = useAppStore((s) => s.refresh);
  const layout = useAppStore((s) => s.layout);
  const gridSize = useAppStore((s) => s.gridSize);
  const watchRegion = useAppStore((s) => s.watchRegion);
  const setLayout = useAppStore((s) => s.setLayout);
  const setGridSize = useAppStore((s) => s.setGridSize);
  const setWatchRegion = useAppStore((s) => s.setWatchRegion);
  const cloud = useAppStore((s) => s.cloud);
  const guest = useAppStore((s) => s.guest);
  const userEmail = useAppStore((s) => s.userEmail);
  const signOut = useAppStore((s) => s.signOut);
  const deleteAccount = useAppStore((s) => s.deleteAccount);
  const openSignIn = useAppStore((s) => s.openSignIn);

  const [value, setValue] = useState(apiKey ?? "");
  const [status, setStatus] = useState<Status>("idle");
  const [message, setMessage] = useState("");

  const [dataMsg, setDataMsg] = useState("");
  const [dataErr, setDataErr] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmDeleteAccount, setConfirmDeleteAccount] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [accountErr, setAccountErr] = useState("");
  const [progress, setProgress] = useState<ImportProgress | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!open) return null;

  async function handleSave() {
    const key = value.trim();
    if (!key) {
      setStatus("error");
      setMessage("Please enter your TMDB API key.");
      return;
    }
    setStatus("checking");
    setMessage("");
    try {
      const valid = await validateApiKey(key);
      if (!valid) {
        setStatus("error");
        setMessage("That key was rejected by TMDB. Double-check and try again.");
        return;
      }
      await saveApiKey(key);
      setStatus("ok");
      setMessage("Saved! Your key is stored locally on this device.");
    } catch (e) {
      setStatus("error");
      setMessage(
        e instanceof Error
          ? `Could not save key: ${e.message}`
          : "Could not save your key to local browser storage.",
      );
    }
  }

  async function handleExport() {
    setDataErr(false);
    setDataMsg("");
    try {
      if (movies.length === 0) {
        setDataErr(true);
        setDataMsg("Your library is empty — nothing to export yet.");
        return;
      }
      const count = await exportLibrary(movies);
      setDataMsg(`Exported ${count} ${count === 1 ? "movie" : "movies"} to CSV.`);
    } catch (e) {
      setDataErr(true);
      setDataMsg(e instanceof Error ? e.message : "Export failed.");
    }
  }

  async function handleExportJson() {
    setDataErr(false);
    setDataMsg("");
    try {
      if (movies.length === 0) {
        setDataErr(true);
        setDataMsg("Your library is empty — nothing to export yet.");
        return;
      }
      const count = await exportJsonBackup(movies);
      setDataMsg(`Saved JSON backup of ${count} ${count === 1 ? "movie" : "movies"}.`);
    } catch (e) {
      setDataErr(true);
      setDataMsg(e instanceof Error ? e.message : "Export failed.");
    }
  }

  function handleImportClick() {
    setDataErr(false);
    setDataMsg("");
    fileInputRef.current?.click();
  }

  async function handleImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = ""; // allow re-selecting the same files later
    if (files.length === 0) return;
    setDataErr(false);
    setDataMsg("");
    setProgress({ done: 0, total: 0, current: "" });
    try {
      const summary = await importLibrary(files, apiKey, setProgress);
      await refresh();
      const parts = [`Imported ${summary.imported}`];
      if (summary.skipped) parts.push(`skipped ${summary.skipped}`);
      if (summary.failed) parts.push(`couldn't match ${summary.failed}`);
      setDataMsg(parts.join(" · ") + ".");
    } catch (err) {
      setDataErr(true);
      setDataMsg(err instanceof Error ? err.message : "Import failed.");
    } finally {
      setProgress(null);
    }
  }

  const importing = progress !== null;
  const pct = progress && progress.total > 0 ? (progress.done / progress.total) * 100 : 0;

  return (
    <div className="overlay items-center justify-center" onMouseDown={close}>
      <div
        className="modal max-h-[90vh] max-w-lg overflow-y-auto p-5 sm:p-6"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-[15px] font-semibold text-white">Settings</h2>
          <button onClick={close} className="icon-btn p-1.5">
            <CloseIcon width={18} height={18} />
          </button>
        </div>

        {cloud && (
          <>
            <label className="mb-2 block text-[13px] font-medium text-white/90">Account</label>
            {guest ? (
              <>
                <p className="mb-3 text-[12px] leading-relaxed text-ink-600">
                  You're browsing as a guest — your library is saved on this device only. Sign in
                  to sync it to an account across devices.
                </p>
                <button
                  onClick={() => {
                    close();
                    openSignIn();
                  }}
                  className="btn btn-primary btn-md"
                >
                  Sign in / Create account
                </button>
              </>
            ) : (
              <>
                <p className="mb-3 text-[12px] leading-relaxed text-zinc-400">
                  Signed in as <span className="text-zinc-100">{userEmail ?? "—"}</span>. Your
                  library is stored in your account and syncs across devices.
                </p>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button onClick={() => void signOut()} className="btn btn-secondary btn-md">
                    Sign out
                  </button>

                  {confirmDeleteAccount ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11.5px] text-rose-300">
                        Delete account &amp; cloud data?
                      </span>
                      <button
                        type="button"
                        disabled={deletingAccount}
                        onClick={() => {
                          setConfirmDeleteAccount(false);
                          setAccountErr("");
                        }}
                        className="text-[11.5px] text-zinc-400 hover:text-white"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={deletingAccount}
                        onClick={() => {
                          setDeletingAccount(true);
                          setAccountErr("");
                          void deleteAccount()
                            .catch((e) => {
                              setAccountErr(
                                e instanceof Error ? e.message : "Could not delete account.",
                              );
                            })
                            .finally(() => {
                              setDeletingAccount(false);
                            });
                        }}
                        className="rounded-md bg-rose-600 px-2.5 py-1 text-[11.5px] font-medium text-white hover:bg-rose-500 disabled:opacity-50"
                      >
                        {deletingAccount ? "Deleting…" : "Confirm delete"}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setAccountErr("");
                        setConfirmDeleteAccount(true);
                      }}
                      className="text-[11.5px] text-rose-400 transition hover:text-rose-300"
                    >
                      Delete account
                    </button>
                  )}
                </div>
                {accountErr && (
                  <p className="mt-2 text-[12px] leading-relaxed text-rose-400">{accountErr}</p>
                )}
              </>
            )}
            <div className="my-5 h-px bg-white/[0.06]" />
          </>
        )}

        {(!cloud || !apiKey || hasCustomApiKey) && (
          <>
            <div className="mb-2 flex items-center justify-between gap-2">
              <label className="text-[13px] font-medium text-white/90">TMDB API Key</label>
              {hasCustomApiKey && (
                <button
                  type="button"
                  onClick={() => {
                    void clearCustomApiKey();
                    setValue("");
                    setStatus("idle");
                    setMessage("");
                  }}
                  className="text-[11px] text-zinc-400 underline underline-offset-2 transition hover:text-white"
                >
                  Clear saved key
                </button>
              )}
            </div>
            <p className="mb-3 text-[12px] leading-relaxed text-zinc-400">
              Movie search and metadata are powered by TMDB. Create a free account, then copy your
              API key (v3 auth) from your account settings.{" "}
              <a
                href="https://www.themoviedb.org/settings/api"
                target="_blank"
                rel="noopener noreferrer"
                className="text-zinc-200 underline decoration-white/25 underline-offset-2 hover:text-white hover:decoration-white"
              >
                Get an API key
              </a>
            </p>

            <div className="flex gap-2">
              <input
                type="password"
                value={value}
                onChange={(e) => {
                  setValue(e.target.value);
                  setStatus("idle");
                }}
                placeholder="Paste your TMDB API key"
                className="field min-w-0 flex-1"
              />
              <button
                onClick={handleSave}
                disabled={status === "checking"}
                className="btn btn-primary btn-md shrink-0"
              >
                {status === "checking" ? "Checking…" : "Save"}
              </button>
            </div>

            {message && (
              <p className={`mt-2 text-[12px] ${status === "error" ? "text-rose-400" : "text-emerald-400"}`}>
                {message}
              </p>
            )}

            <div className="my-5 h-px bg-white/[0.06]" />
          </>
        )}

        <label className="mb-1 block text-[13px] font-medium text-white/90">Display</label>
        <p className="mb-3 text-[12px] leading-relaxed text-zinc-400">
          Choose how your library is laid out across all library tabs.
        </p>

        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[12px] text-white/80">Card layout</span>
            <div className="inline-flex rounded-lg bg-ink-950 p-0.5 ring-1 ring-white/10">
              {(
                [
                  { id: "grid", label: "Grid", Icon: LayoutGridIcon },
                  { id: "list", label: "List", Icon: ListIcon },
                ] as { id: LibraryLayout; label: string; Icon: typeof LayoutGridIcon }[]
              ).map(({ id, label, Icon }) => (
                <button
                  key={id}
                  onClick={() => setLayout(id)}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[12px] font-medium transition ${
                    layout === id ? "bg-white/[0.14] text-white" : "text-zinc-400 hover:text-white"
                  }`}
                >
                  <Icon width={14} height={14} />
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="text-[12px] text-white/80">Grid size</span>
            <div
              className={`inline-flex rounded-lg bg-ink-950 p-0.5 ring-1 ring-white/10 ${
                layout === "list" ? "opacity-40" : ""
              }`}
            >
              {(["small", "medium", "large"] as GridSize[]).map((size) => (
                <button
                  key={size}
                  disabled={layout === "list"}
                  onClick={() => setGridSize(size)}
                  className={`rounded-md px-3 py-1.5 text-[12px] font-medium capitalize transition ${
                    gridSize === size ? "bg-white/[0.14] text-white" : "text-zinc-400 hover:text-white"
                  } ${layout === "list" ? "cursor-not-allowed" : ""}`}
                >
                  {size}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="text-[12px] text-white/80">Streaming region</span>
            <select
              aria-label="Streaming region"
              value={watchRegion}
              onChange={(e) => setWatchRegion(e.target.value)}
              className="select-pill"
            >
              {WATCH_REGIONS.map((r) => (
                <option key={r.code} value={r.code} className="bg-ink-900 text-white">
                  {r.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <>
            <div className="my-5 h-px bg-white/[0.06]" />

            <label className="mb-1 block text-[13px] font-medium text-white/90">Data</label>
            <p className="mb-3 text-[12px] leading-relaxed text-zinc-400">
              Export CSV or a lossless JSON backup, or import CSV files (incl. Letterboxd) and
              JSON backups. JSON restores instantly without TMDB lookups.
            </p>

            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".csv,text/csv,.json,application/json"
              className="hidden"
              onChange={handleImportFile}
            />

            {importing ? (
          <div className="rounded-lg bg-ink-950 p-3 ring-1 ring-white/10">
            <div className="mb-2 flex justify-between text-[12px] text-white/80">
              <span className="truncate pr-2">Importing {progress?.current}</span>
              <span className="shrink-0 tabular-nums text-ink-600">
                {progress?.done}/{progress?.total || "…"}
              </span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.08]">
              <div
                className="h-full rounded-full bg-zinc-200 transition-[width]"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            <div className="flex flex-wrap gap-2">
              <button onClick={handleExport} className="btn btn-secondary btn-md flex-1">
                Export CSV
              </button>
              <button onClick={handleExportJson} className="btn btn-secondary btn-md flex-1">
                Backup JSON
              </button>
              <button onClick={handleImportClick} className="btn btn-primary btn-md flex-1">
                Import CSV / JSON
              </button>
            </div>
            {guest && movies.length > 0 && (
              <div className="flex justify-end pt-1">
                {confirmClear ? (
                  <div className="flex items-center gap-2">
                    <span className="text-[11.5px] text-rose-300">Clear all local movies?</span>
                    <button
                      type="button"
                      onClick={() => setConfirmClear(false)}
                      className="text-[11.5px] text-zinc-400 hover:text-white"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmClear(false);
                        void clearGuestLibrary();
                      }}
                      className="rounded-md bg-rose-600 px-2.5 py-1 text-[11.5px] font-medium text-white hover:bg-rose-500"
                    >
                      Confirm clear
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClear(true)}
                    className="text-[11.5px] text-rose-400 transition hover:text-rose-300"
                  >
                    Clear local library
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {dataMsg && (
          <p className={`mt-2 text-[12px] ${dataErr ? "text-rose-400" : "text-emerald-400"}`}>
            {dataMsg}
          </p>
        )}
        </>

        <div className="mt-6 flex justify-end">
          <button onClick={close} className="btn btn-ghost btn-md">
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
