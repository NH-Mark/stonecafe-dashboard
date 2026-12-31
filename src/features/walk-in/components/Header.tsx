"use client";

import {
    Search,
    Percent,
    MessageSquare,
    LayoutDashboard,
    Plus,
    ArrowLeft,
    RefreshCw,
    List,
    ShoppingCart,
    ArrowRightLeft,
    Home,
    MapPin,
    XCircle,
} from "lucide-react";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";

import {
    useEffect,
    useMemo,
    useRef,
    useState,
} from "react";
import Cookies from "js-cookie";
import { useRouter } from "next/navigation";

import {
    DiscountDialog,
} from "./discount/DiscountDialog";

import {
    OrderNoteDialog,
} from "./order/OrderNoteDialog";

import {
    useMenuSearch,
} from "../store/useMenuSearch";

import {
    useOrderStore,
} from "../store/useOrderStore";

import {
    closeDiningSession,
    DiningSession,
} from "../dining-session.service";

import {
    TablePaymentDialog,
} from "./payment/TablePaymentDialog";

import { toast } from "sonner";
import { TransferTableDialog } from "./session/TransferTableDialog";
import { getLocations, getLocationSelectors } from "@/features/locations/location.service";

interface HeaderProps {
    /*
    |--------------------------------------------------------------------------
    | Session mode
    |--------------------------------------------------------------------------
    */

    sessionMode?: boolean;

    /*
    |--------------------------------------------------------------------------
    | Dining session
    |--------------------------------------------------------------------------
    */

    session?: DiningSession | null;

    /*
    |--------------------------------------------------------------------------
    | Session total
    |--------------------------------------------------------------------------
    */

    sessionTotal?: number;

    /*
    |--------------------------------------------------------------------------
    | Refresh
    |--------------------------------------------------------------------------
    */

    refreshing?: boolean;

    onRefresh?: () => void;

    /*
    |--------------------------------------------------------------------------
    | Back
    |--------------------------------------------------------------------------
    */

    onBack?: () => void;

    /*
    |--------------------------------------------------------------------------
    | New order
    |--------------------------------------------------------------------------
    */

    onNewOrder?: () => void;

    /*
    |--------------------------------------------------------------------------
    | Open order
    |--------------------------------------------------------------------------
    |
    | Used by the responsive tablet/mobile footer.
    |
    */

    onOpenOrder?: () => void;

    /*
    |--------------------------------------------------------------------------
    | Open categories
    |--------------------------------------------------------------------------
    */

    onOpenCategories?: () => void;

    /*
    |--------------------------------------------------------------------------
    | Payment success
    |--------------------------------------------------------------------------
    */

    onPaymentSuccess?: (
        paidOrderIds: string[],
        sessionClosed: boolean
    ) => void;

    onSessionClosed?: () => void;
}

