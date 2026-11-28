"use client";

import React, { useState, useEffect, useMemo } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faChevronLeft, faChevronRight } from "@fortawesome/free-solid-svg-icons";

export interface DataColumn<T> {
  key: string;
  header: string;
  align?: "left" | "right" | "center";
  headerClassName?: string;
  cellClassName?: string;
  render: (item: T, index: number) => React.ReactNode;
}

export interface PaginatedDataTableProps<T> {
  columns: DataColumn<T>[];
  items: T[];
  keyExtractor: (item: T, index: number) => string;
  pageSize?: number;
  maxHeight?: string;
  emptyMessage?: string;
  onRowClick?: (item: T) => void;
  isRowSelected?: (item: T) => boolean;
}

const ALIGN_CLASS: Record<"left" | "right" | "center", string> = {
  left: "text-left",
  right: "text-right",
  center: "text-center",
};

function PaginatedDataTableInner<T>({
  columns,
  items,
  keyExtractor,
  pageSize = 5,
  maxHeight = "max-h-[225px]",
  emptyMessage = "No records found for active filters",
  onRowClick,
  isRowSelected,
}: PaginatedDataTableProps<T>) {
  const [page, setPage] = useState(1);
  const safeItems = items || [];
  const totalCount = safeItems.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  useEffect(() => {
    if (page > totalPages) {
      setPage(1);
    }
  }, [totalPages, page]);

  const startIndex = (page - 1) * pageSize;
  const pagedItems = useMemo(
    () => safeItems.slice(startIndex, startIndex + pageSize),
    [safeItems, startIndex, pageSize]
  );
  const startDisplay = totalCount === 0 ? 0 : startIndex + 1;
  const endDisplay = Math.min(startIndex + pageSize, totalCount);

  return (
    <div className="flex flex-col rounded-xl border border-[#dadce0] bg-white overflow-hidden shadow-2xs">
      <div className={`overflow-x-auto ${maxHeight} overflow-y-auto`}>
        <table className="w-full text-left text-xs border-collapse">
          <thead className="sticky top-0 z-10 bg-[#f8fafd] border-b border-[#dadce0] shadow-2xs">
            <tr className="border-b border-[#dadce0] bg-[#f8fafd] text-[11px] text-[#5f6368]">
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={`py-2 px-2.5 font-semibold whitespace-nowrap ${ALIGN_CLASS[col.align || "left"]
                    } ${col.headerClassName || ""}`}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#f1f3f4]">
            {totalCount === 0 ? (
              <tr>
                <td colSpan={columns.length} className="py-6 text-center text-xs text-[#5f6368]">
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              pagedItems.map((item, idx) => {
                const absIndex = startIndex + idx;
                const selected = isRowSelected ? isRowSelected(item) : false;
                return (
                  <tr
                    key={keyExtractor(item, absIndex)}
                    onClick={onRowClick ? () => onRowClick(item) : undefined}
                    className={`transition-colors ${onRowClick ? "cursor-pointer" : ""} ${selected ? "bg-[#e8f0fe]" : "hover:bg-[#f8fafd]"
                      }`}
                  >
                    {columns.map((col) => (
                      <td
                        key={col.key}
                        className={`py-2 px-2.5 ${ALIGN_CLASS[col.align || "left"]} ${col.cellClassName || ""
                          }`}
                      >
                        {col.render(item, absIndex)}
                      </td>
                    ))}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {totalCount > pageSize && (
        <div className="flex items-center justify-between border-t border-[#f1f3f4] bg-[#f8fafd] px-3.5 py-2 text-xs text-[#5f6368] select-none">
          <span className="font-mono text-[11px] text-[#5f6368]">
            Showing <strong className="text-[#202124]">{startDisplay}–{endDisplay}</strong> of{" "}
            <strong className="text-[#202124]">{totalCount}</strong>
          </span>

          <div className="flex items-center space-x-1.5">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="flex h-6 w-6 items-center justify-center rounded-md border border-[#dadce0] bg-white text-[#3c4043] hover:bg-[#f1f3f4] hover:text-[#202124] disabled:opacity-40 disabled:hover:bg-white disabled:cursor-not-allowed transition-colors cursor-pointer shadow-2xs"
              title="Previous page"
              aria-label="Previous page"
            >
              <FontAwesomeIcon icon={faChevronLeft} className="w-2.5 h-2.5" />
            </button>

            <span className="px-1.5 font-mono text-[11px] font-medium text-[#202124]">
              {page} / {totalPages}
            </span>

            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="flex h-6 w-6 items-center justify-center rounded-md border border-[#dadce0] bg-white text-[#3c4043] hover:bg-[#f1f3f4] hover:text-[#202124] disabled:opacity-40 disabled:hover:bg-white disabled:cursor-not-allowed transition-colors cursor-pointer shadow-2xs"
              title="Next page"
              aria-label="Next page"
            >
              <FontAwesomeIcon icon={faChevronRight} className="w-2.5 h-2.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export const PaginatedDataTable = React.memo(
  PaginatedDataTableInner
) as typeof PaginatedDataTableInner;
