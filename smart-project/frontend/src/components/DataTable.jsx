export default function DataTable({ columns, rows, empty = 'Aucune donnée' }) {
  if (!rows) return <p className="muted">Chargement…</p>;
  if (!rows.length) return <p className="muted">{empty}</p>;
  return (
    <div className="scroll">
      <table>
        <thead><tr>{columns.map((c) => <th key={c.title}>{c.title}</th>)}</tr></thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id || row._id}>{columns.map((c) => <td key={c.title}>{c.render(row)}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
