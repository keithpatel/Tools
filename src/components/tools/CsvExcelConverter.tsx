"use client";

import { useState, useCallback } from "react";
import { ToolLayout } from "@/components/ToolLayout";
import { DropZone } from "@/components/DropZone";
import JSZip from "jszip";
import Papa from "papaparse";
import { XMLParser } from "fast-xml-parser";
import { Download } from "lucide-react";

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function colLetters(colIdx: number): string {
  let s = "";
  let n = colIdx + 1;
  while (n > 0) {
    const rem = (n - 1) % 26;
    s = String.fromCharCode(65 + rem) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

/** Build a real Office Open XML (.xlsx) workbook in pure JS using JSZip. */
async function rowsToXlsxBlob(rows: string[][], sheetName = "Sheet1"): Promise<Blob> {
  const zip = new JSZip();
  zip.file(
    "[Content_Types].xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
</Types>`
  );
  zip.file(
    "_rels/.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`
  );
  zip.file(
    "xl/_rels/workbook.xml.rels",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
</Relationships>`
  );
  zip.file(
    "xl/workbook.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets><sheet name="${escapeXml(sheetName.slice(0, 31))}" sheetId="1" r:id="rId1"/></sheets>
</workbook>`
  );

  const sheetData = rows
    .map((row, rIdx) => {
      const cells = row
        .map((cell, cIdx) => {
          const ref = `${colLetters(cIdx)}${rIdx + 1}`;
          const val = String(cell ?? "");
          if (val !== "" && !isNaN(Number(val)) && /^-?\d+(\.\d+)?$/.test(val.trim())) {
            return `<c r="${ref}"><v>${val.trim()}</v></c>`;
          }
          return `<c r="${ref}" t="inlineStr"><is><t>${escapeXml(val)}</t></is></c>`;
        })
        .join("");
      return `<row r="${rIdx + 1}">${cells}</row>`;
    })
    .join("");

  zip.file(
    "xl/worksheets/sheet1.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetData>${sheetData}</sheetData>
</worksheet>`
  );

  return zip.generateAsync({ type: "blob", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

/** Parse a .xlsx workbook into rows using JSZip + fast-xml-parser. */
async function xlsxToRows(file: File): Promise<string[][]> {
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@_" });

  // Load shared strings table if present
  const sharedStrings: string[] = [];
  const ssFile = zip.file("xl/sharedStrings.xml");
  if (ssFile) {
    const ssXml = await ssFile.async("string");
    const ssObj = parser.parse(ssXml);
    const siList = ssObj?.sst?.si ? (Array.isArray(ssObj.sst.si) ? ssObj.sst.si : [ssObj.sst.si]) : [];
    for (const si of siList) {
      if (typeof si.t === "string") sharedStrings.push(si.t);
      else if (si.t && typeof si.t["#text"] === "string") sharedStrings.push(si.t["#text"]);
      else if (Array.isArray(si.r)) {
        sharedStrings.push(si.r.map((r: { t?: string | { "#text"?: string } }) => (typeof r.t === "string" ? r.t : r.t?.["#text"] || "")).join(""));
      } else {
        sharedStrings.push("");
      }
    }
  }

  const sheetFile = zip.file("xl/worksheets/sheet1.xml");
  if (!sheetFile) throw new Error("No sheet1.xml found in this XLSX file.");
  const sheetObj = parser.parse(await sheetFile.async("string"));
  const rawRows = sheetObj?.worksheet?.sheetData?.row;
  const rowList = rawRows ? (Array.isArray(rawRows) ? rawRows : [rawRows]) : [];

  const result: string[][] = [];
  for (const r of rowList) {
    const cells = r.c ? (Array.isArray(r.c) ? r.c : [r.c]) : [];
    const rowArr: string[] = [];
    for (const c of cells) {
      const type = c["@_t"];
      const ref: string = c["@_r"] || "";
      const colStr = ref.replace(/\d+/g, "");
      let colIdx = 0;
      for (let i = 0; i < colStr.length; i++) {
        colIdx = colIdx * 26 + (colStr.charCodeAt(i) - 64);
      }
      colIdx = Math.max(0, colIdx - 1);

      let val = "";
      if (type === "s") {
        val = sharedStrings[Number(c.v)] ?? "";
      } else if (type === "inlineStr") {
        val = typeof c.is?.t === "string" ? c.is.t : c.is?.t?.["#text"] || "";
      } else if (c.v !== undefined) {
        val = String(c.v);
      }
      rowArr[colIdx] = val;
    }
    for (let j = 0; j < rowArr.length; j++) if (rowArr[j] === undefined) rowArr[j] = "";
    result.push(rowArr);
  }
  return result;
}

export default function CsvExcelConverter() {
  const [rows, setRows] = useState<string[][]>([]);
  const [fileName, setFileName] = useState("data");
  const [error, setError] = useState<string | null>(null);

  const onFiles = useCallback(async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setError(null);
    setFileName(f.name.replace(/\.[^.]+$/, ""));
    try {
      if (f.name.toLowerCase().endsWith(".xlsx")) {
        setRows(await xlsxToRows(f));
      } else {
        const text = await f.text();
        const parsed = Papa.parse<string[]>(text, { skipEmptyLines: true });
        setRows(parsed.data);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to parse file.");
    }
  }, []);

  const downloadXlsx = async () => {
    const blob = await rowsToXlsxBlob(rows);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${fileName}.xlsx`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const downloadCsv = () => {
    const csv = Papa.unparse(rows);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${fileName}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const downloadJson = () => {
    if (rows.length < 2) return;
    const headers = rows[0];
    const objs = rows.slice(1).map((r) => {
      const o: Record<string, string> = {};
      headers.forEach((h, i) => (o[h || `col_${i + 1}`] = r[i] ?? ""));
      return o;
    });
    const blob = new Blob([JSON.stringify(objs, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${fileName}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <ToolLayout>
      <div className="space-y-4">
        <DropZone onFiles={onFiles} accept=".csv,.tsv,.xlsx" label="Drop a CSV, TSV, or Excel (.xlsx) file to convert" />

        {error && <p className="text-xs text-error-text">{error}</p>}

        {rows.length > 0 && (
          <>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-text-secondary mr-2">
                {rows.length} rows × {rows[0]?.length || 0} columns
              </span>
              <button type="button" onClick={downloadXlsx} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-accent text-white font-semibold hover:bg-brand-700 cursor-pointer">
                <Download className="w-3.5 h-3.5" /> Export .xlsx
              </button>
              <button type="button" onClick={downloadCsv} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-border-soft bg-surface hover:bg-surface-hover font-medium cursor-pointer">
                <Download className="w-3.5 h-3.5" /> Export .csv
              </button>
              <button type="button" onClick={downloadJson} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-border-soft bg-surface hover:bg-surface-hover font-medium cursor-pointer">
                <Download className="w-3.5 h-3.5" /> Export .json
              </button>
            </div>

            <div className="rounded-[18px] border border-border-soft bg-surface overflow-x-auto max-h-96">
              <table className="w-full text-xs">
                <tbody className="divide-y divide-border-soft">
                  {rows.slice(0, 50).map((r, rIdx) => (
                    <tr key={rIdx} className={rIdx === 0 ? "bg-surface-hover font-semibold" : ""}>
                      {r.map((cell, cIdx) => (
                        <td key={cIdx} className="px-3 py-2 whitespace-nowrap max-w-[200px] truncate">
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {rows.length > 50 && (
              <p className="text-[11px] text-text-secondary">Showing first 50 of {rows.length} rows (all rows included in export).</p>
            )}
          </>
        )}
      </div>
    </ToolLayout>
  );
}
