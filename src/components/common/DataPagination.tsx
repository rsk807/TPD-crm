import * as React from "react";
import { 
  ChevronLeft, 
  ChevronRight, 
  ChevronsLeft,
  ChevronsRight
} from "lucide-react";
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";

export interface DataPaginationProps {
  page: number;
  totalPages: number;
  totalRecords: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
}

export function DataPagination({
  page,
  totalPages,
  totalRecords,
  pageSize,
  onPageChange,
  onPageSizeChange,
}: DataPaginationProps) {
  const startRecord = totalRecords === 0 ? 0 : (page - 1) * pageSize + 1;
  const endRecord = Math.min(page * pageSize, totalRecords);

  const handlePageSelect = (targetPage: number) => {
    if (targetPage >= 1 && targetPage <= totalPages) {
      onPageChange(targetPage);
    }
  };

  return (
    <div className="flex flex-col md:flex-row items-center justify-between gap-4 px-4 py-4 bg-white dark:bg-[#151216] border-t border-slate-100 dark:border-slate-800 rounded-b-2xl">
      {/* Records Info */}
      <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 order-3 md:order-1 tracking-wider uppercase">
        SHOWING <span className="text-slate-800 dark:text-slate-200">{startRecord}</span> TO{" "}
        <span className="text-slate-800 dark:text-slate-200">{endRecord}</span> OF{" "}
        <span className="text-slate-800 dark:text-slate-200">{totalRecords}</span> RECORDS
      </div>

      {/* Page Size Selector */}
      <div className="flex items-center gap-2 order-1 md:order-2">
        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Page Size:</span>
        <Select
          value={String(pageSize)}
          onValueChange={(val) => {
            onPageSizeChange(Number(val));
            onPageChange(1);
          }}
        >
          <SelectTrigger className="h-8.5 w-20 rounded-lg text-xs bg-white dark:bg-[#1A181C] border-[#e2e8f0] dark:border-slate-700 font-bold text-slate-700 dark:text-slate-300">
            <SelectValue placeholder={String(pageSize)} />
          </SelectTrigger>
          <SelectContent>
            {[10, 25, 50, 100].map((size) => (
              <SelectItem key={size} value={String(size)}>
                {size}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Navigation Buttons */}
      <div className="flex items-center gap-1.5 order-2 md:order-3">
        {totalPages > 1 && (
          <Button
            variant="outline"
            size="icon"
            className="h-8.5 w-8.5 rounded-lg border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1A181C] text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-white/5"
            onClick={() => handlePageSelect(1)}
            disabled={page === 1}
            id="pagination-first-btn"
          >
            <ChevronsLeft className="h-4 w-4" />
          </Button>
        )}
        <Button
          variant="outline"
          className="h-8.5 px-3 rounded-lg border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1A181C] text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-white/5 gap-1 shrink-0"
          onClick={() => handlePageSelect(page - 1)}
          disabled={page === 1}
          id="pagination-prev-btn"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          <span>Previous</span>
        </Button>

        <span className="text-xs font-bold text-slate-600 dark:text-slate-300 px-2 tracking-wide">
          Page {page} of {Math.max(totalPages, 1)}
        </span>

        <Button
          variant="outline"
          className="h-8.5 px-3 rounded-lg border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1A181C] text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-white/5 gap-1 shrink-0"
          onClick={() => handlePageSelect(page + 1)}
          disabled={page === totalPages || totalPages === 0}
          id="pagination-next-btn"
        >
          <span>Next</span>
          <ChevronRight className="h-3.5 w-3.5" />
        </Button>
        {totalPages > 1 && (
          <Button
            variant="outline"
            size="icon"
            className="h-8.5 w-8.5 rounded-lg border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1A181C] text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-white/5"
            onClick={() => handlePageSelect(totalPages)}
            disabled={page === totalPages || totalPages === 0}
            id="pagination-last-btn"
          >
            <ChevronsRight className="h-4 w-4" />
          </Button>
        )}
      </div>
    </div>
  );
}
