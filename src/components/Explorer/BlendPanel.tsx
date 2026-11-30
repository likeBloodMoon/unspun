import { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Check, Copy, HeartHandshake, Link2, Shuffle, Sparkles, Users } from 'lucide-react';
import type { PlayEvent, RecapStats } from '../../types';
import {
  buildBlendProfile,
  computeTasteBlend,
  decodeBlendProfile,
  encodeBlendProfile,
  type BlendComparison,
} from '../../engine/blend';
import { generateRandomDemoDataset } from '../../engine/sampleData';
import { computeRecapStats } from '../../engine/stats';
import { EDITORIAL_EASE, OdometerNumber } from '../StoryPlayer/MotionPrimitives';

interface BlendPanelProps {
  stats: RecapStats;
  allEvents: PlayEvent[];
  defaultName?: string;
  initialFriendCode?: string | null;
}

export function BlendPanel({
  stats,
  allEvents,
  defaultName = 'You',
  initialFriendCode = null,
}: BlendPanelProps) {
  const [myName, setMyName] = useState(defaultName);
  const [friendInput, setFriendInput] = useState(initialFriendCode ?? '');
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<BlendComparison | null>(null);

  const myProfile = useMemo(
    () => buildBlendProfile(stats, allEvents, myName),
    [stats, allEvents, myName]
  );

  const myCode = useMemo(() => encodeBlendProfile(myProfile), [myProfile]);

  const myShareLink = useMemo(() => {
    if (typeof window === 'undefined') return myCode;
    return `${window.location.origin}/#blend=${encodeURIComponent(myCode)}`;
  }, [myCode]);

  // Auto-run blend if user arrived via a friend's `#blend=...` link
  useEffect(() => {
    if (!initialFriendCode) return;
    try {
      const friendProfile = decodeBlendProfile(initialFriendCode);
      setResult(computeTasteBlend(myProfile, friendProfile));
      setError(null);
    } catch {
      // Ignore malformed hash
    }
  }, [initialFriendCode, myProfile]);

  const copyText = async (text: string, kind: 'code' | 'link') => {
    try {
      await navigator.clipboard.writeText(text);
      if (kind === 'code') {
        setCopiedCode(true);
        setTimeout(() => setCopiedCode(false), 1800);
      } else {
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 1800);
      }
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleCompare = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const theirs = decodeBlendProfile(friendInput);
      setResult(computeTasteBlend(myProfile, theirs));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid Blend code.');
    }
  };

  const handleRandomFriend = () => {
    setError(null);
    const demo = generateRandomDemoDataset();
    const demoStats = computeRecapStats(demo.events, { year: demo.yearsAvailable[0] ?? 'all' });
    const friendProfile = buildBlendProfile(
      demoStats,
      demo.events,
      demo.demoPersonaName?.split(' ')[0] ?? 'Alex'
    );
    const code = encodeBlendProfile(friendProfile);
    setFriendInput(code);
    setResult(computeTasteBlend(myProfile, friendProfile));
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Left: Your Shareable Zero-Server Blend Code */}
        <div className="rounded-3xl bg-white/[0.04] ring-1 ring-white/10 p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono-tabular text-[11px] font-bold uppercase tracking-[0.18em] text-[#D2FF28]">
              <Users className="w-3.5 h-3.5" />
              1. YOUR BLEND CODE
            </span>
            <span className="font-mono-tabular text-[10px] text-white/45">
              ZERO SERVER · TOP 20 ARTISTS ONLY
            </span>
          </div>

          <p className="text-xs text-white/65 leading-relaxed">
            Share your tiny Blend code or link with a friend. It only encodes your top 20 artists
            and chronotype—zero raw listening history ever leaves your device.
          </p>

          <div>
            <label className="block font-mono-tabular text-[10px] uppercase tracking-wider text-white/50 mb-1">
              Display Name on Blend Card
            </label>
            <input
              type="text"
              value={myName}
              onChange={(e) => setMyName(e.target.value)}
              maxLength={28}
              className="w-full rounded-xl bg-black/40 border border-white/15 px-3.5 py-2 text-sm text-white focus:outline-none focus:border-[#D2FF28]"
            />
          </div>

          <div className="rounded-xl bg-black/45 border border-white/10 p-3 font-mono-tabular text-[11px] text-[#D2FF28] break-all max-h-20 overflow-y-auto">
            {myCode}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => copyText(myCode, 'code')}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-full bg-[#D2FF28] hover:bg-[#e1ff66] text-[#0B120C] font-bold text-xs py-2.5 px-4 transition cursor-pointer"
            >
              {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedCode ? 'Copied Code!' : 'Copy Blend Code'}
            </button>
            <button
              type="button"
              onClick={() => copyText(myShareLink, 'link')}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-full bg-white/10 hover:bg-white/18 text-white font-bold text-xs py-2.5 px-4 transition cursor-pointer"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
              {copiedLink ? 'Copied Link!' : 'Copy Share Link'}
            </button>
          </div>
        </div>

        {/* Right: Paste Friend's Code */}
        <form
          onSubmit={handleCompare}
          className="rounded-3xl bg-white/[0.04] ring-1 ring-white/10 p-5 sm:p-6 space-y-4 flex flex-col justify-between"
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-mono-tabular text-[11px] font-bold uppercase tracking-[0.18em] text-[#FF5C97]">
                <HeartHandshake className="w-3.5 h-3.5" />
                2. COMPARE WITH A FRIEND
              </span>
              <button
                type="button"
                onClick={handleRandomFriend}
                className="inline-flex items-center gap-1 rounded-full bg-white/10 hover:bg-white/18 px-3 py-1 font-mono-tabular text-[10px] font-bold text-[#D2FF28] transition cursor-pointer"
              >
                <Shuffle className="w-3 h-3" />
                Try Random Friend
              </button>
            </div>

            <textarea
              rows={3}
              value={friendInput}
              onChange={(e) => setFriendInput(e.target.value)}
              placeholder="Paste your friend's UNSPUN1:... code or Blend link here…"
              className="w-full rounded-xl bg-black/40 border border-white/15 p-3 font-mono-tabular text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-[#FF5C97] resize-none"
            />

            {error && (
              <div className="rounded-xl bg-rose-500/20 border border-rose-500/40 px-3 py-2 text-xs text-rose-200">
                {error}
              </div>
            )}
          </div>

          <button
            type="submit"
            className="w-full rounded-full bg-white hover:bg-[#D2FF28] text-[#111116] font-bold text-sm py-3 px-5 flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            Calculate Taste Compatibility
          </button>
        </form>
      </div>

      {/* Animated Compatibility Result Card */}
      {result && (
        <motion.div
          key={`${result.theirs.name}-${result.compatibilityPercent}`}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: EDITORIAL_EASE }}
          className="rounded-3xl overflow-hidden ring-1 ring-white/15 p-6 sm:p-8 space-y-6"
          style={{
            background:
              'linear-gradient(145deg, rgba(225,29,116,0.28) 0%, rgba(109,40,217,0.28) 52%, rgba(16,24,18,0.85) 100%)',
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-6">
            <div>
              <div className="font-mono-tabular text-[11px] font-bold uppercase tracking-[0.2em] text-[#D2FF28]">
                UNSPUN BLEND · {result.mine.name.toUpperCase()} × {result.theirs.name.toUpperCase()}
              </div>
              <h3 className="font-bold tracking-[-0.035em] text-3xl sm:text-4xl text-white mt-1">
                {result.verdictTitle}
              </h3>
              <p className="font-editorial italic text-2xl text-white/80 mt-0.5">
                {result.verdictCaption}
              </p>
              <div className="mt-3 inline-flex items-center gap-2 rounded-full bg-black/35 ring-1 ring-white/15 px-3.5 py-1 font-mono-tabular text-xs text-[#5EEAD4]">
                Chronotype Sync: <strong className="text-white">{result.chronotypeSync}</strong>
              </div>
            </div>

            <div className="text-center rounded-3xl bg-black/40 ring-1 ring-white/15 px-7 py-5">
              <div className="font-bold tracking-[-0.05em] text-6xl text-[#D2FF28] leading-none">
                <OdometerNumber value={result.compatibilityPercent} suffix="%" />
              </div>
              <div className="font-mono-tabular text-[10px] uppercase tracking-[0.18em] text-white/60 mt-2">
                COMPATIBILITY
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t border-white/12">
            <div>
              <div className="font-mono-tabular text-[10px] font-bold uppercase tracking-[0.18em] text-[#D2FF28] mb-2.5">
                SHARED OBSESSIONS ({result.sharedArtists.length})
              </div>
              <div className="flex flex-wrap gap-1.5">
                {result.sharedArtists.length > 0 ? (
                  result.sharedArtists.map((s) => (
                    <span
                      key={s.artist}
                      className="rounded-full bg-[#D2FF28] text-[#0B120C] px-3 py-1 font-bold text-xs"
                    >
                      {s.artist}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-white/55">Zero overlap — pure discovery!</span>
                )}
              </div>
            </div>

            <div>
              <div className="font-mono-tabular text-[10px] font-bold uppercase tracking-[0.18em] text-white/55 mb-2.5">
                ONLY IN {result.mine.name.toUpperCase()}’S CRATE
              </div>
              <div className="flex flex-wrap gap-1.5">
                {result.onlyMine.map((a) => (
                  <span key={a} className="rounded-full bg-white/12 text-white px-3 py-1 text-xs font-bold">
                    {a}
                  </span>
                ))}
              </div>
            </div>

            <div>
              <div className="font-mono-tabular text-[10px] font-bold uppercase tracking-[0.18em] text-[#FF5C97] mb-2.5">
                ONLY IN {result.theirs.name.toUpperCase()}’S CRATE
              </div>
              <div className="flex flex-wrap gap-1.5">
                {result.onlyTheirs.map((a) => (
                  <span key={a} className="rounded-full bg-[#FF5C97]/20 text-white px-3 py-1 text-xs font-bold">
                    {a}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
}
