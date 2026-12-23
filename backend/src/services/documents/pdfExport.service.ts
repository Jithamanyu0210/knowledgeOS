import PDFDocument from 'pdfkit';

function stripInlineMarkdown(text: string): string {
  return text
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/__(.*?)__/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .trim();
}

export async function generateStudyPdfBuffer(params: {
  title: string;
  subtitle?: string;
  markdownContent: string;
  keyTakeaways?: string[];
}): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: 50,
      bufferPages: true,
      info: {
        Title: params.title,
        Author: 'KnowledgeOS',
        Creator: 'KnowledgeOS AI Study Platform',
      },
    });

    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    // Header band
    doc.fontSize(9).fillColor('#4f46e5').font('Helvetica-Bold').text('KNOWLEDGEOS STUDY MATERIAL');
    doc.moveDown(0.3);
    doc.fontSize(18).fillColor('#0f172a').font('Helvetica-Bold').text(params.title, {
      align: 'left',
    });

    if (params.subtitle) {
      doc.moveDown(0.2);
      doc.fontSize(10).fillColor('#64748b').font('Helvetica').text(params.subtitle);
    }

    doc.moveDown(0.5);
    doc
      .strokeColor('#cbd5e1')
      .lineWidth(1)
      .moveTo(doc.page.margins.left, doc.y)
      .lineTo(doc.page.width - doc.page.margins.right, doc.y)
      .stroke();
    doc.moveDown(0.8);

    const lines = params.markdownContent.replace(/\r\n/g, '\n').split('\n');
    let inCodeBlock = false;

    for (const rawLine of lines) {
      const trimmed = rawLine.trim();

      if (trimmed.startsWith('```')) {
        inCodeBlock = !inCodeBlock;
        doc.moveDown(0.25);
        continue;
      }

      if (inCodeBlock) {
        doc
          .font('Courier')
          .fontSize(9)
          .fillColor('#1e293b')
          .text(rawLine, { indent: 14 });
        continue;
      }

      if (!trimmed) {
        doc.moveDown(0.35);
        continue;
      }

      if (trimmed.startsWith('### ')) {
        doc.moveDown(0.4);
        doc
          .font('Helvetica-Bold')
          .fontSize(11.5)
          .fillColor('#334155')
          .text(stripInlineMarkdown(trimmed.slice(4)));
        doc.moveDown(0.15);
        continue;
      }

      if (trimmed.startsWith('## ')) {
        doc.moveDown(0.55);
        doc
          .font('Helvetica-Bold')
          .fontSize(13)
          .fillColor('#1e293b')
          .text(stripInlineMarkdown(trimmed.slice(3)));
        doc.moveDown(0.2);
        continue;
      }

      if (trimmed.startsWith('# ')) {
        doc.moveDown(0.6);
        doc
          .font('Helvetica-Bold')
          .fontSize(15)
          .fillColor('#0f172a')
          .text(stripInlineMarkdown(trimmed.slice(2)));
        doc.moveDown(0.25);
        continue;
      }

      if (trimmed.startsWith('**') && trimmed.endsWith('**') && !trimmed.slice(2, -2).includes('**')) {
        doc.moveDown(0.4);
        doc
          .font('Helvetica-Bold')
          .fontSize(11)
          .fillColor('#1e293b')
          .text(stripInlineMarkdown(trimmed));
        doc.moveDown(0.15);
        continue;
      }

      if (/^[-*]\s+/.test(trimmed)) {
        const bulletText = stripInlineMarkdown(trimmed.replace(/^[-*]\s+/, ''));
        doc
          .font('Helvetica')
          .fontSize(10)
          .fillColor('#1e293b')
          .text(`•  ${bulletText}`, { indent: 12, lineGap: 2.5 });
        continue;
      }

      if (/^\d+\.\s+/.test(trimmed)) {
        doc
          .font('Helvetica')
          .fontSize(10)
          .fillColor('#1e293b')
          .text(stripInlineMarkdown(trimmed), { indent: 10, lineGap: 2.5 });
        continue;
      }

      if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
        if (/^\|[\s-:|]+\|$/.test(trimmed)) continue;
        const cells = trimmed
          .slice(1, -1)
          .split('|')
          .map((c) => stripInlineMarkdown(c));
        doc
          .font('Courier')
          .fontSize(8.5)
          .fillColor('#334155')
          .text(cells.join('  |  '), { indent: 8, lineGap: 2 });
        continue;
      }

      doc
        .font('Helvetica')
        .fontSize(10)
        .fillColor('#1e293b')
        .text(stripInlineMarkdown(trimmed), { lineGap: 3 });
    }

    if (params.keyTakeaways && params.keyTakeaways.length > 0) {
      doc.moveDown(0.9);
      doc
        .strokeColor('#e2e8f0')
        .lineWidth(0.75)
        .moveTo(doc.page.margins.left, doc.y)
        .lineTo(doc.page.width - doc.page.margins.right, doc.y)
        .stroke();
      doc.moveDown(0.5);
      doc.font('Helvetica-Bold').fontSize(12).fillColor('#4f46e5').text('Key Takeaways');
      doc.moveDown(0.25);
      for (const item of params.keyTakeaways) {
        doc
          .font('Helvetica')
          .fontSize(10)
          .fillColor('#1e293b')
          .text(`•  ${stripInlineMarkdown(item)}`, { indent: 12, lineGap: 2.5 });
      }
    }

    // Add page footers
    const range = doc.bufferedPageRange();
    for (let i = range.start; i < range.start + range.count; i++) {
      doc.switchToPage(i);
      const footerY = doc.page.height - 34;
      doc
        .font('Helvetica')
        .fontSize(8)
        .fillColor('#94a3b8')
        .text(
          `Generated by KnowledgeOS  •  Page ${i + 1} of ${range.count}`,
          doc.page.margins.left,
          footerY,
          {
            align: 'center',
            width: doc.page.width - doc.page.margins.left - doc.page.margins.right,
          }
        );
    }

    doc.end();
  });
}
