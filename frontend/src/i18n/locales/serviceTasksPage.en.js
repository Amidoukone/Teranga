const serviceTasksPage = {
    loading: {
      title: "Loading service tasks…",
      subtitle: "Please wait a moment.",
    },
    header: {
      kicker: "Tasks linked to a service",
      title: "Service tasks #{{id}}",
      titleWithName: "Service tasks: {{name}}",
      subtitle:
        "View tasks linked to this service and access detailed proofs for each action.",
      count: "{{count}} task linked",
      count_other: "{{count}} tasks linked",
    },
    buttons: {
      showForm: "New task",
      hideForm: "Hide form",
    },
    form: {
      title: "Create a task for this service",
      subtitle: "Fill in the details below. The service is already selected.",
      serviceLabel: "Service",
      serviceValue: "Service #{{id}}",
      serviceHint: "The service is already associated with this task.",
      submitting: "Creating…",
    },
    empty: {
      title: "No tasks recorded for this service.",
      subtitleCanCreate:
        "Create a task right here to start tracking your actions.",
      subtitleReadOnly:
        "No tasks yet. Task creation is available to clients and administrators.",
    },
    errors: {
      load: "Error loading service tasks. Please try again.",
    },
    taskFallback: "Task #{{id}}",
    details: {
      noDescription: "No description provided.",
      type: "Type",
      creator: "Creator",
      assignee: "Assigned to",
      taskId: "Task ID",
      createdAt: "Created on",
      updatedAt: "Last updated",
      unassigned: "Unassigned",
    },
    actions: {
      viewEvidences: "View proofs",
    },
  };
export default serviceTasksPage;
