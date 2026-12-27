import { useParams } from 'react-router-dom';
import { useMatchRealtime } from '../hooks/useMatchRealtime';
import { ScoreboardHeader } from '../components/ScoreboardHeader';
import { BattingBowlingCard } from '../components/BattingBowlingCard';
import { CommentaryFeed } from '../components/CommentaryFeed';
import { RunRateChart } from '../components/RunRateChart';
import { PredictionPanel } from '../components/PredictionPanel';
import { FanChatPanel } from '../components/FanChatPanel';
import { AskMatchPanel } from '../components/AskMatchPanel';

export const MatchCentrePage = () => {
  const { id = 'demo' } = useParams();
  const { match, balls, chatMessages, wsStatus, loading, error } = useMatchRealtime(id);

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16 text-center text-sm text-slate-400">
        Loading live match centre...
      </div>
    );
  }

  if (error || !match) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-6 text-sm text-rose-300">
          {error || 'Match not found'}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6">
      <ScoreboardHeader match={match} wsStatus={wsStatus} />

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left / Main Match Column */}
        <div className="space-y-6 lg:col-span-8">
          <BattingBowlingCard match={match} />
          <RunRateChart match={match} />
          <CommentaryFeed balls={balls} />
        </div>

        {/* Right Interactive Column */}
        <div className="space-y-6 lg:col-span-4">
          <AskMatchPanel matchId={id} />
          <PredictionPanel matchId={id} match={match} />
          <FanChatPanel matchId={id} messages={chatMessages} />
        </div>
      </div>
    </div>
  );
};
