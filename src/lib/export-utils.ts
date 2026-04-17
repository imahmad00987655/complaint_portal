import { Complaint } from "@/types/complaint";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export function exportToCSV(data: Complaint[], filename: string = "complaints.csv") {
  const headers = [
    "Customer Name",
    "Contact No",
    "Complaint #",
    "Date",
    "Quality",
    "Size",
    "Current Status",
    "Remarks",
    "Tagged To",
    "Total Interactions",
    "First Interaction Date",
  ];

  const rows = data.map((row) => [
    row.CName || "",
    row.Contact || "",
    row.CmpNo || "",
    row.CmpDate || "",
    (row.qltytext_khi && row.qltytext_khi !== "-" ? row.qltytext_khi : row.qltytext) || "",
    (row.sizetext_khi && row.sizetext_khi !== "-" ? row.sizetext_khi : row.sizetext) || "",
    row.CurrentStatus || "",
    row.vRemarks1 || "",
    row.latest_tagged_to || "",
    String(row.interaction_count ?? ""),
    row.first_interaction_date || "",
  ]);

  const escapeCsv = (cell: string) =>
    cell.includes(",") || cell.includes('"') || cell.includes("\n")
      ? `"${String(cell).replace(/"/g, '""')}"`
      : cell;
  const csvContent = [
    headers.join(","),
    ...rows.map((row) => row.map(escapeCsv).join(",")),
  ].join("\n");

  downloadFile(csvContent, filename, "text/csv");
}

export function exportToExcel(data: Complaint[], filename: string = "complaints.xlsx") {
  const exportData = data.map((row) => ({
    "Customer Name": row.CName || "",
    "Contact No": row.Contact || "",
    "Complaint #": row.CmpNo || "",
    Date: row.CmpDate || "",
    Quality: (row.qltytext_khi && row.qltytext_khi !== "-" ? row.qltytext_khi : row.qltytext) || "",
    Size: (row.sizetext_khi && row.sizetext_khi !== "-" ? row.sizetext_khi : row.sizetext) || "",
    "Current Status": row.CurrentStatus || "",
    Remarks: row.vRemarks1 || "",
    "Tagged To": row.latest_tagged_to || "",
    "Total Interactions": row.interaction_count ?? "",
    "First Interaction Date": row.first_interaction_date || "",
  }));

  const ws = XLSX.utils.json_to_sheet(exportData);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Complaints");
  XLSX.writeFile(wb, filename);
}

export function exportToPDF(data: Complaint[], filename: string = "complaints.pdf") {
  const doc = new jsPDF();

  const headers = [
    ["Customer Name", "Contact", "Complaint #", "Date", "Quality", "Size", "Status", "Remarks", "Tagged To", "Total Interactions", "First Interaction Date"],
  ];

  const rows = data.map((row) => [
    row.CName || "",
    row.Contact || "",
    row.CmpNo || "",
    row.CmpDate || "",
    (row.qltytext_khi && row.qltytext_khi !== "-" ? row.qltytext_khi : row.qltytext) || "",
    (row.sizetext_khi && row.sizetext_khi !== "-" ? row.sizetext_khi : row.sizetext) || "",
    row.CurrentStatus || "",
    row.vRemarks1 || "",
    row.latest_tagged_to || "",
    String(row.interaction_count ?? ""),
    row.first_interaction_date || "",
  ]);

  autoTable(doc, {
    head: headers,
    body: rows,
    styles: { fontSize: 8 },
    headStyles: { fillColor: [0, 0, 128] },
  });

  doc.save(filename);
}

export function copyTableToClipboard(data: Complaint[]) {
  const text = data
    .map(
      (row) =>
        `${row.CName}\t${row.Contact}\t${row.CmpNo}\t${row.CmpDate}\t${
          row.qltytext_khi && row.qltytext_khi !== "-" ? row.qltytext_khi : row.qltytext
        }\t${
          row.sizetext_khi && row.sizetext_khi !== "-" ? row.sizetext_khi : row.sizetext
        }\t${row.CurrentStatus}\t${row.vRemarks1}\t${row.latest_tagged_to ?? ""}\t${row.interaction_count ?? ""}\t${row.first_interaction_date ?? ""}`
    )
    .join("\n");

  navigator.clipboard.writeText(text);
}

function downloadFile(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

