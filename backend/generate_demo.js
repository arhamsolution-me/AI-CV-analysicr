import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import fs from 'fs';
import path from 'path';

async function createPdf() {
  const pdfDoc = await PDFDocument.create();
  const timesRomanFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const regularFont = await pdfDoc.embedFont(StandardFonts.Helvetica);

  const page = pdfDoc.addPage();
  const { width, height } = page.getSize();
  const fontSize = 20;

  page.drawText('Ali Khan', {
    x: width / 2 - 40,
    y: height - 4 * fontSize,
    size: fontSize,
    font: timesRomanFont,
    color: rgb(0, 0, 0),
  });

  page.drawText('Software Engineer - Karachi, Pakistan', {
    x: 50,
    y: height - 6 * fontSize,
    size: 12,
    font: regularFont,
    color: rgb(0.2, 0.2, 0.2),
  });

  page.drawText('Summary: 3 years experience in MERN stack. Expert in Node and React.', {
    x: 50,
    y: height - 8 * fontSize,
    size: 12,
    font: regularFont,
  });

  page.drawText('Experience: Tech Solutions PK (2021-Present)', {
    x: 50,
    y: height - 10 * fontSize,
    size: 12,
    font: timesRomanFont,
  });
  
  page.drawText('Skills: JavaScript, Node, React, MongoDB, HTML, CSS', {
    x: 50,
    y: height - 12 * fontSize,
    size: 12,
    font: timesRomanFont,
  });

  const pdfBytes = await pdfDoc.save();
  const demoPath = path.resolve(process.cwd(), '../demo_cv.pdf');
  fs.writeFileSync(demoPath, pdfBytes);
  console.log('demo_cv.pdf successfully written using pdf-lib at ' + demoPath);
}

createPdf().catch(err => console.error(err));
