import { create } from "zustand";
import {
  STATUS_LABELS,
  type GridSize,
  type LibraryLayout,
  type LibrarySort,
  type LibraryTab,
  type MovieView,
  type TmdbMovieDetails,
  type WatchStatus,
} from "../types";
import { getMovieDetails } from "../lib/tmdb";
import * as db from "../lib/repo";
import { cloudAvailable, setRepoMode } from "../lib/repo";
import * as cloudDb from "../lib/cloudDb";
import * as localDb from "../lib/localDb";
import { supabase } from "../lib/supabase";
import {
  clearApiKey,
  getApiKey,
  getDisplayPrefs,
  setApiKey as persistApiKey,
  setDisplayPrefs,
} from "../lib/settings";
import { parseLocationRoute, syncBrowserUrl } from "../lib/routes";

export type AppView = "library" | "insights" | "discover" | "recommend";

interface ToastState {
  id: number;
  message: string;
  tone: "default" | "error";
  actionLabel?: string;
  onAction?: () => void;
}

export interface PersonRef {
  name: string;
  role: "director" | "cast";
}

/** One step in the nested Movie ⇄ Person browsing history. */
type NavEntry =
  | { kind: "movie"; id: number }
  | { kind: "person"; name: string; role: "director" | "cast" };

/** Derive the visible modal (selectedId / person) from the top of the stack. */
function navPatch(stack: NavEntry[]) {
  const top = stack[stack.length - 1];
  return {
    navStack: stack,
    selectedId: top?.kind === "movie" ? top.id : null,
    person: top?.kind === "person" ? { name: top.name, role: top.role } : null,
  };
}

function syncFromState(s: Pick<AppState, "view" | "activeTab" | "libraryFilter" | "selectedId" | "person" | "settingsOpen">) {
  syncBrowserUrl({
    view: s.view,
    tab: s.activeTab,
    q: s.view === "library" ? s.libraryFilter : "",
    movieId: s.selectedId,
    person: s.person,
    settings: s.settingsOpen,
  });
}

let toastTimer: number | null = null;
let nextToastId = 1;
let guestSyncPromise: Promise<number> | null = null;

async function syncGuestLibraryToCloud(): Promise<number> {
  if (guestSyncPromise) return guestSyncPromise;
  guestSyncPromise = (async () => {
    const guestMovies = await localDb.listMovies();
    if (guestMovies.length === 0) return 0;
    const synced = await cloudDb.importGuestMovies(guestMovies);
    await localDb.clearMovies();
    return synced;
  })().finally(() => {
    guestSyncPromise = null;
  });
  return guestSyncPromise;
}

interface AppState {
  // data
  movies: MovieView[];
  loading: boolean;
  error: string | null;

  // settings
  apiKey: string | null;
  hasCustomApiKey: boolean;
  settingsLoaded: boolean;

  // auth (web / cloud only)
  cloud: boolean;
  guest: boolean;
  needsAuth: boolean;
  userEmail: string | null;
  authError: string | null;
  authNotice: string | null;
  authBusy: boolean;
  /** True while completing a password-recovery link (show "set new password"). */
  recovery: boolean;

  // ui
  view: AppView;
  activeTab: LibraryTab;
  libraryFilter: string;
  searchOpen: boolean;
  settingsOpen: boolean;
  selectedId: number | null;
  person: PersonRef | null;
  navStack: NavEntry[];
  advancedOpen: boolean;
  advancedGenreId: number | null;
  toast: ToastState | null;

  // display prefs
  layout: LibraryLayout;
  gridSize: GridSize;
  sortBy: LibrarySort;
  watchRegion: string;

  // lifecycle
  init: () => Promise<void>;
  refresh: () => Promise<void>;

  // toast notifications
  showToast: (
    message: string,
    opts?: {
      tone?: "default" | "error";
      durationMs?: number;
      actionLabel?: string;
      onAction?: () => void;
    },
  ) => void;
  dismissToast: () => void;

  // settings actions
  saveApiKey: (key: string) => Promise<void>;
  clearCustomApiKey: () => Promise<void>;
  clearGuestLibrary: () => Promise<void>;

  // auth actions
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<void>;
  continueAsGuest: (preserveTab?: boolean) => Promise<void>;
  openSignIn: () => void;
  cancelSignIn: () => void;
  resetPassword: (email: string) => Promise<void>;
  resendConfirmation: (email: string) => Promise<void>;
  updatePassword: (password: string) => Promise<void>;

