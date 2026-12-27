import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export const RunRateChart = ({ match }) => {
  const activeInnings =
    match?.inningsData?.find((i) => i.inningsNumber === match.currentInnings) ||
    match?.inningsData?.[match.inningsData.length - 1];

  const data = (activeInnings?.overHistory || []).map((ov) => ({
    over: `Ov ${ov.overNumber}`,
    runs: ov.runs,
    wickets: ov.wickets,
  }));

  return (
    <div className="rounded-2xl border border-slate-800 bg-pitch-900 p-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-300">
          Runs Per Over
        </h2>
        <span className="text-xs text-slate-400">
          {activeInnings ? activeInnings.battingTeam : ''}
        </span>
      </div>

      {data.length === 0 ? (
        <div className="flex h-48 items-center justify-center text-xs text-slate-500">
          Chart populates after the first completed over.
        </div>
      ) : (
        <div className="h-52 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis dataKey="over" stroke="#94a3b8" fontSize={11} />
              <YAxis stroke="#94a3b8" fontSize={11} allowDecimals={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0b1420',
                  borderColor: '#1e293b',
                  borderRadius: '0.75rem',
                  fontSize: '12px',
                }}
              />
              <Bar dataKey="runs" fill="#10b981" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
};
