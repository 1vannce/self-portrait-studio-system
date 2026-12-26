import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { submitPortalBookingAction } from "@/modules/booking/portal/portal.actions";
import PortalFlow from "@/modules/booking/portal/components/PortalFlow";

import { createPortalData } from "./portal.test-data";

const refresh = vi.fn();

vi.mock("next/navigation", () => ({
    useRouter: () => ({ refresh }),
}));

// The real action reaches the database, so it never loads here.
vi.mock("@/modules/booking/portal/portal.actions", () => ({
    submitPortalBookingAction: vi.fn(),
}));

// Vitest imports image files as plain strings, which next/image rejects.
vi.mock("next/image", () => ({
    default: ({ alt }: { alt: string }) => <span role="img" aria-label={alt} />,
}));

const submit = vi.mocked(submitPortalBookingAction);

/** The test data's "now" is Friday 18 December 2026, so this is tomorrow. */
const SATURDAY = "Saturday, December 19";

beforeEach(() => {
    vi.resetAllMocks();
    vi.spyOn(window, "scrollTo").mockImplementation(() => {});
});

function renderFlow(data = createPortalData()) {
    render(<PortalFlow initialData={data} token="link-token" />);
    return data;
}

function button(name: string | RegExp) {
    return screen.getByRole<HTMLButtonElement>("button", { name });
}

function click(name: string | RegExp) {
    fireEvent.click(button(name));
}

function type(label: RegExp, value: string) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function passLinkCheck() {
    fireEvent.click(screen.getByRole("checkbox", { name: /right studio/ }));
    click("Choose a session");
}

/** Link check, the default Solo/Duo package, then the calendar. */
function goToSchedule() {
    passLinkCheck();
    click("Continue");
}

function goToConfirm(startTime = "10:00 AM") {
    goToSchedule();
    click(SATURDAY);
    click(`${startTime}, open`);
    click("Continue");
}

/** Opens the last check dialog and presses its confirm button. */
function confirmBooking() {
    click("Confirm booking");
    fireEvent.click(
        within(screen.getByRole("dialog")).getByRole("button", {
            name: "Confirm booking",
        }),
    );
}

describe("link check", () => {
    it("waits for the customer to confirm it is them before starting", () => {
        renderFlow();

        expect(screen.getByRole("heading", { name: "Hi, Ana Reyes" })).toBeTruthy();
        expect(button("Choose a session").disabled).toBe(true);

        passLinkCheck();

        expect(
            screen.getByRole("heading", { name: "Choose your session" }),
        ).toBeTruthy();
    });
});

describe("package, day, and time", () => {
    it("carries the chosen package, day, and time to the confirm step", () => {
        renderFlow();
        passLinkCheck();
        fireEvent.click(screen.getByRole("radio", { name: /Squad/ }));
        click("Continue");

        expect(button("Continue").disabled).toBe(true);
        click(SATURDAY);
        expect(button("Continue").disabled).toBe(true);
        click("10:00 AM, open");
        click("Continue");

        expect(
            screen.getByRole("heading", { name: "Confirm booking" }),
        ).toBeTruthy();
        expect(screen.getByRole("heading", { name: SATURDAY })).toBeTruthy();
        expect(screen.getByText("10:00 AM to 10:30 AM")).toBeTruthy();
        expect(screen.getByText("30 minutes")).toBeTruthy();
        // Squad's price: on the summary card, the line item, and the total.
        expect(screen.getAllByText("₱1,000")).toHaveLength(3);
    });

    it("sends a quote-only package to Messenger instead of the calendar", () => {
        const data = renderFlow();
        passLinkCheck();
        fireEvent.click(screen.getByRole("radio", { name: /Custom Package/ }));

        const link = screen.getByRole("link", { name: /Message the studio/ });
        expect(link.getAttribute("href")).toBe(data.messengerUrl);
        expect(screen.queryByRole("button", { name: "Continue" })).toBeNull();
    });

    it("does not let a taken time be picked", () => {
        renderFlow(
            createPortalData([new Date("2026-12-19T10:00:00+08:00")]),
        );
        goToSchedule();
        click(SATURDAY);

        expect(button("10:00 AM, not open").disabled).toBe(true);
        expect(button("9:00 AM, open").disabled).toBe(false);
    });

    it("does not let a blocked day be picked", () => {
        renderFlow(createPortalData([], ["2026-12-19"]));
        goToSchedule();

        expect(button(`${SATURDAY}, fully booked`).disabled).toBe(true);
    });
});

describe("longer session", () => {
    it("adds the next hour and doubles the time and price", () => {
        renderFlow();
        goToSchedule();
        click(SATURDAY);
        click("9:00 AM, open");

        fireEvent.click(screen.getByRole("checkbox", { name: /Extend/ }));
        expect(screen.getByText("₱1,000")).toBeTruthy();
        click("Continue");

        expect(screen.getByText("9:00 AM to 9:30 AM")).toBeTruthy();
        expect(screen.getByText("30 minutes")).toBeTruthy();
        expect(screen.getByText("Add your email to continue")).toBeTruthy();
        type(/Email address/, "ana@example.com");
        expect(screen.getByText("Total ₱1,000")).toBeTruthy();
    });

    it("is not offered when the next hour is lunch", () => {
        renderFlow();
        goToSchedule();
        click(SATURDAY);
        click("11:00 AM, open");

        expect(button("11:00 AM, selected")).toBeTruthy();
        expect(screen.queryByRole("checkbox", { name: /Extend/ })).toBeNull();
    });
});

