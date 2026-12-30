import type { RequestHandler } from "express";
import multer from "multer";
import { fileTypeFromBuffer } from "file-type";

const allowedImageTypes = ["image/jpeg", "image/png", "image/webp"];

// Configure Multer to accept one image up to 10 MB in memory.
const upload = multer({
  storage: multer.memoryStorage(),

  limits: {
    fileSize: 10 * 1024 * 1024,
    files: 1,
  },

  // Allow only supported image MIME types.
  fileFilter: (_req, file, callback) => {
    if (!allowedImageTypes.includes(file.mimetype)) {
      return callback(null, false);
    }

    callback(null, true);
  },
});

export const uploadAvatar: RequestHandler[] = [
  upload.single("avatar"),

  // Verify the image's actual format before passing it to the controller.
  async (req, res, next) => {
    try {
      const file = req.file;

      if (!file) {
        return res.status(400).json({ message: "Avatar image is missing or unsupported. Use JPG, PNG, or WebP." });
      }

      const detectedType = await fileTypeFromBuffer(file.buffer);

      if (
        !detectedType ||
        !allowedImageTypes.includes(detectedType.mime) ||
        detectedType.mime !== file.mimetype
      ) {
        return res.status(400).json({
          message: "Avatar image is missing or unsupported. Use JPG, PNG, or WebP.",
        });
      }

      next();
    } catch (error) {
      next(error);
    }
  },
];
