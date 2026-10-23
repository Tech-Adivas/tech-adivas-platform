/** Text reduced to characters the standard PDF fonts can draw (₹ becomes Rs, curly quotes straight, other scripts become ?). */
export const pdfText = (s: string) => s.replace(/₹\s?/g, 'Rs ').replace(/[“”„]/g, '"').replace(/[‘’]/g, "'").replace(/[–—]/g, '-').replace(/…/g, '...').replace(/·/g, '|').replace(/[^\x20-\x7E\u00A0-\u00FF\n]/g, '?');
