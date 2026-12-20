import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import MyMissionsPage from "./MyMissionsPage";
import ProviderAvailabilityPanel from '../features/mission-tracking/ProviderAvailabilityPanel';
import { me } from "../services/auth";
import {
  acceptMission,
  declineMission,
  getMyMissions,
} from "../services/missions";
import {
  getMyDispatchPresence,
  getMyProvider,
  updateMyAvailability,
  updateMyLiveLocation,
} from "../services/providers";

const mockNavigate = vi.fn();
const mockTranslate = (key) => key;

vi.mock('../features/mission-tracking/AgentCoordinationPanel', () => { const __m = (() => () => null)(); return { ...__m, default: __m }; });
vi.mock(
  "react-router-dom",
  () => ({
    Link: ({ children, to }) => <a href={to}>{children}</a>,
    useNavigate: () => mockNavigate,
  }),
  { virtual: true },
);

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: mockTranslate }),
}));

vi.mock("../services/auth", () => { const __m = (() => ({ me: vi.fn() }))(); return { ...__m, default: __m }; });
vi.mock("../services/missions", () => ({
  acceptMission: vi.fn(),
  declineMission: vi.fn(),
  getMyMissions: vi.fn(),
}));
vi.mock("../utils/role", () => ({ normalizeRole: (role) => role }));
vi.mock("../services/providers", () => ({
  getMyDispatchPresence: vi.fn(),
  getMyProvider: vi.fn(),
  updateMyAvailability: vi.fn(),
  updateMyLiveLocation: vi.fn(),
}));

