import PDFDocument from 'pdfkit';
import { CoverageReportItem } from '../../types/models.js';

function stripInlineMarkdown(text: string): string {
  return text
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/__(.*?)__/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .trim();
}

function ensureSpace(doc: PDFKit.PDFDocument, minHeight: number): void {
  const bottomLimit = doc.page.height - doc.page.margins.bottom;
  if (doc.y + minHeight > bottomLimit) {
    doc.addPage();
  }
}

interface InlineRun {
  text: string;
  font: 'Helvetica' | 'Helvetica-Bold' | 'Helvetica-Oblique' | 'Courier';
  color?: string;
}

function parseInlineRuns(raw: string, baseColor = '#1e293b'): InlineRun[] {
  const normalized = raw.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
  const runs: InlineRun[] = [];
  const tokenRegex = /(\*\*[^*]+\*\*|__[^_]+__|`[^`]+`|\*[^*]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(normalized)) !== null) {
    if (match.index > lastIndex) {
      runs.push({
        text: normalized.slice(lastIndex, match.index),
        font: 'Helvetica',
        color: baseColor,
      });
    }
    const token = match[0];
    if ((token.startsWith('**') && token.endsWith('**')) || (token.startsWith('__') && token.endsWith('__'))) {
      runs.push({
        text: token.slice(2, -2),
        font: 'Helvetica-Bold',
        color: '#0f172a',
      });
    } else if (token.startsWith('`') && token.endsWith('`')) {
      runs.push({
        text: token.slice(1, -1),
        font: 'Courier',
        color: '#334155',
      });
    } else if (token.startsWith('*') && token.endsWith('*')) {
      runs.push({
        text: token.slice(1, -1),
        font: 'Helvetica-Oblique',
        color: baseColor,
      });
    }
    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < normalized.length) {
    runs.push({
      text: normalized.slice(lastIndex),
      font: 'Helvetica',
      color: baseColor,
    });
  }

  return runs.length > 0 ? runs : [{ text: normalized, font: 'Helvetica', color: baseColor }];
}

function renderRichLine(
  doc: PDFKit.PDFDocument,
  raw: string,
  options?: { fontSize?: number; indent?: number; lineGap?: number; prefix?: string; baseColor?: string }
): void {
  const fontSize = options?.fontSize ?? 10;
  const indent = options?.indent ?? 0;
  const lineGap = options?.lineGap ?? 2.8;
  const baseColor = options?.baseColor ?? '#1e293b';
  const runs = parseInlineRuns(raw, baseColor);

  if (options?.prefix) {
    runs.unshift({ text: options.prefix, font: 'Helvetica-Bold', color: '#4f46e5' });
  }

  runs.forEach((run, idx) => {
    const isLast = idx === runs.length - 1;
    doc
      .font(run.font)
      .fontSize(run.font === 'Courier' ? Math.max(8, fontSize - 0.8) : fontSize)
      .fillColor(run.color || baseColor)
      .text(run.text, {
        indent: idx === 0 ? indent : 0,
        lineGap,
        continued: !isLast,
      });
  });
}

function renderTable(doc: PDFKit.PDFDocument, tableRows: string[][]): void {
  if (tableRows.length === 0) return;
  const contentWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
  const colCount = Math.max(...tableRows.map((r) => r.length));
  const colWidth = contentWidth / Math.max(colCount, 1);
  const startX = doc.page.margins.left;
  const paddingX = 6;
  const paddingY = 5;

  doc.moveDown(0.35);

  tableRows.forEach((row, rowIndex) => {
    const isHeader = rowIndex === 0;
    const cellHeights = row.map((cell) => {
      doc.font(isHeader ? 'Helvetica-Bold' : 'Helvetica').fontSize(8.5);
      return doc.heightOfString(stripInlineMarkdown(cell || ''), {
        width: colWidth - paddingX * 2,
      });
    });
    const rowHeight = Math.max(18, ...cellHeights) + paddingY * 2;
    ensureSpace(doc, rowHeight + 4);

    const y = doc.y;
    if (isHeader) {
      doc.save().fillColor('#eef2ff').rect(startX, y, contentWidth, rowHeight).fill().restore();
    } else if (rowIndex % 2 === 1) {
      doc.save().fillColor('#f8fafc').rect(startX, y, contentWidth, rowHeight).fill().restore();
    }

    doc
      .save()
      .strokeColor('#cbd5e1')
      .lineWidth(0.5)
      .rect(startX, y, contentWidth, rowHeight)
      .stroke()
      .restore();

    for (let c = 0; c < colCount; c++) {
      const cellX = startX + c * colWidth;
      if (c > 0) {
        doc
          .save()
          .strokeColor('#e2e8f0')
          .lineWidth(0.5)
          .moveTo(cellX, y)
          .lineTo(cellX, y + rowHeight)
          .stroke()
          .restore();
      }
      doc
        .font(isHeader ? 'Helvetica-Bold' : 'Helvetica')
        .fontSize(8.5)
        .fillColor(isHeader ? '#1e1b4b' : '#334155')
        .text(stripInlineMarkdown(row[c] || ''), cellX + paddingX, y + paddingY, {
          width: colWidth - paddingX * 2,
          lineGap: 1.5,
        });
    }

    doc.x = startX;
    doc.y = y + rowHeight;
  });

  doc.moveDown(0.45);
}

function flushCodeBlock(doc: PDFKit.PDFDocument, codeLines: string[]): void {
  if (codeLines.length === 0) return;
  const contentWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
  const startX = doc.page.margins.left;
  const padX = 10;
  const padY = 8;

  doc.moveDown(0.25);

  // Render line by line in manageable chunks so large code blocks paginate cleanly without blank pages
  const chunkSize = 24;
  const maxUsableHeight = doc.page.height - doc.page.margins.top - doc.page.margins.bottom;
  for (let i = 0; i < codeLines.length; i += chunkSize) {
    const slice = codeLines.slice(i, i + chunkSize).join('\n');
    doc.font('Courier').fontSize(8.2);
    const blockHeight = doc.heightOfString(slice, { width: contentWidth - padX * 2, lineGap: 1.4 }) + padY * 2;
    const bottomLimit = doc.page.height - doc.page.margins.bottom;
    if (blockHeight <= maxUsableHeight && doc.y + blockHeight > bottomLimit) {
      doc.addPage();
    }

    const y = doc.y;
    doc
      .save()
      .fillColor('#f1f5f9')
      .strokeColor('#cbd5e1')
      .lineWidth(0.5)
      .roundedRect(startX, y, contentWidth, blockHeight, 4)
      .fillAndStroke()
      .restore();

    doc
      .font('Courier')
      .fontSize(8.4)
      .fillColor('#0f172a')
      .text(slice, startX + padX, y + padY, {
        width: contentWidth - padX * 2,
        lineGap: 1.6,
      });

    doc.x = startX;
    doc.y = y + blockHeight + 4;
  }

  doc.moveDown(0.25);
}

export async function generateStudyPdfBuffer(params: {
  title: string;
  subtitle?: string;
  markdownContent: string;
  keyTakeaways?: string[];
  coverageReport?: CoverageReportItem[];
}): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: 44,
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
    doc.fontSize(8.5).fillColor('#4f46e5').font('Helvetica-Bold').text('KNOWLEDGEOS STUDY MATERIAL');
    doc.moveDown(0.3);
    doc.fontSize(18).fillColor('#0f172a').font('Helvetica-Bold').text(params.title, {
      align: 'left',
    });

    if (params.subtitle) {
      doc.moveDown(0.2);
      doc.fontSize(9.5).fillColor('#64748b').font('Helvetica').text(params.subtitle);
    }

    doc.moveDown(0.55);
    doc
      .strokeColor('#cbd5e1')
      .lineWidth(1)
      .moveTo(doc.page.margins.left, doc.y)
      .lineTo(doc.page.width - doc.page.margins.right, doc.y)
      .stroke();
    doc.moveDown(0.8);

    const lines = params.markdownContent.replace(/\r\n/g, '\n').split('\n');
    let inCodeBlock = false;
    let codeLines: string[] = [];
    let tableRows: string[][] = [];

    const flushTable = () => {
      if (tableRows.length > 0) {
        renderTable(doc, tableRows);
        tableRows = [];
      }
    };

    for (const rawLine of lines) {
      const trimmed = rawLine.trim();

      if (trimmed.startsWith('```')) {
        flushTable();
        if (inCodeBlock) {
          flushCodeBlock(doc, codeLines);
          codeLines = [];
          inCodeBlock = false;
        } else {
          inCodeBlock = true;
        }
        continue;
      }

      if (inCodeBlock) {
        codeLines.push(rawLine);
        continue;
      }

      if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
        if (/^\|[\s-:|]+\|$/.test(trimmed)) continue;
        const cells = trimmed
          .slice(1, -1)
          .split('|')
          .map((c) => c.trim());
        tableRows.push(cells);
        continue;
      } else {
        flushTable();
      }

      if (!trimmed) {
        doc.moveDown(0.32);
        continue;
      }

      if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
        doc.moveDown(0.35);
        doc
          .strokeColor('#e2e8f0')
          .lineWidth(0.75)
          .moveTo(doc.page.margins.left, doc.y)
          .lineTo(doc.page.width - doc.page.margins.right, doc.y)
          .stroke();
        doc.moveDown(0.45);
        continue;
      }

      if (trimmed.startsWith('#### ')) {
        ensureSpace(doc, 42);
        doc.moveDown(0.28);
        doc
          .font('Helvetica-Bold')
          .fontSize(10.5)
          .fillColor('#334155')
          .text(stripInlineMarkdown(trimmed.slice(5)));
        doc.moveDown(0.1);
        continue;
      }

      if (trimmed.startsWith('### ')) {
        ensureSpace(doc, 48);
        doc.moveDown(0.42);
        doc
          .font('Helvetica-Bold')
          .fontSize(11.5)
          .fillColor('#1e293b')
          .text(stripInlineMarkdown(trimmed.slice(4)));
        doc.moveDown(0.15);
        continue;
      }

      if (trimmed.startsWith('## ')) {
        ensureSpace(doc, 60);
        doc.moveDown(0.6);
        doc
          .font('Helvetica-Bold')
          .fontSize(13)
          .fillColor('#312e81')
          .text(stripInlineMarkdown(trimmed.slice(3)));
        doc.moveDown(0.2);
        continue;
      }

      if (trimmed.startsWith('# ')) {
        ensureSpace(doc, 68);
        doc.moveDown(0.65);
        doc
          .font('Helvetica-Bold')
          .fontSize(15)
          .fillColor('#0f172a')
          .text(stripInlineMarkdown(trimmed.slice(2)));
        doc.moveDown(0.25);
        continue;
      }

      if (trimmed.startsWith('**') && trimmed.endsWith('**') && !trimmed.slice(2, -2).includes('**')) {
        ensureSpace(doc, 38);
        doc.moveDown(0.38);
        doc
          .font('Helvetica-Bold')
          .fontSize(10.8)
          .fillColor('#1e293b')
          .text(stripInlineMarkdown(trimmed));
        doc.moveDown(0.14);
        continue;
      }

      if (/^[-*]\s+/.test(trimmed)) {
        renderRichLine(doc, trimmed.replace(/^[-*]\s+/, ''), {
          prefix: '•  ',
          indent: 12,
          fontSize: 9.8,
          lineGap: 2.5,
        });
        continue;
      }

      const numbered = trimmed.match(/^(\d+\.)\s+(.*)$/);
      if (numbered) {
        renderRichLine(doc, numbered[2], {
          prefix: `${numbered[1]} `,
          indent: 10,
          fontSize: 9.8,
          lineGap: 2.5,
        });
        continue;
      }

      renderRichLine(doc, trimmed, { fontSize: 9.8, lineGap: 2.8 });
    }

    flushTable();
    if (inCodeBlock && codeLines.length > 0) {
      flushCodeBlock(doc, codeLines);
    }

    if (params.keyTakeaways && params.keyTakeaways.length > 0) {
      ensureSpace(doc, 80);
      doc.moveDown(0.9);
      doc
        .strokeColor('#cbd5e1')
        .lineWidth(0.75)
        .moveTo(doc.page.margins.left, doc.y)
        .lineTo(doc.page.width - doc.page.margins.right, doc.y)
        .stroke();
      doc.moveDown(0.5);
      doc.font('Helvetica-Bold').fontSize(12).fillColor('#4f46e5').text('Key Takeaways');
      doc.moveDown(0.28);
      for (const item of params.keyTakeaways) {
        renderRichLine(doc, item, {
          prefix: '•  ',
          indent: 12,
          fontSize: 9.8,
          lineGap: 2.5,
        });
      }
    }

    if (params.coverageReport && params.coverageReport.length > 0) {
      ensureSpace(doc, 90);
      doc.moveDown(0.75);
      doc
        .strokeColor('#cbd5e1')
        .lineWidth(0.75)
        .moveTo(doc.page.margins.left, doc.y)
        .lineTo(doc.page.width - doc.page.margins.right, doc.y)
        .stroke();
      doc.moveDown(0.4);
      doc.font('Helvetica-Bold').fontSize(12).fillColor('#312e81').text('Source Coverage Report');
      doc.moveDown(0.2);
      const coverageRows: string[][] = [
        ['Section', 'Pages', 'Topics', 'Extracted', 'Generated', 'In PDF'],
        ...params.coverageReport.map((item) => [
          item.sectionTitle,
          item.pageRange,
          String(item.topics.length),
          item.extracted ? 'Yes' : 'No',
          item.generated ? 'Yes' : 'No',
          item.includedInDownload ? 'Yes' : 'No',
        ]),
      ];
      renderTable(doc, coverageRows);
    }

    // Add page footers WITHOUT triggering PDFKit auto-pagination.
    // Previously, drawing footer text below (page.height - margins.bottom) caused PDFKit
    // to call addPage() for EVERY page, doubling page count with blank footer-only pages.
    const range = doc.bufferedPageRange();
    const contentPageCount = range.count;
    for (let i = range.start; i < range.start + contentPageCount; i++) {
      doc.switchToPage(i);
      const originalBottomMargin = doc.page.margins.bottom;
      doc.page.margins.bottom = 0;
      const footerY = doc.page.height - 26;
      doc
        .font('Helvetica')
        .fontSize(8)
        .fillColor('#94a3b8')
        .text(
          `Generated by KnowledgeOS  •  Page ${i + 1} of ${contentPageCount}`,
          doc.page.margins.left,
          footerY,
          {
            align: 'center',
            width: doc.page.width - doc.page.margins.left - doc.page.margins.right,
            lineBreak: false,
          }
        );
      doc.page.margins.bottom = originalBottomMargin;
    }

    // Guard: fail fast if footers accidentally added any blank pages
    const finalPageCount = doc.bufferedPageRange().count;
    if (finalPageCount !== contentPageCount) {
      reject(
        new Error(
          `PDF validation failed: footer rendering created extra pages (${contentPageCount} -> ${finalPageCount}).`
        )
      );
      return;
    }

    doc.end();
  });
}
