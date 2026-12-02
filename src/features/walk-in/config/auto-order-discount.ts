export interface AutoOrderDiscountConfig {
    locationId: number;
    discountId: number;
}

interface OrderDiscountLike {
    id: number;
}

function parsePositiveInt(
    value: string | undefined
): number | null {
    if (!value) {
        return null;
    }

    const parsed = Number(value);

    if (!Number.isInteger(parsed) || parsed <= 0) {
        return null;
    }

    return parsed;
}

export function getAutoOrderDiscountConfig(): AutoOrderDiscountConfig | null {
    const locationId = parsePositiveInt(
        process.env.NEXT_PUBLIC_AUTO_DISCOUNT_LOCATION_ID
    );

    const discountId = parsePositiveInt(
        process.env.NEXT_PUBLIC_AUTO_DISCOUNT_ID
    );

    if (!locationId || !discountId) {
        return null;
    }

    return {
        locationId,
        discountId,
    };
}

export function isAutoOrderDiscountApplied(
    orderDiscount: OrderDiscountLike | null | undefined
): boolean {
    const config =
        getAutoOrderDiscountConfig();

    if (!config || !orderDiscount) {
        return false;
    }

    return (
        Number(orderDiscount.id) ===
        config.discountId
    );
}

export function getRoundedOrderTotal(
    total: number,
    orderDiscount: OrderDiscountLike | null | undefined
): number {
    const safeTotal =
        Math.max(total, 0);

    if (!isAutoOrderDiscountApplied(orderDiscount)) {
        return safeTotal;
    }

    const nearestInteger =
        Math.round(safeTotal);

    if (
        Math.abs(
            safeTotal - nearestInteger
        ) < 1e-9
    ) {
        return nearestInteger;
    }

    return Math.ceil(safeTotal);
}

export function getRoundedDiscountBreakdown(
    subtotal: number,
    itemDiscount: number,
    orderDiscountAmount: number,
    roundedTotal: number,
    orderDiscount: OrderDiscountLike | null | undefined
) {
    const safeSubtotal =
        Math.max(subtotal, 0);

    const safeItemDiscount =
        Math.max(itemDiscount, 0);

    const safeOrderDiscountAmount =
        Math.max(orderDiscountAmount, 0);

    if (!isAutoOrderDiscountApplied(orderDiscount)) {
        return {
            orderDiscountAmount: safeOrderDiscountAmount,
            discountAmount:
                safeItemDiscount +
                safeOrderDiscountAmount,
        };
    }

    const afterItemDiscount =
        Math.max(
            safeSubtotal -
            safeItemDiscount,
            0
        );

    const safeRoundedTotal =
        Math.max(roundedTotal, 0);

    const adjustedOrderDiscountAmount =
        Math.min(
            afterItemDiscount,
            Math.max(
                afterItemDiscount -
                safeRoundedTotal,
                0
            )
        );

    return {
        orderDiscountAmount:
            adjustedOrderDiscountAmount,
        discountAmount:
            safeItemDiscount +
            adjustedOrderDiscountAmount,
    };
}
