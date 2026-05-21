import { Router, type IRouter } from "express";
import { createRequire } from "node:module";
import multer from "multer";
import mammoth from "mammoth";

// pdf-parse v2 ships ESM without a default export — load it via CJS require at runtime
const require = createRequire(import.meta.url);
// eslint-disable-next-line @typescript-eslint/no-require-imports
const pdfParse: (buf: Buffer) => Promise<{ text: string }> = require("pdf-parse");

const router: IRouter = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 }, // 20 MB
  fileFilter(_req, file, cb) {
    const allowed = [
      "application/pdf",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "text/plain",
    ];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Unsupported file type. Please upload PDF, DOC, DOCX, or TXT."));
    }
  },
});

// POST /upload/extract-text  — returns { text: string, charCount: number }
router.post("/upload/extract-text", upload.single("file"), async (req, res): Promise<void> => {
  if (!req.file) {
    res.status(400).json({ error: "No file uploaded." });
    return;
  }

  const { mimetype, buffer, originalname } = req.file;

  try {
    let text = "";

    if (mimetype === "application/pdf") {
      const parsed = await pdfParse(buffer);
      text = parsed.text;
    } else if (
      mimetype === "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    ) {
      const result = await mammoth.extractRawText({ buffer });
      text = result.value;
    } else if (mimetype === "application/msword") {
      try {
        const result = await mammoth.extractRawText({ buffer });
        text = result.value;
      } catch {
        res.status(422).json({
          error: "Legacy .doc format could not be parsed. Please convert to .docx or PDF.",
        });
        return;
      }
    } else if (mimetype === "text/plain") {
      text = buffer.toString("utf-8");
    }

    text = text.replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();

    if (!text || text.length < 20) {
      res.status(422).json({
        error: `Could not extract readable text from "${originalname}". The file may be scanned or image-based.`,
      });
      return;
    }

    res.json({ text, charCount: text.length });
  } catch {
    res.status(500).json({ error: "Failed to extract text from the uploaded file." });
  }
});

export default router;
