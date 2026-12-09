import JSZip from 'jszip';

export interface BundleInspectionResult {
  isZip: boolean;
  entryCount: number;
  detectedBundleFiles: string[];
  warnings: string[];
}

const BUNDLE_ENTRY_PATTERN = /\.(bundle|jsbundle|hbc|js)$/i;

export async function inspectBundleFile(file: File): Promise<BundleInspectionResult> {
  const isZip =
    file.name.toLowerCase().endsWith('.zip') ||
    file.type === 'application/zip' ||
    file.type === 'application/x-zip-compressed';

  if (!isZip) {
    return {
      isZip: false,
      entryCount: 1,
      detectedBundleFiles: [file.name],
      warnings: file.size === 0 ? ['Selected bundle file is empty (0 bytes).'] : [],
    };
  }

  try {
    const zip = await JSZip.loadAsync(file);
    const fileEntries = Object.values(zip.files).filter((entry) => !entry.dir);
    const detectedBundleFiles = fileEntries
      .map((entry) => entry.name)
      .filter((name) => BUNDLE_ENTRY_PATTERN.test(name));

    const warnings: string[] = [];
    if (fileEntries.length === 0) {
      warnings.push('ZIP archive contains no files.');
    } else if (detectedBundleFiles.length === 0) {
      warnings.push(
        'No .bundle, .jsbundle, .hbc, or .js entry detected inside archive. Ensure Metro output is included.'
      );
    }

    return {
      isZip: true,
      entryCount: fileEntries.length,
      detectedBundleFiles,
      warnings,
    };
  } catch {
    return {
      isZip: true,
      entryCount: 0,
      detectedBundleFiles: [],
      warnings: ['Could not parse ZIP archive. Verify the archive is valid and not corrupted.'],
    };
  }
}
