import { expect, it } from "vitest";
import { strFromU8, unzipSync } from "fflate";
import { freezeHeaders, utils, write } from "../src/excel.js";

it("exports every cell and freezes the header row of each sheet", () => {
  const book = utils.book_new();
  utils.book_append_sheet(book, utils.aoa_to_sheet([["日付", "体重"], ["2026-12-29", 65.4]]), "記録");
  utils.book_append_sheet(book, utils.json_to_sheet([{ month: "2026-12", weight: 65.4 }]), "月別");
  const files = unzipSync(freezeHeaders(write(book, { type: "array", bookType: "xlsx" })));
  const text = (name) => strFromU8(files[name]);
  expect(text("xl/workbook.xml")).toMatch(/name="記録".*name="月別"/s);
  for (const sheet of ["xl/worksheets/sheet1.xml", "xl/worksheets/sheet2.xml"]) {
    expect(text(sheet).match(/<sheetViews>/g)).toHaveLength(1);
    expect(text(sheet)).toContain('ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"');
    expect(text(sheet)).toContain("<v>65.4</v>");
  }
});
