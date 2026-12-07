const MAX_CLINICAL_FILE_BYTES = 20 * 1024 * 1024
const MAX_FILES_PER_UPLOAD = 10
const ALLOWED_CLINICAL_FILE_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
])

export function validateClinicalFiles(files: File[]) {
  if (files.length > MAX_FILES_PER_UPLOAD) {
    throw new Error(
      `Puedes subir un máximo de ${MAX_FILES_PER_UPLOAD} archivos a la vez.`,
    )
  }

  for (const file of files) {
    if (!ALLOWED_CLINICAL_FILE_TYPES.has(file.type)) {
      throw new Error(
        `${file.name}: sólo se permiten archivos PDF, JPEG, PNG o WebP.`,
      )
    }
    if (file.size <= 0 || file.size > MAX_CLINICAL_FILE_BYTES) {
      throw new Error(
        `${file.name}: el archivo debe pesar entre 1 byte y 20 MB.`,
      )
    }
  }
}
