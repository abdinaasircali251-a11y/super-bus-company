import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';

export interface ExportColumn {
  key: string;
  label: string;
}

const NAVY: [number, number, number] = [15, 32, 68];
const GOLD: [number, number, number] = [201, 162, 39];

export function exportPDF(title: string, columns: ExportColumn[], rows: Record<string, any>[], filename: string, subtitle?: string) {
  const doc = new jsPDF({ orientation: columns.length > 6 ? 'landscape' : 'portrait' });
  doc.setFillColor(...NAVY);
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 24, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(15);
  doc.text('SUPER BUS COMPANY', 14, 11);
  doc.setFontSize(10);
  doc.setTextColor(...GOLD);
  doc.text(title, 14, 18);
  doc.setTextColor(120);
  doc.setFontSize(8);
  doc.text(subtitle || new Date().toLocaleString('en-GB'), doc.internal.pageSize.getWidth() - 14, 18, { align: 'right' });

  autoTable(doc, {
    startY: 30,
    head: [columns.map((c) => c.label)],
    body: rows.map((r) => columns.map((c) => String(r[c.key] ?? '—'))),
    styles: { fontSize: 8, cellPadding: 2 },
    headStyles: { fillColor: NAVY, textColor: [255, 255, 255] },
    alternateRowStyles: { fillColor: [245, 247, 251] },
  });
  doc.save(`${filename}.pdf`);
}

export function exportExcel(sheetName: string, columns: ExportColumn[], rows: Record<string, any>[], filename: string) {
  const data = rows.map((r) => {
    const o: Record<string, any> = {};
    columns.forEach((c) => { o[c.label] = r[c.key] ?? ''; });
    return o;
  });
  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  XLSX.writeFile(wb, `${filename}.xlsx`);
}
