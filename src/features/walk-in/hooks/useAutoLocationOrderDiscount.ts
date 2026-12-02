"use client";

import {
    useEffect,
    useMemo,
    useRef,
    useState,
} from "react";

import { listDiscounts } from "@/features/discount/discount.service";

import { getAutoOrderDiscountConfig } from "../config/auto-order-discount";
import {
    OrderDiscount,
    useOrderStore,
} from "../store/useOrderStore";

function toOrderDiscount(
    discount: any
): OrderDiscount | null {
    if (!discount) {
        return null;
    }

    const id = Number(discount.id);
    const value = Number(discount.value);
    const type =
        discount.type === "fixed"
            ? "fixed"
            : discount.type === "percentage"
                ? "percentage"
                : null;

    if (!Number.isFinite(id) || !Number.isFinite(value) || !type) {
        return null;
    }

    return {
        id,
        name: String(discount.name ?? "Auto Discount"),
        type,
        value,
    };
}

function isSameOrderDiscount(
    current: OrderDiscount | null,
    next: OrderDiscount
): boolean {
    if (!current) {
        return false;
    }

    return (
        current.id === next.id &&
        current.name === next.name &&
        current.type === next.type &&
        Number(current.value) === Number(next.value)
    );
}

export function useAutoLocationOrderDiscount(
    activeLocationId: number
) {
    const config = useMemo(
        () => getAutoOrderDiscountConfig(),
        []
    );

    const activeOrderId = useOrderStore(
        state => state.activeOrderId
    );

    const order = useOrderStore(state =>
        activeOrderId
            ? state.orders[activeOrderId]
            : undefined
    );

    const applyOrderDiscount = useOrderStore(
        state => state.applyOrderDiscount
    );

    const removeOrderDiscount = useOrderStore(
        state => state.removeOrderDiscount
    );

    const [autoDiscount, setAutoDiscount] =
        useState<OrderDiscount | null>(null);

    const autoAppliedByOrderRef =
        useRef<Record<string, boolean>>({});

    useEffect(() => {
        if (!config) {
            setAutoDiscount(null);
            return;
        }

        const resolvedConfig =
            config;

        let cancelled = false;

        async function loadAutoDiscount() {
            const response = await listDiscounts();
            const discounts =
                response.data?.data ??
                response.data ??
                [];

            const matched = discounts.find(
                (discount: any) =>
                    Number(discount.id) ===
                    resolvedConfig.discountId
            );

            if (cancelled) {
                return;
            }

            setAutoDiscount(
                toOrderDiscount(matched)
            );
        }

        void loadAutoDiscount();

        return () => {
            cancelled = true;
        };
    }, [config]);

    useEffect(() => {
        if (!config || !order) {
            return;
        }

        const orderKey = String(order.id);

        const hasItems = order.cart.length > 0;
        const locationMatched =
            Number.isFinite(activeLocationId) &&
            activeLocationId === config.locationId;

        const currentDiscount =
            order.orderDiscount;

        const isCurrentAutoDiscount =
            currentDiscount?.id ===
            config.discountId;

        const wasAutoApplied =
            autoAppliedByOrderRef.current[
            orderKey
            ] === true;

        const shouldApplyAutoDiscount =
            locationMatched && hasItems;

        if (!shouldApplyAutoDiscount) {
            if (
                wasAutoApplied &&
                isCurrentAutoDiscount
            ) {
                removeOrderDiscount();
            }

            autoAppliedByOrderRef.current[
                orderKey
            ] = false;

            return;
        }

        if (!autoDiscount) {
            return;
        }

        if (!currentDiscount) {
            applyOrderDiscount(autoDiscount);

            autoAppliedByOrderRef.current[
                orderKey
            ] = true;

            return;
        }

        if (
            !isCurrentAutoDiscount &&
            wasAutoApplied
        ) {
            autoAppliedByOrderRef.current[
                orderKey
            ] = false;
        }

        if (
            isCurrentAutoDiscount &&
            !isSameOrderDiscount(
                currentDiscount,
                autoDiscount
            )
        ) {
            if (!wasAutoApplied) {
                return;
            }

            applyOrderDiscount(autoDiscount);
        }
    }, [
        activeLocationId,
        applyOrderDiscount,
        autoDiscount,
        config,
        order,
        removeOrderDiscount,
    ]);
}
