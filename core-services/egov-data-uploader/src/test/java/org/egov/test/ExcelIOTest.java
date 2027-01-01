package org.egov.test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.util.Arrays;
import java.util.Collections;
import java.util.GregorianCalendar;
import java.util.List;

import org.apache.poi.hssf.usermodel.HSSFWorkbook;
import org.apache.poi.ss.usermodel.CellStyle;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.ss.usermodel.Workbook;
import org.egov.dataupload.model.Document;
import org.egov.dataupload.service.ExcelIO;
import org.egov.dataupload.service.FileIO;
import org.junit.jupiter.api.Test;

public class ExcelIOTest {

    private final FileIO excelIO = new ExcelIO();

    @Test
    public void readsWhatWasWritten() throws IOException {
        List<List<Object>> rows = Collections.singletonList(Arrays.asList("IN", "INDIA"));
        ByteArrayOutputStream stream = new ByteArrayOutputStream();
        excelIO.write(stream, new Document(Arrays.asList("Code", "Value"), rows));

        Document document = excelIO.read(new ByteArrayInputStream(stream.toByteArray()));

        assertEquals(Arrays.asList("Code", "Value"), document.getHeaders());
        assertEquals(rows.get(0), document.getRows().get(document.getRows().size() - 1));
    }

    @Test
    public void keepsTheYearOfDatesAtTheEndOfDecember() throws IOException {
        ByteArrayOutputStream stream = new ByteArrayOutputStream();
        try (Workbook workbook = new HSSFWorkbook()) {
            CellStyle dateStyle = workbook.createCellStyle();
            dateStyle.setDataFormat(workbook.createDataFormat().getFormat("dd/mm/yyyy"));
            Sheet sheet = workbook.createSheet();
            Row header = sheet.createRow(0);
            header.createCell(0).setCellValue("Name");
            header.createCell(1).setCellValue("toDate");
            Row row = sheet.createRow(1);
            row.createCell(0).setCellValue("A");
            row.createCell(1).setCellValue(new GregorianCalendar(2026, 11, 31).getTime());
            row.getCell(1).setCellStyle(dateStyle);
            workbook.write(stream);
        }

        Document document = excelIO.read(new ByteArrayInputStream(stream.toByteArray()));

        assertEquals(Arrays.asList("A", "31/12/2026"), document.getRows().get(document.getRows().size() - 1));
    }

    @Test
    public void refusesAFileWhichIsNotAnExcel() {
        assertThrows(IOException.class, () -> excelIO.read(new ByteArrayInputStream("text, no excel".getBytes())));
    }
}
