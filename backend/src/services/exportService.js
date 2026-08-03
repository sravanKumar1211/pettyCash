import PDFDocument from 'pdfkit';
import ExcelJS from 'exceljs';
import { Parser as CsvParser } from 'json2csv';

class ExportService {
  async generatePDF(report, res) {
    const doc = new PDFDocument({ margin: 40 });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${report.title.replace(/\s+/g, '_')}.pdf"`);

    doc.pipe(res);

    // Header Title
    doc.fillColor('#3338A0').fontSize(18).text(report.title, { align: 'center' });
    doc.fontSize(10).fillColor('#64748B').text(`Generated on: ${new Date().toLocaleString()}`, { align: 'center' });
    doc.moveDown(1.5);

    // Summary Box
    doc.rect(40, doc.y, 530, 45).fillAndStroke('#F8FAFC', '#CBD5E1');
    doc.fillColor('#0F172A').fontSize(10).text(`Summary Metrics: ${JSON.stringify(report.summary)}`, 50, doc.y - 30);
    doc.moveDown(2);

    // Data List rendering
    if (report.data && report.data.length > 0) {
      const keys = Object.keys(report.data[0]);

      doc.fillColor('#3338A0').fontSize(10).text(keys.join(' | '), { underline: true });
      doc.moveDown(0.5);

      doc.fillColor('#334155').fontSize(9);
      report.data.forEach((row, idx) => {
        const line = Object.values(row).map(val => (val !== null && val !== undefined ? String(val) : '-')).join(' | ');
        doc.text(`${idx + 1}. ${line}`);
        doc.moveDown(0.3);

        if (doc.y > 700) {
          doc.addPage();
        }
      });
    } else {
      doc.text('No records available for this report criteria.');
    }

    doc.end();
  }

  async generateExcel(report, res) {
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Report');

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${report.title.replace(/\s+/g, '_')}.xlsx"`);

    // Title Row
    worksheet.addRow([report.title]);
    worksheet.getRow(1).font = { bold: true, size: 14, color: { argb: 'FF3338A0' } };

    // Summary Row
    worksheet.addRow([`Summary: ${JSON.stringify(report.summary)}`]);
    worksheet.addRow([]);

    // Table Header & Rows
    if (report.data && report.data.length > 0) {
      const headers = Object.keys(report.data[0]);
      const headerRow = worksheet.addRow(headers);

      headerRow.eachCell((cell) => {
        cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FF3338A0' },
        };
      });

      report.data.forEach((row) => {
        worksheet.addRow(Object.values(row));
      });

      // Auto-fit column width
      worksheet.columns.forEach((col) => {
        col.width = 22;
      });
    }

    await workbook.xlsx.write(res);
    res.end();
  }

  async generateCSV(report, res) {
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${report.title.replace(/\s+/g, '_')}.csv"`);

    if (report.data && report.data.length > 0) {
      const parser = new CsvParser();
      const csv = parser.parse(report.data);
      res.status(200).send(csv);
    } else {
      res.status(200).send('No data available');
    }
  }
}

export default new ExportService();
