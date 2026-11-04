declare module "pdf-parse" {
  type PdfData = { text: string };
  function pdfParse(data: Buffer): Promise<PdfData>;
  export default pdfParse;
}
