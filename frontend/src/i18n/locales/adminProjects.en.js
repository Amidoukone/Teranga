const adminProjects = {
    loading: "Loading…",
    title: "Project management",
    subtitle:
      "Track client projects, assign agents, and manage related transactions.",
    scope: {
      badge: {
        master: "MASTER",
        admin: "ADMIN",
      },
      perimeter: "Scope:",
      country: "Country #{{id}}",
      region: "Region #{{id}}",
    },
    buttons: {
      refresh: "Refresh",
      refreshLoading: "Loading…",
    },
    filters: {
      searchLabel: "Search",
      searchPlaceholder: "Title, client, agent, description…",
      statusLabel: "Status",
      typeLabel: "Type",
      statusAll: "All statuses",
      typeAll: "All types",
      reset: "Reset filters",
      count: "{{count}} project displayed out of {{total}}",
      count_other: "{{count}} projects displayed out of {{total}}",
    },
    table: {
      project: "Project",
      client: "Client",
      agent: "Agent",
      status: "Status",
      actions: "Actions",
    },
    list: {
      empty: "No projects match the filters.",
      budgetLabel: "Budget:",
      createdAt: "Created on",
    },
    actions: {
      addTransaction: "Add transaction",
      closeTransaction: "Close transaction",
    },
  };
export default adminProjects;
