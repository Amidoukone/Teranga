const myMissionsPage = {
    title: "My missions",
    subtitle: "Trade missions assigned to you — execution or supervision.",
    loading: "Loading…",
    empty: "No mission assigned yet.",
    missionFallback: "Mission #{{id}}",
    tradeCategoryUnknown: "Unknown trade category",
    clientLabel: "Client:",
    availability: {
      label: "My availability",
      available: "Available",
      busy: "Busy",
      offline: "Offline",
      activeVehicle: "Vehicle currently in use",
      gpsFresh: "Position recorded — useful for suggesting nearby rides.",
      gpsRequired: "Location is optional. You can receive a ride without GPS.",
    },
    buttons: {
      refresh: "Refresh",
    },
    errors: {
      load: "Unable to load your missions.",
      availability: "Unable to update your availability.",
      vehicleRequired: "Choose a vehicle first.",
      geolocationUnsupported: "Geolocation is unavailable on this device.",
      geolocationError: "Could not get your position. Check your location permissions.",
    },
  };
export default myMissionsPage;