describe("guests and add-ons", () => {
    it("changes the total as extra guests and add-ons are picked", () => {
        renderFlow();
        goToConfirm();
        type(/Email address/, "ana@example.com");
        expect(screen.getByText("Total ₱500")).toBeTruthy();

        click("Add Adults");
        expect(screen.getByText("Total ₱650")).toBeTruthy();

        click(/All Session Raw Soft Copies/);
        expect(screen.getByText("Total ₱900")).toBeTruthy();

        click("Remove Adults");
        click(/All Session Raw Soft Copies/);
        expect(screen.getByText("Total ₱500")).toBeTruthy();
    });

    it("notes when an advance edit will arrive, only while it is picked", () => {
        const note = "Advance edits are emailed within 3 working days.";
        renderFlow();
        goToConfirm();

        click(/All Session Raw Soft Copies/);
        expect(screen.queryByText(note)).toBeNull();

        click(/^Advance Photo Edit/);
        expect(screen.getByText(note)).toBeTruthy();

        click(/^Advance Photo Edit/);
        expect(screen.queryByText(note)).toBeNull();
    });
});

describe("required contact fields", () => {
    it("keeps the booking closed until there is a name and a valid email", () => {
        renderFlow();
        goToConfirm();
        expect(button("Confirm booking").disabled).toBe(true);

        fireEvent.blur(screen.getByLabelText(/Email address/));
        expect(screen.getByText("Email address is required.")).toBeTruthy();

        type(/Email address/, "ana@example");
        expect(screen.getByText(/Enter a valid email address/)).toBeTruthy();
        expect(button("Confirm booking").disabled).toBe(true);

        type(/Email address/, "ana@example.com");
        expect(button("Confirm booking").disabled).toBe(false);

        type(/Full name/, "   ");
        expect(button("Confirm booking").disabled).toBe(true);
    });
});

