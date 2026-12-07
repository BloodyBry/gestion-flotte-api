function calculerDistanceKm(kilometrageDepart, kilometrageArrivee) {
    return kilometrageArrivee - kilometrageDepart;
}

function calculerConsommationL100Km(gasoilLitres, distanceKm) {
    return (gasoilLitres / distanceKm) * 100;
}

module.exports = { calculerDistanceKm, calculerConsommationL100Km };
