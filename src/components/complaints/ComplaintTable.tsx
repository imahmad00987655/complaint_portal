"use client";

import { useState, useMemo } from "react";
import { motion } from "framer-motion";
import { Complaint, TaggedUser } from "@/types/complaint";
import { ComplaintRow } from "./ComplaintRow";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import {
  MagnifyingGlassIcon,
  ArrowDownTrayIcon,
  EyeIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from "@heroicons/react/24/outline";
import { exportToCSV, exportToExcel, exportToPDF, copyTableToClipboard } from "@/lib/export-utils";
import toast from "react-hot-toast";

interface ComplaintTableProps {
  complaints: Complaint[];
  agentName: string;
  taggedUsers: TaggedUser[];
  onRefresh?: () => void; // Make optional to prevent unnecessary refreshes
}

export function ComplaintTable({
  complaints,
  agentName,
  taggedUsers,
  onRefresh,
}: ComplaintTableProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [columnFilters, setColumnFilters] = useState<Record<number, string>>({});
  const [visibleColumns, setVisibleColumns] = useState({
    customerName: true,
    contact: true,
    complaint: true,
    date: true,
    quality: true,
    size: true,
    coverPrice: true,
    status: true,
    remarks: true,
  });
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [showColumnMenu, setShowColumnMenu] = useState(false);

  // Filter data based on search and column filters
  const filteredData = useMemo(() => {
    let filtered = [...complaints];

    // Global search
    if (searchQuery) {
      filtered = filtered.filter((complaint) =>
        Object.values(complaint).some(
          (value) =>
            value &&
            value.toString().toLowerCase().includes(searchQuery.toLowerCase())
        )
      );
    }

    // Column filters
    Object.entries(columnFilters).forEach(([colIndex, filterValue]) => {
      if (filterValue) {
        const keys = [
          "CName",
          "Contact",
          "CmpNo",
          "CmpDate",
          "qltytext",
          "sizetext",
          "cvrprice",
          "CurrentStatus",
          "vRemarks1",
        ];
        const key = keys[parseInt(colIndex)];
        if (key) {
          filtered = filtered.filter(
            (complaint) => {
              const value = complaint[key as keyof Complaint];
              return value != null && value
                .toString()
                .toLowerCase()
                .includes(filterValue.toLowerCase());
            }
          );
        }
      }
    });

    return filtered;
  }, [complaints, searchQuery, columnFilters]);

  // Pagination
  const totalPages = Math.ceil(filteredData.length / rowsPerPage);
  const paginatedData = filteredData.slice(
    (currentPage - 1) * rowsPerPage,
    currentPage * rowsPerPage
  );

  const handleExport = (format: "csv" | "excel" | "pdf" | "copy") => {
    switch (format) {
      case "csv":
        exportToCSV(filteredData);
        toast.success("Exported to CSV");
        break;
      case "excel":
        exportToExcel(filteredData);
        toast.success("Exported to Excel");
        break;
      case "pdf":
        exportToPDF(filteredData);
        toast.success("Exported to PDF");
        break;
      case "copy":
        copyTableToClipboard(filteredData);
        toast.success("Copied to clipboard");
        break;
    }
    setShowExportMenu(false);
  };

  const handleColumnFilter = (index: number, value: string) => {
    setColumnFilters((prev) => {
      const updated = { ...prev };
      if (value === "") {
        delete updated[index];
      } else {
        updated[index] = value;
      }
      return updated;
    });
    setCurrentPage(1);
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-4 bg-white dark:bg-slate-800/50 p-4 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm">
        {/* Search */}
        <div className="flex-1 min-w-[200px]">
          <div className="relative">
            <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
            <Input
              type="text"
              placeholder="Search..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              className="pl-10"
            />
          </div>
        </div>

        {/* Rows Per Page */}
        <Select
          value={rowsPerPage.toString()}
          onChange={(e) => {
            setRowsPerPage(parseInt(e.target.value));
            setCurrentPage(1);
          }}
          className="w-32"
        >
          <option value="5">5 Rows</option>
          <option value="10">10 Rows</option>
          <option value="15">15 Rows</option>
          <option value="25">25 Rows</option>
        </Select>

        {/* Export Dropdown */}
        <div className="relative">
          <Button
            variant="secondary"
            onClick={() => setShowExportMenu(!showExportMenu)}
            className="flex items-center space-x-2"
          >
            <ArrowDownTrayIcon className="h-4 w-4" />
            <span>Export</span>
            <ChevronLeftIcon
              className={`h-4 w-4 transition-transform ${
                showExportMenu ? "rotate-90" : ""
              }`}
            />
          </Button>

          {showExportMenu && (
            <>
              <div
                className="fixed inset-0 z-10"
                onClick={() => setShowExportMenu(false)}
              />
              <div className="absolute right-0 mt-2 w-48 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl z-20">
                <button
                  type="button"
                  onClick={() => handleExport("csv")}
                  className="w-full text-left px-4 py-2 text-sm text-slate-700 dark:text-white hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors rounded-t-xl"
                >
                  Download as CSV
                </button>
                <button
                  type="button"
                  onClick={() => handleExport("excel")}
                  className="w-full text-left px-4 py-2 text-sm text-slate-700 dark:text-white hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                >
                  Download as Excel
                </button>
                <button
                  type="button"
                  onClick={() => handleExport("pdf")}
                  className="w-full text-left px-4 py-2 text-sm text-slate-700 dark:text-white hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                >
                  Download as PDF
                </button>
                <button
                  type="button"
                  onClick={() => handleExport("copy")}
                  className="w-full text-left px-4 py-2 text-sm text-slate-700 dark:text-white hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors rounded-b-xl"
                >
                  Copy to Clipboard
                </button>
              </div>
            </>
          )}
        </div>

        {/* Column Visibility */}
        <div className="relative">
          <Button
            variant="secondary"
            onClick={() => setShowColumnMenu(!showColumnMenu)}
            className="flex items-center space-x-2"
          >
            <EyeIcon className="h-4 w-4" />
            <span>Columns</span>
            <ChevronLeftIcon
              className={`h-4 w-4 transition-transform ${
                showColumnMenu ? "rotate-90" : ""
              }`}
            />
          </Button>

          {showColumnMenu && (
            <>
              <div
                className="fixed inset-0 z-10"
                onClick={() => setShowColumnMenu(false)}
              />
              <div className="absolute right-0 mt-2 w-56 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl z-20 p-3">
                {Object.entries(visibleColumns).map(([key, value]) => (
                  <label
                    key={key}
                    className="flex items-center space-x-2 py-2 hover:bg-slate-700/50 px-2 rounded cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={value}
                      onChange={(e) => {
                        e.stopPropagation();
                        setVisibleColumns((prev) => ({
                          ...prev,
                          [key]: e.target.checked,
                        }));
                      }}
                      className="rounded border-slate-600 bg-slate-700 cursor-pointer"
                    />
                    <span className="text-sm text-slate-800 dark:text-white">
                      {key.charAt(0).toUpperCase() +
                        key.slice(1).replace(/([A-Z])/g, " $1")}
                    </span>
                  </label>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-gradient-to-r from-blue-600 to-purple-600">
                <th className="px-4 py-3 text-left text-xs font-semibold text-white uppercase">
                  
                </th>
                {visibleColumns.customerName && (
                  <th className="px-4 py-3 text-left text-xs font-semibold text-white uppercase">
                    <div className="space-y-2">
                      <span>Customer Name</span>
                      <Input
                        type="text"
                        placeholder="Filter"
                        className="text-xs h-8"
                        value={columnFilters[0] || ""}
                        onChange={(e) => handleColumnFilter(0, e.target.value)}
                        onClick={(e) => e.stopPropagation()}
                      />
                    </div>
                  </th>
                )}
                {visibleColumns.contact && (
                  <th className="px-4 py-3 text-left text-xs font-semibold text-white uppercase">
                    <div className="space-y-2">
                      <span>Contact No</span>
                      <Input
                        type="text"
                        placeholder="Filter"
                        className="text-xs h-8"
                        value={columnFilters[1] || ""}
                        onChange={(e) => handleColumnFilter(1, e.target.value)}
                        onClick={(e) => e.stopPropagation()}
                      />
                    </div>
                  </th>
                )}
                {visibleColumns.complaint && (
                  <th className="px-4 py-3 text-left text-xs font-semibold text-white uppercase">
                    <div className="space-y-2">
                      <span>Complaint #</span>
                      <Input
                        type="text"
                        placeholder="Filter"
                        className="text-xs h-8"
                        value={columnFilters[2] || ""}
                        onChange={(e) => handleColumnFilter(2, e.target.value)}
                        onClick={(e) => e.stopPropagation()}
                      />
                    </div>
                  </th>
                )}
                {visibleColumns.date && (
                  <th className="px-4 py-3 text-left text-xs font-semibold text-white uppercase">
                    <div className="space-y-2">
                      <span>Date</span>
                      <Input
                        type="text"
                        placeholder="Filter"
                        className="text-xs h-8"
                        value={columnFilters[3] || ""}
                        onChange={(e) => handleColumnFilter(3, e.target.value)}
                        onClick={(e) => e.stopPropagation()}
                      />
                    </div>
                  </th>
                )}
                {visibleColumns.quality && (
                  <th className="px-4 py-3 text-left text-xs font-semibold text-white uppercase">
                    <div className="space-y-2">
                      <span>Quality</span>
                      <Input
                        type="text"
                        placeholder="Filter"
                        className="text-xs h-8"
                        value={columnFilters[4] || ""}
                        onChange={(e) => handleColumnFilter(4, e.target.value)}
                        onClick={(e) => e.stopPropagation()}
                      />
                    </div>
                  </th>
                )}
                {visibleColumns.size && (
                  <th className="px-4 py-3 text-left text-xs font-semibold text-white uppercase">
                    <div className="space-y-2">
                      <span>Size</span>
                      <Input
                        type="text"
                        placeholder="Filter"
                        className="text-xs h-8"
                        value={columnFilters[5] || ""}
                        onChange={(e) => handleColumnFilter(5, e.target.value)}
                        onClick={(e) => e.stopPropagation()}
                      />
                    </div>
                  </th>
                )}
                {visibleColumns.coverPrice && (
                  <th className="px-4 py-3 text-left text-xs font-semibold text-white uppercase">
                    <div className="space-y-2">
                      <span>Cover Price</span>
                      <Input
                        type="text"
                        placeholder="Filter"
                        className="text-xs h-8"
                        value={columnFilters[6] || ""}
                        onChange={(e) => handleColumnFilter(6, e.target.value)}
                        onClick={(e) => e.stopPropagation()}
                      />
                    </div>
                  </th>
                )}
                {visibleColumns.status && (
                  <th className="px-4 py-3 text-left text-xs font-semibold text-white uppercase">
                    <div className="space-y-2">
                      <span>Status</span>
                      <Input
                        type="text"
                        placeholder="Filter"
                        className="text-xs h-8"
                        value={columnFilters[7] || ""}
                        onChange={(e) => handleColumnFilter(7, e.target.value)}
                        onClick={(e) => e.stopPropagation()}
                      />
                    </div>
                  </th>
                )}
                {visibleColumns.remarks && (
                  <th className="px-4 py-3 text-left text-xs font-semibold text-white uppercase">
                    <div className="space-y-2">
                      <span>Remarks</span>
                      <Input
                        type="text"
                        placeholder="Filter"
                        className="text-xs h-8"
                        value={columnFilters[8] || ""}
                        onChange={(e) => handleColumnFilter(8, e.target.value)}
                        onClick={(e) => e.stopPropagation()}
                      />
                    </div>
                  </th>
                )}
                <th className="px-4 py-3 text-left text-xs font-semibold text-white uppercase">
                  View
                </th>
              </tr>
            </thead>
            <tbody>
              {paginatedData.length === 0 ? (
                <tr>
                  <td colSpan={11} className="px-4 py-12 text-center text-slate-500 dark:text-slate-400">
                    No complaints found
                  </td>
                </tr>
              ) : (
                paginatedData.map((complaint) => (
                  <ComplaintRow
                    key={complaint.CmpNo}
                    complaint={complaint}
                    agentName={agentName}
                    taggedUsers={taggedUsers}
                    onCommentSubmit={onRefresh || (() => {})}
                    visibleColumns={visibleColumns}
                  />
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pagination */}
      {filteredData.length > 0 && (
        <div className="flex flex-col md:flex-row items-center justify-between bg-white/90 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-200 dark:border-slate-700 gap-4">
          <div className="text-sm text-slate-600 dark:text-slate-400">
            Showing{" "}
            <span className="text-slate-900 dark:text-white font-semibold">
              {(currentPage - 1) * rowsPerPage + 1}
            </span>{" "}
            to{" "}
            <span className="text-slate-900 dark:text-white font-semibold">
              {Math.min(currentPage * rowsPerPage, filteredData.length)}
            </span>{" "}
            of{" "}
            <span className="text-slate-900 dark:text-white font-semibold">
              {filteredData.length}
            </span>{" "}
            complaints
          </div>

          <div className="flex items-center space-x-2">
            <Button
              variant="secondary"
              size="sm"
              type="button"
              onClick={(e) => {
                e.preventDefault();
                setCurrentPage((prev) => Math.max(1, prev - 1));
              }}
              disabled={currentPage === 1}
              className="disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <ChevronLeftIcon className="h-4 w-4" />
            </Button>

            <div className="px-4 py-2 bg-slate-200 dark:bg-slate-700 rounded-lg text-slate-900 dark:text-white font-medium min-w-[80px] text-center">
              {currentPage} / {totalPages}
            </div>

            <Button
              variant="secondary"
              size="sm"
              type="button"
              onClick={(e) => {
                e.preventDefault();
                setCurrentPage((prev) => Math.min(totalPages, prev + 1));
              }}
              disabled={currentPage === totalPages}
              className="disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <ChevronRightIcon className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/20 rounded-xl p-4">
          <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">
            {filteredData.length}
          </div>
          <div className="text-sm text-slate-600 dark:text-slate-400">
            Total Complaints
          </div>
        </div>
        <div className="bg-green-50 dark:bg-green-500/10 border border-green-200 dark:border-green-500/20 rounded-xl p-4">
          <div className="text-2xl font-bold text-green-600 dark:text-green-400">
            {complaints.length}
          </div>
          <div className="text-sm text-slate-600 dark:text-slate-400">
            All Records
          </div>
        </div>
        <div className="bg-purple-50 dark:bg-purple-500/10 border border-purple-200 dark:border-purple-500/20 rounded-xl p-4">
          <div className="text-2xl font-bold text-purple-600 dark:text-purple-400">
            {totalPages}
          </div>
          <div className="text-sm text-slate-600 dark:text-slate-400">
            Total Pages
          </div>
        </div>
      </div>
    </div>
  );
}

