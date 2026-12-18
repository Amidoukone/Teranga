const dashboard = {
    loading: "Loading dashboard…",
    greeting: "Hello, {{name}}",
    profileCompletion: {
      title: "Complete your profile",
      description: "Add your main information for a smoother experience.",
      cta: "Complete profile",
    },
    roleLabel: "Role:",
    provider: {
      greeting: "Hello, {{name}}",
      subtitle: "Here is an overview of your Taxi rides.",
      totalLabel: "Total rides",
      activeLabel: "Active",
      completedLabel: "Completed",
      cta: "View my rides",
    },
    careFallbackName: "We",
    careLine: "{{firstName}}, we’re watching over what matters to you.",
    balance: {
      global: "Global balance",
      scope: "Scope balance",
      positive: "Positive",
      negative: "Negative",
      descScope:
        "Summary of your revenues and expenses for your country or region.",
      descGlobal:
        "Summary of your revenues and expenses across all operations.",
    },
    contactBar: {
      badge: "WhatsApp Business",
      title: "Direct contact channel",
      subtitle:
        "Our team responds quickly via WhatsApp or email.",
      whatsappCta: "Contact on WhatsApp",
      emailCta: "Send an email",
      whatsappPrefill: "Hello Teranga, I would like assistance.",
    },
    quickView: {
      title: "Quick overview",
      subtitle:
        "A clear snapshot of your services, activities, and financial flows.",
    },
    stats: {
      totalServices: "Total services",
      activeServices: "Active services",
      transactions: "Transactions",
      currentBalance: "Current balance",
    },
    finance: {
      title: "Detailed finances view",
      subtitle: "Based on your declared transactions and operations.",
    },
    modules: {
      title: "Global operations view",
      subtitle: "Properties, tasks, projects, and orders at a glance.",
      properties: "Properties",
      tasks: "Tasks",
      projects: "Projects",
      orders: "Orders",
      counts: {
        property: "{{count}} property",
        property_other: "{{count}} properties",
        task: "{{count}} task",
        task_other: "{{count}} tasks",
        project: "{{count}} project",
        project_other: "{{count}} projects",
        order: "{{count}} order",
        order_other: "{{count}} orders",
      },
      items: {
        active: "Active",
        created: "Created",
        inProgress: "In progress",
        completed: "Completed",
        validated: "Validated",
        open: "Open",
        paid: "Paid",
      },
    },
    summary: {
      title: "Quick financial summary",
      revenue: "Revenue",
      expense: "Expenses",
      net: "Net balance",
      note:
        "For more details, see the full financial dashboard in the Finance section.",
    },
    quickAccess: {
      title: "Quick access",
      subtitle:
        "Jump in one click to key sections of your Teranga space based on your role.",
      admin: {
        services: "Client services",
        adminServices: "Service management",
        users: "Users",
        agents: "Agents",
        providers: "Providers",
        properties: "Properties",
        projects: "Projects",
        orders: "Orders",
        transactions: "Transactions",
        finance: "Finance",
      },
      client: {
        services: "My services",
        properties: "My properties",
        projects: "My projects",
        orders: "My orders",
        transactions: "My transactions",
        finance: "My finances",
      },
      agent: {
        assignedServices: "Assigned services",
        tasks: "My tasks",
        transactions: "My transactions",
        finance: "My finances",
      },
    },
  };
export default dashboard;
