export default function TruckList({ camions, selectionId, onSelect }) {
    if (camions.length === 0) {
        return <p>Aucun camion ne correspond à ce filtre.</p>;
    }

    return (
        <ul>
            {camions.map((camion) => (
                <li key={camion._id}>
                    <button
                        type="button"
                        aria-pressed={camion._id === selectionId}
                        onClick={() => onSelect(camion._id)}
                    >
                        {camion.immatriculation} — {camion.marque}
                        {" — "}
                        {camion.statut}
                        {camion.archive ? " (archivé)" : ""}
                    </button>
                </li>
            ))}
        </ul>
    );
}