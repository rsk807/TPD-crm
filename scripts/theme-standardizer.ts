import fs from 'fs';
import path from 'path';

const srcDir = path.resolve('src');

function getAllFiles(dir: string, fileList: string[] = []): string[] {
  const files = fs.readdirSync(dir);
  for (const file of files) {
    const fullPath = path.join(dir, file);
    if (fs.statSync(fullPath).isDirectory()) {
      getAllFiles(fullPath, fileList);
    } else if (/\.(tsx|ts|html|css)$/.test(file)) {
      fileList.push(fullPath);
    }
  }
  return fileList;
}

const files = getAllFiles(srcDir);
files.push(path.resolve('index.html'));

let replacementCount = 0;
let modifiedFilesCount = 0;

for (const file of files) {
  let content = fs.readFileSync(file, 'utf8');
  let original = content;

  // 1. Branding replacements
  content = content.replace(/Orbit CRM/g, 'TPD_CRM');
  content = content.replace(/OrbitCRM/g, 'TPD_CRM');
  content = content.replace(/tpdCRM/g, 'TPD_CRM');
  content = content.replace(/admin@veltroxcrm\.com/g, 'admin@example.com');
  content = content.replace(/ERP Pro/g, 'TPD_CRM');

  // 2. Legacy dark color normalization
  content = content.replace(/#211c1f/gi, 'slate-900');
  content = content.replace(/#1f1a1d/gi, 'slate-900');
  content = content.replace(/#181416/gi, 'slate-950');
  content = content.replace(/#171315/gi, 'slate-950');
  content = content.replace(/#141112/gi, 'slate-950');

  // Fix Tailwind class combinations resulting from hex replacements
  content = content.replace(/dark:bg-\[slate-900\]/g, 'dark:bg-slate-900');
  content = content.replace(/dark:bg-slate-900\/80/g, 'dark:bg-slate-900/80');
  content = content.replace(/dark:border-\[slate-900\]/g, 'dark:border-slate-800');
  content = content.replace(/dark:border-white\/5/g, 'dark:border-slate-800');
  content = content.replace(/dark:border-white\/10/g, 'dark:border-slate-700');
  content = content.replace(/dark:bg-white\/5/g, 'dark:bg-slate-800/50');
  content = content.replace(/dark:bg-white\/10/g, 'dark:bg-slate-800');

  if (content !== original) {
    fs.writeFileSync(file, content, 'utf8');
    modifiedFilesCount++;
    replacementCount++;
  }
}

console.log(`Successfully standardized ${modifiedFilesCount} files with theme tokens and TPD_CRM branding.`);