describe("MyMissionsPage - disponibilité réseau faible", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    me.mockResolvedValue({ user: { id: 7, role: "provider" } });
    getMyProvider.mockResolvedValue({ id: 4, availabilityStatus: "offline" });
    getMyDispatchPresence.mockResolvedValue({
      eligibleVehicles: [
        { id: 12, brand: "TVS", model: "Neo", plateNumber: "MOTO-12" },
      ],
      liveLocation: null,
    });
    getMyMissions.mockResolvedValue({ missions: [] });
    updateMyAvailability.mockResolvedValue({
      id: 4,
      availabilityStatus: "available",
    });
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: {
        getCurrentPosition: (_success, error) => error({ code: 1 }),
      },
    });
  });

  test("un refus GPS ne bloque pas le passage disponible", async () => {
    render(<ProviderAvailabilityPanel />);

    await userEvent.click(
      await screen.findByRole("button", {
        name: "fieldWorkspace.goAvailable",
      }),
    );

    await waitFor(() =>
      expect(updateMyAvailability).toHaveBeenCalledWith("available", 12),
    );
    expect(updateMyLiveLocation).not.toHaveBeenCalled();
    expect(
      screen.queryByText("myMissionsPage.errors.geolocationError"),
    ).not.toBeInTheDocument();
  });

  test('the specialized list reads its work without loading a second availability profile', async () => {
    getMyMissions.mockResolvedValue({ missions: [{ id: 61, title: 'Travail accessible', missionStatus: 'IN_PROGRESS' }] });
    render(<MyMissionsPage workspace user={{ id: 7, role: 'provider' }} />);
    expect(await screen.findByRole('link', { name: 'workspace.continueWork' })).toHaveAttribute('href', '/missions/61/track');
    expect(getMyProvider).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'fieldWorkspace.goAvailable' })).not.toBeInTheDocument();
    expect(mockNavigate).not.toHaveBeenCalled(); expect(me).not.toHaveBeenCalled();
  });

  test('an agent supervises a pending provider offer without seeing acceptance actions', async () => {
    getMyMissions.mockResolvedValue({ missions: [{ id: 31, title: 'Course à superviser', missionStatus: 'ASSIGNED', acceptanceDeadlineAt: '2099-01-01T12:00:00Z', tradeCategory: { slug: 'mobilite' } }] });
    render(<MyMissionsPage user={{ id: 7, role: 'agent' }} />);
    expect(await screen.findByRole('heading', { name: 'roleViews.supervised' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'taxiRides.accept' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'taxiRides.decline' })).not.toBeInTheDocument();
    expect(await screen.findByRole('link', { name: 'roleViews.supervise' })).toHaveAttribute('href', '/missions/31/track');
  });

  test("le chauffeur accepte une course en une action depuis sa liste", async () => {
    acceptMission.mockResolvedValue({ id: 31 });
    declineMission.mockResolvedValue({ id: 31 });
    getMyMissions.mockResolvedValue({
      missions: [
        {
          id: 31,
          title: "Course Teranga Taxi",
          missionStatus: "ASSIGNED",
          acceptanceDeadlineAt: "2030-01-01T12:00:00.000Z",
          requestedVehicleType: "motorcycle",
          pickupAddress: "Badalabougou",
          address: "Hippodrome",
          tradeCategory: { name: "Mobilité", slug: "mobilite" },
          client: { firstName: "Awa", phone: "+22370000000" },
        },
      ],
    });

    render(<MyMissionsPage mobilityOnly />);

    await userEvent.click(
      await screen.findByRole("button", { name: "taxiRides.accept" }),
    );

    await waitFor(() => expect(acceptMission).toHaveBeenCalledWith(31));
    expect(mockNavigate).toHaveBeenCalledWith("/courses/31");
    expect(getMyMissions).toHaveBeenCalledWith({
      tradeCategorySlug: "mobilite",
      limit: 100,
      view: 'active', offset: 0,
    });
  });

  test("actualise automatiquement les offres quand le chauffeur revient sur l'écran", async () => {
    render(<MyMissionsPage mobilityOnly />);

    await waitFor(() => expect(getMyMissions).toHaveBeenCalledTimes(1));
    await act(async () => {
      window.dispatchEvent(new Event("focus"));
    });
    await waitFor(() => expect(getMyMissions).toHaveBeenCalledTimes(2));
  });

  test("le livreur accepte une livraison en une action depuis sa liste", async () => {
    acceptMission.mockResolvedValue({ id: 48 });
    getMyMissions.mockResolvedValue({
      missions: [
        {
          id: 48,
          title: "Livraison de colis",
          missionStatus: "ASSIGNED",
          acceptanceDeadlineAt: "2030-01-01T12:00:00.000Z",
          pickupAddress: "Sogoniko",
          address: "Hamdallaye",
          tradeCategory: { name: "Livraison", slug: "livraison" },
          client: { firstName: "Awa", phone: "+22370000000" },
        },
      ],
    });

    render(<MyMissionsPage deliveryOnly />);

    await userEvent.click(
      await screen.findByRole("button", { name: "deliveryOrders.accept" })
    );

    await waitFor(() => expect(acceptMission).toHaveBeenCalledWith(48));
    expect(mockNavigate).toHaveBeenCalledWith("/livraisons/48");
    expect(getMyMissions).toHaveBeenCalledWith({
      tradeCategorySlug: "livraison",
      limit: 100,
      view: 'active', offset: 0,
    });
  });

  test("le prestataire voit ses autres services sans Taxi ni Livraison", async () => {
    getMyMissions.mockResolvedValue({
      missions: [
        {
          id: 61,
          title: "Reparer une fuite",
          missionStatus: "ASSIGNED",
          tradeCategory: { name: "Plomberie", slug: "plomberie" },
        },
        {
          id: 62,
          title: "Livrer un colis",
          missionStatus: "ASSIGNED",
          tradeCategory: { name: "Livraison", slug: "livraison" },
        },
      ],
    });

    render(<MyMissionsPage serviceOnly />);

    expect(await screen.findByText("Reparer une fuite")).toBeInTheDocument();
    expect(screen.queryByText("Livrer un colis")).not.toBeInTheDocument();
    expect(getMyMissions).toHaveBeenCalledWith({ limit: 100, view: 'active', offset: 0, excludeTradeCategorySlug: 'mobilite,livraison' });
  });
});
