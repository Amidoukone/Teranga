import React from "react";
import { render, waitFor } from "@testing-library/react";

import MissionLocationMap from "./MissionLocationMap";
import { loadGoogleMaps } from "./googleMapsLoader";

vi.mock("./googleMapsLoader", () => ({ loadGoogleMaps: vi.fn() }));
vi.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key) => key }) }));

test("la carte se centre sur la région du pays sélectionné sans poser de repère", async () => {
  const viewport = {};
  const map = { addListener: vi.fn(), fitBounds: vi.fn(), panTo: vi.fn() };
  const findPlaceFromQuery = vi.fn((_request, callback) => {
    callback([{ geometry: { viewport } }], "OK");
  });
  const maps = {
    Map: vi.fn(() => map),
    places: {
      PlacesService: vi.fn(() => ({ findPlaceFromQuery })),
      PlacesServiceStatus: { OK: "OK" },
    },
    event: { clearInstanceListeners: vi.fn() },
  };
  window.google = { maps };
  loadGoogleMaps.mockResolvedValue(maps);

  const { unmount } = render(
    <MissionLocationMap
      countryName="Côte d'Ivoire"
      regionName="Abidjan"
      onPositionChange={vi.fn()}
    />
  );

  await waitFor(() => expect(findPlaceFromQuery).toHaveBeenCalledWith(
    { query: "Abidjan, Côte d'Ivoire", fields: ["geometry"] },
    expect.any(Function)
  ));
  expect(map.fitBounds).toHaveBeenCalledWith(viewport);
  unmount();
  delete window.google;
});
