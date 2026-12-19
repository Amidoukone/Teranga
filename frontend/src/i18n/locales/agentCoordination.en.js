const agentCoordination = {
    availableMinutes: 'Availability duration (minutes)', availableUntil: 'Available until', expired: 'Your availability has expired. Confirm it again to receive requests.',
    startBefore: 'Start in the application before', startHint: 'Declare the start before working in the field. Without a start within the stated window, an automatic assignment may go to another agent.',
    title: 'Availability and assignments', hint: 'Being available authorizes automatic assignments within your territory. Capacity includes services, projects and orders.',
    available: 'Available for new requests', capacity: 'Concurrent capacity', load: '{{count}} active assignment(s)',
    proofHint: 'Open the details to attach your completion evidence before finishing.',
    statuses: { validated: 'Project validated', delivered: 'Order delivered', cancelled: 'Cancelled', refunded: 'Refunded', created: 'Ready to start', in_progress: 'In progress', completed: 'Awaiting customer validation', processing: 'Preparing', paid: 'Payment recorded', shipped: 'In delivery' },
    actions: { validated: 'Confirm project completion', in_progress: 'Start project', completed: 'Submit to customer', processing: 'Start preparation', shipped: 'Confirm shipment', delivered: 'Confirm delivery' },
  };
export default agentCoordination;
