"use client";

import React, { useState, useEffect } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faChevronLeft, faChevronRight } from "@fortawesome/free-solid-svg-icons";

interface PaginatedTableProps<T> {
  items: T[];
  pageSize?: number;
  header: React.ReactNode;
  renderRow: (item: T, index: number) => React.ReactNode;
  keyExtractor: (item: T, index: number) => string;
  emptyMessage?: string;
  maxHeight?: string;
}

export function PaginatedTable<T>({
  items,
  pageSize = 5,
  header,
  renderRow,
  keyExtractor,
  emptyMessage = "No records found",
  maxHeight = "max-h-[225px]",
}: PaginatedTableProps<T>) {
  const [page, setPage] = useState(1);
  const totalCount = items?.length || 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  // Reset page if data array shrinks or changes
  useEffect(() => {
    if (page > totalPages) {
      setPage(1);
    }
  }, [totalPages, page]);

  const startIndex = (page - 1) * pageSize;
  const pagedItems = (items || []).slice(startIndex, startIndex + pageSize);
  const startDisplay = totalCount === 0 ? 0 : startIndex + 1;
  const endDisplay = Math.min(startIndex + pageSize, totalCount);

  return (
    <div className="flex flex-col rounded-xl border border-[#dadce0] bg-white overflow-hidden shadow-2xs">
      {/* Scrollable Table Viewport with Sticky Header */}
      <div className={`overflow-x-auto ${maxHeight} overflow-y-auto`}>
        <table className="w-full text-left text-xs border-collapse">
          <thead className="sticky top-0 z-10 bg-[#f8fafd] border-b border-[#dadce0] shadow-2xs">
            {header}
          </thead>
          <tbody className="divide-y divide-[#f1f3f4]">
            {totalCount === 0 ? (
              <tr>
                <td colSpan={10} className="py-6 text-center text-xs text-[#5f6368]">
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              pagedItems.map((item, idx) => (
                <React.Fragment key={keyExtractor(item, startIndex + idx)}>
                  {renderRow(item, startIndex + idx)}
                </React.Fragment>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Google-Style Clean Pagination Footer (Only shown when items > pageSize) */}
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
              title="Previous 5 entries"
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
              title="Next 5 entries"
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
