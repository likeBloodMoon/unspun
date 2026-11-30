import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ShaderBackdrop } from './components/ShaderBackdrop/ShaderBackdrop';
import { Dropzone } from './components/Dropzone';
import { StoryPlayer } from './components/StoryPlayer/StoryPlayer';
import { ExplorerDashboard } from './components/Explorer/ExplorerDashboard';
import { generateRandomDemoDataset } from './engine/sampleData';
import { computeRecapStats } from './engine/stats';
import { mergeIngestSummaries } from './engine/dedupe';
import {
  exchangeSpotifyPkceCode,
  fetchSpotifyLiveSnapshot,
  getCachedSpotifyToken,
  startSpotifyPkceLogin,
} from './adapters/spotifyPkce';
import { fetchLastFmHistory, fetchListenBrainzHistory } from './adapters/liveSync';
import {
  getCachedCoverArtMap,
  loadLibraryFromVault,
  saveLibraryToVault,
  wipeAllLocalData,
  type VaultMetadata,
} from './storage/vault';
import { fetchOptInCoverArt } from './utils/coverArtQueue';
import type { CustomDateRange, IngestSummary, IngestWorkerMessage, SpotifyTimeRange } from './types';

const LANDING_PALETTE: [string, string, string, string] = [
  '#130624',
  '#ff2e93',
  '#4f46e5',
  '#00e88f',
];

const EXPLORER_PALETTE: [string, string, string, string] = [
  '#090910',
  '#d2ff28',
  '#2e1065',
  '#0f172a',
];

const SPOTIFY_RANGE_LABELS: Record<SpotifyTimeRange, string> = {
  short_term: 'Last 4 Weeks',
  medium_term: 'Last 6 Months',
  long_term: 'Last ~1 Year',
};

