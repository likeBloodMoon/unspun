import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ShaderBackdrop } from './components/ShaderBackdrop/ShaderBackdrop';
import { Dropzone } from './components/Dropzone';
import { StoryPlayer } from './components/StoryPlayer/StoryPlayer';
import { generateRandomDemoDataset } from './engine/sampleData';
import { computeRecapStats } from './engine/stats';
import {
  exchangeSpotifyPkceCode,
  fetchSpotifyLiveSnapshot,
  getCachedSpotifyToken,
  startSpotifyPkceLogin,
} from './adapters/spotifyPkce';
import { fetchLastFmHistory, fetchListenBrainzHistory } from './adapters/liveSync';
import type { IngestSummary, IngestWorkerMessage, SpotifyTimeRange } from './types';

const LANDING_PALETTE: [string, string, string, string] = [
  '#130624',
  '#ff2e93',
  '#4f46e5',
  '#00e88f',
];

const SPOTIFY_RANGE_LABELS: Record<SpotifyTimeRange, string> = {
  short_term: 'Last 4 Weeks',
  medium_term: 'Last 6 Months',
  long_term: 'Last ~1 Year',
};

export default function App() {
  const [summary, setSummary] = useState<IngestSummary | null>(null);
  const [selectedYear, setSelectedYear] = useState<number | 'all'>(2026);
  const [spotifyRange, setSpotifyRange] = useState<SpotifyTimeRange>('medium_term');
  const [palette, setPalette] = useState<[string, string, string, string]>(LANDING_PALETTE);
  const [isProcessing, setIsProcessing] = useState(false);
  const [canCancelSync, setCanCancelSync] = useState(false);
  const [progressStage, setProgressStage] = useState('');
  const [progressPercent, setProgressPercent] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [reducedMotion, setReducedMotion] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  const workerRef = useRef<Worker | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handler = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  useEffect(() => {
    return () => {
      workerRef.current?.terminate();
      abortRef.current?.abort();
    };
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

    // Clean callback path & query string immediately so refresh doesn't replay the one-time code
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
        setSummary(liveSummary);
        setSpotifyRange('medium_term');
        setSelectedYear('all');
      })
      .catch((err) => {
        if (cancelled) return;
        setIsProcessing(false);
        setErrorMessage(err instanceof Error ? err.message : 'Spotify live connection failed.');
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const stats = useMemo(() => {
    if (!summary) return null;

    if (summary.isLiveSpotifySnapshot && summary.spotifySnapshot) {
      const rangeEvents = summary.spotifySnapshot.ranges[spotifyRange];
      const computed = computeRecapStats(rangeEvents, { year: 'all' });
      return {
        ...computed,
        scopeLabel: SPOTIFY_RANGE_LABELS[spotifyRange],
        coverArtByKey: summary.coverArtByKey,
        previewUrlByKey: summary.previewUrlByKey,
        isLiveSpotifySnapshot: true,
      };
    }

    const computed = computeRecapStats(summary.events, { year: selectedYear });
    return {
      ...computed,
      coverArtByKey: summary.coverArtByKey,
      previewUrlByKey: summary.previewUrlByKey,
      isLiveSpotifySnapshot: false,
    };
  }, [summary, selectedYear, spotifyRange]);

  const handlePlayDemo = useCallback(() => {
    setErrorMessage(null);
    const demo = generateRandomDemoDataset();
    setSummary(demo);
    setSelectedYear(demo.yearsAvailable[0] ?? 'all');
  }, []);

  const handleShuffleDemo = useCallback(() => {
    const demo = generateRandomDemoDataset();
    setSummary(demo);
    setSelectedYear((prev) =>
      prev === 'all' ? 'all' : demo.yearsAvailable.includes(prev) ? prev : demo.yearsAvailable[0] ?? 'all'
    );
  }, []);

  const handleConnectSpotify = useCallback(async (clientId: string) => {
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
        setSummary(liveSummary);
        setSpotifyRange('medium_term');
        setSelectedYear('all');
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
  }, []);

  const handleSyncListenBrainz = useCallback(async (username: string) => {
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
      setSummary(result);
      setSelectedYear(result.yearsAvailable[0] ?? 'all');
    } catch (err) {
      setIsProcessing(false);
      setCanCancelSync(false);
      setErrorMessage(err instanceof Error ? err.message : 'ListenBrainz sync failed.');
    }
  }, []);

  const handleSyncLastFm = useCallback(async (username: string, apiKey: string) => {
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
      setSummary(result);
      setSelectedYear(result.yearsAvailable[0] ?? 'all');
    } catch (err) {
      setIsProcessing(false);
      setCanCancelSync(false);
      setErrorMessage(err instanceof Error ? err.message : 'Last.fm sync failed.');
    }
  }, []);

  const handleCancelSync = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const handleFilesSelected = useCallback(async (fileList: FileList | File[]) => {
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
          setSummary(msg.summary);
          setSelectedYear(msg.summary.yearsAvailable[0] ?? 'all');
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
  }, []);

  const handleExit = useCallback(() => {
    setSummary(null);
    setPalette(LANDING_PALETTE);
  }, []);

  return (
    <div className="relative min-h-screen w-full text-white overflow-x-hidden">
      <ShaderBackdrop palette={palette} reducedMotion={reducedMotion} intensity={1.38} />

      {summary && stats ? (
        <StoryPlayer
          stats={stats}
          yearsAvailable={summary.yearsAvailable}
          selectedYear={selectedYear}
          onSelectYear={setSelectedYear}
          spotifyTimeRange={summary.isLiveSpotifySnapshot ? spotifyRange : undefined}
          onSelectSpotifyRange={summary.isLiveSpotifySnapshot ? setSpotifyRange : undefined}
          liveSourceLabel={summary.liveSourceLabel}
          onExit={handleExit}
          onPaletteChange={setPalette}
          reducedMotion={reducedMotion}
          onToggleReducedMotion={() => setReducedMotion((r) => !r)}
          isDemo={summary.isDemo}
          demoPersonaName={summary.demoPersonaName}
          onShuffleDemo={handleShuffleDemo}
        />
      ) : (
        <Dropzone
          onFilesSelected={handleFilesSelected}
          onPlayDemo={handlePlayDemo}
          onConnectSpotify={handleConnectSpotify}
          onSyncListenBrainz={handleSyncListenBrainz}
          onSyncLastFm={handleSyncLastFm}
          onCancelSync={handleCancelSync}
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