describe("submitting", () => {
    it("sends the choices and shows the codes and the server's total", async () => {
        submit.mockResolvedValue({
            success: true,
            data: { codes: ["RES-ABC234", "RES-DEF567"], total: "1190.00" },
        });
        const data = renderFlow();
        passLinkCheck();
        fireEvent.click(screen.getByRole("radio", { name: /Squad/ }));
        click("Continue");
        click(SATURDAY);
        click("9:00 AM, open");
        fireEvent.click(screen.getByRole("checkbox", { name: /Extend/ }));
        click("Continue");
        type(/Email address/, " ana@example.com ");
        click("White");
        click("Add Pets");
        click(/All Session Raw Soft Copies/);
        type(/occasion/, "Birthday");

        click("Confirm booking");
        const dialog = within(screen.getByRole("dialog"));
        expect(dialog.getByText("Squad")).toBeTruthy();
        expect(dialog.getByText("ana@example.com")).toBeTruthy();
        expect(dialog.getByText("Dec 19, 9:00 AM to 10:00 AM")).toBeTruthy();
        // Two Squad hours (2,000) and the raw copies (250); one pet is free.
        expect(dialog.getByText("₱2,250")).toBeTruthy();
        fireEvent.click(
            dialog.getByRole("button", { name: "Confirm booking" }),
        );

        expect(
            await screen.findByRole("heading", { name: "You’re booked!" }),
        ).toBeTruthy();
        expect(screen.getByText("Booking codes")).toBeTruthy();
        expect(screen.getByText("RES-ABC234, RES-DEF567")).toBeTruthy();
        expect(screen.getByText("₱1,190")).toBeTruthy();

        const rawCopies = data.addons.find(
            (addon) => addon.name === "All Session Raw Soft Copies",
        );
        expect(submit).toHaveBeenCalledTimes(1);
        expect(submit).toHaveBeenCalledWith({
            token: "link-token",
            packageId: data.packages.find((pack) => pack.name === "Squad")?.id,
            date: "2026-12-19",
            startTime: "09:00",
            extended: true,
            name: "Ana Reyes",
            email: "ana@example.com",
            guests: { adults: 4, children: 0, toddlers: 0, pets: 1 },
            backdrops: ["Brown", "White"],
            occasion: "Birthday",
            addons: [{ addonId: rawCopies?.id, quantity: 1 }],
        });
    });

    it("counts add-ons that allow it and sends the quantity", async () => {
        submit.mockResolvedValue({
            success: true,
            data: { codes: ["RES-ABC234"], total: "620.00" },
        });
        const data = renderFlow();
        goToConfirm();
        type(/Email address/, "ana@example.com");

        // Raw copies are one per session, so they get no counter.
        click(/All Session Raw Soft Copies/);
        expect(
            screen.queryByRole("button", {
                name: "Add All Session Raw Soft Copies",
            }),
        ).toBeNull();
        click(/All Session Raw Soft Copies/);

        click(/^Extra Photo Print/);
        expect(button("Remove Extra Photo Print").disabled).toBe(true);
        click("Add Extra Photo Print");
        click("Add Extra Photo Print");
        expect(screen.getByText("Extra Photo Print × 3")).toBeTruthy();
        expect(screen.getByText("₱120")).toBeTruthy();

        confirmBooking();

        const print = data.addons.find(
            (addon) => addon.name === "Extra Photo Print",
        );
        await waitFor(() => expect(submit).toHaveBeenCalledTimes(1));
        expect(submit.mock.calls[0][0]).toMatchObject({
            addons: [{ addonId: print?.id, quantity: 3 }],
        });
    });

    it("clears a time someone else took and reloads availability", async () => {
        submit.mockResolvedValue({
            success: false,
            code: "CONFLICT",
            error: "That time was just taken.",
        });
        renderFlow();
        goToConfirm();
        type(/Email address/, "ana@example.com");

        confirmBooking();

        const alert = await screen.findByRole("alert");
        expect(alert.textContent).toBe("That time was just taken.");
        expect(refresh).toHaveBeenCalledTimes(1);

        click("Go back");
        await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
        click("Back");

        expect(
            button(SATURDAY).getAttribute("aria-pressed"),
        ).toBe("true");
        expect(button("10:00 AM, open").getAttribute("aria-pressed")).toBe(
            "false",
        );
        expect(button("Continue").disabled).toBe(true);
    });

    it("keeps the booking closed after a taken time is cleared", async () => {
        submit.mockResolvedValue({
            success: false,
            code: "CONFLICT",
            error: "That time was just taken.",
        });
        renderFlow();
        goToConfirm();
        type(/Email address/, "ana@example.com");

        confirmBooking();

        const alert = await screen.findByRole("alert");
        expect(alert.textContent).toBe("That time was just taken.");
        click("Go back");
        await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

        expect(button("Confirm booking").disabled).toBe(true);
        expect(
            screen.getByText("Go back and pick a time to continue"),
        ).toBeTruthy();

        // The missing time comes before the other hints.
        type(/Email address/, "");
        expect(
            screen.getByText("Go back and pick a time to continue"),
        ).toBeTruthy();
        expect(screen.queryByText("Add your email to continue")).toBeNull();
    });

    it("closes the dialog's confirm button after a taken time", async () => {
        submit.mockResolvedValue({
            success: false,
            code: "CONFLICT",
            error: "That time was just taken.",
        });
        renderFlow();
        goToConfirm();
        type(/Email address/, "ana@example.com");

        confirmBooking();

        const alert = await screen.findByRole("alert");
        const dialog = within(screen.getByRole("dialog"));
        const confirm = dialog.getByRole<HTMLButtonElement>("button", {
            name: "Confirm booking",
        });
        expect(confirm.disabled).toBe(true);
        fireEvent.click(confirm);

        expect(alert.textContent).toBe("That time was just taken.");
        expect(submit).toHaveBeenCalledTimes(1);
        expect(
            dialog.getByRole<HTMLButtonElement>("button", { name: "Go back" })
                .disabled,
        ).toBe(false);
    });

    it("stays on the page with the draft kept after another error", async () => {
        submit.mockResolvedValue({
            success: false,
            code: "VALIDATION_ERROR",
            error: "Check your booking details.",
        });
        renderFlow();
        goToConfirm();
        type(/Email address/, "ana@example.com");
        click("Add Adults");

        confirmBooking();

        const alert = await screen.findByRole("alert");
        expect(alert.textContent).toBe("Check your booking details.");
        expect(refresh).not.toHaveBeenCalled();

        click("Go back");
        await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

        expect(
            screen.getByRole("heading", { name: "Confirm booking" }),
        ).toBeTruthy();
        expect(screen.getByText("10:00 AM to 10:15 AM")).toBeTruthy();
        expect(screen.getByDisplayValue("ana@example.com")).toBeTruthy();
        expect(screen.getByText("Total ₱650")).toBeTruthy();
    });

    it("warns against retrying when the connection drops", async () => {
        submit.mockRejectedValue(new Error("network"));
        renderFlow();
        goToConfirm();
        type(/Email address/, "ana@example.com");

        confirmBooking();

        const alert = await screen.findByRole("alert");
        expect(alert.textContent).toContain("It may have gone through");
        expect(alert.textContent).toContain(
            "message us on Messenger before trying again",
        );
    });

    it("sends one booking while the first is still pending", () => {
        submit.mockReturnValue(new Promise(() => {}));
        renderFlow();
        goToConfirm();
        type(/Email address/, "ana@example.com");

        confirmBooking();
        const dialog = within(screen.getByRole("dialog"));
        const pending = dialog.getByRole<HTMLButtonElement>("button", {
            name: /Confirming/,
        });
        fireEvent.click(pending);

        expect(submit).toHaveBeenCalledTimes(1);
        expect(pending.disabled).toBe(true);
        expect(
            dialog.getByRole<HTMLButtonElement>("button", { name: "Go back" })
                .disabled,
        ).toBe(true);
    });
});
