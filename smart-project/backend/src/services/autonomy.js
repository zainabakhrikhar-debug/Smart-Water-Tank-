// Prevision de l'autonomie restante.
// On garde les 30 dernieres vitesses de vidage et de remplissage de chaque reservoir.
const WINDOW = 30;
const memory = new Map();

const average = (list) => (list.length ? list.reduce((s, x) => s + x, 0) / list.length : null);

function addMeasure(tankId, { time, level, pump }) {
  const key = String(tankId);
  const m = memory.get(key) || { drain: [], fill: [], last: null };
  if (m.last) {
    const dt = (time - m.last.time) / 1000;
    if (dt > 0.2 && dt < 10 && pump === m.last.pump) {
      const speed = (level - m.last.level) / dt;
      const list = pump ? m.fill : m.drain;
      if (pump ? speed > 0 : speed <= 0) {
        list.push(Math.abs(speed));
        if (list.length > WINDOW) list.shift();
      }
    }
  }
  m.last = { time, level, pump };
  memory.set(key, m);
}

function getAutonomy(tank) {
  const m = memory.get(String(tank._id));
  const level = tank.state && tank.state.level;
  if (!m || level === undefined || level === null) return null;
  const drain = average(m.drain);
  const fill = average(m.fill);
  const seconds = (delta, speed) => (speed > 0.001 ? Math.max(0, Math.round(delta / speed)) : null);
  const pump = tank.state.pump;
  return {
    drainPerSecond: drain && Number(drain.toFixed(3)),
    litersLeft: Math.round((level / 100) * tank.capacityLiters),
    toPumpOnS: pump ? null : seconds(level - tank.thresholds.pumpOn, drain),
    toEmptyS: pump ? null : seconds(level, drain),
    toFullS: pump ? seconds(tank.thresholds.pumpOff - level, fill) : null,
  };
}

const forget = (tankId) => memory.delete(String(tankId));

module.exports = { addMeasure, getAutonomy, forget };
