
"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { OrderItem } from "./OrderItem";
import { CheckoutDialog } from "./payment/CheckoutDialog";
import Cookies from "js-cookie";
import { useOrderStore } from "../store/useOrderStore";

import {
    getDiscountAmount,
    getGrossLineTotal,
    getItemPrice,
} from "../utils/cart-price";
import {
    getRoundedDiscountBreakdown,
    getRoundedOrderTotal,
} from "../config/auto-order-discount";

import { Separator } from "@base-ui/react";

import {
    addItemsToOrder,
    cancelConfirmedOrder,
    createOrder,
    updateOrder,
} from "../order.service";

import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { useOrderMutation } from "../hooks/useOrderMutation";
import { CancelOrderDialog } from "./CancelOrderDialog";

interface OrderCartProps {
    orderId?: string;

    activeOrderNo?: string;

    /**
     * Only used for dine-in orders.
     */
    sessionId?: number;

    /**
     * Called whenever a real backend order ID
     * or a new local order ID is available.
     *
     * orderNo is returned when the backend
     * creates the order.
     */
    onOrderSaved?: (
        orderId: string,
        orderNo?: string | null
    ) => void;

    /**
     * Cart mode.
     */
    mode?: "dine-in" | "takeaway";
    onOrderCancelled?: (orderId: string) => void;
    
}

