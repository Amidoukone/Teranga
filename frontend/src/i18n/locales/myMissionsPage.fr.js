const myMissionsPage = {
    title: "Mes missions",
    subtitle: "Missions filière qui vous sont assignées — exécution ou supervision.",
    loading: "Chargement…",
    empty: "Aucune mission assignée pour le moment.",
    missionFallback: "Mission #{{id}}",
    tradeCategoryUnknown: "Filière inconnue",
    clientLabel: "Client :",
    availability: {
      label: "Ma disponibilité",
      available: "Disponible",
      busy: "En course",
      offline: "Hors service",
      activeVehicle: "Véhicule utilisé maintenant",
      gpsFresh: "Position enregistrée — utile pour proposer les courses proches.",
      gpsRequired: "La position est facultative. Vous pouvez recevoir une course même sans GPS.",
    },
    buttons: {
      refresh: "Rafraîchir",
    },
    errors: {
      load: "Impossible de charger vos missions.",
      availability: "Impossible de modifier votre disponibilité.",
      vehicleRequired: "Choisissez d'abord un véhicule.",
      geolocationUnsupported: "La géolocalisation n'est pas disponible sur cet appareil.",
      geolocationError: "Impossible d'obtenir votre position. Vérifiez l'autorisation de localisation.",
    },
  };
export default myMissionsPage;
