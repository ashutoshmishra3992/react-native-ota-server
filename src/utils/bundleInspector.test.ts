import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import { inspectBundleFile } from './bundleInspector';

describe('inspectBundleFile', () => {
  it('detects bundle entries inside a valid zip archive', async () => {
    const zip = new JSZip();
    zip.file('index.android.bundle', 'console.log("hello ota");');
    zip.file('assets/logo.png', 'pngbytes');
    const blob = await zip.generateAsync({ type: 'blob' });
    const file = new File([blob], 'release.zip', { type: 'application/zip' });

    const result = await inspectBundleFile(file);
    expect(result.isZip).toBe(true);
    expect(result.entryCount).toBe(2);
    expect(result.detectedBundleFiles).toEqual(['index.android.bundle']);
    expect(result.warnings).toEqual([]);
  });

  it('warns when a zip archive has no JS or Hermes bundle entry', async () => {
    const zip = new JSZip();
    zip.file('README.txt', 'no bundle');
    const blob = await zip.generateAsync({ type: 'blob' });
    const file = new File([blob], 'invalid.zip', { type: 'application/zip' });

    const result = await inspectBundleFile(file);
    expect(result.isZip).toBe(true);
    expect(result.warnings.length).toBe(1);
  });

  it('handles non-zip raw bundle files', async () => {
    const file = new File(['__hermes__'], 'main.jsbundle', { type: 'application/javascript' });
    const result = await inspectBundleFile(file);
    expect(result.isZip).toBe(false);
    expect(result.detectedBundleFiles).toEqual(['main.jsbundle']);
    expect(result.warnings).toEqual([]);
  });
});