  // ui actions
  setView: (view: AppView) => void;
  setActiveTab: (tab: LibraryTab) => void;
  setLibraryFilter: (q: string) => void;
  filterLibraryBy: (q: string) => void;
  openSearch: () => void;
  closeSearch: () => void;
  openSettings: () => void;
  closeSettings: () => void;
  selectMovie: (id: number) => void;
  clearSelection: () => void;
  openPerson: (name: string, role: "director" | "cast") => void;
  closePerson: () => void;
  navBack: () => void;
  openAdvanced: (genreId?: number | null) => void;
  closeAdvanced: () => void;
  closeTopModal: () => boolean;
  setLayout: (layout: LibraryLayout) => void;
  setGridSize: (size: GridSize) => void;
  setSortBy: (sort: LibrarySort) => void;
  setWatchRegion: (region: string) => void;

  // data mutations
  addMovie: (details: TmdbMovieDetails, status: WatchStatus) => Promise<void>;
  addMovieById: (tmdbId: number, status: WatchStatus) => Promise<void>;
  setStatus: (id: number, status: WatchStatus) => Promise<void>;
  batchSetStatus: (ids: number[], status: WatchStatus) => Promise<void>;
  batchAddTag: (ids: number[], tag: string) => Promise<void>;
  batchRemoveMovies: (ids: number[]) => Promise<void>;
  setRating: (id: number, rating: number | null) => Promise<void>;
  setNotes: (id: number, notes: string | null) => Promise<void>;
  setRewatchCount: (id: number, count: number) => Promise<void>;
  setPlatform: (id: number, platform: string | null) => Promise<void>;
  setTags: (id: number, tags: string[]) => Promise<void>;
  setFavorite: (id: number, favorite: boolean) => Promise<void>;
  setWatchDates: (id: number, dates: string[]) => Promise<void>;
  setReview: (id: number, review: string | null) => Promise<void>;
  setSpoiler: (id: number, spoiler: boolean) => Promise<void>;
  removeMovie: (id: number) => Promise<void>;
  restoreMovie: (movie: MovieView) => Promise<void>;
}