export function OrderCart({
    orderId,
    activeOrderNo,
    sessionId,
    onOrderSaved,
    mode = "dine-in",
    onOrderCancelled
}: OrderCartProps) {
    const [checkoutOpen, setCheckoutOpen] =
        useState(false);

    const [saving, setSaving] =
        useState(false);

    const [cancelDialogOpen, setCancelDialogOpen] =
        useState(false);

    const [orderType, setOrderType] = useState<
        "takeaway" | "delivery"
    >("takeaway");

    const [compactDetailsOpen, setCompactDetailsOpen] =
        useState(false);

    /*
    |--------------------------------------------------------------------------
    | Track lines saved during this component lifecycle
    |--------------------------------------------------------------------------
    */

    const [
        locallySavedLineIds,
        setLocallySavedLineIds,
    ] = useState<string[]>([]);

    /*
    |--------------------------------------------------------------------------
    | Zustand
    |--------------------------------------------------------------------------
    */

    const order =
        useOrderStore(
            state =>
                orderId
                    ? state.orders[orderId]
                    : undefined
        );

    const replaceOrderId =
        useOrderStore(
            state =>
                state.replaceOrderId
        );

    const setActiveOrderNo =
        useOrderStore(
            state =>
                state.setActiveOrderNo
        );

    const markItemsSaved =
        useOrderStore(
            state =>
                state.markItemsSaved
        );

    const updateOrderStatus =
        useOrderStore(
            state =>
                state.updateOrderStatus
        );

    const clearSession =
        useOrderStore(
            state =>
                state.clearSession
        );

    const createNewOrder =
        useOrderStore(
            state =>
                state.createNewOrder
        );

    const router = useRouter();

    /*
    |--------------------------------------------------------------------------
    | Order not initialized
    |--------------------------------------------------------------------------
    */

    if (!order) {
        return (
            <div
                className="
                    flex
                    h-full
                    items-center
                    justify-center
                    p-6
                    text-center
                "
            >
                <div>
                    <p
                        className="
                            text-sm
                            font-semibold
                        "
                    >
                        Order not initialized
                    </p>

                    <p
                        className="
                            mt-1
                            text-xs
                            text-muted-foreground
                        "
                    >
                        Select or create an order.
                    </p>
                </div>
            </div>
        );
    }

    /*
    |--------------------------------------------------------------------------
    | Order data
    |--------------------------------------------------------------------------
    */

    const {
        cart,
        orderDiscount,
        orderNote,
        status,
        savedLineIds,
    } = order;

    /*
    |--------------------------------------------------------------------------
    | Saved line IDs
    |--------------------------------------------------------------------------
    */

    // const allSavedLineIds =
    //     new Set([
    //         ...savedLineIds,
    //         ...locallySavedLineIds,
    //     ]);

    // /*
    // |--------------------------------------------------------------------------
    // | Unsaved items
    // |--------------------------------------------------------------------------
    // */

    // const unsavedItems =
    //     cart.filter(
    //         item =>
    //             !allSavedLineIds.has(
    //                 item.lineId
    //             )
    //     );

    // const hasUnsavedItems =
    //     unsavedItems.length > 0;

    const unsavedItems = cart.filter(
        item => item.orderItemId == null
    );

    const hasUnsavedItems =
        unsavedItems.length > 0;

    const hasPendingChanges =
        order.syncStatus === "pending";



    /*
    |--------------------------------------------------------------------------
    | Totals
    |--------------------------------------------------------------------------
    */

    const subtotal =
        cart.reduce(
            (sum, item) =>
                sum +
                getGrossLineTotal(item),
            0
        );

    const itemDiscount =
        cart.reduce(
            (sum, item) =>
                sum +
                getDiscountAmount(item),
            0
        );

    const afterItemDiscount =
        Math.max(
            subtotal -
            itemDiscount,
            0
        );

    const rawOrderDiscountAmount =
        orderDiscount
            ? orderDiscount.type ===
                "percentage"
                ? (
                    afterItemDiscount *
                    Number(
                        orderDiscount.value
                    )
                ) / 100
                : Math.min(
                    Number(
                        orderDiscount.value
                    ),
                    afterItemDiscount
                )
            : 0;

    const rawDiscountAmount =
        itemDiscount +
        rawOrderDiscountAmount;

    const rawTotal =
        Math.max(
            subtotal -
            rawDiscountAmount,
            0
        );

    const total =
        getRoundedOrderTotal(
            rawTotal,
            orderDiscount
        );

    const {
        orderDiscountAmount,
        discountAmount,
    } = getRoundedDiscountBreakdown(
        subtotal,
        itemDiscount,
        rawOrderDiscountAmount,
        total,
        orderDiscount
    );

    /*
    |--------------------------------------------------------------------------
    | Order state
    |--------------------------------------------------------------------------
    */

    const isDraft =
        orderId?.startsWith("new-") ??
        true;

    const needsSave =
        isDraft ||
        hasPendingChanges;

    const {
        syncOrder,
        updating
    } = useOrderMutation(orderId);

    

    async function handleSaveChanges() {
        if (!orderId || orderId.startsWith("new-")) {
            return;
        }

        try {
            setSaving(true);

            await syncOrder();

            toast.success("Order updated successfully.");
        } catch (error) {
            console.error(
                "Failed to update order:",
                error
            );

            toast.error(
                "Unable to update order."
            );
        } finally {
            setSaving(false);
        }
    }

    /*
    |--------------------------------------------------------------------------
    | Payment state
    |--------------------------------------------------------------------------
    */

    const isPaymentDisabled =
        status === "completed" ||
        status === "cancelled";

    /*
    |--------------------------------------------------------------------------
    | Send To Kitchen
    |--------------------------------------------------------------------------
    */

    const selectedOrderType =
        mode === "dine-in"
            ? "dine_in"
            : orderType;

    const setOrderItemId =
        useOrderStore(
            state =>
                state.setOrderItemId
        );

    const updateLocalOrder =
        useOrderStore(
            state =>
                state.updateLocalOrder
        );

    async function handleSendToKitchen() {
        if (cart.length === 0) {
            toast.error(
                "Add at least one item."
            );

            return;
        }

        if (
            !isDraft &&
            unsavedItems.length === 0
        ) {
            toast.info(
                "No new items to send."
            );

            return;
        }

        try {
            setSaving(true);

            const activeLocationId = Number(
                Cookies.get("active_location_id")
            );

            if (!activeLocationId || !Number.isFinite(activeLocationId)) {
                toast.error("No active location selected.");
                router.replace("/select-location");
                return;
            }

            const itemsToSend =
                isDraft
                    ? cart
                    : unsavedItems;

            /*
            |--------------------------------------------------------------------------
            | Payload
            |--------------------------------------------------------------------------
            */

            const payload = {
                location_id: activeLocationId,

                dining_session_id:
                    mode === "dine-in"
                        ? sessionId ?? null
                        : null,

                customer_id: null,

                order_source_id: 1,

                table_id: null,

                order_type: selectedOrderType,

                items:
                    itemsToSend.map(
                        item => ({
                            menu_item_id:
                                item
                                    .menuItem
                                    .id,

                            quantity:
                                item.quantity,

                            unit_price:
                                getItemPrice(
                                    item
                                ),

                            total_price:
                                getGrossLineTotal(
                                    item
                                ),

                            notes:
                                item.note ||
                                null,

                            modifiers:
                                item.modifiers.map(
                                    modifier => ({
                                        modifier_id:
                                            modifier.id,

                                        quantity: 1,

                                        price:
                                            Number(
                                                modifier.price
                                            ),
                                    })
                                ),

                            discounts:
                                item.discount
                                    ? [
                                        {
                                            discount_id:
                                                item
                                                    .discount
                                                    .id,

                                            amount:
                                                getDiscountAmount(
                                                    item
                                                ),
                                        },
                                    ]
                                    : [],
                        })
                    ),

                notes:
                    orderNote ||
                    null,
            };

            /*
            |--------------------------------------------------------------------------
            | These values will be updated after createOrder()
            |--------------------------------------------------------------------------
            */

            let savedOrderId =
                Number(orderId);

            let savedOrderNo:
                | string
                | null =
                activeOrderNo ??
                null;

            /*
            |--------------------------------------------------------------------------
            | CREATE ORDER
            |--------------------------------------------------------------------------
            */

            if (isDraft) {
                const response =
                    await createOrder({
                        ...payload,

                        subtotal,

                        discount_amount:
                            discountAmount,

                        tax_amount: 0,

                        service_charge: 0,

                        total_amount: total,

                        discounts:
                            orderDiscount
                                ? [
                                    {
                                        discount_id:
                                            orderDiscount.id,

                                        amount:
                                            orderDiscountAmount,
                                    },
                                ]
                                : [],
                    });

                /*
                |--------------------------------------------------------------------------
                | Backend response
                |--------------------------------------------------------------------------
                */

                const savedOrder =
                    response.data?.data ??
                    response.data;

                if (!savedOrder) {
                    throw new Error(
                        "Order data was not returned."
                    );
                }


                /*
                |--------------------------------------------------------------------------
                | Get backend order ID
                |--------------------------------------------------------------------------
                */

                savedOrderId =
                    Number(
                        savedOrder.id
                    );

                /*
                |--------------------------------------------------------------------------
                | Get backend order number
                |--------------------------------------------------------------------------
                |
                | Supports both:
                |
                | order_no
                | orderNo
                |
                |--------------------------------------------------------------------------
                */

                savedOrderNo =
                    savedOrder.order_no ??
                    savedOrder.orderNo ??
                    null;

                if (!savedOrderId) {
                    throw new Error(
                        "Order ID was not returned."
                    );
                }

                /*
                |--------------------------------------------------------------------------
                | Replace local draft ID with backend ID
                |--------------------------------------------------------------------------
                */


                replaceOrderId(
                    orderId!,
                    String(
                        savedOrderId
                    )
                );
                const savedItems = savedOrder.items ?? [];

                savedItems.forEach(
                    (savedItem: {
                        id: number;
                    }, index: number) => {
                        const localItem =
                            itemsToSend[index];

                        if (
                            localItem &&
                            savedItem.id
                        ) {
                            setOrderItemId(
                                String(savedOrderId),
                                localItem.lineId,
                                Number(savedItem.id)
                            );
                        }
                    }
                );




                /*
                |--------------------------------------------------------------------------
                | IMPORTANT:
                |
                | Update activeOrderNo in Zustand.
                |
                | This makes the header immediately show:
                |
                | Order #12345
                |--------------------------------------------------------------------------
                */

                setActiveOrderNo(
                    savedOrderNo
                );

                /*
                |--------------------------------------------------------------------------
                | Mark all sent items as saved
                |--------------------------------------------------------------------------
                */

                markItemsSaved(
                    String(
                        savedOrderId
                    ),
                    itemsToSend.map(
                        item =>
                            item.lineId
                    )
                );

                /*
                |--------------------------------------------------------------------------
                | Order is now confirmed
                |--------------------------------------------------------------------------
                */

                updateOrderStatus(
                    String(
                        savedOrderId
                    ),
                    "confirmed"
                );

                updateLocalOrder(
                    String(savedOrderId),
                    {
                        syncStatus: "synced",
                    }
                );
            } else {
                /*
                |--------------------------------------------------------------------------
                | SYNC EXISTING ORDER
                |--------------------------------------------------------------------------
                |
                | This handles BOTH:
                |
                | 1. Newly-added items
                | 2. Changes to existing items
                |
                | First we create the new items so they receive backend IDs.
                | Then we update the complete order so quantity, discounts,
                | notes, modifiers, etc. are synchronized.
                |--------------------------------------------------------------------------
                */

                const currentOrder =
                    useOrderStore.getState().orders[
                    String(orderId)
                    ];

                if (!currentOrder) {
                    throw new Error("Order not found.");
                }

                const hasNewItems =
                    currentOrder.cart.some(
                        item => item.orderItemId == null
                    );

                /*
                |--------------------------------------------------------------------------
                | STEP 1: Create new items
                |--------------------------------------------------------------------------
                |
                | POST /orders/{order}/items
                |
                | Only items without orderItemId are sent.
                |
                */

                if (hasNewItems) {
                    await syncOrder("new-items");
                }

                /*
                |--------------------------------------------------------------------------
                | STEP 2: Update the complete order
                |--------------------------------------------------------------------------
                |
                | At this point newly-added items should have their backend
                | orderItemId assigned.
                |
                | syncOrder("changes") now sends:
                |
                | - old item quantity changes
                | - old item discount changes
                | - old item modifier changes
                | - old item note changes
                | - newly-created items
                | - order discount
                | - order note
                |
                */

                const latestOrder =
                    useOrderStore.getState().orders[
                    String(orderId)
                    ];

                const hasUnsavedItems =
                    latestOrder?.cart.some(
                        item => item.orderItemId == null
                    );
                /*
                |--------------------------------------------------------------------------
                | Safety check
                |--------------------------------------------------------------------------
                |
                | If a new item still does not have a backend ID, do not run
                | the full update because updateOrder() expects a complete
                | synchronized order.
                |
                */

                if (hasUnsavedItems) {
                    throw new Error(
                        "Some new items could not be synchronized."
                    );
                }

                /*
                |--------------------------------------------------------------------------
                | Update complete order
                |--------------------------------------------------------------------------
                */

                await syncOrder("changes");

                /*
                |--------------------------------------------------------------------------
                | Existing order remains confirmed
                |--------------------------------------------------------------------------
                */

                updateOrderStatus(
                    String(orderId),
                    "confirmed"
                );

                /*
                |--------------------------------------------------------------------------
                | Everything is now synchronized
                |--------------------------------------------------------------------------
                */

                updateLocalOrder(
                    String(orderId),
                    {
                        syncStatus: "synced",
                    }
                );
            }

            /*
            |--------------------------------------------------------------------------
            | Tell parent the real backend order ID + order number
            |--------------------------------------------------------------------------
            */

            onOrderSaved?.(
                String(savedOrderId),
                savedOrderNo
            );

            toast.success(
                isDraft
                    ? "Order sent to kitchen"
                    : "New items sent to kitchen"
            );

            /*
            |--------------------------------------------------------------------------
            | Tell parent the real backend order ID + order number
            |--------------------------------------------------------------------------
            */

        } catch (error) {
            console.error(
                "Failed to save order:",
                error
            );

            toast.error(
                "Unable to send items to kitchen"
            );
        } finally {
            setSaving(false);
        }
    }



    async function handleBeforePayment() {
        if (!orderId || orderId.startsWith("new-")) {
            throw new Error("Order has not been created yet.");
        }

        const orders = useOrderStore.getState().orders;

        const currentOrder = orders[String(orderId)];


        if (!currentOrder) {
            throw new Error("Order could not be found.");
        }

        const items = currentOrder.cart.map(item => {

            if (!item.orderItemId) {
                throw new Error(
                    `Missing order item ID for "${item.menuItem.name}".`
                );
            }

            return {
                id: item.orderItemId,
                discounts: item.discount
                    ? [
                        {
                            discount_id: item.discount.id,
                            amount: getDiscountAmount(item),
                        },
                    ]
                    : [],
            };
        });

        // await updateOrder(Number(orderId), {
        //     items,
        //     discounts: currentOrder.orderDiscount
        //         ? [
        //             {
        //                 discount_id: currentOrder.orderDiscount.id,
        //                 amount: orderDiscountAmount,
        //             },
        //         ]
        //         : [],
        // });
    }

    /*
    |--------------------------------------------------------------------------
    | Payment complete
    |--------------------------------------------------------------------------
    */

    function handlePaymentComplete(
        result: {
            order_paid: boolean;
            session_closed: boolean;
        }
    ) {
        /*
        |--------------------------------------------------------------------------
        | Payment failed
        |--------------------------------------------------------------------------
        */

        if (!result.order_paid) {
            toast.error(
                "Payment was not completed."
            );

            return;
        }

        /*
        |--------------------------------------------------------------------------
        | Mark paid order completed
        |--------------------------------------------------------------------------
        */

        if (
            orderId &&
            !orderId.startsWith("new-")
        ) {
            updateOrderStatus(
                String(orderId),
                "completed"
            );
        }

        /*
        |--------------------------------------------------------------------------
        | TAKEAWAY
        |--------------------------------------------------------------------------
        */

        if (mode === "takeaway") {
            setCheckoutOpen(false);

            /*
            |--------------------------------------------------------------------------
            | Create a completely fresh local takeaway order.
            |--------------------------------------------------------------------------
            */

            const newOrderId =
                createNewOrder();

            /*
            |--------------------------------------------------------------------------
            | New local order has no backend order number yet.
            |--------------------------------------------------------------------------
            */

            setActiveOrderNo(
                null
            );

            onOrderSaved?.(
                newOrderId,
                null
            );

            setLocallySavedLineIds(
                []
            );

            toast.success(
                "Payment completed. New takeaway order ready."
            );

            return;
        }

        /*
        |--------------------------------------------------------------------------
        | DINE-IN
        |--------------------------------------------------------------------------
        */

        setCheckoutOpen(false);

        /*
        |--------------------------------------------------------------------------
        | Session completely closed
        |--------------------------------------------------------------------------
        */

        if (
            result.session_closed
        ) {
            clearSession();

            router.replace(
                "/walk-in/tables"
            );

            return;
        }

        /*
        |--------------------------------------------------------------------------
        | Session remains open
        |--------------------------------------------------------------------------
        */

        toast.success(
            "Payment completed."
        );
    }

    /*
    |--------------------------------------------------------------------------
    | Render
    |--------------------------------------------------------------------------
    */

    return (
        <div
            className="
                flex
                h-full
                min-h-0
                flex-col
                overflow-hidden
                rounded-3xl
                bg-white
                shadow-sm
            "
        >
            {/* HEADER */}

            <div
                className="
                    shrink-0
                    border-b
                    p-5
                    [@media(max-height:820px)]:p-3
                "
            >
                <div
                    className="
                        flex
                        items-center
                        justify-between
                    "
                >
                    <div>
                        <h2
                            className="
                                text-lg
                                font-bold
                            "
                        >
                            {isDraft
                                ? mode ===
                                    "takeaway"
                                    ? "New Order"
                                    : "New Order"
                                : activeOrderNo
                                    ? `Order #${activeOrderNo}`
                                    : `Order #${orderId}`}
                        </h2>

                        <p
                            className="
                                text-sm
                                text-muted-foreground
                            "
                        >
                            {cart.length} items
                        </p>
                    </div>

                    {!isDraft && (
                        <span
                            className="
                                rounded-full
                                bg-green-100
                                px-3
                                py-1
                                text-xs
                                font-semibold
                                uppercase
                            "
                        >
                            {status}
                        </span>
                    )}
                </div>
            </div>

            {/* ITEMS */}

            <div
                className="
                    min-h-0
                    flex-1
                    space-y-3
                    overflow-y-auto
                    p-5
                    [@media(max-height:820px)]:space-y-2
                    [@media(max-height:820px)]:p-3
                "
            >
                {cart.length === 0 ? (
                    <div
                        className="
                            flex
                            h-full
                            items-center
                            justify-center
                            text-sm
                            text-muted-foreground
                        "
                    >
                        No items added
                    </div>
                ) : (
                    cart.map(
                        item => (
                            <OrderItem
                                key={
                                    item.lineId
                                }
                                item={
                                    item
                                }
                            />
                        )
                    )
                )}
            </div>

            {/* NOTE */}

            {orderNote && (
                <div
                    className="
                        m-3
                        shrink-0
                        rounded-xl
                        border
                        bg-yellow-50
                        p-3
                        text-xs
                        text-yellow-800
                    "
                >
                    <p
                        className="
                            font-semibold
                        "
                    >
                        Order Note
                    </p>

                    <p
                        className="
                            mt-1
                        "
                    >
                        {orderNote}
                    </p>
                </div>
            )}

            {/* FOOTER */}

            {/* FOOTER */}
            <div
                className="
        shrink-0
        space-y-4
        border-t
        bg-white
        p-5
        [@media(max-height:820px)]:space-y-2
        [@media(max-height:820px)]:p-3
    "
            >
                <div className="hidden [@media(max-height:820px)]:block">
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() =>
                            setCompactDetailsOpen(
                                previous =>
                                    !previous
                            )
                        }
                        className="h-9 w-full rounded-lg text-sm"
                    >
                        {compactDetailsOpen
                            ? "Hide Details"
                            : "Show Details"}
                    </Button>
                </div>

                {/* ORDER TYPE */}
                {mode === "takeaway" && (
                    <div className="space-y-2.5 [@media(max-height:820px)]:hidden">
                        {/* <div className="flex items-center justify-between">
                            <p className="text-sm font-semibold">
                                Order Type
                            </p>

                            <span className="text-xs text-muted-foreground">
                                Required
                            </span>
                        </div> */}

                        <div className="grid grid-cols-2 gap-2">
                            <Button
                                type="button"
                                variant={
                                    orderType === "takeaway"
                                        ? "default"
                                        : "outline"
                                }
                                onClick={() =>
                                    setOrderType("takeaway")
                                }
                                className="
                        h-10
                        rounded-lg
                    "
                            >
                                {orderType === "takeaway" && (
                                    <span className="mr-1.5">
                                        ✓
                                    </span>
                                )}

                                Takeaway
                            </Button>

                            <Button
                                type="button"
                                variant={
                                    orderType === "delivery"
                                        ? "default"
                                        : "outline"
                                }
                                onClick={() =>
                                    setOrderType("delivery")
                                }
                                className="
                        h-10
                        rounded-lg
                    "
                            >
                                {orderType === "delivery" && (
                                    <span className="mr-1.5">
                                        ✓
                                    </span>
                                )}

                                Delivery
                            </Button>
                        </div>
                    </div>
                )}

                {compactDetailsOpen && (
                    <div className="hidden space-y-3 [@media(max-height:820px)]:block">
                        {mode === "takeaway" && (
                            <div className="space-y-2">
                                <div className="grid grid-cols-2 gap-2">
                                    <Button
                                        type="button"
                                        variant={
                                            orderType === "takeaway"
                                                ? "default"
                                                : "outline"
                                        }
                                        onClick={() =>
                                            setOrderType("takeaway")
                                        }
                                        className="h-9 rounded-lg"
                                    >
                                        {orderType === "takeaway" && (
                                            <span className="mr-1.5">
                                                ✓
                                            </span>
                                        )}

                                        Takeaway
                                    </Button>

                                    <Button
                                        type="button"
                                        variant={
                                            orderType === "delivery"
                                                ? "default"
                                                : "outline"
                                        }
                                        onClick={() =>
                                            setOrderType("delivery")
                                        }
                                        className="h-9 rounded-lg"
                                    >
                                        {orderType === "delivery" && (
                                            <span className="mr-1.5">
                                                ✓
                                            </span>
                                        )}

                                        Delivery
                                    </Button>
                                </div>
                            </div>
                        )}

                        <div className="space-y-2">
                            <div className="flex justify-between text-sm">
                                <span className="text-muted-foreground">
                                    Subtotal
                                </span>

                                <span className="font-medium">
                                    {subtotal.toFixed(2)} QAR
                                </span>
                            </div>

                            {discountAmount > 0 && (
                                <div className="flex justify-between text-sm">
                                    <span className="text-muted-foreground">
                                        Discount
                                    </span>

                                    <span className="font-medium text-green-600">
                                        -{discountAmount.toFixed(2)} QAR
                                    </span>
                                </div>
                            )}

                            <Separator />
                        </div>
                    </div>
                )}

                {/* TOTALS */}
                <div className="space-y-3">
                    <div className="flex justify-between text-sm [@media(max-height:820px)]:hidden">
                        <span className="text-muted-foreground">
                            Subtotal
                        </span>

                        <span className="font-medium">
                            {subtotal.toFixed(2)} QAR
                        </span>
                    </div>

                    {discountAmount > 0 && (
                        <div className="flex justify-between text-sm [@media(max-height:820px)]:hidden">
                            <span className="text-muted-foreground">
                                Discount
                            </span>

                            <span className="font-medium text-green-600">
                                -{discountAmount.toFixed(2)} QAR
                            </span>
                        </div>
                    )}

                    <div className="[@media(max-height:820px)]:hidden">
                        <Separator />
                    </div>

                    <div className="flex items-end justify-between [@media(max-height:820px)]:items-center">
                        <span className="text-base font-semibold">
                            Total
                        </span>

                        <span className="text-2xl font-bold tracking-tight [@media(max-height:820px)]:text-xl">
                            {total.toFixed(2)} QAR
                        </span>
                    </div>
                </div>

                {/* ACTION */}
                <div>
                    {/* {cart.length === 0 ? (
                        <Button
                            disabled
                            className="
                    h-12
                    w-full
                    rounded-xl
                    text-base
                "
                        >
                            Add Items to Order
                        </Button>
                    ) : hasUnsavedItems ? (
                        <Button
                            disabled={saving}
                            onClick={handleSendToKitchen}
                            className="
                    h-12
                    w-full
                    rounded-xl
                    text-base
                "
                        >
                            {saving
                                ? "Sending to Kitchen..."
                                : isDraft
                                    ? "Send to Kitchen"
                                    : "Send New Items"}
                        </Button>
                    ) : (
                        <Button
                            disabled={
                                isPaymentDisabled ||
                                !orderId ||
                                orderId.startsWith("new-")
                            }
                            onClick={() =>
                                setCheckoutOpen(true)
                            }
                            className="
                    h-12
                    w-full
                    rounded-xl
                    bg-green-900
                    text-base
                    hover:bg-green-800
                "
                        >
                            {status === "completed"
                                ? "Payment Completed"
                                : status === "cancelled"
                                    ? "Order Cancelled"
                                    : "Payment"}
                        </Button>
                    )} */}

                    {cart.length === 0 ? (
                        <Button
                            disabled
                            className="
            h-12
            w-full
            rounded-xl
            text-base
            [@media(max-height:820px)]:h-10
        "
                        >
                            Add Items to Order
                        </Button>
                    ) : isDraft ? (
                        <Button
                            disabled={saving}
                            onClick={handleSendToKitchen}
                            className="
            h-12
            w-full
            rounded-xl
            text-base
            [@media(max-height:820px)]:h-10
        "
                        >
                            {saving
                                ? "Sending to Kitchen..."
                                : "Send to Kitchen"}
                        </Button>
                    ) : hasUnsavedItems ? (
                        <Button
                            disabled={saving}
                            onClick={handleSendToKitchen}
                            className="
            h-12
            w-full
            rounded-xl
            text-base
            [@media(max-height:820px)]:h-10
        "
                        >
                            {saving
                                ? "Sending to Kitchen..."
                                : "Save Changes"}
                        </Button>
                    ) : hasPendingChanges ? (
                        <Button
                            disabled={saving || updating}
                            onClick={handleSaveChanges}
                            className="
            h-12
            w-full
            rounded-xl
            text-base
            [@media(max-height:820px)]:h-10
        "
                        >
                            {saving || updating
                                ? "Saving Changes..."
                                : "Save Changes"}
                        </Button>
                    ) : (
                        <Button
                            disabled={
                                isPaymentDisabled ||
                                !orderId ||
                                orderId.startsWith("new-")
                            }
                            onClick={() =>
                                setCheckoutOpen(true)
                            }
                            className="
                                h-12
                                w-full
                                rounded-xl
                                bg-green-900
                                text-base
                                hover:bg-green-800
                                [@media(max-height:820px)]:h-10
                            "
                        >
                            {status === "completed"
                                ? "Payment Completed"
                                : status === "cancelled"
                                    ? "Order Cancelled"
                                    : "Payment"}
                        </Button>
                    )}

                     {status === "confirmed" &&
                        !isDraft &&
                        orderId &&
                        !orderId.startsWith("new-") && (
                            <Button
                                type="button"
                                variant="destructive"
                                disabled={saving || updating}
                                onClick={() => setCancelDialogOpen(true)}
                                className="mt-2 mb-2 h-11 w-full rounded-xl"
                            >
                                Cancel Order
                            </Button>
                        )}
                   
                </div>

                {/* CHECKOUT */}
                {checkoutOpen && (
                    <CheckoutDialog
                        open={checkoutOpen}
                        onClose={() =>
                            setCheckoutOpen(false)
                        }
                        orderId={Number(orderId)}
                        onBeforePayment={handleBeforePayment}
                        onPaymentComplete={
                            handlePaymentComplete
                        }
                    />
                )}

                {orderId && !orderId.startsWith("new-") && (
                    <CancelOrderDialog
                        open={cancelDialogOpen}
                        onOpenChange={setCancelDialogOpen}
                        orderId={orderId}
                        onCancelled={() => {
                            updateOrderStatus(String(orderId), "cancelled");

                            updateLocalOrder(String(orderId), {
                                syncStatus: "synced",
                            });

                            // Notify the parent component that this order was cancelled.
                            onOrderCancelled?.(String(orderId));
                        }}
                    />
                )}
            </div>
        </div>
    );
}
