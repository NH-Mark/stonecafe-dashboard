import { ColumnDef } from "@tanstack/react-table";
import { TopItem } from "../../sales.types";

function formatWithoutRounding(
    value: number,
    decimals = 2
) {
    const factor = 10 ** decimals;
    const scaled =
        value >= 0
            ? Math.floor(value * factor)
            : Math.ceil(value * factor);

    return (scaled / factor).toFixed(decimals);
}

export function TopSellingItemsColumns(): ColumnDef<TopItem>[] {

    return [
        {
            accessorKey: "name",
            header: "Name"
        },
        {
            accessorKey: "qty",
            header: "Total Sold"
        },
        {
            accessorKey: "sales",
            header: "Total Amount",
            cell: ({ row }) =>
                `QAR ${formatWithoutRounding(Number(row.original.sales ?? 0), 2)}`,
        },
        {
            accessorKey: "total_discount",
            header: "Total Discount",
            cell: ({ row }) =>
                `QAR ${formatWithoutRounding(Number(row.original.total_discount ?? 0), 2)}`,
        },
        {
            accessorKey: "gross_total",
            header: "Gross Total",
            cell: ({ row }) => {
                const sales = Number(row.original.sales ?? 0);
                const totalDiscount = Number(row.original.total_discount ?? 0);
                const grossTotal = Number(
                    row.original.gross_total ??
                    (sales + totalDiscount)
                );

                return `QAR ${formatWithoutRounding(grossTotal, 2)}`;
            },
        },
        {
            accessorKey: "cogs",
            header: "Total Cogs",
            cell: ({ row }) =>
                `QAR ${formatWithoutRounding(Number(row.original.cogs ?? 0), 2)}`,
        },
        {
            accessorKey: "gross_profit",
            header: "Gross Profit",
            cell: ({ row }) => {
                const sales = Number(row.original.sales ?? 0);
                const totalDiscount = Number(row.original.total_discount ?? 0);
                const grossTotal = Number(
                    row.original.gross_total ??
                    (sales + totalDiscount)
                );
                const cogs = Number(row.original.cogs ?? 0);
                const grossProfit = Number(
                    row.original.gross_profit ??
                    (grossTotal - cogs)
                );

                return `QAR ${formatWithoutRounding(grossProfit, 2)}`;
            },
        },
        {
            accessorKey: "profitability.percentage",
            header: "Profitability",
            cell: ({ row }) =>
                `${formatWithoutRounding(
                    Number(
                        row.original.profitability?.percentage ?? 0
                    ),
                    2
                )}%`,
        },
    ];


}