export default function App() {
  const [summary, setSummary] = useState<IngestSummary | null>(null);
  const [viewMode, setViewMode] = useState<'story' | 'explorer'>('story');
  const [selectedYear, setSelectedYear] = useState<number | 'all'>(2026);
  const [customRange, setCustomRange] = useState<CustomDateRange | null>(null);
  const [spotifyRange, setSpotifyRange] = useState<SpotifyTimeRange>('medium_term');
  const [palette, setPalette] = useState<[string, string, string, string]>(LANDING_PALETTE);
  const [isProcessing, setIsProcessing] = useState(false);
  const [canCancelSync, setCanCancelSync] = useState(false);
  const [progressStage, setProgressStage] = useState('');
  const [progressPercent, setProgressPercent] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // v0.2 Local Vault & Opt-In Cover Art state
  const [savedVaultMeta, setSavedVaultMeta] = useState<VaultMetadata | null>(null);
  const [mergeNotice, setMergeNotice] = useState<string | null>(null);
  const [incomingBlendCode] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const match = /blend=([^&\s]+)/i.exec(window.location.hash);
    return match ? decodeURIComponent(match[1]) : null;
  });
  const [optInCovers, setOptInCovers] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('unspun_optin_covers') === 'true';
  });
  const [optInCoverMap, setOptInCoverMap] = useState<Record<string, string>>({});

  // Full motion is enabled by default; users can toggle Calm mode anytime in the Story Player
  const [reducedMotion, setReducedMotion] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('unspun_reduced_motion') === 'true';
  });

  const workerRef = useRef<Worker | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const handleToggleReducedMotion = useCallback(() => {
    setReducedMotion((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('unspun_reduced_motion', String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  // Load saved IndexedDB vault metadata + cached cover art on startup
  useEffect(() => {
    let cancelled = false;
    void loadLibraryFromVault().then((rec) => {
      if (!cancelled && rec) setSavedVaultMeta(rec.meta);
    });
    void getCachedCoverArtMap().then((cached) => {
      if (!cancelled && Object.keys(cached).length > 0) {
        setOptInCoverMap(cached);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    return () => {
      workerRef.current?.terminate();
      abortRef.current?.abort();
    };
  }, []);

  const persistAndOpen = useCallback((nextSummary: IngestSummary, mode: 'story' | 'explorer' = 'story') => {
    setSummary(nextSummary);
    setViewMode(mode);
    setCustomRange(null);
    if (nextSummary.isLiveSpotifySnapshot) {
      setSpotifyRange('medium_term');
      setSelectedYear('all');
    } else {
      setSelectedYear(nextSummary.yearsAvailable[0] ?? 'all');
    }
    if (!nextSummary.isDemo) {
      void saveLibraryToVault(nextSummary).then((meta) => {
        if (meta) setSavedVaultMeta(meta);
      });
    }
  }, []);

  // Automatically detect Spotify OAuth PKCE redirect callback (`?code=...`)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');
    const authErr = params.get('error');
    const state = params.get('state');

    if (authErr) {
      window.history.replaceState({}, document.title, '/');
      setErrorMessage(`Spotify sign-in was cancelled or denied (${authErr}).`);
      return;
    }

    if (!code) return;

    window.history.replaceState({}, document.title, '/');

    let cancelled = false;
    setIsProcessing(true);
    setProgressStage('Exchanging Spotify PKCE token…');
    setProgressPercent(12);

    void exchangeSpotifyPkceCode(code, state)
      .then((token) =>
        fetchSpotifyLiveSnapshot(token, (stage, pct) => {
          if (!cancelled) {
            setProgressStage(stage);
            setProgressPercent(pct);
          }
        })
      )
      .then((liveSummary) => {
        if (cancelled) return;
        setIsProcessing(false);
        persistAndOpen(liveSummary, 'story');
      })
      .catch((err) => {
        if (cancelled) return;
        setIsProcessing(false);
        setErrorMessage(err instanceof Error ? err.message : 'Spotify live connection failed.');
      });

    return () => {
      cancelled = true;
    };
  }, [persistAndOpen]);

  const stats = useMemo(() => {
    if (!summary) return null;

    const mergedCovers = {
      ...(optInCovers ? optInCoverMap : {}),
      ...(summary.coverArtByKey ?? {}),
    };

    if (summary.isLiveSpotifySnapshot && summary.spotifySnapshot) {
      const rangeEvents = summary.spotifySnapshot.ranges[spotifyRange];
      const computed = computeRecapStats(rangeEvents, { year: 'all' });
      return {
        ...computed,
        scopeLabel: SPOTIFY_RANGE_LABELS[spotifyRange],
        coverArtByKey: mergedCovers,
        previewUrlByKey: summary.previewUrlByKey,
        isLiveSpotifySnapshot: true,
      };
    }

    const computed = computeRecapStats(summary.events, {
      year: selectedYear,
      dateRange: customRange ?? undefined,
    });
    return {
      ...computed,
      coverArtByKey: mergedCovers,
      previewUrlByKey: summary.previewUrlByKey,
      isLiveSpotifySnapshot: false,
    };
  }, [summary, selectedYear, customRange, spotifyRange, optInCovers, optInCoverMap]);

  // Opt-in keyless cover art lookup strictly for Top 5 Artists + Top 5 Tracks when toggled ON
  useEffect(() => {
    if (!optInCovers || !stats || stats.isLiveSpotifySnapshot) return;
    const controller = new AbortController();
    const targets = [
      ...stats.topArtists.map((a) => ({ artist: a.artist })),
      ...stats.topTracks.map((t) => ({ artist: t.artist, track: t.track })),
    ];
    void fetchOptInCoverArt(
      targets,
      optInCoverMap,
      (key, url) => {
        setOptInCoverMap((prev) => (prev[key] === url ? prev : { ...prev, [key]: url }));
      },
      controller.signal
    );
    return () => controller.abort();
  }, [optInCovers, stats?.scopeLabel, stats?.totalMinutes, stats?.isLiveSpotifySnapshot]);

  const handleToggleOptInCovers = useCallback(() => {
    setOptInCovers((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('unspun_optin_covers', String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const handlePlayDemo = useCallback(() => {
    setErrorMessage(null);
    const demo = generateRandomDemoDataset();
    persistAndOpen(demo, 'story');
  }, [persistAndOpen]);

  const handleShuffleDemo = useCallback(() => {
    const demo = generateRandomDemoDataset();
    setSummary(demo);
    setCustomRange(null);
    setSelectedYear((prev) =>
      prev === 'all' ? 'all' : demo.yearsAvailable.includes(prev) ? prev : demo.yearsAvailable[0] ?? 'all'
    );
  }, []);

  const handleResumeVault = useCallback(async (mode: 'story' | 'explorer') => {
    const rec = await loadLibraryFromVault();
    if (!rec) {
      setSavedVaultMeta(null);
      return;
    }
    setSummary(rec.summary);
    setViewMode(mode);
    setCustomRange(null);
    setSelectedYear(rec.summary.yearsAvailable[0] ?? 'all');
    if (mode === 'explorer') setPalette(EXPLORER_PALETTE);
  }, []);

  const handleWipeVault = useCallback(async () => {
    await wipeAllLocalData();
    setSavedVaultMeta(null);
    setOptInCoverMap({});
    setOptInCovers(false);
    setSummary(null);
    setCustomRange(null);
    setPalette(LANDING_PALETTE);
  }, []);

  const handleConnectSpotify = useCallback(
    async (clientId: string) => {
      setErrorMessage(null);
      const cachedToken = getCachedSpotifyToken();
      if (cachedToken) {
        setIsProcessing(true);
        setProgressStage('Refreshing your Spotify Live snapshot…');
        setProgressPercent(25);
        try {
          const liveSummary = await fetchSpotifyLiveSnapshot(cachedToken, (stage, pct) => {
            setProgressStage(stage);
            setProgressPercent(pct);
          });
          setIsProcessing(false);
          persistAndOpen(liveSummary, 'story');
          return;
        } catch {
          setIsProcessing(false);
        }
      }

      try {
        await startSpotifyPkceLogin(clientId);
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : 'Unable to start Spotify PKCE login.');
      }
    },
    [persistAndOpen]
  );

  const handleSyncListenBrainz = useCallback(
    async (username: string) => {
      setErrorMessage(null);
      setIsProcessing(true);
      setCanCancelSync(true);
      setProgressStage(`Connecting to ListenBrainz (@${username.trim()})…`);
      setProgressPercent(8);

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const result = await fetchListenBrainzHistory(username, {
          maxListens: 2500,
          signal: controller.signal,
          onProgress: (stage, pct) => {
            setProgressStage(stage);
            setProgressPercent(pct);
          },
        });
        setIsProcessing(false);
        setCanCancelSync(false);
        persistAndOpen(result, 'story');
      } catch (err) {
        setIsProcessing(false);
        setCanCancelSync(false);
        setErrorMessage(err instanceof Error ? err.message : 'ListenBrainz sync failed.');
      }
    },
    [persistAndOpen]
  );

  const handleSyncLastFm = useCallback(
    async (username: string, apiKey: string) => {
      setErrorMessage(null);
      setIsProcessing(true);
      setCanCancelSync(true);
      setProgressStage(`Connecting to Last.fm (@${username.trim()})…`);
      setProgressPercent(8);

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const result = await fetchLastFmHistory(username, apiKey, {
          maxListens: 2400,
          signal: controller.signal,
          onProgress: (stage, pct) => {
            setProgressStage(stage);
            setProgressPercent(pct);
          },
        });
        setIsProcessing(false);
        setCanCancelSync(false);
        persistAndOpen(result, 'story');
      } catch (err) {
        setIsProcessing(false);
        setCanCancelSync(false);
        setErrorMessage(err instanceof Error ? err.message : 'Last.fm sync failed.');
      }
    },
    [persistAndOpen]
  );

  const handleCancelSync = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const handleFilesSelected = useCallback(
    async (fileList: FileList | File[]) => {
      const files = Array.from(fileList);
      if (files.length === 0) return;

      setErrorMessage(null);
      setIsProcessing(true);
      setCanCancelSync(false);
      setProgressStage('Reading local files…');
      setProgressPercent(8);

      try {
        const rawFiles = await Promise.all(
          files.map(async (f) => ({
            name: f.name,
            buffer: await f.arrayBuffer(),
          }))
        );

        workerRef.current?.terminate();
        const worker = new Worker(new URL('./workers/ingest.worker.ts', import.meta.url), {
          type: 'module',
        });
        workerRef.current = worker;

        worker.onmessage = (event: MessageEvent<IngestWorkerMessage>) => {
          const msg = event.data;
          if (msg.type === 'progress') {
            setProgressStage(msg.stage);
            setProgressPercent(msg.percent);
          } else if (msg.type === 'result') {
            setIsProcessing(false);
            persistAndOpen(msg.summary, 'story');
            worker.terminate();
          } else if (msg.type === 'error') {
            setIsProcessing(false);
            setErrorMessage(msg.message);
            worker.terminate();
          }
        };

        worker.onerror = () => {
          setIsProcessing(false);
          setErrorMessage('Worker failed while unpacking the archive. Please try a different file.');
          worker.terminate();
        };

        const transferables = rawFiles.map((r) => r.buffer);
        worker.postMessage({ files: rawFiles }, transferables);
      } catch (err) {
        setIsProcessing(false);
        setErrorMessage(err instanceof Error ? err.message : 'Unable to read selected files.');
      }
    },
    [persistAndOpen]
  );

  const handleMergeFiles = useCallback(
    async (fileList: FileList | File[]) => {
      if (!summary) return;
      const files = Array.from(fileList);
      if (files.length === 0) return;

      setMergeNotice('Stitching & deduplicating archive…');
      try {
        const rawFiles = await Promise.all(
          files.map(async (f) => ({
            name: f.name,
            buffer: await f.arrayBuffer(),
          }))
        );

        const worker = new Worker(new URL('./workers/ingest.worker.ts', import.meta.url), {
          type: 'module',
        });

        worker.onmessage = (event: MessageEvent<IngestWorkerMessage>) => {
          const msg = event.data;
          if (msg.type === 'result') {
            const merged = mergeIngestSummaries(summary, msg.summary);
            setSummary(merged.summary);
            void saveLibraryToVault(merged.summary).then((meta) => {
              if (meta) setSavedVaultMeta(meta);
            });
            setMergeNotice(
              `Stitched +${merged.addedCount.toLocaleString('en-US')} new plays (${merged.duplicatesRemoved.toLocaleString('en-US')} cross-source duplicates removed).`
            );
            setTimeout(() => setMergeNotice(null), 6500);
            worker.terminate();
          } else if (msg.type === 'error') {
            setMergeNotice(`Merge failed: ${msg.message}`);
            worker.terminate();
          }
        };

        worker.onerror = () => {
          setMergeNotice('Merge worker encountered an error.');
          worker.terminate();
        };

        const transferables = rawFiles.map((r) => r.buffer);
        worker.postMessage({ files: rawFiles }, transferables);
      } catch (err) {
        setMergeNotice(err instanceof Error ? err.message : 'Unable to merge selected files.');
      }
    },
    [summary]
  );

  const handleExit = useCallback(() => {
    setSummary(null);
    setCustomRange(null);
    setPalette(LANDING_PALETTE);
  }, []);

  return (
    <div className="relative min-h-screen w-full text-white overflow-x-hidden">
      <ShaderBackdrop palette={palette} reducedMotion={reducedMotion} intensity={1.38} />

      {summary && stats ? (
        viewMode === 'explorer' ? (
          <ExplorerDashboard
            summary={summary}
            stats={stats}
            yearsAvailable={summary.yearsAvailable}
            selectedYear={selectedYear}
            customRange={customRange}
            onSelectYear={setSelectedYear}
            onSelectCustomRange={setCustomRange}
            optInCovers={optInCovers}
            onToggleOptInCovers={handleToggleOptInCovers}
            onPlayStory={() => setViewMode('story')}
            onExit={handleExit}
            onWipeVault={handleWipeVault}
            onMergeFiles={handleMergeFiles}
            mergeNotice={mergeNotice}
            hasSavedVault={Boolean(savedVaultMeta)}
            initialFriendBlendCode={incomingBlendCode}
          />
        ) : (
          <StoryPlayer
            stats={stats}
            allEvents={summary.events}
            yearsAvailable={summary.yearsAvailable}
            selectedYear={selectedYear}
            customRange={customRange}
            onSelectYear={(yr) => {
              setCustomRange(null);
              setSelectedYear(yr);
            }}
            spotifyTimeRange={summary.isLiveSpotifySnapshot ? spotifyRange : undefined}
            onSelectSpotifyRange={summary.isLiveSpotifySnapshot ? setSpotifyRange : undefined}
            liveSourceLabel={summary.liveSourceLabel}
            onExit={handleExit}
            onPaletteChange={setPalette}
            reducedMotion={reducedMotion}
            onToggleReducedMotion={handleToggleReducedMotion}
            isDemo={summary.isDemo}
            demoPersonaName={summary.demoPersonaName}
            onShuffleDemo={handleShuffleDemo}
            onOpenExplorer={() => {
              setViewMode('explorer');
              setPalette(EXPLORER_PALETTE);
            }}
          />
        )
      ) : (
        <Dropzone
          onFilesSelected={handleFilesSelected}
          onPlayDemo={handlePlayDemo}
          onConnectSpotify={handleConnectSpotify}
          onSyncListenBrainz={handleSyncListenBrainz}
          onSyncLastFm={handleSyncLastFm}
          onCancelSync={handleCancelSync}
          savedVault={savedVaultMeta}
          onResumeVault={handleResumeVault}
          onWipeVault={handleWipeVault}
          isProcessing={isProcessing}
          canCancelSync={canCancelSync}
          progressStage={progressStage}
          progressPercent={progressPercent}
          errorMessage={errorMessage}
          reducedMotion={reducedMotion}
        />
      )}
    </div>
  );
}
