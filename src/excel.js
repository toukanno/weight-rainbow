export { utils, write } from "xlsx";

import { unzipSync, zipSync, strFromU8, strToU8 } from "fflate";

// Only modify worksheets produced by our own writer.
export function freezeHeaders(bytes) {
  const files = unzipSync(new Uint8Array(bytes));
  for (const key of Object.keys(files)) {
    if (!/^xl\/worksheets\/sheet\d+\.xml$/.test(key)) continue;
    const views =
      '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>';
    const sheet = strFromU8(files[key]);
    files[key] = strToU8(
      sheet.includes("<sheetViews>")
        ? sheet.replace(/<sheetViews>[\s\S]*?<\/sheetViews>/, views)
        : sheet.replace(/<sheetData>/, views + "<sheetData>")
    );
  }
  return zipSync(files, { level: 1 });
}
function parseXML(bytes) {
  const xml = strFromU8(bytes);
  if (/<!DOCTYPE|<!ENTITY/i.test(xml)) throw Error("XML");
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  if (doc.querySelector("parsererror")) throw Error("XML");
  return doc;
}
// Excel stores the typed reading of Japanese text (furigana) next to it. Skip that part.
function cellText(node) {
  if (!node) return "";
  const parts = [...node.querySelectorAll("t")].filter((el) => el.parentNode.localName !== "rPh");
  return parts.length ? parts.map((el) => el.textContent).join("") : node.textContent;
}
// Read scalar values only. Never follow external targets or evaluate formulas.
export function workbookSheets(bytes) {
  let total = 0;
  const files = unzipSync(new Uint8Array(bytes), {
    filter: (entry) => {
      if (
        !/^xl\/(?:workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/sheet\d+\.xml)$/.test(
          entry.name
        )
      )
        return false;
      total += entry.originalSize;
      if (total > 24 * 1024 * 1024 || entry.originalSize > 12 * 1024 * 1024) throw Error("size");
      return true;
    },
  });
  const book = parseXML(files["xl/workbook.xml"]);
  const offset = ["1", "true"].includes(book.querySelector("workbookPr")?.getAttribute("date1904"))
    ? 24107
    : 25569;
  const rels = new Map(
    [...parseXML(files["xl/_rels/workbook.xml.rels"]).querySelectorAll("Relationship")].map((r) => [
      r.getAttribute("Id"),
      r.getAttribute("Target"),
    ])
  );
  const shared = files["xl/sharedStrings.xml"]
    ? [...parseXML(files["xl/sharedStrings.xml"]).querySelectorAll("si")].map(cellText)
    : [];
  return [...book.querySelectorAll("sheet")]
    .map((sheet) => {
      const target = rels.get(sheet.getAttribute("r:id")) || "";
      const key = target.startsWith("/") ? target.slice(1) : "xl/" + target;
      if (!files[key]) return null;
      return {
        name: sheet.getAttribute("name"),
        csv() {
          const doc = parseXML(files[key]);
          const rows = [];
          let size = 0;
          for (const node of doc.querySelectorAll("sheetData row")) {
            const line = [];
            for (const cell of node.querySelectorAll("c")) {
              const col = cell.getAttribute("r")?.match(/^[A-Z]+/)?.[0];
              if (!col || cell.querySelector("f")) continue;
              const idx = [...col].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;
              if (idx >= 128) continue;
              let value = cellText(cell.querySelector("v, is"));
              if (cell.getAttribute("t") === "s") value = shared[+value] ?? "";
              if (rows.length && /^(date|dt|日付)$/i.test(rows[0][idx]) && /^\d{4,5}(\.\d+)?$/.test(value))
                value = new Date((Math.floor(+value) - offset) * 86400000).toISOString().slice(0, 10);
              size += value.length;
              if (size > 8000000 || rows.length > 30000) throw Error("size");
              line[idx] = value;
            }
            if (line.length) rows.push(line);
          }
          return rows.map((row) => row.map((v) => '"' + v.replaceAll('"', '""') + '"').join(",")).join("\n");
        },
      };
    })
    .filter(Boolean);
}
