import mammoth from 'mammoth';

export async function extractDocumentText(
  file: Express.Multer.File,
): Promise<string> {
  const name = file.originalname.toLowerCase();

  if (name.endsWith('.pdf') || file.mimetype === 'application/pdf') {
    const pdfModule = (await import('pdf-parse')) as unknown as {
      default?: (buf: Buffer) => Promise<{ text: string }>;
      PDFParse?: new (opts: { data: Buffer }) => { getText: () => Promise<{ text: string }> };
    };

    if (typeof pdfModule.default === 'function') {
      const parsed = await pdfModule.default(file.buffer);
      return parsed.text.trim();
    }
    if (typeof pdfModule.PDFParse === 'function') {
      const parser = new pdfModule.PDFParse({ data: file.buffer });
      const parsed = await parser.getText();
      return parsed.text.trim();
    }
    throw new Error('PDF parser unavailable in current runtime.');
  }

  if (
    name.endsWith('.docx') ||
    file.mimetype ===
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    const result = await mammoth.extractRawText({ buffer: file.buffer });
    return result.value.trim();
  }

  if (
    name.endsWith('.txt') ||
    name.endsWith('.md') ||
    file.mimetype.startsWith('text/')
  ) {
    return file.buffer.toString('utf8').trim();
  }

  throw new Error(
    'Unsupported file type. Please upload a PDF, DOCX, TXT, or Markdown file.',
  );
}
