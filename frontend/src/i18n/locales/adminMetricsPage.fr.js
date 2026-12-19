const adminMetricsPage = {
    title: "Monitoring applicatif (lecture seule)",
    lastUpdated: "Derni\u00E8re mise \u00E0 jour :",
    loading: "Chargement des m\u00E9triques\u2026",
    emptyValue: "\u2014",
    buttons: {
      refresh: "Rafra\u00EEchir",
    },
    errors: {
      load: "Impossible de charger les m\u00E9triques.",
    },
    cards: {
      totalRequests: "Requ\u00EAtes totales",
      errors5xx: "Erreurs 5xx",
      avgLatency: "Latence moyenne",
      avgDbLatency: "Latence SQL moyenne",
      avgAppLatency: "Temps app moyen",
      avgSqlQueries: "Requ\u00EAtes SQL / requ\u00EAte",
      maxLatency: "Max : {{value}}",
    },
    sections: {
      httpStatus: "Statuts HTTP",
      httpMethods: "M\u00E9thodes HTTP",
      topRoutes: "Top routes",
      slowRoutes: "Routes les plus lentes",
      recentErrors: "Erreurs r\u00E9centes (5xx)",
      slowRequests: "Requ\u00EAtes lentes",
    },
    items: {
      status: "Statut {{code}}",
      threshold: "seuil {{value}}",
      db: "SQL {{value}}",
      app: "app {{value}}",
      queries: "{{count}} req. SQL",
      avg: "moy. {{value}}",
      max: "max {{value}}",
      avgQueries: "moy. SQL {{count}}",
    },
  };
export default adminMetricsPage;
