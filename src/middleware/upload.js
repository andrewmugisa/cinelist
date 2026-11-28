const multer = require("multer");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");

const uploadDirectory = path.join(__dirname, "../../public/uploads/profiles");

fs.mkdirSync(uploadDirectory, { recursive: true });

const allowedTypes = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
};

const storage = multer.diskStorage({
    destination: (req, file, callback) => {
        callback(null, uploadDirectory);
    },
    filename: (req, file, callback) => {
        const extension = allowedTypes[file.mimetype];

        callback(null, `${crypto.randomUUID()}${extension}`);
    },
});

const parseSettingsForm = multer({
    storage,
    limits: {
        fileSize: 5 * 1024 * 1024,
        files: 2,
        fields: 50,
    },
    fileFilter: (req, file, callback) => {
        if (!allowedTypes[file.mimetype]) {
            return callback(
                new Error("Only JPG, PNG, and WebP images are allowed.")
            );
        }

        callback(null, true);
    },
}).fields([
    { name: "profilePicture", maxCount: 1 },
    { name: "backgroundImage", maxCount: 1 },
]);

async function deleteUploadedFile(imagePath) {
    if (!imagePath || !imagePath.startsWith("/uploads/profiles/")) {
        return;
    }

    const filename = path.basename(imagePath);
    const filePath = path.join(uploadDirectory, filename);

    try {
        await fs.promises.unlink(filePath);
    } catch (error) {
        if (error.code !== "ENOENT") {
            console.error("Could not delete uploaded image:", error.message);
        }
    }
}

function settingsForm(req, res, next) {
    parseSettingsForm(req, res, async (error) => {
        if (error) {
            if (req.files) {
                const uploadedFiles = Object.values(req.files).flat();

                await Promise.all(
                    uploadedFiles.map((file) =>
                        fs.promises.unlink(file.path).catch(() => {})
                    )
                );
            }

            const message = error.code === "LIMIT_FILE_SIZE"
                ? "Images must be smaller than 5 MB."
                : error.message || "Could not upload your images.";

            req.flash("error", message);
            return res.redirect("/settings");
        }

        return next();
    });
}

module.exports = {
    settingsForm,
    deleteUploadedFile,
};
