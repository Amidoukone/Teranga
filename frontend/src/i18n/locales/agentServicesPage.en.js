const agentServicesPage = {
    title: "My Assigned Services",
    subtitle: "Services you are responsible for.",
    buttons: {
      refresh: "Refresh",
    },
    loading: {
      refresh: "Loading…",
      list: "Loading services…",
    },
    empty: "No assigned service at the moment.",
    emptyValue: "—",
    labels: {
      budget: "Budget: {{amount}} {{currency}}",
      budgetUnknown: "Budget: —",
      client: "Client:",
      property: "Related property:",
      propertyValue: "{{title}} — {{city}}",
      contactPerson: "Contact person:",
      phone: "Phone:",
      address: "Address:",
      createdAt: "Created at:",
    },
    actions: {
      start: "Start",
      complete: "Complete",
    },
    status: {
      completed: "Service completed — awaiting validation",
      validated: "Service validated and closed",
    },
    errors: {
      load: "Error loading assigned services",
      updateStatus: "Error updating status",
    },
  };
export default agentServicesPage;
