import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import TaxiRideRequestForm from "./TaxiRideRequestForm";
import {
  estimateMissionRequest,
  getTradeCategories,
  submitMissionRequest,
} from "../../services/missionRequests";
import { getMasterCountries } from "../../services/franchises";
import { createMission } from "../../services/missions";
import { getLocalUser, me, persistSession } from "../../services/auth";

vi.mock(
  "react-router-dom",
  () => ({
    Link: ({ children, to }) => <a href={to}>{children}</a>,
  }),
  { virtual: true }
);

vi.mock("react-i18next", () => {
  const t = (key, options) => {
      const labels = {
        "mobilityBooking.vehicle.title": "Quel véhicule souhaitez-vous ?",
        "mobilityBooking.vehicle.motorcycle.label": "Moto",
        "mobilityBooking.vehicle.motorcycle.hint": "Rapide",
        "mobilityBooking.vehicle.motorcycle.missionTitle": "Course Teranga en moto",
        "mobilityBooking.vehicle.car.label": "Voiture",
        "mobilityBooking.vehicle.car.hint": "Confort",
        "mobilityBooking.vehicle.car.missionTitle": "Course Teranga en voiture",
        "mobilityBooking.pickupLabel": "Point de départ",
        "mobilityBooking.pickupPlaceholder": "Adresse de départ",
        "mobilityBooking.destinationLabel": "Destination",
        "mobilityBooking.destinationPlaceholder": "Adresse d'arrivée",
        "mobilityBooking.useCurrentLocation": "Utiliser ma position actuelle",
        "mobilityBooking.steps.vehicle": "Véhicule",
        "mobilityBooking.steps.next": "Continuer",
        "mobilityBooking.steps.back": "Retour",
        "mobilityBooking.estimateCta": "Voir le trajet et le prix",
        "mobilityBooking.estimateTitle": "Estimation",
        "mobilityBooking.price": `${options?.amount || ""} ${options?.currency || ""}`,
        "mobilityBooking.book.motorcycle": "Commander cette moto",
        "mobilityBooking.book.car": "Commander cette voiture",
        "mobilityBooking.identity.title": "Comment vous joindre ?",
        "mobilityBooking.identity.hint": "À la fin seulement",
        "mobilityBooking.identity.phone": "Téléphone",
        "mobilityBooking.identity.pin": "PIN Teranga",
        "mobilityBooking.identity.firstName": "Prénom",
        "mobilityBooking.identity.firstNamePlaceholder": "Votre prénom",
        "mobilityBooking.connectedAs": `Compte ${options?.name || ""}`,
        "mobilityBooking.callTitle": "Vous préférez téléphoner ?",
        "mobilityBooking.callUs": `Appelez Teranga : ${options?.phone || ""}`,
        "mobilityBooking.whatsapp.title": "Commander sur WhatsApp",
        "mobilityBooking.whatsapp.hint": "Trajet préparé",
        "mobilityBooking.whatsapp.toSpecify": "à préciser",
        "mobilityBooking.whatsapp.message": `Course ${options?.vehicle || ""} ${options?.pickup || ""} ${options?.destination || ""}`,
        "mobilityBooking.errors.pinRequired": "Code Teranga requis",
        "mobilityBooking.success.message": "Course enregistrée",
        "mobilityBooking.success.title": "Course confirmée",
        "mobilityBooking.success.reference": `Référence #${options?.id}`,
        "mobilityBooking.success.track": "Suivre ma course",
        "mobilityBooking.success.newRide": "Nouvelle course",
        "mobilityBooking.success.startCodeTitle": "Code de départ de votre course",
        "mobilityBooking.success.startCodeHint": "Gardez ce code secret",
      };
      return labels[key] || key;
  };
  return { useTranslation: () => ({ t, i18n: { language: "fr" } }) };
});

vi.mock("../mission-creation/LocationAutocompleteInput", () => { const __m = (() =>
  function MockLocationInput({ value, onChange, placeholder, onFocus }) {
    return (
      <input
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        onFocus={onFocus}
      />
    );
  })(); return { ...__m, default: __m }; });
