const labels = {
    property: {
      types: {
        house: "House",
        apartment: "Apartment",
        land: "Land",
        automobile: "Automobile",
        commercial: "Commercial space",
      },
      statuses: {
        active: "Active",
        inactive: "Inactive",
        sold: "Sold",
      },
    },
    task: {
      types: {
        repair: "Repair",
        visit: "Visit / Inspection",
        administrative: "Administrative request",
        shopping: "Shopping / Errand",
        other: "Other task",
      },
      priorities: {
        normal: "Normal",
        urgent: "Urgent",
        critical: "Critical",
      },
      statuses: {
        created: "Created",
        in_progress: "In progress",
        completed: "Completed",
        validated: "Validated",
        cancelled: "Cancelled",
      },
    },
    evidence: {
      kinds: {
        photo: "Photo",
        document: "Document",
        receipt: "Receipt",
        other: "Other",
      },
    },
    category: {
      statuses: {
        active: "Active",
        inactive: "Inactive",
      },
    },
    product: {
      statuses: {
        active: "Active",
        inactive: "Inactive",
        archived: "Archived",
      },
    },
    orderItem: {
      statuses: {
        pending: "Pending",
        prepared: "Prepared",
        fulfilled: "Fulfilled / Delivered",
        backordered: "Backordered",
        returned: "Returned",
        cancelled: "Cancelled",
      },
    },
  };
export default labels;
