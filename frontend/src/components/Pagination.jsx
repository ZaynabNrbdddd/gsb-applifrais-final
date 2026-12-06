// Pied de tableau : « page 1 sur 3 » avec les boutons Précédente / Suivante
export default function Pagination({ page, pages, total, onPage }) {
  return (
    <div className="pagination">
      <span className="note">
        {total} fiche{total > 1 ? "s" : ""} · page {page} sur {pages}
      </span>
      <div>
        <button className="btn-petit btn-secondaire" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          Précédente
        </button>
        <button className="btn-petit btn-secondaire" disabled={page >= pages} onClick={() => onPage(page + 1)}>
          Suivante
        </button>
      </div>
    </div>
  );
}