vi.mock("./TaxiRouteMap", () => { const __m = (() => () => <div data-testid="taxi-map" />)(); return { ...__m, default: __m }; });
vi.mock("../../services/missionRequests", () => ({
  estimateMissionRequest: vi.fn(),
  getTradeCategories: vi.fn(),
  reverseGeocodeMissionRequestLocation: vi.fn(),
  submitMissionRequest: vi.fn(),
}));
vi.mock("../../services/franchises", () => { const __m = (() => ({ getMasterCountries: vi.fn() }))(); return { ...__m, default: __m }; });
vi.mock("../../services/missions", () => ({ createMission: vi.fn() }));
vi.mock("../../services/auth", () => { const __m = (() => ({
  getLocalUser: vi.fn(),
  me: vi.fn(),
  persistSession: vi.fn(),
}))(); return { ...__m, default: __m }; });

const quote = {
  estimate: { basePrice: 2500, currency: "XOF", distanceKm: 5.2, durationMinutes: 18 },
  pickup: { address: "Sébénikoro", latitude: 12.63, longitude: -8.08 },
  destination: { address: "ACI 2000", latitude: 12.62, longitude: -8.01 },
};

describe("TaxiRideRequestForm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    getLocalUser.mockReturnValue(null);
    me.mockResolvedValue({ user: null });
    getTradeCategories.mockResolvedValue([{ id: 8, name: "Mobilité", slug: "mobilite" }]);
    getMasterCountries.mockResolvedValue([{ id: 1, name: "Mali", contactPhone: "+223 20 00 00 00" }]);
    estimateMissionRequest.mockResolvedValue(quote);
    persistSession.mockResolvedValue(undefined);
  });

  test('the service country selected in the general request takes precedence over the account country', async () => {
    getMasterCountries.mockResolvedValue([{ id: 1, name: 'Mali', contactPhone: '+22370000000' }, { id: 2, name: 'Côte d’Ivoire', contactPhone: '+2250700000000' }]);
    me.mockResolvedValue({ user: { id: 7, role: 'client', countryId: 1 } });
    const onCountrySelected = vi.fn();
    render(<TaxiRideRequestForm preferredCountryId="2" onCountrySelected={onCountrySelected} />);
    await waitFor(() => expect(getTradeCategories).toHaveBeenCalledWith({ countryId: 2 }));
    await waitFor(() => expect(onCountrySelected).toHaveBeenCalledWith(expect.objectContaining({ id: 2, contactPhone: '+2250700000000' })));
    createMission.mockResolvedValueOnce({ mission: { id: 94 }, estimate: quote.estimate });
    await enterRouteAndEstimate();
    await userEvent.click(screen.getByRole('button', { name: 'Commander cette moto' }));
    await waitFor(() => expect(createMission).toHaveBeenCalledWith(expect.objectContaining({ countryId: 2 })));
  });

  async function enterRouteAndEstimate(phone) {
    await screen.findByPlaceholderText("Adresse de départ");
    await userEvent.type(screen.getByPlaceholderText("Adresse de départ"), "Sébénikoro");
    await userEvent.type(screen.getByPlaceholderText("Adresse d'arrivée"), "ACI 2000");
    if (phone) {
      await userEvent.type(screen.getByRole("textbox", { name: "Téléphone" }), phone);
    }
    await userEvent.click(screen.getByRole("button", { name: "Voir le trajet et le prix" }));
    await screen.findByText("Estimation");
  }

  test("le bouton d'appel utilise un numero directement composable", async () => {
    render(<TaxiRideRequestForm />);

    const callLink = await screen.findByRole("link", {
      name: /Appelez Teranga : \+223 20 00 00 00/,
    });
    expect(callLink).toHaveAttribute("href", "tel:+22320000000");
    expect(getTradeCategories).toHaveBeenCalledWith({ countryId: 1 });
  });

  test("un client connecté ne voit aucun formulaire d'inscription", async () => {
    const client = { id: 12, role: "client", firstName: "Awa", countryId: 1 };
    getLocalUser.mockReturnValue(client);
    me.mockResolvedValue({ user: client });
    createMission.mockResolvedValue({
      mission: { id: 91 },
      estimate: quote.estimate,
      startCode: "4821",
    });

    render(<TaxiRideRequestForm />);
    await enterRouteAndEstimate();

    expect(screen.queryByText("Comment vous joindre ?")).not.toBeInTheDocument();
    expect(screen.getByText("Compte Awa")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Commander cette moto" }));

    await waitFor(() => expect(createMission).toHaveBeenCalledTimes(1));
    await screen.findByText(/Course confirm/);
    expect(screen.getByText("Code de départ de votre course")).toBeInTheDocument();
    expect(screen.getByText("4821")).toBeInTheDocument();
    expect(createMission).toHaveBeenCalledWith(
      expect.objectContaining({
        executionType: "provider",
        tradeCategoryId: 8,
        requestedVehicleType: "motorcycle",
      })
    );
    expect(submitMissionRequest).not.toHaveBeenCalled();
    expect(createMission.mock.calls[0][0]).not.toHaveProperty('countryId');
  });

  test("un visiteur choisit une voiture puis s'identifie seulement après le devis", async () => {
    submitMissionRequest.mockResolvedValue({
      service: { id: 92, missionStatus: "CREATED" },
      estimate: quote.estimate,
      token: "token",
      user: { id: 15, role: "client" },
    });

    render(<TaxiRideRequestForm />);
    await screen.findByRole("button", { name: /Véhicule : Moto/ });
    await userEvent.click(screen.getByRole("button", { name: /Véhicule : Moto/ }));
    await userEvent.click(screen.getByRole("button", { name: /Voiture/ }));
    expect(screen.queryByText("Comment vous joindre ?")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Continuer" }));
    await userEvent.type(screen.getByPlaceholderText("Adresse de départ"), "Sébénikoro");
    await userEvent.type(screen.getByPlaceholderText("Adresse d'arrivée"), "ACI 2000");
    await userEvent.type(screen.getByRole("textbox", { name: "Téléphone" }), "+22370000000");
    await userEvent.click(screen.getByRole("button", { name: "Voir le trajet et le prix" }));

    expect(await screen.findByText("Comment vous joindre ?")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Commander cette voiture" }));

    await waitFor(() => expect(submitMissionRequest).toHaveBeenCalledTimes(1));
    await screen.findByText(/Course confirm/);
    expect(submitMissionRequest).toHaveBeenCalledWith(
      expect.objectContaining({ requestedVehicleType: "car", requestKind: "trade_category" })
    );
    expect(submitMissionRequest.mock.calls[0][0]).not.toHaveProperty("pin");
    expect(persistSession).toHaveBeenCalledTimes(1);
  });

  test("demande le code seulement quand le numéro possède déjà un compte", async () => {
    submitMissionRequest
      .mockRejectedValueOnce({ response: { status: 401, data: { code: "PIN_REQUIRED" } } })
      .mockResolvedValueOnce({
        service: { id: 93, missionStatus: "CREATED" },
        estimate: quote.estimate,
        token: "token",
        user: { id: 16, role: "client" },
      });

    render(<TaxiRideRequestForm />);
    await enterRouteAndEstimate("+22371111111");
    expect(screen.queryByLabelText(/PIN Teranga/)).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Commander cette moto" }));
    expect(await screen.findByLabelText(/PIN Teranga/)).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(/PIN Teranga/), "1234");
    await userEvent.click(screen.getByRole("button", { name: "Commander cette moto" }));

    await waitFor(() => expect(submitMissionRequest).toHaveBeenCalledTimes(2));
    expect(submitMissionRequest.mock.calls[1][0]).toEqual(expect.objectContaining({ pin: "1234" }));
  });
});