export function Header({
    sessionMode = false,
    session = null,
    sessionTotal = 0,
    refreshing = false,
    onRefresh,
    onBack,
    onNewOrder,
    onOpenOrder,
    onOpenCategories,
    onPaymentSuccess,
    onSessionClosed,
}: HeaderProps) {
    const router = useRouter();

    const [locationName, setLocationName] = useState("");

    useEffect(() => {
        async function loadActiveLocation() {
            try {
                const activeLocationId = Number(
                    Cookies.get("active_location_id")
                );

                if (!activeLocationId || !Number.isFinite(activeLocationId)) {
                    setLocationName("");
                    return;
                }

                const locations = await getLocationSelectors();

                const activeLocation = locations.find(
                    (location) =>
                        Number(location.id) === activeLocationId
                );

                setLocationName(activeLocation?.name ?? "");
            } catch (error) {
                console.error("Failed to load active location:", error);
                setLocationName("");
            }
        }

        loadActiveLocation();
    }, []);

    /*
    |--------------------------------------------------------------------------
    | Dialog state
    |--------------------------------------------------------------------------
    */

    const [
        transferTableOpen,
        setTransferTableOpen,
    ] = useState(false);

    const [
        noteOpen,
        setNoteOpen,
    ] = useState(false);

    const [
        discountOpen,
        setDiscountOpen,
    ] = useState(false);

    const [
        tablePaymentOpen,
        setTablePaymentOpen,
    ] = useState(false);
    const [closeSessionOpen, setCloseSessionOpen] = useState(false);
    const [closingSession, setClosingSession] = useState(false);

    /*
    |--------------------------------------------------------------------------
    | Zustand
    |--------------------------------------------------------------------------
    |
    | IMPORTANT:
    |
    | Subscribe to the complete orders object.
    |
    | This keeps Header synchronized when OrderCart changes:
    |
    |     confirmed -> completed
    |
    */

    const orders =
        useOrderStore(
            state =>
                state.orders
        );

    const clear =
        useOrderStore(
            state =>
                state.clear
        );

    const activeOrderId =
        useOrderStore(
            state =>
                state.activeOrderId
        );

    const activeOrder =
        useOrderStore(
            state =>
                activeOrderId
                    ? state.orders[
                    activeOrderId
                    ]
                    : undefined
        );

    /*
    |--------------------------------------------------------------------------
    | Unsaved items in active order
    |--------------------------------------------------------------------------
    */

    const hasUnsavedItems =
        activeOrder?.cart.some(
            item =>
                !activeOrder.savedLineIds.includes(
                    item.lineId
                )
        ) ?? false;

    /*
    |--------------------------------------------------------------------------
    | Menu search
    |--------------------------------------------------------------------------
    */

    const search =
        useMenuSearch(
            state =>
                state.search
        );

    const setSearch =
        useMenuSearch(
            state =>
                state.setSearch
        );

    /*
    |--------------------------------------------------------------------------
    | Paid local order IDs
    |--------------------------------------------------------------------------
    |
    | These are orders which were paid individually from OrderCart.
    |
    | We use this list to override stale session.orders data.
    |
    */

    const locallyCompletedOrderIds =
        useMemo(() => {
            const completedIds =
                new Set<string>();

            Object.values(
                orders
            ).forEach(
                order => {
                    if (
                        order.status ===
                        "completed"
                    ) {
                        completedIds.add(
                            String(
                                order.id ??
                                ""
                            )
                        );
                    }
                }
            );

            return completedIds;
        }, [orders]);

    /*
    |--------------------------------------------------------------------------
    | Confirmed orders available for table payment
    |--------------------------------------------------------------------------
    |
    | IMPORTANT:
    |
    | Keep this logic separate from the unsaved-items check.
    |
    | This prevents the "old confirmed order listing" issue.
    |
    | A locally completed order is removed even if session.orders
    | still contains stale "confirmed" data.
    |
    */

    const confirmedSessionOrders =
        useMemo(() => {
            if (
                !session?.orders?.length
            ) {
                return [];
            }

            return session.orders.filter(
                sessionOrder => {
                    const orderId =
                        String(
                            sessionOrder.id
                        );

                    /*
                    |--------------------------------------------------------------
                    | First check local Zustand state.
                    |--------------------------------------------------------------
                    */

                    const localOrder =
                        orders[
                        orderId
                        ];

                    /*
                    |--------------------------------------------------------------
                    | Locally completed/cancelled orders must not
                    | be available for Pay Table.
                    |--------------------------------------------------------------
                    */

                    if (
                        localOrder?.status ===
                        "completed" ||
                        localOrder?.status ===
                        "cancelled"
                    ) {
                        return false;
                    }

                    /*
                    |--------------------------------------------------------------
                    | Explicit protection for locally completed IDs.
                    |--------------------------------------------------------------
                    */

                    if (
                        locallyCompletedOrderIds.has(
                            orderId
                        )
                    ) {
                        return false;
                    }

                    /*
                    |--------------------------------------------------------------
                    | Only backend-confirmed orders are payable.
                    |--------------------------------------------------------------
                    */

                    return (
                        sessionOrder.status ===
                        "confirmed"
                    );
                }
            );
        }, [
            session,
            orders,
            locallyCompletedOrderIds,
        ]);

    /*
    |--------------------------------------------------------------------------
    | UNSAVED ITEMS IN ANY ORDER OF THIS TABLE
    |--------------------------------------------------------------------------
    |
    | This is intentionally separate from confirmedSessionOrders.
    |
    | We DO NOT modify the confirmed-order filtering above.
    |
    | We only use this value when the user clicks "Pay Table".
    |
    */

    const hasUnsavedSessionItems =
        useMemo(() => {
            if (!session) {
                return false;
            }

            /*
            |----------------------------------------------------------------------
            | First check the active order.
            |----------------------------------------------------------------------
            |
            | This also catches a newly-created local order which may not
            | have been added to session.orders yet.
            |
            */

            if (hasUnsavedItems) {
                return true;
            }

            /*
            |----------------------------------------------------------------------
            | Build IDs of orders belonging to this dining session.
            |----------------------------------------------------------------------
            */

            const sessionOrderIds =
                new Set(
                    (session.orders ?? []).map(
                        sessionOrder =>
                            String(
                                sessionOrder.id
                            )
                    )
                );

            /*
            |----------------------------------------------------------------------
            | Check local Zustand orders belonging to this session.
            |----------------------------------------------------------------------
            |
            | We only inspect orders which are actually part of the current
            | dining session.
            |
            | This avoids an unrelated takeaway/POS order blocking Pay Table.
            |
            */

            return Object.values(
                orders
            ).some(
                localOrder => {
                    const localOrderId =
                        String(
                            localOrder.id ??
                            ""
                        );

                    if (
                        !sessionOrderIds.has(
                            localOrderId
                        )
                    ) {
                        return false;
                    }

                    return localOrder.cart.some(
                        item =>
                            !localOrder.savedLineIds.includes(
                                item.lineId
                            )
                    );
                }
            );
        }, [
            session,
            orders,
            hasUnsavedItems,
        ]);

    /*
    |--------------------------------------------------------------------------
    | Session available for TablePaymentDialog
    |--------------------------------------------------------------------------
    |
    | This prevents individually-paid orders from appearing in
    | TablePaymentDialog even if the parent has not refreshed
    | the dining session yet.
    |
    */

    const paymentSession =
        useMemo(() => {
            if (!session) {
                return null;
            }

            return {
                ...session,
                orders:
                    confirmedSessionOrders,
            };
        }, [
            session,
            confirmedSessionOrders,
        ]);

    /*
    |--------------------------------------------------------------------------
    | Pay Table availability
    |--------------------------------------------------------------------------
    */

    const hasConfirmedOrders =
        confirmedSessionOrders.length >
        0;


    /*
    |--------------------------------------------------------------------------
    | New order
    |--------------------------------------------------------------------------
    */

    function handleNewOrder() {
        /*
        |----------------------------------------------------------------------
        | Dining session
        |----------------------------------------------------------------------
        */

        if (sessionMode) {
            onNewOrder?.();
            return;
        }

        /*
        |----------------------------------------------------------------------
        | Normal POS
        |----------------------------------------------------------------------
        */
        window.location.reload();

        //  clear();

        // setSearch("");

        // onNewOrder?.();
    }

    /*
    |--------------------------------------------------------------------------
    | Open order
    |--------------------------------------------------------------------------
    */

    function handleOpenOrder() {
        if (onOpenOrder) {
            onOpenOrder();
            return;
        }

        /*
        |----------------------------------------------------------------------
        | Fallback
        |----------------------------------------------------------------------
        */

        if (activeOrderId) {
            return;
        }

        handleNewOrder();
    }

    /*
    |--------------------------------------------------------------------------
    | Open categories
    |--------------------------------------------------------------------------
    */

    function handleOpenCategories() {
        onOpenCategories?.();
    }

    /*
    |--------------------------------------------------------------------------
    | Back
    |--------------------------------------------------------------------------
    */

    function handleBack() {
        if (onBack) {
            onBack();
            return;
        }

        router.push(
            "/walk-in/tables"
        );
    }

    /*
    |--------------------------------------------------------------------------
    | Session display
    |--------------------------------------------------------------------------
    */

    const sessionName =
        session?.table?.name ??
        "Dining Session";

    /*
    |--------------------------------------------------------------------------
    | Open Table Payment
    |--------------------------------------------------------------------------
    |
    | IMPORTANT:
    |
    | Confirmed-order filtering is NOT changed here.
    |
    | We simply add a warning if any order in this table/session
    | still contains unsaved items.
    |
    */

    function handleOpenTablePayment() {
        /*
        |----------------------------------------------------------------------
        | No session
        |----------------------------------------------------------------------
        */

        if (!session) {
            return;
        }

        /*
        |----------------------------------------------------------------------
        | No confirmed orders
        |----------------------------------------------------------------------
        */

        if (!hasConfirmedOrders) {
            return;
        }

        /*
        |----------------------------------------------------------------------
        | UNSAVED ITEMS WARNING
        |----------------------------------------------------------------------
        |
        | Do not open table payment until all new items have been
        | sent to the kitchen.
        |
        */

        if (hasUnsavedSessionItems) {
            toast.warning(
                "Please send all new items to the kitchen before paying the table."
            );

            return;
        }

        /*
        |----------------------------------------------------------------------
        | Everything is ready
        |----------------------------------------------------------------------
        */

        setTablePaymentOpen(
            true
        );
    }

    function handleOpenCloseSession() {
        if (hasUnsavedItemsForClose()) {
            toast.warning("Please save or remove all unsaved items before closing the session.");
            return;
        }

        setCloseSessionOpen(true);
    }

    async function handleCloseSession() {
        if (!session || closingSession) return;

        if (hasUnsavedItemsForClose()) {
            toast.warning("Please save or remove all unsaved items before closing the session.");
            return;
        }

        setClosingSession(true);
        try {
            await closeDiningSession(Number(session.id));
            setCloseSessionOpen(false);
            toast.success("Dining session closed.");
            onSessionClosed?.();
        } catch (error) {
            console.error("Failed to close dining session:", error);
            const message = typeof error === "object" && error !== null &&
                "message" in error && typeof error.message === "string"
                ? error.message
                : "Unable to close dining session.";
            toast.error(message);
        } finally {
            setClosingSession(false);
        }
    }

    function hasUnsavedItemsForClose() {
        return hasUnsavedSessionItems || Object.values(orders).some(order =>
            String(order.id).startsWith("new-") &&
            order.cart.some(item => !order.savedLineIds.includes(item.lineId))
        );
    }

    // Session mode has too many actions to show labels on tablet landscape.
    const actionLabelClass = sessionMode ? "hidden 2xl:inline" : "";
    const actionIconClass = sessionMode ? "h-4 w-4 2xl:mr-2" : "mr-2 h-4 w-4";

    return (
        <>
            <header
                className="
                    relative
                    z-30
                    shrink-0
                    border-b
                    bg-white
                "
            >
                {/* ========================================================= */}
                {/* MAIN HEADER                                                */}
                {/* ========================================================= */}

                <div
                    className="
        flex
        w-full
        flex-col
        gap-3
        px-2
        py-3

        sm:px-3

        md:h-16
        md:flex-row
        md:items-center
        md:gap-3
        md:px-4
        md:py-3

        lg:px-6
    "
                >
                    {/* HOME */}
                    {!sessionMode && (
                        <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            onClick={() => router.push("/dashboard")}
                            aria-label="Go to dashboard"
                            title="Dashboard"
                            className="
                h-10
                w-10
                shrink-0
                rounded-xl
                border-[#ded9d3]
                bg-white
                text-[#40332a]
                shadow-none
                hover:bg-[#faf9f7]
            "
                        >
                            <Home className="h-5 w-5" />
                        </Button>
                    )}

                    {/* LEFT / TITLE */}
                    <div
                        className="
            flex
            min-w-0
            shrink-0
            items-center
            gap-3
        "
                    >
                        {sessionMode && (
                            <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                className="
                    h-9
                    w-9
                    shrink-0
                    rounded-xl
                "
                                onClick={handleBack}
                            >
                                <ArrowLeft className="h-4 w-4" />
                            </Button>
                        )}

                        <div className="min-w-0">
                            <h1
                                className="
                    truncate
                    text-lg
                    font-bold
                    text-[#2f2924]
                    lg:text-xl
                "
                            >
                                <span className="hidden sm:inline">
                                    Walk-In POS
                                </span>

                                <span className="sm:hidden">
                                    POS
                                </span>
                            </h1>

                            <p
                                className="
                    truncate
                    text-xs
                    text-[#81786f]
                    lg:text-sm
                "
                            >
                                {sessionMode
                                    ? sessionName
                                    : "New Order"}
                            </p>
                        </div>
                    </div>
                    {/* ACTIVE LOCATION */}
                        {/* {locationName && (
                            <div className="flex items-center gap-2 rounded-lg bg-[#a57653]/10 px-3 py-2 text-sm text-[#40332a]">
                                <MapPin size={16} className="shrink-0 text-[#a57653]" />

                                <span className="font-medium">
                                    {locationName}
                                </span>
                            </div>
                        )}       */}
                    {/* SESSION INFO */}
                    {sessionMode && (
                        <div
                            className="
                hidden
                shrink-0
                items-center
                gap-4
                lg:flex
            "
                        >
                            <div className="h-8 w-px bg-[#e5e2dd]" />

                            <div>
                                <p className="text-[10px] uppercase tracking-wide text-[#81786f]">
                                    Session
                                </p>

                                <p className="text-sm font-semibold text-[#40332a]">
                                    #{session?.id}
                                </p>
                            </div>

                            <div>
                                <p className="text-[10px] uppercase tracking-wide text-[#81786f]">
                                    Total
                                </p>

                                <p className="text-sm font-bold text-[#40332a]">
                                    {Number(sessionTotal).toFixed(2)} QAR
                                </p>
                            </div>
                        </div>
                    )}

                    {/* SEARCH */}
                    <div
                        className="
            relative
            w-full
            min-w-0

            md:flex-1
            md:max-w-xl
            lg:mx-auto
        "
                    >
                        <Search
                            className="
                absolute
                left-3
                top-3
                h-4
                w-4
                text-muted-foreground
            "
                        />

                        <Input
                            id="walkin-menu-search"
                            value={search}
                            onChange={event =>
                                setSearch(event.target.value)
                            }
                            placeholder="Search menu..."
                            className="
                h-11
                w-full
                rounded-xl
                pl-9
            "
                        />
                    </div>

                    {/* ===================================================== */}
                    {/* DESKTOP / HEADER ACTIONS                               */}
                    {/* ===================================================== */}

                    <div
                        className="
                            hidden
                            items-center
                            justify-end
                            gap-2
                            lg:flex
                        "
                    >
                        {/* DISCOUNT */}

                        <Button
                            type="button"
                            variant="outline"
                            disabled={
                                !activeOrderId
                            }
                            onClick={() =>
                                setDiscountOpen(
                                    true
                                )
                            }
                            aria-label="Discount"
                            title="Discount"
                        >
                            <Percent className={actionIconClass} />

                            <span className={actionLabelClass}>Discount</span>
                        </Button>

                        {/* NOTE */}

                        <Button
                            type="button"
                            variant="outline"
                            disabled={
                                !activeOrderId
                            }
                            onClick={() =>
                                setNoteOpen(
                                    true
                                )
                            }
                            aria-label="Note"
                            title="Note"
                        >
                            <MessageSquare className={actionIconClass} />

                            <span className={actionLabelClass}>Note</span>
                        </Button>

                        {/* PAY TABLE */}

                        {sessionMode && (
                            <Button
                                type="button"
                                variant="default"
                                className="
                                    rounded-lg
                                    bg-green-800
                                "
                                disabled={
                                    !session ||
                                    !hasConfirmedOrders
                                }
                                onClick={
                                    handleOpenTablePayment
                                }
                            >
                                Pay Table
                            </Button>
                        )}
                        {/* TRANSFER TABLE */}

                        {sessionMode && (
                            <Button type="button" variant="outline" disabled={!session}
                                onClick={handleOpenCloseSession}
                                aria-label="Close session" title="Close session">
                                <XCircle className={actionIconClass} />
                                <span className={actionLabelClass}>Close Session</span>
                            </Button>
                        )}

                        {sessionMode && (
                            <Button
                                type="button"
                                variant="outline"
                                className="
                                        rounded-lg
                                    "
                                disabled={
                                    !session
                                }
                                onClick={() =>
                                    setTransferTableOpen(
                                        true
                                    )
                                }
                                aria-label="Transfer table"
                                title="Transfer table"
                            >
                                <ArrowRightLeft className={actionIconClass} />

                                <span className={actionLabelClass}>Transfer Table</span>
                            </Button>
                        )}

                        {/* REFRESH */}

                        {sessionMode && (
                            <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                className="
                                    rounded-xl
                                "
                                disabled={
                                    refreshing
                                }
                                onClick={
                                    onRefresh
                                }
                            >
                                <RefreshCw
                                    className={`h-4 w-4 ${refreshing
                                        ? "animate-spin"
                                        : ""
                                        }`}
                                />
                            </Button>
                        )}

                        {/* NEW ORDER */}

                        <Button
                            type="button"
                            onClick={
                                handleNewOrder
                            }
                            aria-label="New order"
                            title="New order"
                        >
                            <Plus className={actionIconClass} />

                            <span className={actionLabelClass}>New Order</span>
                        </Button>

                        {/* DASHBOARD */}

                        {!sessionMode && (
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() =>
                                    router.push(
                                        "/dashboard"
                                    )
                                }
                            >
                                <LayoutDashboard
                                    className="
                                        mr-2
                                        h-4
                                        w-4
                                    "
                                />

                                Dashboard
                            </Button>
                        )}
                    </div>

                    {/* ===================================================== */}
                    {/* PHONE ACTIONS                                           */}
                    {/* ===================================================== */}

                    <div
                        className="
                            flex
                            items-center
                            justify-end
                            gap-2

                            lg:hidden
                        "
                    >
                        {/* Discount */}

                        <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            className="
                                h-10
                                w-10
                                rounded-xl
                            "
                            disabled={
                                !activeOrderId
                            }
                            onClick={() =>
                                setDiscountOpen(
                                    true
                                )
                            }
                        >
                            <Percent
                                className="
                                    h-5
                                    w-5
                                "
                            />
                        </Button>

                        {/* Note */}

                        <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            className="
                                h-10
                                w-10
                                rounded-xl
                            "
                            disabled={
                                !activeOrderId ||
                                !hasUnsavedItems
                            }
                            onClick={() =>
                                setNoteOpen(
                                    true
                                )
                            }
                        >
                            <MessageSquare
                                className="
                                    h-5
                                    w-5
                                "
                            />
                        </Button>

                        {/* Pay table */}

                        {sessionMode && (
                            <Button
                                type="button"
                                size="icon"
                                className="
                                    h-10
                                    w-10
                                    rounded-xl
                                "
                                disabled={
                                    !session ||
                                    !hasConfirmedOrders
                                }
                                onClick={
                                    handleOpenTablePayment
                                }
                            >
                                <span className="text-[10px] font-bold">
                                    PAY
                                </span>
                            </Button>
                        )}
                        {/* Transfer table */}

                        {sessionMode && (
                            <Button type="button" variant="outline" size="icon"
                                className="h-10 w-10 rounded-xl" disabled={!session}
                                onClick={handleOpenCloseSession}
                                aria-label="Close session" title="Close session">
                                <XCircle className="h-4 w-4" />
                            </Button>
                        )}

                        {sessionMode && (
                            <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                className="
                                    h-10
                                    w-10
                                    rounded-xl
                                "
                                disabled={
                                    !session
                                }
                                onClick={() =>
                                    setTransferTableOpen(
                                        true
                                    )
                                }
                            >
                                <ArrowRightLeft
                                    className="
                                        h-4
                                        w-4
                                    "
                                />
                            </Button>
                        )}

                        {/* Refresh */}

                        {sessionMode && (
                            <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                className="
                                    h-10
                                    w-10
                                    rounded-xl
                                "
                                disabled={
                                    refreshing
                                }
                                onClick={
                                    onRefresh
                                }
                            >
                                <RefreshCw
                                    className={`h-4 w-4 ${refreshing
                                        ? "animate-spin"
                                        : ""
                                        }`}
                                />
                            </Button>
                        )}
                        {!sessionMode && (
                            <>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="icon"
                                    className="h-10 w-10 rounded-xl"
                                    onClick={handleNewOrder}
                                    aria-label="Create new order"
                                    title="New Order"
                                >
                                    <Plus className="h-4 w-4" />
                                </Button>
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() =>
                                        router.push(
                                            "/dashboard"
                                        )
                                    }
                                    size="icon"
                                    className="h-10 w-10 rounded-xl"
                                    aria-label="Go to dashboard"
                                    title="Dashboard"
                                >
                                    <LayoutDashboard
                                        className="h-4 w-4"
                                    />
                                </Button>

                                
                            </>
                        )}
                    </div>
                </div>

                {/* ========================================================= */}
                {/* TABLET / IPAD FOOTER                                      */}
                {/* ========================================================= */}

                {/* ========================================================= */}
                {/* TABLET / IPAD FOOTER                                      */}
                {/* ========================================================= */}



                {/* ========================================================= */}
                {/* TABLE PAYMENT                                             */}
                {/* ========================================================= */}

                <AlertDialog open={closeSessionOpen} onOpenChange={open => {
                    if (!closingSession) setCloseSessionOpen(open);
                }}>
                    <AlertDialogContent>
                        <AlertDialogHeader>
                            <AlertDialogTitle>Close this table session?</AlertDialogTitle>
                            <AlertDialogDescription>
                                The session will close only if all non-cancelled orders are paid.
                            </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                            <AlertDialogCancel disabled={closingSession}>Cancel</AlertDialogCancel>
                            <AlertDialogAction disabled={closingSession} onClick={() => void handleCloseSession()}>
                                {closingSession ? "Closing..." : "Close Session"}
                            </AlertDialogAction>
                        </AlertDialogFooter>
                    </AlertDialogContent>
                </AlertDialog>

                {sessionMode &&
                    paymentSession &&
                    hasConfirmedOrders && (
                        <TablePaymentDialog
                            open={
                                tablePaymentOpen
                            }
                            onClose={() =>
                                setTablePaymentOpen(
                                    false
                                )
                            }
                            session={
                                paymentSession
                            }
                            onPaymentSuccess={
                                onPaymentSuccess
                            }
                        />
                    )}

                {/* ========================================================= */}
                {/* TRANSFER TABLE                                            */}
                {/* ========================================================= */}

                {sessionMode && (
                    <TransferTableDialog
                        open={
                            transferTableOpen
                        }
                        onClose={() =>
                            setTransferTableOpen(
                                false
                            )
                        }
                        currentTableId={
                            session?.table?.id
                        }
                        currentTableName={
                            session?.table?.name
                        }
                        sessionId={
                            session?.id
                        }
                        onTransferred={
                            table => {
                                toast.success(
                                    `Table transferred to ${table.name}.`
                                );

                                setTransferTableOpen(
                                    false
                                );

                                onRefresh?.();
                            }
                        }
                    />
                )}

                {/* ========================================================= */}
                {/* ORDER NOTE / DISCOUNT                                      */}
                {/* ========================================================= */}

                {activeOrderId && (
                    <>
                        <OrderNoteDialog
                            open={
                                noteOpen
                            }
                            onClose={() =>
                                setNoteOpen(
                                    false
                                )
                            }
                        />

                        <DiscountDialog
                            open={
                                discountOpen
                            }
                            onClose={() =>
                                setDiscountOpen(
                                    false
                                )
                            }
                            type="order"

                        />
                    </>
                )}
            </header>
        </>
    );
}