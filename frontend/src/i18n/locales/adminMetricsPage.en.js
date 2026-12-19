const adminMetricsPage = {
    title: "Application monitoring (read-only)",
    lastUpdated: "Last updated:",
    loading: "Loading metrics…",
    emptyValue: "—",
    buttons: {
      refresh: "Refresh",
    },
    errors: {
      load: "Unable to load metrics.",
    },
    cards: {
      totalRequests: "Total requests",
      errors5xx: "5xx errors",
      avgLatency: "Average latency",
      avgDbLatency: "Average SQL latency",
      avgAppLatency: "Average app time",
      avgSqlQueries: "SQL queries / request",
      maxLatency: "Max: {{value}}",
    },
    sections: {
      httpStatus: "HTTP status codes",
      httpMethods: "HTTP methods",
      topRoutes: "Top routes",
      slowRoutes: "Slowest routes",
      recentErrors: "Recent errors (5xx)",
      slowRequests: "Slow requests",
    },
    items: {
      status: "Status {{code}}",
      threshold: "threshold {{value}}",
      db: "SQL {{value}}",
      app: "app {{value}}",
      queries: "{{count}} SQL queries",
      avg: "avg {{value}}",
      max: "max {{value}}",
      avgQueries: "avg SQL {{count}}",
    },
  };
export default adminMetricsPage;
