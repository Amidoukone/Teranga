const serviceTracking = {
    kicker: "Service tracking",
    reference: "Reference #{{id}}",
    detailsTitle: "Useful information",
    assignedTo: "Worker: {{name}}",
    notAssigned: "Worker assignment in progress",
    budget: "Budget: {{amount}} {{currency}}",
    createdAt: "Requested on {{date}}",
    moreOptions: "Tasks, supporting documents and transactions",
    whatsappMessage: "Hello, I am contacting you about Teranga service #{{id}}: {{title}}.",
    progress: {
      label: "Service progress",
      request: "Request",
      assigned: "Assignment",
      inProgress: "Work",
      confirmed: "Confirmation",
    },
    liveStatus: {
      created: {
        title: "Request successfully recorded",
        hint: "Teranga is finding the right person for the job.",
      },
      createdAssigned: {
        title: "{{agent}} is assigned to your service",
        hint: "You will see here as soon as the work begins.",
      },
      in_progress: {
        title: "The service is in progress",
        hint: "The worker has started and you will see the next step here.",
      },
      completed: {
        title: "The worker says the job is complete",
        hint: "Check the result, then confirm that the service is complete.",
      },
      validated: {
        title: "Service confirmed and closed",
        hint: "No further action is required.",
      },
    },
    actions: {
      start: "I am starting the service",
      complete: "I have completed the service",
      validate: "I confirm it is complete",
      call: "Call",
    },
    success: {
      start: "The client can now see that the service is in progress.",
      complete: "The client has been informed and can confirm.",
      validate: "Service confirmed. Thank you.",
    },
    errors: {
      action: "Unable to complete this action. Try again.",
    },
  };
export default serviceTracking;
