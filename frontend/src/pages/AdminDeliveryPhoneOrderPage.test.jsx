import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import AdminPhoneOrderPage from "./AdminPhoneOrderPage";
import { getTradeCategories } from "../services/missionRequests";
import { createPhoneOrder } from "../services/missions";

vi.mock(
  "react-router-dom",
  () => ({
    Link: ({ children, to, ...props }) => (
      <a href={to} {...props}>
        {children}
      </a>
    ),
    useLocation: () => ({ pathname: "/admin/phone-orders" }),
    useSearchParams: () => [new URLSearchParams("category=livraison"), vi.fn()],
  }),
  { virtual: true }
);

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key) => key }),
}));

vi.mock("../contexts/GeoContext", () => ({
  useGeo: () => ({
    countryId: 1,
    countries: [],
    canSelect: false,
    setCountry: vi.fn(),
    loading: false,
  }),
}));

vi.mock("../services/missionRequests", () => ({
  getTradeCategories: vi.fn(),
}));

vi.mock("../services/missions", () => ({
  createPhoneOrder: vi.fn(),
  getTaxiDispatchQueue: vi.fn(),
}));

vi.mock("../features/mission-creation/CategoryPicker", () => { const __m = (() => () => (
  <div>category-picker</div>
))(); return { ...__m, default: __m }; });
vi.mock("../features/mission-creation/LocationAutocompleteInput", () => { const __m = (() => (props) => (
  <input
    aria-label={props.placeholder}
    value={props.value}
    onChange={(event) => props.onChange(event.target.value)}
  />
))(); return { ...__m, default: __m }; });
vi.mock("../features/mission-creation/MissionLocationMap", () => { const __m = (() => () => (
  <div>location-map</div>
))(); return { ...__m, default: __m }; });
vi.mock("../features/mobility/MobilityDispatchPanel", () => { const __m = (() => () => null)(); return { ...__m, default: __m }; });

describe("AdminPhoneOrderPage Delivery", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getTradeCategories.mockResolvedValue([
      { id: 4, slug: "livraison", name: "Livraison" },
    ]);
    createPhoneOrder.mockResolvedValue({ mission: { id: 91 } });
  });

  test("préselectionne la livraison et ne demande que le téléphone et les deux lieux", async () => {
    render(<AdminPhoneOrderPage />);

    expect(await screen.findByText("deliveryOrders.phoneOrderTitle")).toBeInTheDocument();
    expect(screen.queryByText("category-picker")).not.toBeInTheDocument();
    expect(screen.queryByText("location-map")).not.toBeInTheDocument();

    await userEvent.type(
      screen.getByPlaceholderText("adminPhoneOrder.phonePlaceholder"),
      "+22370000091"
    );
    await userEvent.type(
      screen.getByLabelText("missionCreation.location.pickupAddressPlaceholder"),
      "Sogoniko"
    );
    await userEvent.type(
      screen.getByLabelText("missionCreation.location.addressPlaceholder"),
      "Hamdallaye"
    );
    await userEvent.click(
      screen.getByRole("button", { name: "adminPhoneOrder.submitCta" })
    );

    await waitFor(() => expect(createPhoneOrder).toHaveBeenCalledTimes(1));
    expect(createPhoneOrder).toHaveBeenCalledWith(
      expect.objectContaining({
        phone: "+22370000091",
        requestKind: "trade_category",
        tradeCategoryId: 4,
        title: "deliveryOrders.phoneOrderDefaultTitle",
        pickupAddress: "Sogoniko",
        address: "Hamdallaye",
      })
    );
    expect(await screen.findByRole("link", { name: "adminPhoneOrder.success.assignCta" }))
      .toHaveAttribute("href", "/admin/livraisons");
  });
});
