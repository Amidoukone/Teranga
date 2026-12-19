const adminDisputesPage = {
    title: "Disputes",
    subtitle: "Handle client complaints within your scope.",
    loading: "Loading…",
    empty: "No dispute to handle right now.",
    missionFallback: "Mission #{{id}}",
    tabs: {
      active: "Active",
      resolved: "Resolved",
    },
    status: {
      open: "Open",
      investigating: "Investigating",
      resolved: "Resolved",
    },
    resolution: {
      refund: "Refund",
      redo: "Redo the mission",
      closed: "Not founded",
    },
    openedAt: "Opened on {{date}}",
    firstContactDone: "first contact done",
    firstContactPending: "first contact pending",
    markInvestigatingCta: "Mark first contact",
    resolveCta: "Resolve",
    resolveModal: {
      title: "Resolve the dispute",
      resolutionLabel: "Decision",
      resolutionPlaceholder: "— Select —",
      notesLabel: "Justification",
      notesHint: "Minimum 10 characters — always shared with the client.",
      notesPlaceholder: "Explain the decision to the client…",
      submit: "Confirm resolution",
      cancel: "Cancel",
      error: "Could not resolve this dispute. Please try again.",
    },
    errors: {
      load: "Unable to load disputes.",
      action: "Something went wrong. Please try again.",
    },
  };
export default adminDisputesPage;
