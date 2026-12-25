import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import DataTable from '../components/DataTable.jsx';
import { api } from '../services/api.js';
import { MODES, dateTime, duration } from '../services/format.js';
import { usePolling } from '../services/usePolling.js';

const PERIODS = [['15 minutes', 0.25], ['1 heure', 1], ['24 heures', 24], ['7 jours', 168], ['30 jours', 720]];

export default function TankHistory() {
  const { id } = useParams();
  const [hours, setHours] = useState(1);
  const [custom, setCustom] = useState({ from: '', to: '' });
  const [range, setRange] = useState(null);

  const load = async () => {
    const to = range ? range.to : new Date();
    const from = range ? range.from : new Date(to.getTime() - hours * 3600 * 1000);
    const q = `?from=${from.toISOString()}&to=${to.toISOString()}`;
    const [tank, measures, stats, cycles] = await Promise.all([
      api(`/tanks/${id}`), api(`/tanks/${id}/measures${q}`), api(`/tanks/${id}/stats${q}`), api(`/tanks/${id}/cycles${q}`),
    ]);
    return { tank, measures, stats, cycles };
  };
  const { data, error } = usePolling(load, range ? 0 : 10, [id, hours, range]);

  const applyCustom = (e) => {
    e.preventDefault();
    setRange({ from: new Date(custom.from), to: new Date(custom.to) });
  };

  const points = (data?.measures.points || []).map((p) => ({ ...p, t: new Date(p.time).getTime() }));
  const long = range ? range.to - range.from > 86400000 : hours > 24;
  const tick = (t) => new Date(t).toLocaleString('fr-FR', long ? { day: '2-digit', month: '2-digit', hour: '2-digit' } : { hour: '2-digit', minute: '2-digit' });
  const s = data?.stats;

  return (
    <>
      <p><Link to="/">← Tableau de bord</Link></p>
      <h1>{data ? `Historique : ${data.tank.name}` : 'Historique'}</h1>

      <div className="card row">
        {PERIODS.map(([label, h]) => (
          <button key={h} className={!range && h === hours ? '' : 'light'} onClick={() => { setRange(null); setHours(h); }}>{label}</button>
        ))}
        <form className="row" onSubmit={applyCustom}>
          <label>Du<input type="datetime-local" required value={custom.from} onChange={(e) => setCustom({ ...custom, from: e.target.value })} /></label>
          <label>Au<input type="datetime-local" required value={custom.to} onChange={(e) => setCustom({ ...custom, to: e.target.value })} /></label>
          <button className={range ? '' : 'light'}>Filtrer</button>
        </form>
      </div>
      {error && <p className="banner">{error}</p>}

      {data && (
        <>
          <section className="card">
            <h2>Niveau (%)</h2>
            {points.length ? (
              <ResponsiveContainer width="100%" height={280}>
                <AreaChart data={points} margin={{ left: -15, right: 10, top: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" />
                  <XAxis dataKey="t" type="number" domain={['dataMin', 'dataMax']} tickFormatter={tick} stroke="var(--muted)" fontSize={12} />
                  <YAxis domain={[0, 100]} stroke="var(--muted)" fontSize={12} />
                  <Tooltip labelFormatter={(t) => dateTime(t)} formatter={(v) => [`${v} %`, 'Niveau']} contentStyle={{ background: 'var(--card)' }} />
                  <ReferenceLine y={data.tank.thresholds.pumpOn} stroke="#c0392b" strokeDasharray="4 4" />
                  <ReferenceLine y={data.tank.thresholds.pumpOff} stroke="#1e8449" strokeDasharray="4 4" />
                  <Area dataKey="level" stroke="#0b6fa4" fill="#0b6fa4" fillOpacity={0.2} isAnimationActive={false} />
                </AreaChart>
              </ResponsiveContainer>
            ) : <p className="muted">Aucune mesure sur cette période.</p>}
            <p className="muted">Un point = moyenne sur {data.measures.intervalSeconds} s. Pointillés : seuils de la pompe.</p>
          </section>

          <section className="stats">
            <div className="card"><b>{s.measures.avg ?? '–'} %</b>niveau moyen</div>
            <div className="card"><b>{s.measures.count ? `${s.measures.min} – ${s.measures.max} %` : '–'}</b>minimum et maximum</div>
            <div className="card"><b>{s.measures.count ? `${Math.round(s.measures.pumpOnRatio * 100)} %` : '–'}</b>du temps, pompe en marche</div>
            <div className="card"><b>{s.cycles.count}</b>cycles, {duration(s.cycles.avgDurationS)} en moyenne</div>
          </section>

          <section className="card">
            <h2>Cycles de la pompe</h2>
            <DataTable
              rows={data.cycles}
              empty="Aucun cycle sur cette période"
              columns={[
                { title: 'Début', render: (c) => dateTime(c.start) },
                { title: 'Fin', render: (c) => (c.end ? dateTime(c.end) : 'en cours') },
                { title: 'Durée', render: (c) => duration(c.durationS) },
                { title: 'Niveau', render: (c) => `${c.levelStart} % → ${c.levelEnd ?? '…'} %` },
                { title: 'Mode', render: (c) => MODES[c.mode] },
              ]}
            />
          </section>
        </>
      )}
    </>
  );
}
