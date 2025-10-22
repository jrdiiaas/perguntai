const PDFDocument = require('pdfkit');
const fs = require('fs');

const doc = new PDFDocument();
const out = fs.createWriteStream(__dirname + '/../test2.pdf');
doc.pipe(out);
doc.fontSize(16).text('Rai é uma sigla de exemplo para teste.\nEsta é uma linha adicional para indexação.');
doc.end();
out.on('finish', () => console.log('test2.pdf created'));