export const useAppStore = create<AppState>((set, get) => ({
  movies: [],
  loading: true,
  error: null,

  apiKey: null,
  hasCustomApiKey: false,
  settingsLoaded: false,

  cloud: cloudAvailable,
  guest: false,
  needsAuth: false,
  userEmail: null,
  authError: null,
  authNotice: null,
  authBusy: false,
  recovery: false,

  view: "discover",
  activeTab: "to_watch",
  libraryFilter: "",
  searchOpen: false,
  settingsOpen: false,
  selectedId: null,
  person: null,
  navStack: [],
  advancedOpen: false,
  advancedGenreId: null,
  toast: null,

  layout: "grid",
  gridSize: "medium",
  sortBy: "recent",
  watchRegion: "US",

  showToast: (message, opts) => {
    if (toastTimer != null) {
      window.clearTimeout(toastTimer);
      toastTimer = null;
    }
    const id = nextToastId++;
    const duration = opts?.durationMs ?? 2600;
    set({
      toast: {
        id,
        message,
        tone: opts?.tone ?? "default",
        actionLabel: opts?.actionLabel,
        onAction: opts?.onAction,
      },
    });
    toastTimer = window.setTimeout(() => {
      if (get().toast?.id === id) set({ toast: null });
      toastTimer = null;
    }, duration);
  },

  dismissToast: () => {
    if (toastTimer != null) {
      window.clearTimeout(toastTimer);
      toastTimer = null;
    }
    set({ toast: null });
  },

  init: async () => {
    try {
      const initialRoute = parseLocationRoute();
      const initialNav: NavEntry[] = initialRoute.person
        ? [{ kind: "person", name: initialRoute.person.name, role: initialRoute.person.role }]
        : initialRoute.movieId != null
          ? [{ kind: "movie", id: initialRoute.movieId }]
          : [];

      const prefs = await getDisplayPrefs();
      const override = await getApiKey();
      const apiKey = override ?? import.meta.env.VITE_TMDB_API_KEY ?? null;
      set({
        apiKey,
        hasCustomApiKey: Boolean(override),
        layout: prefs.layout,
        gridSize: prefs.gridSize,
        sortBy: prefs.sortBy,
        watchRegion: prefs.watchRegion,
        view: initialRoute.view,
        activeTab: initialRoute.tab,
        libraryFilter: initialRoute.q,
        settingsOpen: initialRoute.settings,
        ...navPatch(initialNav),
        settingsLoaded: true,
      });

      const activateCloud = async (email: string | null) => {
        setRepoMode("cloud");
        let synced = 0;
        try {
          synced = await syncGuestLibraryToCloud();
        } catch {
          /* ignore sync errors so sign-in still loads cloud movies */
        }
        const movies = await db.listMovies();
        set((s) => ({
          movies,
          userEmail: email,
          guest: false,
          needsAuth: get().recovery ? s.needsAuth : false,
          error: null,
          loading: false,
          activeTab:
            initialRoute.hasTab || !movies.length ? s.activeTab : movies[0].status,
        }));
        if (synced > 0) {
          get().showToast(
            `Synced ${synced} ${synced === 1 ? "movie" : "movies"} from guest library`,
          );
        }
      };

      if (cloudAvailable && supabase) {
        supabase.auth.onAuthStateChange((event, session) => {
          if (event === "PASSWORD_RECOVERY") {
            set({ recovery: true, needsAuth: true, authError: null, authNotice: null });
          } else if (event === "SIGNED_IN" && session) {
            void activateCloud(session.user.email ?? null).catch((e) =>
              set({ error: e instanceof Error ? e.message : String(e) }),
            );
          } else if (event === "SIGNED_OUT") {
            void get().continueAsGuest();
          }
        });

        const { data } = await supabase.auth.getSession();
        const session = data.session;
        if (session) {
          await activateCloud(session.user.email ?? null);
        } else {
          await get().continueAsGuest(initialRoute.hasTab);
        }
        return;
      }

      await get().continueAsGuest(initialRoute.hasTab);
    } catch (e) {
      set({
        error: e instanceof Error ? e.message : String(e),
        loading: false,
        settingsLoaded: true,
      });
    }
  },

  refresh: async () => {
    const movies = await db.listMovies();
    set({ movies });
  },

  saveApiKey: async (key) => {
    await persistApiKey(key);
    set({ apiKey: key.trim(), hasCustomApiKey: true });
  },

  clearCustomApiKey: async () => {
    await clearApiKey();
    const fallback = import.meta.env.VITE_TMDB_API_KEY ?? null;
    set({ apiKey: fallback, hasCustomApiKey: false });
    get().showToast(fallback ? "Reverted to default TMDB key" : "Removed TMDB API key");
  },

  clearGuestLibrary: async () => {
    await localDb.clearMovies();
    await get().refresh();
    get().showToast("Cleared local library");
  },

  signIn: async (email, password) => {
    if (!supabase) return;
    set({ authBusy: true, authError: null, authNotice: null });
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    set({ authBusy: false, authError: error ? error.message : null });
  },

  signUp: async (email, password) => {
    if (!supabase) return;
    set({ authBusy: true, authError: null, authNotice: null });
    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) {
      set({ authBusy: false, authError: error.message });
      return;
    }
    set({
      authBusy: false,
      authNotice: data.session
        ? null
        : "Account created — check your email for a confirmation link, then sign in.",
    });
  },

  signOut: async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
  },

  deleteAccount: async () => {
    if (!supabase) return;
    await cloudDb.deleteOwnAccount();
    await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
    set({ settingsOpen: false });
    await get().continueAsGuest(true);
    syncFromState(get());
    get().showToast("Account and cloud library permanently deleted.");
  },

  resetPassword: async (email) => {
    if (!supabase) return;
    if (!email.trim()) {
      set({ authError: "Enter your email above first, then tap “Forgot password”." });
      return;
    }
    set({ authBusy: true, authError: null, authNotice: null });
    const redirectTo = `${window.location.origin}${import.meta.env.BASE_URL}`;
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo });
    set({
      authBusy: false,
      authError: error ? error.message : null,
      authNotice: error
        ? null
        : "If an account exists for that email, a password-reset link is on its way.",
    });
  },

  resendConfirmation: async (email) => {
    if (!supabase) return;
    if (!email.trim()) {
      set({ authError: "Enter your email above first, then tap “Resend confirmation”." });
      return;
    }
    set({ authBusy: true, authError: null, authNotice: null });
    const { error } = await supabase.auth.resend({ type: "signup", email: email.trim() });
    set({
      authBusy: false,
      authError: error ? error.message : null,
      authNotice: error ? null : "Confirmation email sent — check your inbox.",
    });
  },

  updatePassword: async (password) => {
    if (!supabase) return;
    set({ authBusy: true, authError: null, authNotice: null });
    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      set({ authBusy: false, authError: error.message });
      return;
    }
    setRepoMode("cloud");
    await syncGuestLibraryToCloud().catch(() => 0);
    const movies = await db.listMovies().catch(() => []);
    set((s) => ({
      authBusy: false,
      recovery: false,
      needsAuth: false,
      guest: false,
      movies,
      authNotice: null,
      activeTab: movies.length ? movies[0].status : s.activeTab,
    }));
  },

  continueAsGuest: async (preserveTab = false) => {
    setRepoMode("local");
    try {
      const movies = await db.listMovies();
      set((s) => ({
        movies,
        guest: true,
        needsAuth: false,
        userEmail: null,
        loading: false,
        activeTab: preserveTab || !movies.length ? s.activeTab : movies[0].status,
      }));
    } catch {
      set({ movies: [], guest: true, needsAuth: false, userEmail: null, loading: false });
    }
  },

  openSignIn: () => set({ needsAuth: true, authError: null, authNotice: null }),
  cancelSignIn: () => set({ needsAuth: false, authError: null, authNotice: null }),

  setView: (view) => {
    set({ view });
    syncFromState(get());
  },
  setActiveTab: (tab) => {
    set({ activeTab: tab, view: "library" });
    syncFromState(get());
  },
  setLibraryFilter: (libraryFilter) => {
    set({ libraryFilter });
    syncFromState(get());
  },
  filterLibraryBy: (q) => {
    set({
      ...navPatch([]),
      searchOpen: false,
      advancedOpen: false,
      advancedGenreId: null,
      view: "library",
      activeTab: "all",
      libraryFilter: q,
    });
    syncFromState(get());
  },
  openSearch: () => set({ searchOpen: true }),
  closeSearch: () => set({ searchOpen: false }),
  openSettings: () => {
    set({ settingsOpen: true });
    syncFromState(get());
  },
  closeSettings: () => {
    set({ settingsOpen: false });
    syncFromState(get());
  },
  selectMovie: (id) => {
    set((s) => navPatch([...s.navStack, { kind: "movie", id }]));
    syncFromState(get());
  },
  clearSelection: () => {
    set(navPatch([]));
    syncFromState(get());
  },
  openPerson: (name, role) => {
    set((s) => navPatch([...s.navStack, { kind: "person", name, role }]));
    syncFromState(get());
  },
  closePerson: () => {
    set(navPatch([]));
    syncFromState(get());
  },
  navBack: () => {
    set((s) => navPatch(s.navStack.slice(0, -1)));
    syncFromState(get());
  },
  openAdvanced: (genreId = null) => set({ advancedOpen: true, advancedGenreId: genreId }),
  closeAdvanced: () => set({ advancedOpen: false, advancedGenreId: null }),
  closeTopModal: () => {
    const s = get();
    if (s.searchOpen) {
      set({ searchOpen: false });
      return true;
    }
    if (s.settingsOpen) {
      set({ settingsOpen: false });
      syncFromState(get());
      return true;
    }
    if (s.advancedOpen) {
      set({ advancedOpen: false, advancedGenreId: null });
      return true;
    }
    if (s.navStack.length > 0) {
      set(navPatch([]));
      syncFromState(get());
      return true;
    }
    return false;
  },
  setLayout: (layout) => {
    set({ layout });
    void setDisplayPrefs({ layout });
  },
  setGridSize: (gridSize) => {
    set({ gridSize });
    void setDisplayPrefs({ gridSize });
  },
  setSortBy: (sortBy) => {
    set({ sortBy });
    void setDisplayPrefs({ sortBy });
  },
  setWatchRegion: (watchRegion) => {
    set({ watchRegion });
    void setDisplayPrefs({ watchRegion });
  },

  addMovie: async (details, status) => {
    await db.addMovie(details, status);
    await get().refresh();
  },

  addMovieById: async (tmdbId, status) => {
    const apiKey = get().apiKey;
    if (!apiKey) {
      get().showToast("Add your TMDB API key in Settings first.", { tone: "error" });
      return;
    }
    try {
      const details = await getMovieDetails(tmdbId, apiKey);
      await db.addMovie(details, status);
      await get().refresh();
      get().showToast(
        status === "watched"
          ? `Marked “${details.title}” as watched`
          : `Added “${details.title}” to ${STATUS_LABELS[status]}`,
      );
    } catch (e) {
      get().showToast(e instanceof Error ? e.message : "Could not add movie.", { tone: "error" });
    }
  },

  setStatus: async (id, status) => {
    await db.updateStatus(id, status);
    await get().refresh();
  },

  batchSetStatus: async (ids, status) => {
    if (ids.length === 0) return;
    await Promise.all(ids.map((id) => db.updateStatus(id, status)));
    await get().refresh();
    get().showToast(`Updated ${ids.length} ${ids.length === 1 ? "film" : "films"} to ${STATUS_LABELS[status]}`);
  },

  batchAddTag: async (ids, rawTag) => {
    const clean = rawTag.trim();
    if (!clean || ids.length === 0) return;
    const byId = new Map(get().movies.map((m) => [m.tmdb_id, m]));
    await Promise.all(
      ids.map((id) => {
        const movie = byId.get(id);
        if (!movie) return Promise.resolve();
        if (movie.tags.some((t) => t.toLowerCase() === clean.toLowerCase())) return Promise.resolve();
        return db.updateTags(id, [...movie.tags, clean]);
      }),
    );
    await get().refresh();
    get().showToast(`Tagged ${ids.length} ${ids.length === 1 ? "film" : "films"} with #${clean}`);
  },

  batchRemoveMovies: async (ids) => {
    if (ids.length === 0) return;
    const snapshots = get().movies.filter((m) => ids.includes(m.tmdb_id));
    await Promise.all(ids.map((id) => db.deleteMovie(id)));
    await get().refresh();
    if (snapshots.length > 0) {
      get().showToast(`Removed ${snapshots.length} ${snapshots.length === 1 ? "film" : "films"}`, {
        durationMs: 5000,
        actionLabel: "Undo",
        onAction: () => {
          void Promise.all(snapshots.map((m) => db.restoreMovie(m)))
            .then(() => get().refresh())
            .then(() => get().showToast(`Restored ${snapshots.length} films`))
            .catch((e) =>
              get().showToast(e instanceof Error ? e.message : "Could not restore films.", {
                tone: "error",
              }),
            );
        },
      });
    }
  },

  setRating: async (id, rating) => {
    await db.updateRating(id, rating);
    await get().refresh();
  },

  setNotes: async (id, notes) => {
    await db.updateNotes(id, notes);
    await get().refresh();
  },

  setRewatchCount: async (id, count) => {
    await db.updateRewatchCount(id, count);
    await get().refresh();
  },

  setPlatform: async (id, platform) => {
    await db.updatePlatform(id, platform);
    await get().refresh();
  },

  setTags: async (id, tags) => {
    await db.updateTags(id, tags);
    await get().refresh();
  },

  setFavorite: async (id, favorite) => {
    await db.updateFavorite(id, favorite);
    await get().refresh();
  },

  setWatchDates: async (id, dates) => {
    await db.updateWatchDates(id, dates);
    await get().refresh();
  },

  setReview: async (id, review) => {
    await db.updateReview(id, review);
    await get().refresh();
  },

  setSpoiler: async (id, spoiler) => {
    await db.updateSpoiler(id, spoiler);
    await get().refresh();
  },

  removeMovie: async (id) => {
    const snapshot = get().movies.find((m) => m.tmdb_id === id);
    await db.deleteMovie(id);
    const s = get();
    if (s.selectedId === id) {
      set(navPatch(s.navStack.slice(0, -1)));
      syncFromState(get());
    }
    await get().refresh();
    if (snapshot) {
      get().showToast(`Removed “${snapshot.title}”`, {
        durationMs: 5000,
        actionLabel: "Undo",
        onAction: () => {
          void get()
            .restoreMovie(snapshot)
            .catch((e) =>
              get().showToast(e instanceof Error ? e.message : "Could not restore movie.", {
                tone: "error",
              }),
            );
        },
      });
    }
  },

  restoreMovie: async (movie) => {
    await db.restoreMovie(movie);
    await get().refresh();
    get().showToast(`Restored “${movie.title}”`);
  },
}));
